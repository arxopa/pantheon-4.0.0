import { runDomainTrainingSession } from '../game-solver/domain-session-helper.mjs';

import { selectShogiExercise } from './training-curriculum.mjs';

function normalizeAnswer(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase();
}

function extractAnswer(parsed, rawResponse) {
  return (
    parsed?.answer ??
    parsed?.studentMove ??
    rawResponse.match(/\b[1-9][a-i][1-9][a-i]\b/i)?.[0] ??
    ''
  );
}

function buildPrompt(selection) {
  return [
    'You are a Shogi training assistant.',
    `Stage: ${selection.stage.title}.`,
    `Position: ${selection.exercise.position}.`,
    `Objective: ${selection.exercise.plan}.`,
    'Return strict JSON only with keys: answer, explanation.',
    'Use move format like 7g7f.',
  ].join(' ');
}

export function runShogiTrainingSession(options = {}) {
  return runDomainTrainingSession({
    ...options,
    domain: 'shogi',
    ritualName: 'shogi-drill',
    selectExercise: selectShogiExercise,
    buildPrompt,
    extractAnswer,
    normalizeAnswer,
  });
}
