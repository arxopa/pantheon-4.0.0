import { getDefaultMultiModelRouter } from '../../integrations/multi-model-router.mjs';
import { BaseAgent } from '../base-agent.mjs';

import { queryOllamaWithMetadata } from './ollama-client.mjs';

function normalizeFen(value) {
  return String(value ?? '').trim();
}

function extractJsonObject(text) {
  const normalized = String(text ?? '').trim();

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

function toFiniteNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function buildPrompt(fen) {
  return [
    'You are Magnus Carlsen, the chess grandmaster.',
    `Analyze the following chess position in FEN: ${fen}.`,
    'Return strict JSON only with keys: bestMove, evaluation, explanation, plan.',
    'bestMove must be a legal move in long algebraic coordinate form when possible, for example e2e4.',
    'evaluation must be a number where positive favors White and negative favors Black.',
    'explanation and plan must be concise strings.',
  ].join(' ');
}

function buildFallbackAnalysis(fen, rawResponse = '', modelUsed = null) {
  const normalizedFen = normalizeFen(fen);

  return {
    fen: normalizedFen,
    bestMove: 'e2e4',
    evaluation: 0,
    explanation:
      rawResponse ||
      'Magnus agent received an unstructured Ollama reply and returned a bounded fallback summary.',
    plan: 'Develop pieces, contest the center, and improve king safety.',
    modelType: 'ollama',
    modelUsed,
    rawResponse,
  };
}

function normalizeAnalysis(fen, parsed, rawResponse, modelUsed) {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return buildFallbackAnalysis(fen, rawResponse, modelUsed);
  }

  return {
    fen: normalizeFen(fen),
    bestMove: String(parsed.bestMove ?? 'e2e4').trim() || 'e2e4',
    evaluation: toFiniteNumber(parsed.evaluation, 0),
    explanation: String(parsed.explanation ?? rawResponse ?? '').trim(),
    plan: String(
      parsed.plan ?? 'Improve coordination and keep the king safe.'
    ).trim(),
    modelType: 'ollama',
    modelUsed,
    rawResponse,
  };
}

export class MagnusAgent extends BaseAgent {
  constructor(options = {}) {
    super({
      name: 'magnus',
      description:
        'Inference-first chess specialist that analyzes FEN positions and suggests candidate moves.',
      tags: ['chess', 'fen', 'strategy', 'ollama'],
      recommendedPersonalityClasses: ['Игрок', 'Стратег'],
      recommendedPersonalityIds: ['game-solver'],
      notes: [
        'Phase 1 exposes a bounded specialist-agent scaffold before real Ollama-backed chess analysis is enabled.',
      ],
      queue: options.queue ?? null,
    });

    this.ollamaClient = options.ollamaClient ?? queryOllamaWithMetadata;
    this.multiModelRouter =
      options.multiModelRouter ?? getDefaultMultiModelRouter();
  }

  requireFen(params = {}) {
    const fen = normalizeFen(params.fen);

    if (!fen) {
      const error = new Error('Magnus agent requires a non-empty FEN string.');
      error.statusCode = 400;
      throw error;
    }

    return fen;
  }

  async analyzePosition(params = {}) {
    const fen = this.requireFen(params);
    const prompt = buildPrompt(fen);
    const router = await this.multiModelRouter;
    const modelResolution = await router.resolveModel(
      'chess',
      params.preferredModel ?? params.options?.model ?? null
    );
    const response = await this.ollamaClient(prompt, {
      ...(params.options ?? {}),
      preferredModel: modelResolution.model,
      model: modelResolution.model,
      fallbackModel: modelResolution.fallbackModel,
      modelRouterSource: modelResolution.source,
    });
    const rawResponse = String(response?.text ?? response ?? '').trim();
    const modelUsed = String(response?.modelUsed ?? '').trim() || null;
    const analysis = normalizeAnalysis(
      fen,
      extractJsonObject(rawResponse),
      rawResponse,
      modelUsed
    );

    return {
      summary: analysis.explanation || `Magnus analyzed position ${fen}.`,
      modelRouterSource: response?.modelRouterSource ?? modelResolution.source,
      ...analysis,
    };
  }

  async suggestMove(params = {}) {
    const analysis = await this.analyzePosition(params);

    return {
      summary: 'Magnus move suggestion prepared.',
      fen: analysis.fen,
      bestMove: analysis.bestMove,
      modelType: analysis.modelType,
      modelUsed: analysis.modelUsed,
    };
  }

  async evaluatePosition(params = {}) {
    const analysis = await this.analyzePosition(params);

    return {
      summary: 'Magnus evaluation prepared.',
      fen: analysis.fen,
      evaluation: analysis.evaluation,
      modelType: analysis.modelType,
      modelUsed: analysis.modelUsed,
    };
  }
}

export function createMagnusAgent(options = {}) {
  return new MagnusAgent(options);
}
