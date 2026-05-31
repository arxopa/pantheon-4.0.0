import { createProposalPrioritizer } from './proposal-prioritizer.mjs';

function normalizeText(value) {
  return String(value ?? '').trim();
}

export class SystemScheduler {
  constructor(options = {}) {
    this.vishva = options.vishva ?? null;
    this.learningLedger = options.learningLedger ?? null;
    this.prioritizer = options.prioritizer ?? createProposalPrioritizer();
  }

  async ensureLedgerReady() {
    if (this.learningLedger?.init) {
      await this.learningLedger.init();
    }
  }

  async scheduleWeeklyScan(options = {}) {
    if (!this.vishva) {
      return {
        summary: 'Vishva weekly scan requires a Vishva agent instance.',
        generatedAt: new Date().toISOString(),
        topRecommendations: [],
      };
    }

    const report = await this.vishva.generateSystemReport(
      {
        limit: options.limit ?? 80,
        skipLiveResearch: Boolean(options.skipLiveResearch),
      },
      {
        ...(options.context ?? {}),
        trigger: options.trigger ?? 'vishva-weekly-scan',
      }
    );
    const prioritized = this.prioritizer.prioritize(report.proposals ?? []);
    const weeklyScan = {
      summary:
        prioritized.length > 0
          ? 'Vishva weekly scan generated a top-10 prioritized system report.'
          : 'Vishva weekly scan completed without actionable proposals.',
      generatedAt: new Date().toISOString(),
      cadence: 'weekly',
      sourceReportGeneratedAt: report.generatedAt ?? null,
      report,
      proposalCount: prioritized.length,
      topRecommendations: prioritized.slice(0, 10),
    };

    if (this.learningLedger?.recordAgentEvent) {
      await this.ensureLedgerReady();
      await this.learningLedger.recordAgentEvent({
        id: `vishva-weekly-scan-${Date.now().toString(36)}`,
        kind: 'vishva-weekly-scan',
        agentName: 'vishva',
        method: 'scheduleWeeklyScan',
        status: 'completed',
        trigger: options.trigger ?? 'vishva-weekly-scan',
        personalityId: options.context?.personalityId ?? null,
        payload: weeklyScan,
      });
    }

    return weeklyScan;
  }

  async getLastWeeklyScan() {
    if (!this.learningLedger?.getAgentEvents) {
      return null;
    }

    await this.ensureLedgerReady();
    const events = this.learningLedger.getAgentEvents({
      agentName: 'vishva',
      limit: 100,
    }).events;

    const weeklyEvent = events.find(
      (entry) => normalizeText(entry.kind) === 'vishva-weekly-scan'
    );
    return weeklyEvent?.payload ?? null;
  }
}

export function createSystemScheduler(options = {}) {
  return new SystemScheduler(options);
}
