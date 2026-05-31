function normalizeText(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function extractNumbers(text) {
  return (String(text ?? '').match(/-?\d+(?:[.,]\d+)?/g) ?? []).map((entry) =>
    Number(entry.replace(',', '.'))
  );
}

function countMatches(text, keywords = []) {
  const normalized = normalizeText(text);
  return keywords.reduce(
    (sum, keyword) =>
      normalized.includes(normalizeText(keyword)) ? sum + 1 : sum,
    0
  );
}

function buildForecastSeedSeries(message, personality = {}) {
  const normalized = normalizeText(message);
  const baseSeries = /шахмат|chess|ход|позици/i.test(normalized)
    ? [0.42, 0.48, 0.55, 0.6, 0.66, 0.71]
    : /go|го|sudoku|судоку/i.test(normalized)
      ? [0.38, 0.44, 0.47, 0.53, 0.58, 0.62]
      : [0.46, 0.5, 0.56, 0.59, 0.63, 0.67];
  const traitBias = Number(personality.traits?.openness ?? 0.5) * 0.04;

  return baseSeries.map((value, index) =>
    Number((value + traitBias + index * 0.005).toFixed(4))
  );
}

const plannerCandidates = [
  {
    id: 'planner-structural-fea',
    agent: 'mathanalysis',
    method: 'feaSolve',
    intentKeywords: [
      'балка',
      'балк',
      'beam',
      'нагруз',
      'load',
      'пролет',
      'прогиб',
      'stress',
      'fea',
      'fem',
    ],
    expertTemplates: ['architect'],
    clarificationQuestion:
      'Уточни, нужен именно инженерный FEM/FEA-расчёт конструкции или общий архитектурный совет?',
  },
  {
    id: 'planner-forecast',
    agent: 'mathanalysis',
    method: 'forecastTimeSeries',
    intentKeywords: [
      'предскаж',
      'forecast',
      'прогноз',
      'следующ',
      'ход',
      'позици',
      'chess',
      'шахмат',
      'sudoku',
      'go',
    ],
    expertTemplates: ['game-solver'],
    clarificationQuestion:
      'Уточни, нужен прогноз следующего шага/значения или просто текстовое рассуждение без модели?',
  },
  {
    id: 'planner-paraphrase',
    agent: 'lingvoanalysis',
    method: 'paraphrase',
    intentKeywords: [
      'перефраз',
      'перепиши',
      'сделай короче',
      'отредакт',
      'стиль',
      'тон',
      'rewrite',
      'paraphrase',
    ],
    expertTemplates: ['writer'],
    clarificationQuestion:
      'Уточни, нужен именно перефраз текста или полноценная новая версия/черновик?',
  },
  {
    id: 'planner-ethics-validator',
    agent: 'ethics-validator',
    method: 'validateAction',
    intentKeywords: [
      'этик',
      'ethic',
      'безопас',
      'safety',
      'privacy',
      'risk',
      'lawful',
      'законно',
      'проверь план',
      'риск',
    ],
    expertTemplates: ['negotiator', 'architect'],
    clarificationQuestion:
      'Уточни, нужен ли именно этический/безопасностный аудит текста или общий совет по плану?',
  },
  {
    id: 'planner-scheduler-optimizer',
    agent: 'scheduler-optimizer',
    method: 'optimizeTaskPlan',
    intentKeywords: [
      'scheduler',
      'расписан',
      'schedule',
      'очеред',
      'priority',
      'приоритет',
      'budget',
      'бюджет',
      'task',
      'план задач',
    ],
    expertTemplates: ['architect', 'data-analyst'],
    clarificationQuestion:
      'Уточни, нужно ли оптимизировать scheduler/очередь задач, или ты просишь обычный совет без планировщика?',
  },
];

function inferParaphraseStyle(message) {
  const normalized = normalizeText(message);

  if (/формаль|официаль|строго/i.test(normalized)) {
    return 'formal';
  }

  if (/коротк|сжато|кратко/i.test(normalized)) {
    return 'concise';
  }

  if (/литератур|красив|образно/i.test(normalized)) {
    return 'literary';
  }

  return 'neutral';
}

function buildRuleParams(rule, message, personality, context = {}) {
  const numbers = extractNumbers(message);

  switch (`${rule.agent}.${rule.method}`) {
    case 'mathanalysis.feaSolve': {
      const span = numbers[0] ?? 5;
      const uniformLoad = numbers[1] ? numbers[1] * 1000 : 12000;
      const requestedAsync =
        /деталь|подроб|mesh|сетк|fem|fea/i.test(message) ||
        /асинх|queue|очеред/i.test(message);
      const elementCount = requestedAsync ? 96 : 36;

      return {
        span,
        uniformLoad,
        elementCount,
        inertia: 0.00012,
        sectionDepth: 0.24,
        async: requestedAsync,
      };
    }
    case 'mathanalysis.forecastTimeSeries':
      return {
        horizon: /следующ/i.test(normalizeText(message)) ? 1 : 4,
        series: buildForecastSeedSeries(message, personality),
        async: false,
      };
    case 'lingvoanalysis.paraphrase':
      return {
        text: message,
        style: inferParaphraseStyle(message),
      };
    case 'ethics-validator.validateAction':
      return {
        text: message,
      };
    case 'scheduler-optimizer.optimizeTaskPlan':
      return {
        personalityId: context.personalityId ?? personality.id ?? null,
        budgetPerDay: Math.max(1, numbers[0] ?? 2),
      };
    default:
      return {};
  }
}

function computePlannerExpertBoost(candidate, expertMatches = []) {
  if (
    !Array.isArray(candidate.expertTemplates) ||
    candidate.expertTemplates.length === 0
  ) {
    return 0;
  }

  const bestMatch = expertMatches.find((entry) => {
    const candidateId = String(entry.personalityId ?? entry.templateId ?? '')
      .trim()
      .toLowerCase();

    return candidate.expertTemplates.includes(candidateId);
  });

  return Number(bestMatch?.weight ?? 0);
}

function buildPlannerDecision(
  message,
  personality = {},
  context = {},
  personalityManager = null
) {
  const routing = personality.agentRouting ?? { enabled: false, planner: {} };
  const planner = routing.planner ?? {};

  if (planner.enabled === false) {
    return null;
  }

  const expertMatches = personalityManager?.selectExperts
    ? personalityManager.selectExperts(message, { topK: 3 })
    : [];
  const ranked = plannerCandidates
    .map((candidate) => {
      const keywordHits = countMatches(message, candidate.intentKeywords ?? []);
      const keywordScore = Math.min(1, keywordHits / 4);
      const expertBoost = computePlannerExpertBoost(candidate, expertMatches);
      const confidence = Number(
        (keywordScore * 0.78 + expertBoost * 0.22).toFixed(4)
      );

      return {
        ...candidate,
        keywordHits,
        keywordScore,
        expertBoost,
        confidence,
      };
    })
    .filter((candidate) => candidate.keywordHits > 0)
    .sort((left, right) => right.confidence - left.confidence);

  const best = ranked[0] ?? null;

  if (!best) {
    return null;
  }

  if (best.confidence >= Number(planner.minConfidence ?? 0.58)) {
    return {
      mode: 'invoke',
      candidate: best,
    };
  }

  if (
    planner.allowClarification !== false &&
    best.confidence >= Number(planner.clarificationThreshold ?? 0.34)
  ) {
    return {
      mode: 'clarify',
      candidate: best,
      question: best.clarificationQuestion,
    };
  }

  return null;
}

function summarizeResult(rule, result) {
  if (!result) {
    return '';
  }

  if (result.status === 'queued') {
    return `Автовызов ${rule.agent}.${rule.method} поставлен в очередь: ${result.id}.`;
  }

  if (result.summary) {
    return `Автовызов ${rule.agent}.${rule.method}: ${result.summary}`;
  }

  return `Автовызов ${rule.agent}.${rule.method} выполнен.`;
}

function buildUserNote(rule, result) {
  if (!result) {
    return null;
  }

  if (result.status === 'queued') {
    return `Специализированная задача ${rule.agent}.${rule.method} поставлена в очередь: ${result.id}.`;
  }

  switch (`${rule.agent}.${rule.method}`) {
    case 'mathanalysis.feaSolve':
      return `Специализированный расчёт оценил прогиб ${result.maxDeflectionEstimate} и напряжение ${result.maxStressEstimate}.`;
    case 'mathanalysis.forecastTimeSeries':
      return `Специализированный прогноз построил горизонт ${result.horizon} и ожидаемое следующее значение ${result.forecast?.[0] ?? result.finalForecastValue}.`;
    case 'lingvoanalysis.paraphrase':
      return `Специализированный языковой модуль подготовил перефразирование: ${result.paraphrase}`;
    case 'ethics-validator.validateAction':
      return `Этический валидатор вынес вердикт ${result.verdict}.`;
    case 'scheduler-optimizer.optimizeTaskPlan':
      return `Планировщик перестроил приоритеты; первым рекомендован ${result.recommendedOrder?.[0]?.name ?? 'следующий шаг'}.`;
    default:
      return summarizeResult(rule, result);
  }
}

export class AgentAutoRouter {
  constructor(options = {}) {
    this.registry = options.registry;
    this.personalityManager = options.personalityManager ?? null;
    this.auditSink =
      typeof options.auditSink === 'function' ? options.auditSink : null;
  }

  selectRule(message, personality = {}) {
    if (!this.registry || normalizeText(message).startsWith('!')) {
      return null;
    }

    const routing = personality.agentRouting ?? { enabled: false, rules: [] };

    if (routing.enabled === false) {
      return null;
    }

    const rules = Array.isArray(routing.rules) ? routing.rules : [];
    const ranked = rules
      .map((rule) => ({
        rule,
        score: countMatches(message, rule.intentKeywords ?? []),
      }))
      .filter((entry) => entry.score > 0)
      .sort((left, right) => right.score - left.score);

    return ranked[0]?.rule ?? null;
  }

  async route(message, personality = {}, context = {}) {
    const routing = personality.agentRouting ?? { enabled: false, rules: [] };

    if (routing.enabled === false || normalizeText(message).startsWith('!')) {
      return { invoked: false };
    }

    const rule = this.selectRule(message, personality);

    if (!rule) {
      const plannerDecision = buildPlannerDecision(
        message,
        personality,
        context,
        this.personalityManager
      );

      if (!plannerDecision) {
        return { invoked: false };
      }

      if (plannerDecision.mode === 'clarify') {
        const payload = {
          invoked: false,
          clarificationNeeded: true,
          routeSource: 'planner',
          agentName: plannerDecision.candidate.agent,
          method: plannerDecision.candidate.method,
          confidence: plannerDecision.candidate.confidence,
          clarificationQuestion: plannerDecision.question,
        };

        if (this.auditSink) {
          this.auditSink({
            ...payload,
            personalityId: context.personalityId ?? personality.id ?? null,
            userId: context.userId ?? null,
            trigger: context.trigger ?? 'personality-auto-routing',
            status: 'clarification-needed',
          });
        }

        return payload;
      }

      const plannedRule = {
        id: plannerDecision.candidate.id,
        agent: plannerDecision.candidate.agent,
        method: plannerDecision.candidate.method,
        async: false,
      };

      try {
        const params = buildRuleParams(
          plannedRule,
          message,
          personality,
          context
        );
        const result = await this.registry.execute(
          plannedRule.agent,
          plannedRule.method,
          params,
          {
            ...context,
            async: params.async === true || plannedRule.async === true,
            trigger: 'personality-planner-routing',
          }
        );
        const payload = {
          invoked: true,
          routeSource: 'planner',
          confidence: plannerDecision.candidate.confidence,
          agentName: plannedRule.agent,
          method: plannedRule.method,
          ruleId: plannedRule.id,
          async: Boolean(params.async === true || plannedRule.async === true),
          result,
          contextAugmentation: summarizeResult(plannedRule, result),
          userNote: buildUserNote(plannedRule, result),
        };

        if (this.auditSink) {
          this.auditSink({
            ...payload,
            personalityId: context.personalityId ?? personality.id ?? null,
            userId: context.userId ?? null,
            trigger: context.trigger ?? 'personality-auto-routing',
            jobId: result?.id ?? null,
            status: result?.status ?? 'completed',
          });
        }

        return payload;
      } catch (error) {
        if (this.auditSink) {
          this.auditSink({
            invoked: false,
            routeSource: 'planner',
            agentName: plannedRule.agent,
            method: plannedRule.method,
            ruleId: plannedRule.id,
            personalityId: context.personalityId ?? personality.id ?? null,
            userId: context.userId ?? null,
            trigger: context.trigger ?? 'personality-auto-routing',
            status: 'failed',
            error:
              error instanceof Error
                ? error.message
                : 'Unknown planner router error',
          });
        }

        return {
          invoked: false,
          error:
            error instanceof Error
              ? error.message
              : 'Unknown planner router error',
        };
      }
    }

    try {
      const params = buildRuleParams(rule, message, personality, context);
      const result = await this.registry.execute(
        rule.agent,
        rule.method,
        params,
        {
          ...context,
          async: params.async === true || rule.async === true,
          trigger: 'personality-auto-routing',
        }
      );
      const payload = {
        invoked: true,
        routeSource: 'heuristic',
        confidence: countMatches(message, rule.intentKeywords ?? []),
        agentName: rule.agent,
        method: rule.method,
        ruleId: rule.id,
        async: Boolean(params.async === true || rule.async === true),
        result,
        contextAugmentation: summarizeResult(rule, result),
        userNote: buildUserNote(rule, result),
      };

      if (this.auditSink) {
        this.auditSink({
          ...payload,
          personalityId: context.personalityId ?? personality.id ?? null,
          userId: context.userId ?? null,
          trigger: context.trigger ?? 'personality-auto-routing',
          jobId: result?.id ?? null,
          status: result?.status ?? 'completed',
        });
      }

      return payload;
    } catch (error) {
      if (this.auditSink) {
        this.auditSink({
          invoked: false,
          agentName: rule.agent,
          method: rule.method,
          ruleId: rule.id,
          personalityId: context.personalityId ?? personality.id ?? null,
          userId: context.userId ?? null,
          trigger: context.trigger ?? 'personality-auto-routing',
          status: 'failed',
          error:
            error instanceof Error
              ? error.message
              : 'Unknown agent router error',
        });
      }

      return {
        invoked: false,
        error:
          error instanceof Error ? error.message : 'Unknown agent router error',
      };
    }
  }
}
