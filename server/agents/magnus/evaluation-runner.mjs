import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { queryOllamaWithMetadata } from './ollama-client.mjs';
import { analyzeMoveSequence, getBestMove } from './stockfish-bridge.mjs';
import { normalizeRitualName } from './training-curriculum.mjs';

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DATASET_PATH = path.join(MODULE_DIR, 'evaluation-dataset.json');
const REPO_ROOT = path.join(MODULE_DIR, '..', '..', '..');

function normalizeText(value) {
  return String(value ?? '').trim();
}

function extractJsonObject(text) {
  const normalized = normalizeText(text);

  if (!normalized) {
    return null;
  }

  const fencedMatch = normalized.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : normalized;
  const startIndex = candidate.indexOf('{');
  const endIndex = candidate.lastIndexOf('}');

  if (startIndex < 0 || endIndex <= startIndex) {
    return null;
  }

  try {
    return JSON.parse(candidate.slice(startIndex, endIndex + 1));
  } catch {
    return null;
  }
}

function extractCoordinateMove(text) {
  const normalized = normalizeText(text).toLowerCase();
  const match = normalized.match(/\b([a-h][1-8][a-h][1-8][qrbn]?)\b/);
  return match?.[1] ?? null;
}

function movesMatch(left, right) {
  return (
    normalizeText(left).toLowerCase() === normalizeText(right).toLowerCase()
  );
}

function computeAccuracy(correct, total) {
  return total > 0 ? Number(((correct / total) * 100).toFixed(2)) : 0;
}

function buildMockEvaluation(modelName, accuracy) {
  const normalizedAccuracy = Number(accuracy ?? 0);

  return {
    accuracy: Number(normalizedAccuracy.toFixed(2)),
    byCategory: {
      mock: {
        correct: normalizedAccuracy,
        total: 100,
        accuracy: Number(normalizedAccuracy.toFixed(2)),
      },
    },
    totalPositions: 100,
    correct: normalizedAccuracy,
    modelUsed: modelName,
  };
}

function resolveMockEvaluation(modelName, options = {}) {
  const rawAccuracy = options.mockAccuracies?.[modelName];
  const parsedAccuracy = Number(rawAccuracy);

  if (!Number.isFinite(parsedAccuracy)) {
    return null;
  }

  return buildMockEvaluation(modelName, parsedAccuracy);
}

function hashSeed(value) {
  return [...String(value ?? '')].reduce(
    (seed, char, index) => seed + char.charCodeAt(0) * (index + 17),
    0
  );
}

function createBucketStats(values, selector) {
  const buckets = {};

  for (const value of values) {
    const key = String(selector(value));
    const bucket = buckets[key] ?? { correct: 0, total: 0, accuracy: 0 };
    bucket.total += 1;
    bucket.correct += Number(value.score ?? 0);
    bucket.accuracy = computeAccuracy(bucket.correct, bucket.total);
    buckets[key] = bucket;
  }

  return buckets;
}

function parseEvaluationLimit(options = {}) {
  const rawTopic = normalizeText(options.topic).toLowerCase();
  const rawLimit =
    options.limit ?? rawTopic.match(/evaluation\s*[:#-]\s*(\d+)/)?.[1] ?? null;
  const parsed = Number(rawLimit ?? 0);

  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : null;
}

function shouldUseEngine(options = {}) {
  if (options.useEngine === true) {
    return true;
  }

  const rawTopic = normalizeText(options.topic).toLowerCase();
  return rawTopic.includes('engine-evaluation');
}

function selectEvaluationPositions(positions, limit, personalityId = 'magnus') {
  if (!limit || limit >= positions.length) {
    return positions.slice();
  }

  const grouped = new Map();

  for (const position of positions) {
    const category =
      normalizeText(position.category).toLowerCase() || 'general';
    const bucket = grouped.get(category) ?? [];
    bucket.push(position);
    grouped.set(category, bucket);
  }

  const categories = [...grouped.keys()];

  if (categories.length <= 1) {
    return positions.slice(0, limit);
  }

  const startIndex =
    hashSeed(`${personalityId}:${limit}:${positions.length}`) %
    categories.length;
  const orderedCategories = categories
    .slice(startIndex)
    .concat(categories.slice(0, startIndex));
  const selected = [];
  let round = 0;

  while (selected.length < limit) {
    let addedInRound = 0;

    for (const category of orderedCategories) {
      const bucket = grouped.get(category) ?? [];
      const candidate = bucket[round];

      if (!candidate) {
        continue;
      }

      selected.push(candidate);
      addedInRound += 1;

      if (selected.length >= limit) {
        break;
      }
    }

    if (addedInRound === 0) {
      break;
    }

    round += 1;
  }

  return selected;
}

function buildEvaluationPrompt(position) {
  return [
    'You are Carlos Magnusen under chess evaluation.',
    `Category: ${position.category}.`,
    `Position FEN: ${position.fen}.`,
    'Return strict JSON only with keys: studentMove, explanation, plan.',
    'studentMove must be in long algebraic coordinate form when possible, for example e2e4.',
    'Prefer the single best move for the position, not multiple candidates.',
  ].join(' ');
}

export async function loadEvaluationDataset(
  datasetPath = DEFAULT_DATASET_PATH
) {
  const resolvedDatasetPath = path.isAbsolute(datasetPath)
    ? datasetPath
    : path.join(REPO_ROOT, normalizeText(datasetPath));
  const raw = await readFile(resolvedDatasetPath, 'utf8');
  const parsed = JSON.parse(raw);

  return {
    version: parsed?.version ?? 'phase-5-2026-05-29',
    title: parsed?.title ?? 'Carlos Magnusen Evaluation Dataset',
    positions: Array.isArray(parsed?.positions) ? parsed.positions : [],
  };
}

export async function runEvaluation(personalityId, options = {}) {
  const dataset = await loadEvaluationDataset(options.datasetPath);
  const ritualName = normalizeRitualName(options.topic ?? 'evaluation');
  const limit = parseEvaluationLimit(options);
  const useEngine = shouldUseEngine(options);
  const selectedPositions = selectEvaluationPositions(
    dataset.positions,
    limit,
    personalityId
  );
  const positionResults = [];

  for (const position of selectedPositions) {
    const engineResult = useEngine
      ? await getBestMove(position.fen, options.engine ?? {})
      : null;
    const referenceMove = normalizeText(
      engineResult?.bestMove ?? position.bestMove
    );
    const queryOllama = options.queryOllama ?? queryOllamaWithMetadata;
    const ollamaResponse = await queryOllama(
      buildEvaluationPrompt(position),
      options.ollama ?? {}
    );
    const rawResponse = normalizeText(
      ollamaResponse?.text ?? ollamaResponse ?? ''
    );
    const parsed = extractJsonObject(rawResponse);
    const studentMove =
      normalizeText(parsed?.studentMove) || extractCoordinateMove(rawResponse);

    positionResults.push({
      id: position.id,
      category: position.category,
      difficulty: position.difficulty,
      fen: position.fen,
      bestMove: position.bestMove,
      referenceMove,
      comparisonSource: useEngine ? 'stockfish' : 'dataset',
      engineBestMove: engineResult?.bestMove ?? null,
      studentMove: studentMove || null,
      explanation: normalizeText(parsed?.explanation) || rawResponse,
      plan: normalizeText(parsed?.plan) || null,
      score: studentMove && movesMatch(studentMove, referenceMove) ? 1 : 0,
      modelType: 'ollama',
      modelUsed: normalizeText(ollamaResponse?.modelUsed) || null,
      rawResponse,
    });
  }

  const totalPositions = positionResults.length;
  const correct = positionResults.reduce(
    (sum, result) => sum + Number(result.score ?? 0),
    0
  );
  const accuracy = computeAccuracy(correct, totalPositions);
  const byCategory = createBucketStats(
    positionResults,
    (result) => result.category
  );
  const byDifficulty = createBucketStats(
    positionResults,
    (result) => result.difficulty
  );
  const engineComparison = useEngine
    ? {
        total: totalPositions,
        magnusMatchesEngine: correct,
        engineAccuracy: accuracy,
      }
    : null;
  const timestamp = new Date().toISOString();
  const replayEntry = {
    id: `magnus-evaluation-${Date.now()}`,
    type: 'evaluation',
    createdAt: timestamp,
    ritualName,
    datasetVersion: dataset.version,
    useEngine,
    totalPositions,
    correct,
    accuracy,
    byCategory,
    byDifficulty,
    engineComparison,
  };
  const categorySummary = Object.entries(byCategory)
    .map(([category, stats]) => `${category} ${stats.correct}/${stats.total}`)
    .join(', ');

  return {
    personalityId,
    ritualName,
    datasetVersion: dataset.version,
    timestamp,
    totalPositions,
    correct,
    accuracy,
    byCategory,
    byDifficulty,
    useEngine,
    engineComparison,
    positionResults,
    replayEntry,
    summary: `${ritualName}: ${correct}/${totalPositions} correct (${accuracy}%). ${categorySummary}${useEngine ? `; engine ${correct}/${totalPositions}` : ''}`,
  };
}

export async function compareModels(
  personalityId,
  modelA,
  modelB,
  options = {}
) {
  const normalizedModelA = normalizeText(modelA) || 'modelA';
  const normalizedModelB = normalizeText(modelB) || 'modelB';
  const evaluationA =
    resolveMockEvaluation(normalizedModelA, options) ??
    (await runEvaluation(personalityId, {
      ...options,
      ollama: {
        ...(options.ollama ?? {}),
        model: normalizedModelA,
        preferredModel: normalizedModelA,
      },
    }));
  const evaluationB =
    resolveMockEvaluation(normalizedModelB, options) ??
    (await runEvaluation(personalityId, {
      ...options,
      ollama: {
        ...(options.ollama ?? {}),
        model: normalizedModelB,
        preferredModel: normalizedModelB,
      },
    }));
  const categories = [
    ...new Set([
      ...Object.keys(evaluationA.byCategory ?? {}),
      ...Object.keys(evaluationB.byCategory ?? {}),
    ]),
  ];
  const byCategoryImprovement = Object.fromEntries(
    categories.map((category) => {
      const left = Number(evaluationA.byCategory?.[category]?.accuracy ?? 0);
      const right = Number(evaluationB.byCategory?.[category]?.accuracy ?? 0);
      return [category, Number((right - left).toFixed(2))];
    })
  );
  const overallImprovement = Number(
    (
      Number(evaluationB.accuracy ?? 0) - Number(evaluationA.accuracy ?? 0)
    ).toFixed(2)
  );
  const upgradeThreshold = Number(options.upgradeThreshold ?? 5) || 5;
  const shouldUpgrade =
    evaluationB.accuracy > evaluationA.accuracy &&
    overallImprovement >= upgradeThreshold;

  return {
    modelA: {
      name: normalizedModelA,
      accuracy: evaluationA.accuracy,
      byCategory: evaluationA.byCategory,
    },
    modelB: {
      name: normalizedModelB,
      accuracy: evaluationB.accuracy,
      byCategory: evaluationB.byCategory,
    },
    winner:
      evaluationA.accuracy === evaluationB.accuracy
        ? 'tie'
        : evaluationA.accuracy > evaluationB.accuracy
          ? 'modelA'
          : 'modelB',
    improvement: {
      overall: overallImprovement,
      byCategory: byCategoryImprovement,
    },
    upgradeThreshold,
    shouldUpgrade,
    recommendedModel: shouldUpgrade ? normalizedModelB : null,
  };
}

export async function runSelfPlayComparison(options = {}) {
  const moves = Array.isArray(options.moves)
    ? options.moves.map((entry) => normalizeText(entry)).filter(Boolean)
    : [];
  const white = await analyzeMoveSequence({
    moves,
    magnusColor: 'white',
  });
  const black = await analyzeMoveSequence({
    moves,
    magnusColor: 'black',
  });

  return {
    totalPlies: moves.length,
    whiteEngineAccuracy: white.accuracy,
    blackEngineAccuracy: black.accuracy,
    white,
    black,
  };
}
