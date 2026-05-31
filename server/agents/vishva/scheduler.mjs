function normalizeRiskLevel(value) {
  return String(value ?? 'low')
    .trim()
    .toLowerCase();
}

function riskScore(value) {
  switch (normalizeRiskLevel(value)) {
    case 'critical':
      return 4;
    case 'high':
      return 3;
    case 'medium':
      return 2;
    default:
      return 1;
  }
}

function estimateBenefitScore(text) {
  const normalized = String(text ?? '')
    .trim()
    .toLowerCase();

  if (
    normalized.includes('reliability') ||
    normalized.includes('stability') ||
    normalized.includes('safety') ||
    normalized.includes('critical')
  ) {
    return 3;
  }

  if (
    normalized.includes('improve') ||
    normalized.includes('reduce') ||
    normalized.includes('raises') ||
    normalized.includes('faster')
  ) {
    return 2;
  }

  return 1;
}

export function computeProposalPriorityScore(proposal = {}) {
  const benefit = estimateBenefitScore(proposal.expectedBenefit);
  const risk = riskScore(proposal.riskLevel);
  const protectedPenalty = proposal.protectedSurface ? 6 : 0;

  return benefit * 5 - risk - protectedPenalty;
}

function summarizeSandboxStatus(sandboxManager) {
  if (!sandboxManager || typeof sandboxManager.getStatus !== 'function') {
    return {
      available: false,
      status: 'unavailable',
    };
  }

  const snapshot = sandboxManager.getStatus();
  const workers = Object.values(snapshot ?? {});
  const healthy = workers.every(
    (worker) => Number(worker?.totalFailures ?? 0) === 0
  );

  return {
    available: true,
    status: healthy ? 'healthy-snapshot' : 'degraded-snapshot',
    snapshot,
  };
}

export async function scheduleAnalysis(options = {}) {
  const vishva = options.vishva ?? null;

  if (!vishva || typeof vishva.analyzeAllAgents !== 'function') {
    return {
      summary:
        'Vishva scheduled scan requires a Vishva agent instance with analyzeAllAgents support.',
      generatedAt: new Date().toISOString(),
      reports: [],
      topRecommendations: [],
    };
  }

  const report = await vishva.analyzeAllAgents(
    {
      limit: options.limit ?? 60,
      skipLiveResearch: Boolean(options.skipLiveResearch),
      context: options.context ?? {},
    },
    {
      ...(options.context ?? {}),
      trigger: options.trigger ?? 'vishva-scheduled-scan',
    }
  );
  const sandboxValidation = summarizeSandboxStatus(vishva.sandboxManager);
  const prioritized = (report.reports ?? [])
    .flatMap((agentReport) =>
      (agentReport.recommendations ?? []).map((proposal) => ({
        ...proposal,
        sourceAgent: agentReport.agentName,
        priorityScore: computeProposalPriorityScore(proposal),
      }))
    )
    .sort((left, right) => right.priorityScore - left.priorityScore)
    .map((proposal) => {
      if (
        normalizeRiskLevel(proposal.riskLevel) === 'low' &&
        !proposal.protectedSurface
      ) {
        return {
          ...proposal,
          sandboxValidation,
        };
      }

      return proposal;
    });

  return {
    summary:
      prioritized.length > 0
        ? 'Vishva scheduled scan prioritized the bounded agent proposals and prepared a top-5 recommendation list.'
        : 'Vishva scheduled scan completed, but no proposals were available for prioritization.',
    generatedAt: new Date().toISOString(),
    reports: report.reports ?? [],
    totalAgents: report.totalAgents ?? 0,
    proposalCount: prioritized.length,
    topRecommendations: prioritized.slice(0, Number(options.topLimit ?? 5)),
    sandboxValidation,
  };
}
