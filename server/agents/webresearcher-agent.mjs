import { getDefaultMultiModelRouter } from '../integrations/multi-model-router.mjs';
import { PantheonWebScout } from '../research/pantheon-web-scout.mjs';

import { BaseAgent } from './base-agent.mjs';

function normalizeText(value) {
  return String(value ?? '').trim();
}

function clampLimit(value, fallback, min, max) {
  const parsed = Number(value ?? fallback);

  if (!Number.isFinite(parsed)) {
    return fallback;
  }

  return Math.max(min, Math.min(max, Math.floor(parsed)));
}

export class WebResearcherAgent extends BaseAgent {
  constructor(options = {}) {
    super({
      name: 'webresearcher',
      description:
        'Агент веб-исследований для bounded source discovery, evidence snapshots и research summaries.',
      tags: ['research', 'web', 'sources', 'evidence'],
      recommendedPersonalityClasses: ['Исследователь', 'Data Analyst'],
      recommendedPersonalityIds: ['default', 'architect'],
      notes: ['Uses PantheonWebScout without introducing new runtime routes.'],
    });
    this.webScout =
      options.webScout ??
      new PantheonWebScout({
        maxFindings: 3,
      });
    this.multiModelRouter =
      options.multiModelRouter ?? getDefaultMultiModelRouter();
  }

  async researchTopic(params = {}) {
    const router = await this.multiModelRouter;
    const modelResolution = await router.resolveModel(
      'research',
      params.preferredModel ?? null
    );
    const query = normalizeText(params.query ?? params.topic) || 'pantheon';
    const report = await this.webScout.survey({
      query,
      taskId: normalizeText(params.taskId) || `webresearch-${Date.now()}`,
      history: Array.isArray(params.history) ? params.history : [],
      urls: Array.isArray(params.urls)
        ? params.urls.map((entry) => normalizeText(entry)).filter(Boolean)
        : [],
      maxFindings: clampLimit(params.maxFindings, 3, 1, 5),
      fetchResultPages: params.fetchResultPages !== false,
    });

    return {
      summary: report.summary,
      modelType: 'ollama-routed',
      modelUsed: modelResolution.model,
      modelRouterSource: modelResolution.source,
      query,
      status: report.status,
      sourceCount: report.sourceCount,
      findings: (report.findings ?? []).map((entry) => ({
        title: entry.title,
        url: entry.url,
        snippet: entry.snippet,
        sourceKind: entry.sourceKind,
        confidence: entry.confidence,
      })),
      errors: report.errors ?? [],
    };
  }
}

export function createWebResearcherAgent(options = {}) {
  return new WebResearcherAgent(options);
}
