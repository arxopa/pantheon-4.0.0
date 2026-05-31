import { evaluatePosition } from './stockfish-bridge.mjs';

const knownEndgames = [
  {
    id: 'kqk-01',
    fen: '6k1/8/8/8/8/8/6K1/6Q1 w - - 0 1',
    verdict: 'white wins',
    bestMove: 'g1g8',
    source: 'static-table',
  },
  {
    id: 'krk-01',
    fen: '6k1/8/8/8/8/8/6K1/6R1 w - - 0 1',
    verdict: 'white wins',
    bestMove: 'g1g8',
    source: 'static-table',
  },
  {
    id: 'kpk-01',
    fen: '8/8/8/3k4/3P4/8/4K3/8 w - - 0 1',
    verdict: 'draw',
    bestMove: 'e2e3',
    source: 'static-table',
  },
  {
    id: 'kpk-02',
    fen: '8/8/4k3/8/4P3/8/4K3/8 w - - 0 1',
    verdict: 'white wins',
    bestMove: 'e2e3',
    source: 'static-table',
  },
  {
    id: 'kbbk-01',
    fen: '6k1/8/8/8/8/8/5BK1/6B1 w - - 0 1',
    verdict: 'white wins',
    bestMove: 'g1h2',
    source: 'static-table',
  },
  {
    id: 'kbnk-01',
    fen: '6k1/8/8/8/8/8/5BK1/6N1 w - - 0 1',
    verdict: 'white wins',
    bestMove: 'g1h3',
    source: 'static-table',
  },
  {
    id: 'rook-pawn-draw',
    fen: '8/8/8/1k6/7P/8/4K3/8 w - - 0 1',
    verdict: 'draw',
    bestMove: 'e2e3',
    source: 'static-table',
  },
  {
    id: 'opposition-01',
    fen: '8/8/8/2k5/2P5/8/3K4/8 w - - 0 1',
    verdict: 'draw',
    bestMove: 'd2d3',
    source: 'static-table',
  },
  {
    id: 'passed-pawn-01',
    fen: '8/8/8/8/4k3/4P3/4K3/8 w - - 0 1',
    verdict: 'draw',
    bestMove: 'e2d3',
    source: 'static-table',
  },
  {
    id: 'rook-check-01',
    fen: '6k1/8/8/8/8/8/5K2/5R2 w - - 0 1',
    verdict: 'white wins',
    bestMove: 'f1f8',
    source: 'static-table',
  },
];

function countPieces(fen) {
  const board = String(fen ?? '').split(' ')[0] ?? '';
  return [...board].filter((char) => /[pnbrqkPNBRQK]/.test(char)).length;
}

export function listKnownEndgames() {
  return knownEndgames.map((entry) => ({ ...entry }));
}

export async function evaluateEndgame(fen, options = {}) {
  const normalizedFen = String(fen ?? '').trim();
  const staticEntry = knownEndgames.find(
    (entry) => entry.fen === normalizedFen
  );

  if (staticEntry) {
    return {
      ...staticEntry,
      precise: true,
      pieceCount: countPieces(normalizedFen),
    };
  }

  const pieceCount = countPieces(normalizedFen);

  if (pieceCount > 5) {
    return {
      fen: normalizedFen,
      pieceCount,
      verdict: 'unresolved',
      bestMove: null,
      source: 'limited',
      precise: false,
    };
  }

  const evaluation = await evaluatePosition(normalizedFen, {
    ...options,
    depth: Math.max(20, Number(options.depth ?? 20)),
  });

  return {
    fen: normalizedFen,
    pieceCount,
    verdict: evaluation.verdict,
    bestMove: evaluation.bestMove,
    scoreType: evaluation.scoreType,
    scoreValue: evaluation.scoreValue,
    source: 'stockfish-depth-20',
    precise: true,
  };
}
