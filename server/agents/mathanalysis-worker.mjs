import {
  setImmediate as yieldToEventLoop,
  setTimeout as sleep,
} from 'node:timers/promises';

function toFiniteNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function average(values = []) {
  if (values.length === 0) {
    return 0;
  }

  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function assertNotAborted(signal) {
  if (signal?.aborted) {
    const error = new Error('Math analysis worker cancelled.');
    error.name = 'AbortError';
    throw error;
  }
}

async function cooperativeYield(signal) {
  assertNotAborted(signal);
  await yieldToEventLoop();
}

async function cooperativeDelay(delayMs, signal) {
  let remainingMs = Math.max(0, Math.round(toFiniteNumber(delayMs, 0)));

  while (remainingMs > 0) {
    const chunkMs = Math.min(100, remainingMs);
    assertNotAborted(signal);
    await sleep(chunkMs);
    remainingMs -= chunkMs;
  }
}

async function solveODEWorker(params = {}, context = {}) {
  const signal = context.signal;
  const initialValue = toFiniteNumber(params.initialValue, 1);
  const coefficient = toFiniteNumber(params.coefficient, -0.2);
  const constant = toFiniteNumber(params.constant, 0);
  const stepSize = Math.max(0.001, toFiniteNumber(params.stepSize, 0.1));
  const steps = Math.max(
    1,
    Math.min(400, Math.round(toFiniteNumber(params.steps, 40)))
  );
  let currentValue = initialValue;
  const trajectory = [
    { step: 0, time: 0, value: Number(currentValue.toFixed(6)) },
  ];

  for (let step = 1; step <= steps; step += 1) {
    currentValue += stepSize * (coefficient * currentValue + constant);

    if (
      step <= 24 ||
      step === steps ||
      step % Math.max(1, Math.floor(steps / 12)) === 0
    ) {
      trajectory.push({
        step,
        time: Number((step * stepSize).toFixed(6)),
        value: Number(currentValue.toFixed(6)),
      });
    }

    if (step % 20 === 0) {
      await cooperativeYield(signal);
    }
  }

  return {
    summary: `ODE worker solved ${steps} Euler steps asynchronously.`,
    solver: 'forward-euler',
    steps,
    stepSize,
    initialValue,
    coefficient,
    constant,
    finalValue: Number(currentValue.toFixed(6)),
    trajectory,
  };
}

export async function executeFeaSolveLocal(params = {}, context = {}) {
  const signal = context.signal;
  const elementCount = Math.max(
    2,
    Math.min(240, Math.round(toFiniteNumber(params.elementCount, 48)))
  );
  const span = Math.max(0.1, toFiniteNumber(params.span, 5));
  const elasticModulus = Math.max(
    1,
    toFiniteNumber(params.elasticModulus, 210000000000)
  );
  const inertia = Math.max(0.000001, toFiniteNumber(params.inertia, 0.00012));
  const uniformLoad = toFiniteNumber(params.uniformLoad, 12000);
  const elementLength = span / elementCount;
  const stiffnessScale =
    (elasticModulus * inertia) / Math.max(elementLength ** 3, 0.000001);
  const nodeLoads = [];
  let maxElementMoment = 0;

  for (let index = 0; index < elementCount; index += 1) {
    const position = (index + 0.5) * elementLength;
    const localLoad = uniformLoad * elementLength;
    const localMoment = localLoad * Math.min(position, span - position);
    maxElementMoment = Math.max(maxElementMoment, localMoment);
    nodeLoads.push({
      element: index + 1,
      load: Number(localLoad.toFixed(3)),
      stiffness: Number(stiffnessScale.toFixed(3)),
    });

    if ((index + 1) % 16 === 0) {
      await cooperativeYield(signal);
    }
  }

  const maxDeflectionEstimate =
    (5 * uniformLoad * span ** 4) / (384 * elasticModulus * inertia);
  const sectionModulus = Math.max(
    0.00001,
    inertia / Math.max(toFiniteNumber(params.sectionDepth, 0.24) / 2, 0.01)
  );
  const maxStressEstimate = maxElementMoment / sectionModulus;

  const sandboxDelayMs = Math.max(
    0,
    Math.min(15000, Math.round(toFiniteNumber(params.sandboxDelayMs, 0)))
  );

  if (sandboxDelayMs > 0) {
    await cooperativeDelay(sandboxDelayMs, signal);
  }

  return {
    summary: `${context.sandboxed ? 'Sandboxed' : 'Async'} FEA worker assembled ${elementCount} beam elements.`,
    solver: 'beam-fea-approximation',
    executionSurface: context.sandboxed ? 'sandbox' : 'in-process-worker',
    elementCount,
    span,
    uniformLoad,
    maxDeflectionEstimate: Number(maxDeflectionEstimate.toFixed(6)),
    maxStressEstimate: Number(maxStressEstimate.toFixed(3)),
    mesh: {
      elementLength: Number(elementLength.toFixed(6)),
      stiffnessScale: Number(stiffnessScale.toFixed(3)),
    },
    sampledElementLoads: nodeLoads.slice(0, 12),
    notes: [
      context.sandboxed
        ? 'FEM execution now runs in a dedicated sandboxed child process managed by SandboxManager.'
        : 'Fallback path keeps FEA available even when the FEM sandbox is unavailable.',
      'The queue contract still handles async job lifecycle above the isolated FEM process.',
    ],
  };
}

async function forecastTimeSeriesWorker(params = {}, context = {}) {
  const signal = context.signal;
  const sourceSeries = Array.isArray(params.series)
    ? params.series
        .map((value) => toFiniteNumber(value, 0))
        .filter(Number.isFinite)
    : [];
  const series =
    sourceSeries.length > 0
      ? sourceSeries
      : [0.48, 0.52, 0.57, 0.61, 0.64, 0.68];
  const horizon = Math.max(
    1,
    Math.min(24, Math.round(toFiniteNumber(params.horizon, 6)))
  );
  const window = Math.max(
    2,
    Math.min(series.length, Math.round(toFiniteNumber(params.window, 3)))
  );
  const deltas = [];

  for (let index = 1; index < series.length; index += 1) {
    deltas.push(series[index] - series[index - 1]);
  }

  const averageDelta = average(deltas);
  const forecast = [];
  let lastValue = series[series.length - 1] ?? 0;

  for (let step = 1; step <= horizon; step += 1) {
    const recentWindow = [...series, ...forecast].slice(-window);
    const movingAverage = average(recentWindow);
    const nextValue = movingAverage + averageDelta;
    forecast.push(Number(nextValue.toFixed(4)));
    lastValue = nextValue;

    if (step % 4 === 0) {
      await cooperativeYield(signal);
    }
  }

  return {
    summary: `Async forecasting worker projected ${horizon} future points.`,
    model: 'moving-average-plus-trend',
    horizon,
    window,
    averageDelta: Number(averageDelta.toFixed(4)),
    baseline: series.map((value) => Number(value.toFixed(4))),
    forecast,
    finalForecastValue: Number(lastValue.toFixed(4)),
  };
}

export async function runMathAnalysisWorkerTask(
  method,
  params = {},
  context = {}
) {
  switch (String(method ?? '')) {
    case 'solveODE':
      return solveODEWorker(params, context);
    case 'feaSolve':
      if (context.sandboxManager?.runFemTask) {
        return context.sandboxManager.runFemTask(params, {
          signal: context.signal,
          source: context.trigger ?? context.source ?? 'mathanalysis',
        });
      }

      return executeFeaSolveLocal(params, context);
    case 'forecastTimeSeries':
      return forecastTimeSeriesWorker(params, context);
    default: {
      const error = new Error(`Unknown mathanalysis worker method: ${method}`);
      error.statusCode = 404;
      throw error;
    }
  }
}
