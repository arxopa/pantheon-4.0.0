import { queryOllamaWithMetadata } from '../magnus/ollama-client.mjs';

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

export function computeAccuracy(correctCount, totalCount) {
  return totalCount > 0
    ? Number(((correctCount / totalCount) * 100).toFixed(2))
    : 0;
}

export async function runDomainTrainingSession(options = {}) {
  const personality = options.personality ?? {};
  const selection = options.selectExercise({
    personalityId: personality.id ?? 'game-solver',
    topic: options.topic,
    stageId: options.stageId,
    exerciseId: options.exerciseId,
    templateProgress: personality.templateProgress ?? {},
    replayMemory: personality.templateProgress?.replayMemory ?? [],
  });
  const prompt = options.buildPrompt(selection);
  const ollamaResponse = await queryOllamaWithMetadata(
    prompt,
    options.ollama ?? {}
  );
  const rawResponse = normalizeText(
    ollamaResponse?.text ?? ollamaResponse ?? ''
  );
  const parsed = extractJsonObject(rawResponse);
  const studentAnswer = options.normalizeAnswer(
    options.extractAnswer(parsed, rawResponse)
  );
  const expectedAnswer = options.normalizeAnswer(
    selection.exercise.correctAnswer
  );
  const score = studentAnswer && studentAnswer === expectedAnswer ? 1 : 0;
  const timestamp = new Date().toISOString();
  const replayEntry = {
    id: `${options.domain}-replay-${Date.now()}`,
    type: `${options.domain}-training`,
    createdAt: timestamp,
    ritualName: options.ritualName,
    domain: options.domain,
    stageId: selection.stage.id,
    stageTitle: selection.stage.title,
    exerciseId: selection.exercise.id,
    title: selection.exercise.title,
    position: selection.exercise.position,
    studentAnswer: studentAnswer || null,
    correctAnswer: selection.exercise.correctAnswer,
    plan: selection.exercise.plan,
    explanation:
      normalizeText(parsed?.explanation) ||
      rawResponse ||
      selection.exercise.explanation,
    score,
    category: selection.exercise.category,
    difficulty: selection.exercise.difficulty,
    modelType: 'ollama',
    modelUsed: normalizeText(ollamaResponse?.modelUsed) || null,
    rawResponse,
  };

  return {
    timestamp,
    domain: options.domain,
    ritualName: options.ritualName,
    stageId: selection.stage.id,
    stageTitle: selection.stage.title,
    exercise: selection.exercise,
    prompt,
    studentAnswer: replayEntry.studentAnswer,
    correctAnswer: replayEntry.correctAnswer,
    explanation: replayEntry.explanation,
    score,
    modelType: replayEntry.modelType,
    modelUsed: replayEntry.modelUsed,
    replayEntry,
    summary: `${options.ritualName}: ${selection.exercise.title}. Proposed ${replayEntry.studentAnswer ?? 'no answer'}, expected ${replayEntry.correctAnswer}.`,
  };
}
