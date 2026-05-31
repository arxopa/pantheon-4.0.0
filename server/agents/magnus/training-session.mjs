import { queryOllamaWithMetadata } from './ollama-client.mjs';
import {
  normalizeRitualName,
  selectCurriculumExercise,
} from './training-curriculum.mjs';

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

function buildTrainingPrompt(ritualName, stage, exercise) {
  return [
    'You are Carlos Magnusen, a chess student. Analyze this position and suggest the best move. Explain your reasoning.',
    `Ritual: ${ritualName}.`,
    `Curriculum stage: ${stage.title}.`,
    `Position FEN: ${exercise.fen}.`,
    `Training objective: ${exercise.plan}.`,
    'Return strict JSON only with keys: studentMove, explanation, plan.',
    'studentMove must be in long algebraic coordinate form when possible, for example e2e4.',
  ].join(' ');
}

export async function runMagnusTrainingSession(options = {}) {
  const personality = options.personality ?? {};
  const ritualName = normalizeRitualName(
    options.topic,
    personality?.templateProgress?.lastRitual ?? 'daily-tactics'
  );
  const selection = selectCurriculumExercise({
    personalityId: personality.id ?? 'magnus',
    ritualName,
    topic: options.topic,
    stageId: options.stageId,
    exerciseId: options.exerciseId,
    templateProgress: personality.templateProgress ?? {},
    replayMemory: personality.templateProgress?.replayMemory ?? [],
  });
  const prompt = buildTrainingPrompt(
    selection.ritualName,
    selection.stage,
    selection.exercise
  );
  const ollamaResponse = await queryOllamaWithMetadata(
    prompt,
    options.ollama ?? {}
  );
  const rawResponse = normalizeText(
    ollamaResponse?.text ?? ollamaResponse ?? ''
  );
  const parsed = extractJsonObject(rawResponse);
  const studentMove =
    normalizeText(parsed?.studentMove) || extractCoordinateMove(rawResponse);
  const explanation =
    normalizeText(parsed?.explanation) ||
    rawResponse ||
    selection.exercise.explanation;
  const plan = normalizeText(parsed?.plan) || selection.exercise.plan;
  const score = studentMove
    ? movesMatch(studentMove, selection.exercise.correctMove)
      ? 1
      : 0
    : 0;
  const timestamp = new Date().toISOString();
  const replayEntry = {
    id: `magnus-replay-${Date.now()}`,
    createdAt: timestamp,
    ritualName: selection.ritualName,
    stageId: selection.stage.id,
    stageTitle: selection.stage.title,
    exerciseId: selection.exercise.id,
    title: selection.exercise.title,
    fen: selection.exercise.fen,
    studentMove: studentMove || null,
    correctMove: selection.exercise.correctMove,
    plan,
    explanation,
    score,
    category: selection.exercise.category,
    difficulty: selection.exercise.difficulty,
    modelType: 'ollama',
    modelUsed: normalizeText(ollamaResponse?.modelUsed) || null,
    rawResponse,
    followUp: Array.isArray(selection.exercise.followUp)
      ? selection.exercise.followUp.slice(0, 3)
      : undefined,
    sacrificeType: selection.exercise.sacrificeType ?? undefined,
    sacrificedPiece: selection.exercise.sacrificedPiece ?? undefined,
    pressureType: selection.exercise.pressureType ?? undefined,
    conceptType: selection.exercise.conceptType ?? undefined,
  };

  return {
    timestamp,
    ritualName: selection.ritualName,
    stageId: selection.stage.id,
    stageTitle: selection.stage.title,
    exercise: selection.exercise,
    prompt,
    studentMove: replayEntry.studentMove,
    correctMove: replayEntry.correctMove,
    explanation: replayEntry.explanation,
    plan: replayEntry.plan,
    score,
    modelType: replayEntry.modelType,
    modelUsed: replayEntry.modelUsed,
    rawResponse,
    replayEntry,
    summary: `${selection.ritualName}: ${selection.exercise.title}. Proposed ${replayEntry.studentMove ?? 'no move'}, expected ${replayEntry.correctMove}.`,
  };
}
