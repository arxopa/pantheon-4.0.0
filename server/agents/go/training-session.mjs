import { runDomainTrainingSession } from '../game-solver/domain-session-helper.mjs';

import { selectGoExercise } from './training-curriculum.mjs';

function normalizeAnswer(value) {
  return String(value ?? '')
    .trim()
    .toUpperCase();
}

function extractAnswer(parsed, rawResponse) {
  return (
    parsed?.answer ??
    parsed?.studentMove ??
    rawResponse.match(/\b[A-I][1-9]\b/)?.[0] ??
    ''
  );
}

function buildPrompt(selection) {
  return [
    'You are a Go training assistant for 9x9 problems.',
    `Stage: ${selection.stage.title}.`,
    `Position: ${selection.exercise.position}.`,
    `Objective: ${selection.exercise.plan}.`,
    'Return strict JSON only with keys: answer, explanation.',
    'Use board coordinates like D4 or H2.',
  ].join(' ');
}

export function runGoTrainingSession(options = {}) {
  return runDomainTrainingSession({
    ...options,
    domain: 'go',
    ritualName: 'go-drill',
    selectExercise: selectGoExercise,
    buildPrompt,
    extractAnswer,
    normalizeAnswer,
  });
}
