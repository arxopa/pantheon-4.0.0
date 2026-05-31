function buildAbortError() {
  const error = new Error('Agent job was cancelled.');
  error.name = 'AbortError';
  return error;
}

function summarizeParams(params = {}) {
  if (!params || typeof params !== 'object' || Array.isArray(params)) {
    return params;
  }

  const keys = Object.keys(params).slice(0, 12);
  const summary = {};

  for (const key of keys) {
    const value = params[key];

    if (
      value == null ||
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean'
    ) {
      summary[key] = value;
      continue;
    }

    if (Array.isArray(value)) {
      summary[key] = {
        kind: 'array',
        length: value.length,
      };
      continue;
    }

    summary[key] = {
      kind: typeof value,
      keys: Object.keys(value).slice(0, 8),
    };
  }

  return summary;
}

function formatError(error) {
  if (!error) {
    return null;
  }

  return {
    name: error.name ?? 'Error',
    message: error.message ?? 'Unknown agent queue error',
  };
}

export class AgentQueue {
  constructor(options = {}) {
    this.concurrency = Math.max(1, Number(options.concurrency ?? 2) || 2);
    this.historyLimit = Math.max(
      20,
      Number(options.historyLimit ?? 120) || 120
    );
    this.jobs = new Map();
    this.pendingJobIds = [];
    this.activeJobIds = new Set();
    this.auditSink =
      typeof options.auditSink === 'function' ? options.auditSink : null;
  }

  buildJobSnapshot(job, options = {}) {
    const includeResult = options.includeResult === true;

    return {
      id: job.id,
      agentName: job.agentName,
      method: job.method,
      status: job.status,
      createdAt: job.createdAt,
      startedAt: job.startedAt,
      finishedAt: job.finishedAt,
      durationMs:
        job.startedAt && job.finishedAt
          ? new Date(job.finishedAt).getTime() -
            new Date(job.startedAt).getTime()
          : null,
      trigger: job.trigger,
      personalityId: job.personalityId,
      userId: job.userId,
      summaryParams: job.summaryParams,
      error: job.error,
      result: includeResult ? (job.result ?? null) : undefined,
      cancellationRequested: Boolean(job.cancellationRequested),
    };
  }

  emitAudit(kind, job, details = {}) {
    if (!this.auditSink) {
      return;
    }

    this.auditSink(kind, this.buildJobSnapshot(job), details);
  }

  enqueue(options) {
    const job = {
      id: `agent-job-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      createdAt: new Date().toISOString(),
      startedAt: null,
      finishedAt: null,
      status: 'queued',
      agentName: options.agentName,
      method: options.method,
      trigger:
        options.context?.trigger ?? options.context?.source ?? 'agent-api',
      personalityId: options.context?.personalityId ?? null,
      userId: options.context?.userId ?? null,
      params: options.params ?? {},
      summaryParams: summarizeParams(options.params ?? {}),
      result: null,
      error: null,
      cancellationRequested: false,
      abortController: new AbortController(),
      handler: options.handler,
    };

    this.jobs.set(job.id, job);
    this.pendingJobIds.push(job.id);
    this.pruneFinishedJobs();
    this.emitAudit('queued', job);
    void this.pump();
    return this.buildJobSnapshot(job);
  }

  async pump() {
    while (
      this.activeJobIds.size < this.concurrency &&
      this.pendingJobIds.length > 0
    ) {
      const jobId = this.pendingJobIds.shift();
      const job = this.jobs.get(jobId);

      if (!job || job.status !== 'queued') {
        continue;
      }

      this.activeJobIds.add(job.id);
      void this.runJob(job);
    }
  }

  async runJob(job) {
    job.status = 'running';
    job.startedAt = new Date().toISOString();
    this.emitAudit('running', job);

    try {
      const result = await job.handler({
        signal: job.abortController.signal,
        jobId: job.id,
      });

      if (job.abortController.signal.aborted) {
        throw buildAbortError();
      }

      job.status = 'completed';
      job.result = result ?? null;
      job.finishedAt = new Date().toISOString();
      this.emitAudit('completed', job);
    } catch (error) {
      job.finishedAt = new Date().toISOString();

      if (error?.name === 'AbortError') {
        job.status = 'cancelled';
        job.error = formatError(error);
        this.emitAudit('cancelled', job);
      } else {
        job.status = 'failed';
        job.error = formatError(error);
        this.emitAudit('failed', job);
      }
    } finally {
      this.activeJobIds.delete(job.id);
      this.pruneFinishedJobs();
      void this.pump();
    }
  }

  pruneFinishedJobs() {
    const finishedJobs = [...this.jobs.values()].filter((job) =>
      ['completed', 'failed', 'cancelled'].includes(job.status)
    );

    if (finishedJobs.length <= this.historyLimit) {
      return;
    }

    const staleJobs = finishedJobs
      .sort(
        (left, right) =>
          new Date(left.finishedAt ?? left.createdAt).getTime() -
          new Date(right.finishedAt ?? right.createdAt).getTime()
      )
      .slice(0, finishedJobs.length - this.historyLimit);

    for (const job of staleJobs) {
      this.jobs.delete(job.id);
    }
  }

  getJob(jobId, options = {}) {
    const job = this.jobs.get(String(jobId ?? '').trim());

    if (!job) {
      return null;
    }

    return this.buildJobSnapshot(job, options);
  }

  cancelJob(jobId) {
    const job = this.jobs.get(String(jobId ?? '').trim());

    if (!job) {
      return null;
    }

    if (job.status === 'queued') {
      this.pendingJobIds = this.pendingJobIds.filter(
        (entry) => entry !== job.id
      );
      job.abortController.abort();
      job.status = 'cancelled';
      job.finishedAt = new Date().toISOString();
      job.error = formatError(buildAbortError());
      this.emitAudit('cancelled', job, { queuedOnly: true });
      return this.buildJobSnapshot(job, { includeResult: true });
    }

    if (job.status === 'running') {
      job.cancellationRequested = true;
      job.abortController.abort();
      this.emitAudit('cancellation-requested', job);
    }

    return this.buildJobSnapshot(job, { includeResult: true });
  }

  listJobs(options = {}) {
    const limit = Math.max(1, Math.min(200, Number(options.limit ?? 50) || 50));
    const status = String(options.status ?? '')
      .trim()
      .toLowerCase();
    const agentName = String(options.agentName ?? '')
      .trim()
      .toLowerCase();
    const filtered = [...this.jobs.values()].filter((job) => {
      if (status && job.status !== status) {
        return false;
      }

      if (agentName && job.agentName !== agentName) {
        return false;
      }

      return true;
    });

    const jobs = filtered
      .sort(
        (left, right) =>
          new Date(right.createdAt).getTime() -
          new Date(left.createdAt).getTime()
      )
      .slice(0, limit)
      .map((job) => this.buildJobSnapshot(job));

    return {
      total: filtered.length,
      jobs,
    };
  }

  getStatus() {
    const jobs = [...this.jobs.values()];
    return {
      concurrency: this.concurrency,
      queued: jobs.filter((job) => job.status === 'queued').length,
      running: jobs.filter((job) => job.status === 'running').length,
      completed: jobs.filter((job) => job.status === 'completed').length,
      failed: jobs.filter((job) => job.status === 'failed').length,
      cancelled: jobs.filter((job) => job.status === 'cancelled').length,
      total: jobs.length,
      recentJobs: this.listJobs({ limit: 12 }).jobs,
    };
  }
}
