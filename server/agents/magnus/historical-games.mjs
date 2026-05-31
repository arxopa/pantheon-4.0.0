import { getFenAfterMoves } from './stockfish-bridge.mjs';

const historicalGames = [
  {
    id: 'morphy-opera',
    title: 'Opera Game',
    white: 'Paul Morphy',
    black: 'Duke Karl / Count Isouard',
    year: 1858,
    keyMoments: [
      {
        id: 'morphy-opera-01',
        movesBefore: [
          'e2e4',
          'e7e5',
          'g1f3',
          'd7d6',
          'd2d4',
          'c8g4',
          'd4e5',
          'g4f3',
          'd1f3',
          'd6e5',
          'f1c4',
          'g8f6',
        ],
        correctMove: 'f3b3',
        annotation: 'Morphy prioritizes rapid development and pressure on f7.',
      },
    ],
  },
  {
    id: 'capablanca-consultation',
    title: 'Capablanca Endgame Technique',
    white: 'Jose Raul Capablanca',
    black: 'Consultation',
    year: 1913,
    keyMoments: [
      {
        id: 'capablanca-01',
        movesBefore: [
          'd2d4',
          'd7d5',
          'c2c4',
          'e7e6',
          'b1c3',
          'g8f6',
          'c1g5',
          'f8e7',
        ],
        correctMove: 'e2e3',
        annotation:
          'Capablanca completes development before tactical operations.',
      },
    ],
  },
  {
    id: 'alekhine-bradley',
    title: 'Alekhine Attack',
    white: 'Alexander Alekhine',
    black: 'Bradley',
    year: 1923,
    keyMoments: [
      {
        id: 'alekhine-01',
        movesBefore: [
          'e2e4',
          'e7e5',
          'g1f3',
          'b8c6',
          'f1c4',
          'f8c5',
          'c2c3',
          'g8f6',
        ],
        correctMove: 'd2d4',
        annotation:
          'Alekhine strikes in the center while Black is not fully coordinated.',
      },
    ],
  },
  {
    id: 'fischer-byrne',
    title: 'The Game of the Century',
    white: 'Donald Byrne',
    black: 'Bobby Fischer',
    year: 1956,
    keyMoments: [
      {
        id: 'fischer-01',
        movesBefore: [
          'g1f3',
          'g8f6',
          'c2c4',
          'g7g6',
          'b1c3',
          'f8g7',
          'd2d4',
          'e8g8',
        ],
        correctMove: 'c1f4',
        annotation:
          'White chooses natural development, but the game soon turns tactical.',
      },
    ],
  },
  {
    id: 'kasparov-topalov',
    title: 'Kasparov vs Topalov',
    white: 'Garry Kasparov',
    black: 'Veselin Topalov',
    year: 1999,
    keyMoments: [
      {
        id: 'kasparov-01',
        movesBefore: [
          'e2e4',
          'd7d6',
          'd2d4',
          'g8f6',
          'b1c3',
          'g7g6',
          'c1e3',
          'f8g7',
        ],
        correctMove: 'd1d2',
        annotation: 'Kasparov coordinates a long-castle attacking setup.',
      },
    ],
  },
  {
    id: 'carlsen-anand',
    title: 'Carlsen Endgame Grind',
    white: 'Magnus Carlsen',
    black: 'Viswanathan Anand',
    year: 2014,
    keyMoments: [
      {
        id: 'carlsen-01',
        movesBefore: [
          'd2d4',
          'g8f6',
          'c2c4',
          'e7e6',
          'g1f3',
          'd7d5',
          'b1c3',
          'f8e7',
        ],
        correctMove: 'c1g5',
        annotation:
          'Carlsen chooses a flexible developing move that preserves endgame pressure.',
      },
    ],
  },
];

function hashSeed(value) {
  return [...String(value ?? '')].reduce(
    (seed, char, index) => seed + char.charCodeAt(0) * (index + 19),
    0
  );
}

export function listHistoricalGames() {
  return historicalGames.map((entry) => ({
    id: entry.id,
    title: entry.title,
    white: entry.white,
    black: entry.black,
    year: entry.year,
    keyMomentCount: entry.keyMoments.length,
  }));
}

export async function selectHistoricalMoment(personalityId = 'magnus') {
  const gameIndex = hashSeed(`${personalityId}:games`) % historicalGames.length;
  const game = historicalGames[gameIndex];
  const momentIndex =
    hashSeed(`${personalityId}:${game.id}`) % game.keyMoments.length;
  const moment = game.keyMoments[momentIndex];
  const position = await getFenAfterMoves({
    moves: moment.movesBefore,
  });

  return {
    ...game,
    selectedMoment: {
      ...moment,
      fen: position.fen,
    },
  };
}

export function buildClassicGamePrompt(game, moment) {
  return [
    'You are Carlos Magnusen studying a classic chess game.',
    `Game: ${game.white} vs ${game.black}, ${game.year}.`,
    `Position FEN: ${moment.fen}.`,
    `Historical move: ${moment.correctMove}.`,
    'Return strict JSON only with keys: studentMove, explanation, plan.',
    'studentMove must be in long algebraic coordinate form when possible, for example e2e4.',
    `Explain why the historical move matters: ${moment.annotation}`,
  ].join(' ');
}
