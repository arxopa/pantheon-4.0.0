import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { LearningLedger } from '../../self_learning/learning-ledger.mjs';

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_REGISTRY_PATH = path.join(
  MODULE_DIR,
  '..',
  '..',
  'dialog',
  'data',
  'atman-personalities.json'
);

function normalizeText(value) {
  return String(value ?? '').trim();
}

function buildTrend(entries, valueSelector) {
  return entries.map((entry) => ({
    date: String(entry.createdAt ?? '').slice(0, 10),
    accuracy: Number(valueSelector(entry) ?? 0),
  }));
}

function dedupeByKey(entries, selector) {
  const seen = new Set();

  return entries.filter((entry) => {
    const key = selector(entry);

    if (seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
}

async function loadRegistryPersonality(
  personalityId,
  registryPath = DEFAULT_REGISTRY_PATH
) {
  try {
    const raw = await readFile(registryPath, 'utf8');
    const parsed = JSON.parse(raw);
    const personalities = Array.isArray(parsed) ? parsed : [];

    return (
      personalities.find(
        (entry) =>
          normalizeText(entry?.id).toLowerCase() ===
          normalizeText(personalityId).toLowerCase()
      ) ?? null
    );
  } catch {
    return null;
  }
}

function normalizeEvaluationEvent(event) {
  const payload = event?.payload ?? {};

  return {
    createdAt: event?.createdAt ?? payload.timestamp ?? null,
    accuracy: Number(payload.accuracy ?? 0),
    totalPositions: Number(payload.totalPositions ?? 0),
    correct: Number(payload.correct ?? 0),
    byCategory: payload.byCategory ?? {},
    byDifficulty: payload.byDifficulty ?? {},
    datasetVersion: payload.datasetVersion ?? null,
  };
}

function normalizeReplayEvaluation(entry) {
  return {
    createdAt: entry?.createdAt ?? null,
    accuracy: Number(entry?.accuracy ?? 0),
    totalPositions: Number(entry?.totalPositions ?? 0),
    correct: Number(entry?.correct ?? 0),
    byCategory: entry?.byCategory ?? {},
    byDifficulty: entry?.byDifficulty ?? {},
    datasetVersion: entry?.datasetVersion ?? null,
  };
}

function buildCategoryReport(latestEvaluation, evaluations) {
  const categories = new Set();

  for (const evaluation of evaluations) {
    for (const category of Object.keys(evaluation.byCategory ?? {})) {
      categories.add(category);
    }
  }

  return Object.fromEntries(
    [...categories].map((category) => [
      category,
      {
        accuracy: Number(
          latestEvaluation?.byCategory?.[category]?.accuracy ?? 0
        ),
        trend: buildTrend(
          evaluations.filter((evaluation) => evaluation.byCategory?.[category]),
          (evaluation) => evaluation.byCategory?.[category]?.accuracy ?? 0
        ),
      },
    ])
  );
}

function buildDifficultyReport(latestEvaluation, evaluations) {
  const difficulties = new Set();

  for (const evaluation of evaluations) {
    for (const difficulty of Object.keys(evaluation.byDifficulty ?? {})) {
      difficulties.add(difficulty);
    }
  }

  return Object.fromEntries(
    [...difficulties].map((difficulty) => [
      difficulty,
      {
        accuracy: Number(
          latestEvaluation?.byDifficulty?.[difficulty]?.accuracy ?? 0
        ),
        trend: buildTrend(
          evaluations.filter(
            (evaluation) => evaluation.byDifficulty?.[difficulty]
          ),
          (evaluation) => evaluation.byDifficulty?.[difficulty]?.accuracy ?? 0
        ),
      },
    ])
  );
}

async function persistProgressEvent(report, options = {}) {
  const payload = {
    type: 'chess-progress-report',
    overallAccuracy: report.overallAccuracy,
    accuracyTrend: report.accuracyTrend,
    byCategory: report.byCategory,
    byDifficulty: report.byDifficulty,
    weakestCategories: report.weakestCategories,
    totalTrainingSessions: report.totalTrainingSessions,
    totalEvaluations: report.totalEvaluations,
    lastEvaluation: report.lastEvaluation,
    generatedAt: report.generatedAt,
  };

  if (typeof options.persistEvent === 'function') {
    await options.persistEvent({
      kind: 'magnus-progress-report',
      personalityId: report.personalityId,
      changedFields: ['templateProgress'],
      payload,
    });
    return;
  }

  const ledger = options.ledger ?? new LearningLedger();

  if (!options.ledger) {
    await ledger.init();
  }

  await ledger.recordAtmanEvent({
    id: `magnus-progress-report-${Date.now()}`,
    kind: 'magnus-progress-report',
    personalityId: report.personalityId,
    templateId: 'magnus',
    createdAt: report.generatedAt,
    changedFields: ['templateProgress'],
    payload,
  });
}

export async function getProgressReport(personalityId, options = {}) {
  const ledger = options.ledger ?? new LearningLedger();

  if (!options.ledger) {
    await ledger.init();
  }

  const registryPersonality = await loadRegistryPersonality(
    personalityId,
    options.registryPath
  );
  const atmanEvents = Array.isArray(ledger.state?.atmanEvents)
    ? ledger.state.atmanEvents
    : [];
  const evaluationEvents = atmanEvents
    .filter(
      (event) =>
        normalizeText(event?.personalityId).toLowerCase() ===
          normalizeText(personalityId).toLowerCase() &&
        normalizeText(event?.kind).toLowerCase() === 'magnus-evaluation'
    )
    .map(normalizeEvaluationEvent);
  const replayEvaluations = (
    registryPersonality?.templateProgress?.replayMemory ?? []
  )
    .filter(
      (entry) => normalizeText(entry?.type).toLowerCase() === 'evaluation'
    )
    .map(normalizeReplayEvaluation);
  const evaluations = dedupeByKey(
    [...evaluationEvents, ...replayEvaluations].sort((left, right) =>
      String(left.createdAt ?? '').localeCompare(String(right.createdAt ?? ''))
    ),
    (entry) =>
      `${entry.createdAt}:${entry.totalPositions}:${entry.correct}:${entry.accuracy}`
  );
  const trainingEvents = atmanEvents.filter(
    (event) =>
      normalizeText(event?.personalityId).toLowerCase() ===
        normalizeText(personalityId).toLowerCase() &&
      normalizeText(event?.kind).toLowerCase() === 'magnus-chess-training'
  );
  const latestEvaluation = evaluations.at(-1) ?? null;
  const byCategory = buildCategoryReport(latestEvaluation, evaluations);
  const byDifficulty = buildDifficultyReport(latestEvaluation, evaluations);
  const report = {
    personalityId,
    overallAccuracy: Number(latestEvaluation?.accuracy ?? 0),
    accuracyTrend: buildTrend(evaluations, (entry) => entry.accuracy),
    byCategory,
    byDifficulty,
    weakestCategories: Object.entries(byCategory)
      .sort((left, right) => left[1].accuracy - right[1].accuracy)
      .slice(0, 3)
      .map(([category]) => category),
    totalTrainingSessions: trainingEvents.length,
    totalEvaluations: evaluations.length,
    lastEvaluation: latestEvaluation
      ? {
          createdAt: latestEvaluation.createdAt,
          accuracy: latestEvaluation.accuracy,
          correct: latestEvaluation.correct,
          totalPositions: latestEvaluation.totalPositions,
          datasetVersion: latestEvaluation.datasetVersion,
        }
      : null,
    generatedAt: new Date().toISOString(),
  };

  if (options.persist !== false) {
    await persistProgressEvent(report, { ...options, ledger });
  }

  return report;
}
