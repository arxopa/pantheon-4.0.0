const openingBook = [
  {
    id: 'ruy-lopez-main',
    eco: 'C60',
    name: 'Ruy Lopez',
    uciMoves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5'],
    fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
    evaluation: '+=',
  },
  {
    id: 'italian-game',
    eco: 'C50',
    name: 'Italian Game',
    uciMoves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4'],
    fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
    evaluation: '+=',
  },
  {
    id: 'sicilian-najdorf',
    eco: 'B90',
    name: 'Sicilian Najdorf',
    uciMoves: [
      'e2e4',
      'c7c5',
      'g1f3',
      'd7d6',
      'd2d4',
      'c5d4',
      'f3d4',
      'g8f6',
      'b1c3',
      'a7a6',
    ],
    fen: 'rnbqkb1r/pp2pppp/3p1n2/8/3NP3/2N5/PPP2PPP/R1BQKB1R b KQkq - 2 5',
    evaluation: '=+',
  },
  {
    id: 'sicilian-dragon',
    eco: 'B70',
    name: 'Sicilian Dragon',
    uciMoves: [
      'e2e4',
      'c7c5',
      'g1f3',
      'd7d6',
      'd2d4',
      'c5d4',
      'f3d4',
      'g8f6',
      'b1c3',
      'g7g6',
    ],
    fen: 'rnbqkb1r/pp2pppp/3p1n2/8/3NP3/2N5/PPP2PPP/R1BQKB1R b KQkq - 2 5',
    evaluation: '=+',
  },
  {
    id: 'french-defense',
    eco: 'C00',
    name: 'French Defense',
    uciMoves: ['e2e4', 'e7e6', 'd2d4', 'd7d5'],
    fen: 'rnbqkbnr/pppp1ppp/4p3/8/3PP3/8/PPP2PPP/RNBQKBNR b KQkq - 0 2',
    evaluation: '=/+',
  },
  {
    id: 'caro-kann',
    eco: 'B12',
    name: 'Caro-Kann Defense',
    uciMoves: ['e2e4', 'c7c6', 'd2d4', 'd7d5'],
    fen: 'rnbqkbnr/pp1ppppp/2p5/8/3PP3/8/PPP2PPP/RNBQKBNR b KQkq - 0 2',
    evaluation: '=/+',
  },
  {
    id: 'queens-gambit',
    eco: 'D06',
    name: "Queen's Gambit",
    uciMoves: ['d2d4', 'd7d5', 'c2c4'],
    fen: 'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w KQkq - 0 2',
    evaluation: '+=',
  },
  {
    id: 'slav-defense',
    eco: 'D10',
    name: 'Slav Defense',
    uciMoves: ['d2d4', 'd7d5', 'c2c4', 'c7c6'],
    fen: 'rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b KQkq - 0 2',
    evaluation: '=+',
  },
  {
    id: 'nimzo-indian',
    eco: 'E20',
    name: 'Nimzo-Indian Defense',
    uciMoves: ['d2d4', 'g8f6', 'c2c4', 'e7e6', 'b1c3', 'f8b4'],
    fen: 'rnbqkb1r/pppp1ppp/4pn2/8/2PP4/2N5/PP2PPPP/R1BQKBNR b KQkq - 1 3',
    evaluation: '=+',
  },
  {
    id: 'kings-indian',
    eco: 'E60',
    name: "King's Indian Defense",
    uciMoves: ['d2d4', 'g8f6', 'c2c4', 'g7g6', 'b1c3', 'f8g7'],
    fen: 'rnbqkb1r/pppppp1p/5np1/8/2PP4/2N5/PP2PPPP/R1BQKBNR b KQkq - 1 3',
    evaluation: '=+',
  },
  {
    id: 'english-opening',
    eco: 'A10',
    name: 'English Opening',
    uciMoves: ['c2c4', 'e7e5'],
    fen: 'rnbqkbnr/pppppppp/8/8/2P5/8/PP1PPPPP/RNBQKBNR b KQkq - 0 1',
    evaluation: '+=',
  },
  {
    id: 'london-system',
    eco: 'D02',
    name: 'London System',
    uciMoves: ['d2d4', 'd7d5', 'g1f3', 'g8f6', 'c1f4'],
    fen: 'rnbqkb1r/ppp1pppp/5n2/3p4/3P4/5N2/PPP1PPPP/RNBQKB1R w KQkq - 2 3',
    evaluation: '+=',
  },
];

function hashSeed(value) {
  return [...String(value ?? '')].reduce(
    (seed, char, index) => seed + char.charCodeAt(0) * (index + 13),
    0
  );
}

function resolveOpeningBook() {
  return openingBook.map((entry) => ({
    ...entry,
    setupMoves: entry.uciMoves.slice(0, -1),
    recommendedMove: entry.uciMoves.at(-1),
  }));
}

export async function getOpeningLine(fen) {
  const resolvedBook = resolveOpeningBook();
  return (
    resolvedBook.find((entry) => entry.fen === String(fen ?? '').trim()) ?? null
  );
}

export async function selectOpeningPracticeLine(personalityId = 'magnus') {
  const resolvedBook = resolveOpeningBook();
  const index =
    hashSeed(`${personalityId}:${resolvedBook.length}`) % resolvedBook.length;
  return resolvedBook[index];
}

export function listOpeningBookEntries() {
  return openingBook.map((entry) => ({
    id: entry.id,
    eco: entry.eco,
    name: entry.name,
    evaluation: entry.evaluation,
    uciMoves: [...entry.uciMoves],
  }));
}

export function buildOpeningPracticePrompt(entry) {
  return [
    'You are Carlos Magnusen studying opening theory.',
    `Opening: ${entry.name} (${entry.eco}).`,
    `Position FEN: ${entry.fen}.`,
    `Expected continuation: ${entry.recommendedMove}.`,
    'Return strict JSON only with keys: studentMove, explanation, plan.',
    'studentMove must be in long algebraic coordinate form when possible, for example e2e4.',
    'Explain why the theoretical continuation matters in this opening.',
  ].join(' ');
}
