import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { exportTrainingDataset } from '../../training/dataset-export.mjs';

import { listLichessFixtures, resolveLichessGame } from './lichess-bridge.mjs';
import { getFenAfterMoves } from './stockfish-bridge.mjs';

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(MODULE_DIR, '..', '..', '..');
const DATA_ROOT = path.join(REPO_ROOT, 'data');
const RAW_ROOT = path.join(DATA_ROOT, 'raw', 'magnus-pgn');
const CURATED_ROOT = path.join(DATA_ROOT, 'curated', 'magnus');
const DATASET_ROOT = path.join(DATA_ROOT, 'datasets', 'magnus');
const EXPORT_ROOT = path.join(DATA_ROOT, 'exports', 'magnus');
const DEFAULT_FIXTURE_IDS = ['opera-miniature', 'caro-structure'];

const FIXTURE_PGNS = {
  'fixture-opera-miniature': [
    '[Event "Fixture Opera Miniature"]',
    '[Site "lichess.org"]',
    '[White "Carlos Magnusen"]',
    '[Black "fixture-duke"]',
    '[Result "1-0"]',
    '',
    '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0',
  ].join('\n'),
  'fixture-caro-structure': [
    '[Event "Fixture Caro Structure"]',
    '[Site "lichess.org"]',
    '[White "fixture-club-player"]',
    '[Black "Carlos Magnusen"]',
    '[Result "0-1"]',
    '',
    '1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Bf5 5. Ng3 Bg6 6. Nf3 Nd7 7. h4 h6 8. h5 Bh7 9. Bd3 Bxd3 10. Qxd3 e6 11. Bd2 Nf6 12. O-O-O Be7 0-1',
  ].join('\n'),
};

function normalizeText(value) {
  return String(value ?? '').trim();
}

function formatStamp(date = new Date()) {
  return date.toISOString().replace(/[.:]/g, '-');
}

function toRepoRelative(filePath) {
  return path.relative(REPO_ROOT, filePath).split(path.sep).join('/');
}

function clampLimit(value, fallback, min, max) {
  const parsed = Number(value ?? fallback);

  if (!Number.isFinite(parsed)) {
    return fallback;
  }

  return Math.max(min, Math.min(max, Math.floor(parsed)));
}

function resolveFixtureIds(details = {}) {
  const explicitFixtureIds = Array.isArray(details.fixtureIds)
    ? details.fixtureIds.map((entry) => normalizeText(entry)).filter(Boolean)
    : [];
  const explicitFixtureId = normalizeText(details.fixtureId);

  if (explicitFixtureIds.length > 0) {
    return explicitFixtureIds;
  }

  if (explicitFixtureId) {
    return [explicitFixtureId];
  }

  return DEFAULT_FIXTURE_IDS.slice();
}

function ensureMoveList(game, label) {
  const moves = Array.isArray(game?.moves)
    ? game.moves.map((entry) => normalizeText(entry)).filter(Boolean)
    : [];

  if (moves.length === 0) {
    throw new Error(`${label} does not contain a usable move list.`);
  }

  return moves;
}

function normalizeResult(result) {
  const normalized = normalizeText(result);
  return normalized || '*';
}

function determineCategory(plyIndex, totalPlies) {
  if (plyIndex < 12) {
    return 'opening';
  }

  if (plyIndex >= Math.max(20, totalPlies - 12)) {
    return 'endgame';
  }

  return 'middlegame';
}

function determineDifficulty(plyIndex, totalPlies) {
  const category = determineCategory(plyIndex, totalPlies);

  if (category === 'opening') {
    return 1;
  }

  if (category === 'middlegame') {
    return 2;
  }

  return 3;
}

function selectPlyIndexes(totalPlies, limit) {
  if (totalPlies <= limit) {
    return Array.from({ length: totalPlies }, (_, index) => index);
  }

  const selected = new Set();

  for (let index = 0; index < limit; index += 1) {
    const position = Math.round((index * (totalPlies - 1)) / (limit - 1));
    selected.add(position);
  }

  return [...selected].sort((left, right) => left - right);
}

function resolveRawPgn(game = {}) {
  return (
    normalizeText(game.pgn) || FIXTURE_PGNS[normalizeText(game.gameId)] || null
  );
}

async function resolveTrainingGames(details = {}) {
  const manualGames = Array.isArray(details.games)
    ? details.games.filter((entry) => entry && typeof entry === 'object')
    : details.game && typeof details.game === 'object'
      ? [details.game]
      : [];
  const maxGames = clampLimit(
    details.maxGames,
    manualGames.length > 0 ? manualGames.length : 2,
    1,
    8
  );

  if (manualGames.length > 0) {
    return manualGames.slice(0, maxGames).map((game, index) => ({
      gameId: normalizeText(game.gameId) || `manual-training-game-${index + 1}`,
      source: normalizeText(game.source) || 'manual',
      site: normalizeText(game.site) || 'manual',
      status: normalizeText(game.status) || 'complete',
      magnusColor:
        normalizeText(game.magnusColor).toLowerCase() === 'black'
          ? 'black'
          : 'white',
      opponent: normalizeText(game.opponent) || 'unknown',
      event: normalizeText(game.event) || 'Manual Training Game',
      opening: normalizeText(game.opening) || 'Unknown Opening',
      result: normalizeResult(game.result),
      initialFen: normalizeText(game.initialFen) || null,
      moves: ensureMoveList(game, `Manual training game ${index + 1}`),
      pgn: normalizeText(game.pgn) || null,
    }));
  }

  const availableFixtures = new Set(
    listLichessFixtures().map((entry) => normalizeText(entry.gameId))
  );
  const fixtureIds = resolveFixtureIds(details)
    .map((entry) => normalizeText(entry).replace(/^fixture-/, ''))
    .filter(Boolean)
    .slice(0, maxGames);
  const games = [];

  for (const fixtureId of fixtureIds) {
    const resolved = await resolveLichessGame({ fixtureId });
    const gameId = normalizeText(resolved.gameId);

    if (!availableFixtures.has(gameId)) {
      throw new Error(`Unknown Magnus training fixture: ${fixtureId}`);
    }

    games.push({
      ...resolved,
      moves: ensureMoveList(resolved, `Fixture ${fixtureId}`),
      pgn: resolveRawPgn(resolved),
    });
  }

  return games;
}

async function buildTrainingRecords(personalityId, game, options = {}) {
  const maxPositionsPerGame = clampLimit(options.maxPositionsPerGame, 8, 2, 16);
  const moves = ensureMoveList(game, game.gameId || 'training game');
  const selectedPlyIndexes = selectPlyIndexes(
    moves.length,
    maxPositionsPerGame
  );
  const records = [];

  for (const plyIndex of selectedPlyIndexes) {
    const currentPosition = await getFenAfterMoves(
      {
        initialFen: game.initialFen,
        moves: moves.slice(0, plyIndex),
      },
      options.engine
    );

    records.push({
      id: `${normalizeText(game.gameId)}-ply-${plyIndex + 1}`,
      personalityId,
      sourceGameId: normalizeText(game.gameId),
      source: normalizeText(game.source) || 'manual',
      site: normalizeText(game.site) || null,
      event: normalizeText(game.event) || null,
      opponent: normalizeText(game.opponent) || null,
      magnusColor: normalizeText(game.magnusColor) || 'white',
      opening: normalizeText(game.opening) || 'Unknown Opening',
      result: normalizeResult(game.result),
      totalMoves: moves.length,
      ply: plyIndex + 1,
      category: determineCategory(plyIndex, moves.length),
      difficulty: determineDifficulty(plyIndex, moves.length),
      fen: currentPosition.fen,
      move: moves[plyIndex],
      history: moves.slice(0, plyIndex),
    });
  }

  return records;
}

function buildEvaluationDataset(records = [], datasetVersion) {
  return {
    version: datasetVersion,
    title: `Magnus Pipeline Evaluation Dataset ${datasetVersion}`,
    positions: records.map((record) => ({
      id: record.id,
      category: record.category,
      difficulty: record.difficulty,
      fen: record.fen,
      bestMove: record.move,
    })),
  };
}

async function writeJsonFile(filePath, payload) {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
}

async function readJsonlRecords(filePath) {
  const raw = await readFile(filePath, 'utf8');

  return raw
    .split(/\r?\n/)
    .map((line) => normalizeText(line))
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

export async function downloadMagnusTrainingData(personalityId, details = {}) {
  const createdAt = new Date().toISOString();
  const datasetVersion =
    normalizeText(details.datasetVersion) || `magnus-pgn-${formatStamp()}`;
  const games = await resolveTrainingGames(details);
  const rawGames = games.map((game) => ({
    gameId: normalizeText(game.gameId),
    source: normalizeText(game.source) || 'manual',
    site: normalizeText(game.site) || null,
    event: normalizeText(game.event) || null,
    opponent: normalizeText(game.opponent) || null,
    magnusColor: normalizeText(game.magnusColor) || 'white',
    opening: normalizeText(game.opening) || null,
    result: normalizeResult(game.result),
    initialFen: normalizeText(game.initialFen) || null,
    moves: ensureMoveList(game, game.gameId),
    pgn: resolveRawPgn(game),
  }));
  const trainingRecords = [];

  for (const game of rawGames) {
    const records = await buildTrainingRecords(personalityId, game, details);
    trainingRecords.push(...records);
  }

  if (trainingRecords.length === 0) {
    throw new Error(
      'Magnus data pipeline did not produce any training records.'
    );
  }

  const evaluationDataset = buildEvaluationDataset(
    trainingRecords.slice(
      0,
      clampLimit(details.maxEvaluationPositions, 12, 4, 24)
    ),
    datasetVersion
  );
  const rawFilePath = await exportTrainingDataset(rawGames, {
    baseDir: RAW_ROOT,
    personalityId,
    datasetVersion,
  });
  const curatedFilePath = await exportTrainingDataset(trainingRecords, {
    baseDir: CURATED_ROOT,
    personalityId,
    datasetVersion,
  });
  const datasetFilePath = await exportTrainingDataset(trainingRecords, {
    baseDir: DATASET_ROOT,
    personalityId,
    datasetVersion,
  });
  const evaluationDatasetFilePath = path.join(
    DATASET_ROOT,
    personalityId,
    `${datasetVersion}-evaluation.json`
  );
  await writeJsonFile(evaluationDatasetFilePath, evaluationDataset);

  return {
    datasetVersion,
    createdAt,
    sourceGames: rawGames.length,
    pgnGames: rawGames.filter((game) => normalizeText(game.pgn)).length,
    trainingExamples: trainingRecords.length,
    evaluationPositions: evaluationDataset.positions.length,
    openings: [...new Set(trainingRecords.map((record) => record.opening))],
    categories: [...new Set(trainingRecords.map((record) => record.category))],
    paths: {
      rawFilePath: toRepoRelative(rawFilePath),
      curatedFilePath: toRepoRelative(curatedFilePath),
      datasetFilePath: toRepoRelative(datasetFilePath),
      evaluationDatasetPath: toRepoRelative(evaluationDatasetFilePath),
    },
  };
}

export async function exportMagnusDatasetForCloud(personalityId, details = {}) {
  const datasetVersion = normalizeText(details.datasetVersion);
  const datasetFilePath = normalizeText(details.datasetFilePath);
  const evaluationDatasetPath = normalizeText(details.evaluationDatasetPath);

  if (!datasetVersion || !datasetFilePath || !evaluationDatasetPath) {
    throw new Error(
      'datasetVersion, datasetFilePath, and evaluationDatasetPath are required for cloud export.'
    );
  }

  const absoluteDatasetFilePath = path.isAbsolute(datasetFilePath)
    ? datasetFilePath
    : path.join(REPO_ROOT, datasetFilePath);
  const absoluteEvaluationDatasetPath = path.isAbsolute(evaluationDatasetPath)
    ? evaluationDatasetPath
    : path.join(REPO_ROOT, evaluationDatasetPath);
  const trainingRecords = await readJsonlRecords(absoluteDatasetFilePath);
  const cloudDatasetFilePath = await exportTrainingDataset(trainingRecords, {
    baseDir: EXPORT_ROOT,
    personalityId,
    datasetVersion,
  });
  const manifestFilePath = path.join(
    EXPORT_ROOT,
    personalityId,
    `${datasetVersion}-manifest.json`
  );
  const exportedAt = new Date().toISOString();
  const manifest = {
    format: 'fen-uci-supervised-v1',
    personalityId,
    datasetVersion,
    exportedAt,
    trainingExamples: trainingRecords.length,
    fields: ['fen', 'move', 'category', 'difficulty', 'opening'],
    files: {
      datasetFilePath: toRepoRelative(cloudDatasetFilePath),
      evaluationDatasetPath: toRepoRelative(absoluteEvaluationDatasetPath),
    },
  };
  await writeJsonFile(manifestFilePath, manifest);

  return {
    datasetVersion,
    exportedAt,
    trainingExamples: trainingRecords.length,
    files: {
      datasetFilePath: toRepoRelative(cloudDatasetFilePath),
      evaluationDatasetPath: manifest.files.evaluationDatasetPath,
      manifestFilePath: toRepoRelative(manifestFilePath),
    },
    format: manifest.format,
  };
}
