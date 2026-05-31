import { runDomainTrainingSession } from '../game-solver/domain-session-helper.mjs';

import { selectSudokuExercise } from './training-curriculum.mjs';

function normalizeAnswer(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');
}

function extractAnswer(parsed, rawResponse) {
  return (
    parsed?.answer ??
    parsed?.studentMove ??
    rawResponse.match(/r\d+c\d+=\d/i)?.[0] ??
    ''
  );
}

function buildPrompt(selection) {
  return [
    'You are a Sudoku training assistant.',
    `Stage: ${selection.stage.title}.`,
    `Grid: ${selection.exercise.position}.`,
    `Objective: ${selection.exercise.plan}.`,
    'Return strict JSON only with keys: answer, explanation.',
    'Use answer format rNcM=D, for example r1c3=4.',
  ].join(' ');
}

export function runSudokuTrainingSession(options = {}) {
  return runDomainTrainingSession({
    ...options,
    domain: 'sudoku',
    ritualName: 'sudoku-drill',
    selectExercise: selectSudokuExercise,
    buildPrompt,
    extractAnswer,
    normalizeAnswer,
  });
}
