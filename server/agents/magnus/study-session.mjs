import { queryOllamaWithMetadata } from './ollama-client.mjs';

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

export async function runMagnusMoveStudySession(options = {}) {
  const prompt = normalizeText(options.prompt);
  const expectedMove =
    normalizeText(options.expectedMove).toLowerCase() || null;
  const fallbackExplanation =
    normalizeText(options.fallbackExplanation) ||
    'Magnus returned an unstructured reply, so the bounded study session kept the configured fallback explanation.';
  const ollamaResponse = await queryOllamaWithMetadata(
    prompt,
    options.ollama ?? {}
  );
  const rawResponse = normalizeText(
    ollamaResponse?.text ?? ollamaResponse ?? ''
  );
  const parsed = extractJsonObject(rawResponse);
  const studentMove =
    normalizeText(parsed?.studentMove).toLowerCase() ||
    extractCoordinateMove(rawResponse);
  const explanation =
    normalizeText(parsed?.explanation) || rawResponse || fallbackExplanation;
  const plan =
    normalizeText(parsed?.plan) || normalizeText(options.plan) || null;
  const score = expectedMove
    ? movesMatch(studentMove, expectedMove)
      ? 1
      : 0
    : null;
  const timestamp = new Date().toISOString();

  return {
    timestamp,
    prompt,
    studentMove: studentMove || null,
    expectedMove,
    explanation,
    plan,
    score,
    modelType: 'ollama',
    modelUsed: normalizeText(ollamaResponse?.modelUsed) || null,
    rawResponse,
  };
}
