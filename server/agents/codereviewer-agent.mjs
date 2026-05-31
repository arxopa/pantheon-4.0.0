import { getDefaultMultiModelRouter } from '../integrations/multi-model-router.mjs';

import { BaseAgent } from './base-agent.mjs';

function normalizeText(value) {
  return String(value ?? '').trim();
}

function createFinding(id, severity, message, line = null) {
  return {
    id,
    severity,
    message,
    line,
  };
}

export class CodeReviewerAgent extends BaseAgent {
  constructor(options = {}) {
    super({
      name: 'codereviewer',
      description:
        'Агент code review для lightweight defect finding, maintainability checks и follow-up recommendations.',
      tags: ['code', 'review', 'quality', 'defects'],
      recommendedPersonalityClasses: ['Программист', 'DevOps'],
      recommendedPersonalityIds: ['default'],
      notes: [
        'Keeps findings lightweight and deterministic for regression coverage.',
      ],
    });
    this.multiModelRouter =
      options.multiModelRouter ?? getDefaultMultiModelRouter();
  }

  async reviewCode(params = {}) {
    const router = await this.multiModelRouter;
    const modelResolution = await router.resolveModel(
      'code',
      params.preferredModel ?? null
    );
    const code = String(params.code ?? '');
    const language = normalizeText(params.language) || 'unknown';
    const lines = code.split('\n');
    const findings = [];

    lines.forEach((line, index) => {
      if (line.includes('eval(') || line.includes('Function(')) {
        findings.push(
          createFinding(
            'dynamic-code-execution',
            'high',
            'Avoid dynamic code execution; it widens the attack surface and makes review harder.',
            index + 1
          )
        );
      }

      if (line.includes('console.log(')) {
        findings.push(
          createFinding(
            'console-debug',
            'low',
            'Remove or gate console debugging before shipping.',
            index + 1
          )
        );
      }

      if (line.length > 120) {
        findings.push(
          createFinding(
            'long-line',
            'low',
            'Long lines reduce scanability and usually hide multiple concerns.',
            index + 1
          )
        );
      }
    });

    return {
      summary:
        findings.length > 0
          ? `Code review produced ${findings.length} finding(s).`
          : 'Code review found no lightweight heuristic issues.',
      modelType: 'ollama-routed',
      modelUsed: modelResolution.model,
      modelRouterSource: modelResolution.source,
      language,
      metrics: {
        lines: lines.length,
        findings: findings.length,
      },
      findings,
      recommendations:
        findings.length > 0
          ? [...new Set(findings.map((entry) => entry.message))]
          : ['No immediate heuristic fixes are required.'],
    };
  }
}

export function createCodeReviewerAgent(options = {}) {
  return new CodeReviewerAgent(options);
}
