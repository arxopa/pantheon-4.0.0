import { LearningLedger } from '../../self_learning/learning-ledger.mjs';

function clampIntervalMinutes(value) {
  return Math.max(1, Math.min(24 * 60, Number(value ?? 60) || 60));
}

function clampMaxCycles(value) {
  return Math.max(0, Number(value ?? 0) || 0);
}

function buildStatus(trainer) {
  return {
    active: trainer.active,
    running: trainer.running,
    personalityId: trainer.personalityId,
    intervalMinutes: trainer.intervalMinutes,
    maxCycles: trainer.maxCycles,
    currentCycle: trainer.currentCycle,
    completedCycles: trainer.completedCycles,
    startedAt: trainer.startedAt,
    stoppedAt: trainer.stoppedAt,
    stopReason: trainer.stopReason,
    lastCycleSummary: trainer.lastCycleSummary,
    lastError: trainer.lastError,
  };
}

function normalizeCyclePayload(event) {
  const payload = event?.payload ?? {};

  return {
    cycleNumber: Number(payload.cycleNumber ?? 0),
    timestamp: payload.timestamp ?? event?.createdAt ?? null,
    preCycleAccuracy: Number(payload.preCycleAccuracy ?? 0),
    postCycleAccuracy: Number(payload.postCycleAccuracy ?? 0),
    focusCategory: String(payload.focusCategory ?? '').trim() || null,
    exercisesCompleted: Number(payload.exercisesCompleted ?? 0),
    engineComparison: payload.engineComparison ?? {
      magnusMatchesEngine: 0,
      totalCompared: 0,
    },
    vishvaProposals: Number(payload.vishvaProposals ?? 0),
    appliedProposals: Number(payload.appliedProposals ?? 0),
  };
}

export class AutonomousTrainer {
  constructor(personalityId, options = {}) {
    this.personalityId = String(personalityId ?? '').trim();
    this.manager = options.manager ?? null;
    this.intervalMinutes = clampIntervalMinutes(options.intervalMinutes);
    this.intervalMs = this.intervalMinutes * 60 * 1000;
    this.maxCycles = clampMaxCycles(options.maxCycles);
    this.active = false;
    this.running = false;
    this.currentCycle = 0;
    this.completedCycles = 0;
    this.startedAt = null;
    this.stoppedAt = null;
    this.stopReason = null;
    this.lastCycleSummary = null;
    this.lastError = null;
    this.timerId = null;
  }

  getStatus() {
    return buildStatus(this);
  }

  async start() {
    if (this.active) {
      return this.getStatus();
    }

    if (!this.manager) {
      throw new Error('AutonomousTrainer requires a personality manager.');
    }

    this.active = true;
    this.running = false;
    this.startedAt = new Date().toISOString();
    this.stoppedAt = null;
    this.stopReason = null;
    this.lastError = null;

    await this.runSingleCycle();

    if (this.active) {
      this.scheduleNextCycle();
    }

    return this.getStatus();
  }

  async stop(reason = 'manual-stop') {
    this.active = false;
    this.running = false;
    this.stopReason = reason;
    this.stoppedAt = new Date().toISOString();

    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }

    return this.getStatus();
  }

  scheduleNextCycle() {
    if (!this.active) {
      return;
    }

    if (this.maxCycles > 0 && this.completedCycles >= this.maxCycles) {
      void this.stop('max-cycles-reached');
      return;
    }

    if (this.timerId) {
      clearTimeout(this.timerId);
    }

    this.timerId = setTimeout(() => {
      void this.runSingleCycle()
        .then(() => {
          if (this.active) {
            this.scheduleNextCycle();
          }
        })
        .catch(async (error) => {
          this.lastError =
            error instanceof Error
              ? error.message
              : String(error ?? 'Unknown error');
          await this.stop('cycle-failed');
        });
    }, this.intervalMs);
  }

  async runSingleCycle() {
    if (!this.active || this.running) {
      return null;
    }

    if (this.maxCycles > 0 && this.completedCycles >= this.maxCycles) {
      await this.stop('max-cycles-reached');
      return null;
    }

    this.running = true;
    this.currentCycle = this.completedCycles + 1;

    try {
      const progressResult = await this.manager.runMagnusProgressReport(
        this.personalityId,
        {
          trigger: 'start-auto-train',
        }
      );
      const weakestCategory =
        progressResult.progressReport?.weakestCategories?.[0] ?? 'tactics';
      const trainingCycleResult = await this.manager.runMagnusTrainingCycle(
        this.personalityId,
        {
          topic: `training-cycle ${weakestCategory}:4`,
          trigger: 'start-auto-train',
        }
      );
      const engineEvaluationResult = await this.manager.runMagnusEvaluation(
        this.personalityId,
        {
          topic: 'engine-evaluation:4',
          trigger: 'start-auto-train',
          useEngine: true,
        }
      );
      const vishvaAnalysisResult = await this.manager.runMagnusVishvaAnalysis(
        this.personalityId,
        {
          trigger: 'start-auto-train',
        }
      );
      const applyResult = await this.manager.applyMagnusAutoTrainProposals(
        this.personalityId,
        vishvaAnalysisResult.vishvaAnalysis?.proposals ?? []
      );
      const cycleSummary = {
        cycleNumber: this.currentCycle,
        timestamp: new Date().toISOString(),
        preCycleAccuracy: Number(
          progressResult.progressReport?.overallAccuracy ?? 0
        ),
        postCycleAccuracy: Number(
          trainingCycleResult.trainingCycle?.postCycleAccuracy ??
            progressResult.progressReport?.overallAccuracy ??
            0
        ),
        focusCategory: weakestCategory,
        exercisesCompleted:
          trainingCycleResult.trainingCycle?.sessions?.length ?? 0,
        engineComparison: {
          magnusMatchesEngine: Number(
            engineEvaluationResult.evaluationResult?.engineComparison
              ?.engineMatches ?? 0
          ),
          totalCompared: Number(
            engineEvaluationResult.evaluationResult?.engineComparison?.total ??
              0
          ),
        },
        vishvaProposals: Number(
          vishvaAnalysisResult.vishvaAnalysis?.proposals?.length ?? 0
        ),
        appliedProposals: Number(applyResult.appliedProposals ?? 0),
      };

      await this.manager.recordMagnusAutonomousCycle(
        this.personalityId,
        cycleSummary,
        {
          trigger: 'start-auto-train',
        }
      );

      this.completedCycles += 1;
      this.lastCycleSummary = cycleSummary;
      this.lastError = null;

      if (this.maxCycles > 0 && this.completedCycles >= this.maxCycles) {
        await this.stop('max-cycles-reached');
      }

      return cycleSummary;
    } finally {
      this.running = false;
    }
  }

  async getCycleHistory(limit = 10) {
    const ledger = new LearningLedger();
    await ledger.init();

    return (
      Array.isArray(ledger.state?.atmanEvents) ? ledger.state.atmanEvents : []
    )
      .filter(
        (event) =>
          String(event?.kind ?? '').trim() === 'magnus-autonomous-cycle' &&
          String(event?.personalityId ?? '').trim() === this.personalityId
      )
      .slice(-Math.max(1, Number(limit ?? 10) || 10))
      .map(normalizeCyclePayload);
  }

  async getImprovementTrend() {
    const ledger = new LearningLedger();
    await ledger.init();

    return (
      Array.isArray(ledger.state?.atmanEvents) ? ledger.state.atmanEvents : []
    )
      .filter(
        (event) =>
          String(event?.kind ?? '').trim() === 'magnus-autonomous-cycle' &&
          String(event?.personalityId ?? '').trim() === this.personalityId
      )
      .map(normalizeCyclePayload)
      .sort((left, right) => left.cycleNumber - right.cycleNumber)
      .map((entry) => ({
        cycleNumber: entry.cycleNumber,
        timestamp: entry.timestamp,
        preCycleAccuracy: entry.preCycleAccuracy,
        postCycleAccuracy: entry.postCycleAccuracy,
        focusCategory: entry.focusCategory,
      }));
  }
}
