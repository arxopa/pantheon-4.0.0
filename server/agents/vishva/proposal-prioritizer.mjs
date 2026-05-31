function normalizeText(value) {
  return String(value ?? '').trim();
}

function normalizeRiskLevel(value) {
  return normalizeText(value).toLowerCase() || 'low';
}

function normalizeTimeframe(value) {
  const normalized = normalizeText(value).toLowerCase();

  if (
    normalized === 'month' ||
    normalized === 'monthly' ||
    normalized === 'месяц'
  ) {
    return 'month';
  }

  return 'week';
}

function classifyCriticality(proposal = {}) {
  const haystack = [
    proposal.summary,
    proposal.rationale,
    proposal.expectedBenefit,
    proposal.candidateDiffSummary,
  ]
    .map((entry) => normalizeText(entry).toLowerCase())
    .join(' ');

  if (
    haystack.includes('error') ||
    haystack.includes('failure') ||
    haystack.includes('timeout') ||
    haystack.includes('crash') ||
    haystack.includes('ошиб') ||
    haystack.includes('таймаут')
  ) {
    return 'errors';
  }

  if (
    haystack.includes('performance') ||
    haystack.includes('latency') ||
    haystack.includes('throughput') ||
    haystack.includes('faster') ||
    haystack.includes('slow') ||
    haystack.includes('производ')
  ) {
    return 'performance';
  }

  return 'style';
}

function criticalityScore(proposal = {}) {
  switch (classifyCriticality(proposal)) {
    case 'errors':
      return 30;
    case 'performance':
      return 20;
    default:
      return 10;
  }
}

function benefitScore(expectedBenefit) {
  const normalized = normalizeText(expectedBenefit).toLowerCase();

  if (
    normalized.includes('critical') ||
    normalized.includes('reliability') ||
    normalized.includes('stability') ||
    normalized.includes('safety') ||
    normalized.includes('reduce')
  ) {
    return 3;
  }

  if (
    normalized.includes('improve') ||
    normalized.includes('raises') ||
    normalized.includes('faster') ||
    normalized.includes('clearer')
  ) {
    return 2;
  }

  return 1;
}

function riskPenalty(proposal = {}) {
  switch (normalizeRiskLevel(proposal.riskLevel)) {
    case 'critical':
      return 12;
    case 'high':
      return 8;
    case 'medium':
      return 4;
    default:
      return 0;
  }
}

function buildTimeBuckets(timeframe) {
  return timeframe === 'month'
    ? ['week-1', 'week-2', 'week-3', 'week-4']
    : ['day-1', 'day-3', 'day-5', 'day-7'];
}

export class ProposalPrioritizer {
  prioritize(proposals = []) {
    return [...(Array.isArray(proposals) ? proposals : [])]
      .map((proposal) => {
        const criticality = classifyCriticality(proposal);
        const score =
          criticalityScore(proposal) +
          benefitScore(proposal.expectedBenefit) * 5 -
          riskPenalty(proposal);

        return {
          ...proposal,
          criticality,
          manualReviewRequired: proposal.protectedSurface === true,
          priorityScore: proposal.protectedSurface ? -1000 : score,
          priorityLabel: proposal.protectedSurface
            ? 'manual-review'
            : criticality,
        };
      })
      .sort((left, right) => {
        if (left.manualReviewRequired !== right.manualReviewRequired) {
          return left.manualReviewRequired ? 1 : -1;
        }

        if (right.priorityScore !== left.priorityScore) {
          return right.priorityScore - left.priorityScore;
        }

        return normalizeText(left.summary).localeCompare(
          normalizeText(right.summary)
        );
      });
  }

  groupBySubsystem(proposals = []) {
    return this.prioritize(proposals).reduce((groups, proposal) => {
      const subsystem =
        normalizeText(proposal.targetSubsystem) || 'unknown-subsystem';

      if (!groups[subsystem]) {
        groups[subsystem] = [];
      }

      groups[subsystem].push(proposal);
      return groups;
    }, {});
  }

  generateRoadmap(proposals = [], timeframe = 'week') {
    const normalizedTimeframe = normalizeTimeframe(timeframe);
    const prioritized = this.prioritize(proposals);
    const buckets = buildTimeBuckets(normalizedTimeframe);
    const phases = buckets.map((bucket) => ({
      slot: bucket,
      proposals: [],
    }));

    prioritized.forEach((proposal, index) => {
      phases[index % phases.length].proposals.push(proposal);
    });

    return {
      timeframe: normalizedTimeframe,
      generatedAt: new Date().toISOString(),
      totalProposals: prioritized.length,
      groupedBySubsystem: this.groupBySubsystem(prioritized),
      phases: phases.map((phase) => ({
        slot: phase.slot,
        proposalCount: phase.proposals.length,
        items: phase.proposals.map((proposal) => ({
          id: proposal.id,
          summary: proposal.summary,
          targetSubsystem: proposal.targetSubsystem,
          priorityScore: proposal.priorityScore,
          manualReviewRequired: proposal.manualReviewRequired,
        })),
      })),
    };
  }
}

export function createProposalPrioritizer() {
  return new ProposalPrioritizer();
}
