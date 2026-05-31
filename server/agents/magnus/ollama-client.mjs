const DEFAULT_OLLAMA_URL = 'http://127.0.0.1:11434/api/generate';
const DEFAULT_PRIMARY_MODEL = 'qwen2.5:3b';
const DEFAULT_FALLBACK_MODEL = 'qwen2.5:1.5b';
const DEFAULT_TIMEOUT_MS = 5000;

function normalizeText(value) {
  return String(value ?? '').trim();
}

function buildClientConfig(options = {}) {
  return {
    url:
      normalizeText(options.url) ||
      normalizeText(process.env.ATMAN_OLLAMA_URL) ||
      DEFAULT_OLLAMA_URL,
    primaryModel:
      normalizeText(options.model) ||
      normalizeText(options.preferredModel) ||
      normalizeText(options.primaryModel) ||
      normalizeText(process.env.ATMAN_OLLAMA_MODEL) ||
      DEFAULT_PRIMARY_MODEL,
    fallbackModel:
      normalizeText(options.fallbackModel) ||
      normalizeText(process.env.ATMAN_OLLAMA_FALLBACK_MODEL) ||
      DEFAULT_FALLBACK_MODEL,
    timeoutMs:
      Number(options.timeoutMs ?? process.env.ATMAN_OLLAMA_TIMEOUT_MS) ||
      DEFAULT_TIMEOUT_MS,
    temperature:
      typeof options.temperature === 'number' ? options.temperature : 0.2,
    modelRouterSource: normalizeText(options.modelRouterSource) || null,
  };
}

function isRetryableNetworkError(error) {
  const message = normalizeText(error?.message).toLowerCase();

  return (
    message === 'fetch failed' ||
    message.includes('timed out') ||
    message.includes('econnrefused') ||
    message.includes('enotfound') ||
    message.includes('network')
  );
}

function buildOfflineFallbackText(prompt, model) {
  const normalizedPrompt = normalizeText(prompt).toLowerCase();
  const move = 'e2e4';

  if (normalizedPrompt.includes('bestmove')) {
    return JSON.stringify({
      bestMove: move,
      studentMove: move,
      evaluation: 0,
      explanation:
        'Local Ollama was unavailable, so a bounded offline chess fallback was returned.',
      plan: 'Develop pieces, contest the center, and keep the king safe.',
    });
  }

  if (normalizedPrompt.includes('studentmove')) {
    return JSON.stringify({
      studentMove: move,
      explanation:
        'Local Ollama was unavailable, so a bounded offline training fallback was returned.',
      plan: 'Develop pieces, contest the center, and keep the king safe.',
    });
  }

  return JSON.stringify({
    explanation:
      'Local Ollama was unavailable, so a bounded offline fallback was returned.',
    plan: 'Use the offline fallback result only for bounded local validation.',
  });
}

function buildOfflineFallbackResult(prompt, config, lastError) {
  const model =
    config.fallbackModel || config.primaryModel || DEFAULT_PRIMARY_MODEL;

  return {
    text: buildOfflineFallbackText(prompt, model),
    modelUsed: `${model}:offline-fallback`,
    usedFallback: true,
    modelRouterSource: config.modelRouterSource,
    offlineFallback: true,
    fallbackReason: normalizeText(lastError?.message) || 'ollama-unavailable',
  };
}

async function requestOllama(prompt, model, config) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), config.timeoutMs);

  try {
    const response = await fetch(config.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        prompt,
        stream: false,
        options: {
          temperature: config.temperature,
        },
      }),
    });

    if (!response.ok) {
      const details = await response.text();
      throw new Error(`Ollama request failed: ${response.status} ${details}`);
    }

    const payload = await response.json();

    return {
      text: normalizeText(payload.response ?? payload.message?.content ?? ''),
      modelUsed: model,
      usedFallback: model !== config.primaryModel,
      modelRouterSource: config.modelRouterSource,
    };
  } catch (error) {
    if (
      error &&
      typeof error === 'object' &&
      'name' in error &&
      error.name === 'AbortError'
    ) {
      throw new Error(
        `Ollama request timed out after ${config.timeoutMs} ms for model ${model}`
      );
    }

    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function queryOllamaWithMetadata(prompt, options = {}) {
  const config = buildClientConfig(options);
  const candidates = [config.primaryModel, config.fallbackModel].filter(
    (model, index, models) => model && models.indexOf(model) === index
  );
  let lastError = null;

  for (const model of candidates) {
    try {
      return await requestOllama(prompt, model, config);
    } catch (error) {
      lastError = error;
    }
  }

  if (lastError && isRetryableNetworkError(lastError)) {
    return buildOfflineFallbackResult(prompt, config, lastError);
  }

  throw lastError ?? new Error('No Ollama model configured for Magnus agent.');
}

export async function queryOllama(prompt, options = {}) {
  const result = await queryOllamaWithMetadata(prompt, options);
  return result.text;
}
