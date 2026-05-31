import { execFile as execFileCallback } from 'node:child_process';
import {
  mkdir,
  readdir,
  readFile,
  rm,
  stat,
  statfs,
  writeFile,
} from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

import { PantheonWebScout } from '../../research/pantheon-web-scout.mjs';
import { LearningLedger } from '../../self_learning/learning-ledger.mjs';
import { BaseAgent } from '../base-agent.mjs';
import { isLichessConfigured } from '../magnus/lichess-bridge.mjs';
import { getBestMove } from '../magnus/stockfish-bridge.mjs';
import { listCurriculumExercises } from '../magnus/training-curriculum.mjs';

import { createProposalPrioritizer } from './proposal-prioritizer.mjs';
import { createSystemScheduler } from './system-scheduler.mjs';

const execFile = promisify(execFileCallback);

const REPO_ROOT = path.resolve(
  path.dirname(new URL(import.meta.url).pathname),
  '../../..'
);
const DEFAULT_INSPECTION_TARGETS = [
  'server/agents/vishva',
  'docs/vishva-agent.md',
];
const PROTECTED_SURFACES = new Set([
  'server/agent-runtime.mjs',
  'server/testing/beta-utils.mjs',
  'server/testing/soak-test.mjs',
  'server/research/pantheon-web-scout.mjs',
]);
const RESTORE_POINT_ROOT = path.join(
  REPO_ROOT,
  'data',
  'exports',
  'vishva',
  'restore-points'
);
const KNOWN_AGENT_QUERIES = {
  mathanalysis: 'node.js finite element analysis best practices 2025',
  lingvoanalysis: 'node.js language analysis pipeline best practices 2025',
  artanalysis: 'ai art critique pipeline best practices 2025',
  medicalanalysis: 'clinical decision support safety best practices 2025',
  legalanalysis: 'legal reasoning guardrails best practices 2025',
  economicanalysis: 'economic forecasting validation best practices 2025',
  webresearcher: 'web research evidence gathering best practices 2025',
  codereviewer: 'code review defect triage best practices 2025',
  codeanalysis: 'static analysis workflow best practices 2025',
  gametheoryanalysis: 'game theory simulation engine best practices 2025',
  'ethics-validator': 'ai ethics validation rule engine best practices 2025',
  'scheduler-optimizer': 'job scheduler reliability best practices 2025',
  magnus: 'chess curriculum evaluation best practices 2025',
  vishva: 'software architect proposal ranking best practices 2025',
};

function normalizeText(value) {
  return String(value ?? '').trim();
}

function createFallbackLearningLedger() {
  const ledgerPath = normalizeText(process.env.LEARNING_LEDGER_PATH);

  return new LearningLedger(ledgerPath ? { ledgerPath } : {});
}

function normalizeAgentName(value) {
  return normalizeText(value).toLowerCase();
}

function toArray(value) {
  return Array.isArray(value) ? value : [];
}

function toStringArray(value) {
  return toArray(value)
    .map((entry) => String(entry ?? '').trim())
    .filter(Boolean);
}

function toObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value
    : {};
}

function buildProposalId() {
  return `vishva-${Date.now().toString(36)}`;
}

function buildResearchSources(value) {
  return toArray(value).map((entry, index) => {
    if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
      return {
        title: String(entry.title ?? `source-${index + 1}`),
        type: String(entry.type ?? 'internal'),
        reference: String(entry.reference ?? entry.url ?? 'unknown'),
      };
    }

    return {
      title: `source-${index + 1}`,
      type: 'internal',
      reference: String(entry ?? 'unknown'),
    };
  });
}

function normalizeResearchSources(findings = []) {
  return toArray(findings).map((entry, index) => ({
    title: String(entry?.title ?? `source-${index + 1}`),
    type: String(entry?.sourceKind ?? entry?.type ?? 'external'),
    reference: String(entry?.url ?? entry?.reference ?? 'unknown'),
    snippet: String(entry?.snippet ?? ''),
    confidence:
      typeof entry?.confidence === 'number' ? entry.confidence : undefined,
  }));
}

function clampTargetCount(value, fallback = 2) {
  return Math.min(4, Math.max(1, Number(value ?? fallback) || fallback));
}

function computeAccuracy(correct, total) {
  return total > 0 ? Number(((correct / total) * 100).toFixed(2)) : 0;
}

function countBy(items, getKey) {
  const counts = {};

  for (const item of items) {
    const key = normalizeText(getKey(item));

    if (!key) {
      continue;
    }

    counts[key] = Number(counts[key] ?? 0) + 1;
  }

  return counts;
}

function computeSuccessRate(completed, total) {
  return total > 0 ? Number(((completed / total) * 100).toFixed(2)) : 0;
}

function normalizeSeverity(value, fallback = 'low') {
  const severity = normalizeText(value).toLowerCase();

  if (
    severity === 'critical' ||
    severity === 'high' ||
    severity === 'medium' ||
    severity === 'low'
  ) {
    return severity;
  }

  return fallback;
}

function severityScore(value) {
  switch (normalizeSeverity(value)) {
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

function riskScore(value) {
  switch (normalizeText(value).toLowerCase()) {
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
  const normalized = normalizeText(text).toLowerCase();

  if (
    normalized.includes('critical') ||
    normalized.includes('stability') ||
    normalized.includes('reliability') ||
    normalized.includes('safety')
  ) {
    return 3;
  }

  if (
    normalized.includes('improve') ||
    normalized.includes('raises') ||
    normalized.includes('reduce') ||
    normalized.includes('faster')
  ) {
    return 2;
  }

  return 1;
}

function sanitizeAutoApplyPlan(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }

  const writes = toArray(value.writes)
    .map((entry) => ({
      path: normalizeText(entry?.path),
      content: String(entry?.content ?? ''),
    }))
    .filter((entry) => entry.path);

  const validation = toObject(value.validationCommand);

  return {
    writes,
    validationCommand:
      normalizeText(validation.command) && Array.isArray(validation.args)
        ? {
            command: normalizeText(validation.command),
            args: validation.args.map((entry) => String(entry ?? '')),
            cwd: normalizeText(validation.cwd) || null,
          }
        : null,
  };
}

function serializeProposal(proposal = {}) {
  return createProposal(proposal);
}

function resolveProposalInput(params = {}, context = {}) {
  if (params.proposal && typeof params.proposal === 'object') {
    return createProposal(params.proposal);
  }

  const proposalId = normalizeText(params.proposalId);
  const candidateCollections = [
    params.availableProposals,
    context.availableProposals,
  ];

  for (const collection of candidateCollections) {
    const proposal = toArray(collection).find(
      (entry) => normalizeText(entry?.id) === proposalId
    );

    if (proposal && typeof proposal === 'object') {
      return createProposal(proposal);
    }
  }

  const ledgerProposal = findProposalInLedger(
    context.learningLedger,
    proposalId
  );

  if (ledgerProposal) {
    return ledgerProposal;
  }

  return null;
}

function findProposalInLedger(learningLedger, proposalId) {
  const normalizedProposalId = normalizeText(proposalId);

  if (!learningLedger?.getAgentEvents || !normalizedProposalId) {
    return null;
  }

  const events = learningLedger.getAgentEvents({
    agentName: 'vishva',
    limit: 100,
  }).events;

  for (const event of events) {
    const payload = toObject(event?.payload);
    const embeddedProposal = payload.proposal;

    if (
      embeddedProposal &&
      normalizeText(embeddedProposal.id) === normalizedProposalId
    ) {
      return createProposal(embeddedProposal);
    }
  }

  return null;
}

function classifyRuntimeIssue(kind = '', status = '', payload = {}) {
  const normalizedKind = normalizeText(kind).toLowerCase();
  const normalizedStatus = normalizeText(status).toLowerCase();
  const normalizedPayload = JSON.stringify(payload).toLowerCase();

  if (
    normalizedStatus === 'failed' ||
    normalizedKind.includes('error') ||
    normalizedPayload.includes('error')
  ) {
    return 'error';
  }

  if (
    normalizedKind.includes('timeout') ||
    normalizedPayload.includes('timeout')
  ) {
    return 'timeout';
  }

  return 'ok';
}

function parseAvailableDisk(snapshot) {
  const free = Number(snapshot?.bavail ?? snapshot?.bfree ?? 0);
  const blocks = Number(snapshot?.blocks ?? 0);
  const bsize = Number(snapshot?.bsize ?? snapshot?.frsize ?? 0);

  if (free <= 0 || blocks <= 0 || bsize <= 0) {
    return null;
  }

  const freeBytes = free * bsize;
  const totalBytes = blocks * bsize;

  return {
    freeBytes,
    totalBytes,
    freeGigabytes: Number((freeBytes / 1024 / 1024 / 1024).toFixed(2)),
    totalGigabytes: Number((totalBytes / 1024 / 1024 / 1024).toFixed(2)),
  };
}

function buildLowRiskAutoApplyProposals(proposals = []) {
  return toArray(proposals).filter(
    (proposal) =>
      normalizeText(proposal?.riskLevel).toLowerCase() === 'low' &&
      proposal?.protectedSurface !== true
  );
}

async function createFileRestorePoint(proposalId, writableTargets = []) {
  const timestamp = new Date().toISOString();
  const restoreDir = path.join(
    RESTORE_POINT_ROOT,
    `${normalizeText(proposalId) || 'proposal'}-${Date.now().toString(36)}`
  );
  const files = [];

  await mkdir(restoreDir, { recursive: true });

  for (const target of writableTargets) {
    const relativePath = toRepoRelative(target.absolutePath);

    try {
      const content = await readFile(target.absolutePath, 'utf8');
      const backupPath = path.join(restoreDir, `${relativePath}.bak`);
      await mkdir(path.dirname(backupPath), { recursive: true });
      await writeFile(backupPath, content, 'utf8');
      files.push({
        path: relativePath,
        existed: true,
        backupPath: path
          .relative(REPO_ROOT, backupPath)
          .split(path.sep)
          .join('/'),
      });
    } catch (error) {
      if (error?.code === 'ENOENT') {
        files.push({
          path: relativePath,
          existed: false,
          backupPath: null,
        });
        continue;
      }

      throw error;
    }
  }

  const metadata = {
    proposalId,
    createdAt: timestamp,
    restoreDir: path.relative(REPO_ROOT, restoreDir).split(path.sep).join('/'),
    files,
  };
  await writeFile(
    path.join(restoreDir, 'restore-point.json'),
    `${JSON.stringify(metadata, null, 2)}\n`,
    'utf8'
  );

  return metadata;
}

async function restoreFileRestorePoint(restorePoint) {
  const files = toArray(restorePoint?.files);
  const restoredFiles = [];

  for (const file of files) {
    const absolutePath = path.resolve(REPO_ROOT, file.path);

    if (file.existed && file.backupPath) {
      const backupAbsolutePath = path.resolve(REPO_ROOT, file.backupPath);
      const content = await readFile(backupAbsolutePath, 'utf8');
      await mkdir(path.dirname(absolutePath), { recursive: true });
      await writeFile(absolutePath, content, 'utf8');
      restoredFiles.push(file.path);
      continue;
    }

    await rm(absolutePath, { force: true });
    restoredFiles.push(file.path);
  }

  return {
    restoredFiles,
    restoreDir: restorePoint?.restoreDir ?? null,
  };
}

function findRestorePointEvent(events = [], proposalId) {
  const normalizedProposalId = normalizeText(proposalId);

  return toArray(events).find((entry) => {
    const payload = toObject(entry?.payload);
    const payloadProposalId = normalizeText(
      payload.proposalId ?? payload.rollback?.proposalId
    );
    const hasRestorePoint =
      payload.restorePoint &&
      typeof payload.restorePoint === 'object' &&
      !Array.isArray(payload.restorePoint);

    return payloadProposalId === normalizedProposalId && hasRestorePoint;
  });
}

async function runValidationSequence(validationCommand, options = {}) {
  const validations = [];

  if (options.fullValidation !== false) {
    validations.push(
      await runValidationCommand({
        command: 'npm',
        args: ['run', 'check'],
      })
    );

    validations.push(
      await runValidationCommand({
        command: 'npm',
        args: ['run', 'beta:test'],
      })
    );
  }

  if (validationCommand?.command) {
    validations.push(await runValidationCommand(validationCommand));
  }

  return {
    status: validations.every((entry) => entry.status === 'passed')
      ? 'passed'
      : validations.length === 0
        ? 'skipped'
        : 'failed',
    validations,
  };
}

async function createGitCommitForProposal(proposalId, writableTargets = []) {
  const targetPaths = writableTargets
    .map((entry) => entry.path)
    .filter(Boolean);

  if (targetPaths.length === 0) {
    return {
      status: 'skipped',
      commitSha: null,
      message: 'No writable targets were available for commit.',
    };
  }

  try {
    await execFile('git', ['add', ...targetPaths], {
      cwd: REPO_ROOT,
    });
    await execFile(
      'git',
      ['commit', '-m', `vishva: auto-apply ${proposalId}`],
      {
        cwd: REPO_ROOT,
      }
    );
    const { stdout } = await execFile('git', ['rev-parse', 'HEAD'], {
      cwd: REPO_ROOT,
    });

    return {
      status: 'committed',
      commitSha: normalizeText(stdout),
      message: `vishva: auto-apply ${proposalId}`,
    };
  } catch (error) {
    return {
      status: 'failed',
      commitSha: null,
      message: error instanceof Error ? error.message : 'Git commit failed.',
    };
  }
}

function buildGenericTargetFiles(agentName) {
  if (agentName === 'magnus') {
    return [
      'server/agents/magnus/magnus-agent.mjs',
      'server/agents/magnus/training-curriculum.mjs',
    ];
  }

  if (agentName === 'vishva') {
    return ['server/agents/vishva/vishva-agent.mjs'];
  }

  if (agentName === 'webresearcher') {
    return [
      'server/agents/webresearcher-agent.mjs',
      'server/agents/specialist-agent-registry.mjs',
    ];
  }

  if (agentName === 'codereviewer') {
    return [
      'server/agents/codereviewer-agent.mjs',
      'server/agents/specialist-agent-registry.mjs',
    ];
  }

  return ['server/agents/specialist-agent-registry.mjs'];
}

function buildKnownPracticeQuery(agentName, catalogEntry, context = {}) {
  const explicitQuery = normalizeText(context.query);

  if (explicitQuery) {
    return explicitQuery;
  }

  if (KNOWN_AGENT_QUERIES[agentName]) {
    return KNOWN_AGENT_QUERIES[agentName];
  }

  const tags = toStringArray(catalogEntry?.tags).join(' ');
  const description = normalizeText(catalogEntry?.description);
  return `${agentName} ${description} ${tags} best practices 2025`;
}

function buildGenericIssues(agentName, metrics = {}) {
  const issues = [];

  if (metrics.invocationCount === 0) {
    issues.push({
      severity: 'medium',
      title: `${agentName} lacks recent runtime usage`,
      detail:
        'No recent agent invocations were found in the bounded ledger window.',
    });
  }

  if (metrics.failedCount > 0) {
    issues.push({
      severity: metrics.failedCount >= 3 ? 'high' : 'medium',
      title: `${agentName} recorded runtime failures`,
      detail: `${agentName} has ${metrics.failedCount} failed agent event(s) in the recent ledger window.`,
    });
  }

  if (metrics.relatedProposalCount > 0) {
    issues.push({
      severity: 'low',
      title: `${agentName} already has pending Vishva proposals`,
      detail: `Found ${metrics.relatedProposalCount} related Vishva proposal event(s) for ${agentName}.`,
    });
  }

  if (toArray(metrics.recentErrors).length > 0) {
    issues.push({
      severity: 'medium',
      title: `${agentName} exposes recent error messages`,
      detail: toArray(metrics.recentErrors)
        .slice(0, 2)
        .map((entry) => normalizeText(entry))
        .join(' | '),
    });
  }

  if (issues.length > 0) {
    return issues;
  }

  return [
    {
      severity: 'low',
      title: `${agentName} stays healthy in the recent bounded sample`,
      detail:
        'No critical issues were detected, but Vishva can still propose incremental hardening.',
    },
  ];
}

function buildGenericAgentProposals(params = {}) {
  const agentName = normalizeAgentName(params.agentName);
  const metrics = params.metrics ?? {};
  const issues = Array.isArray(params.issues) ? params.issues : [];
  const relatedFiles = buildGenericTargetFiles(agentName);
  const worstIssue = [...issues].sort(
    (left, right) =>
      severityScore(right.severity) - severityScore(left.severity)
  )[0] ?? { severity: 'low', title: 'No issues detected' };

  return [
    createProposal({
      id: `vishva-agent-${agentName}-${Date.now().toString(36)}`,
      targetSubsystem: `${agentName}-specialist-layer`,
      targetFiles: relatedFiles,
      summary: `Поднять observability и bounded hardening для ${agentName}.`,
      rationale: `${worstIssue.title}. Runtime sample: ${metrics.invocationCount ?? 0} call(s), success rate ${metrics.successRate ?? 0}%.`,
      expectedBenefit:
        worstIssue.severity === 'high' || worstIssue.severity === 'critical'
          ? 'Improves reliability and reduces repeated runtime failures for the agent.'
          : 'Keeps the agent observable and easier to improve through narrow follow-up slices.',
      riskLevel:
        worstIssue.severity === 'high' || worstIssue.severity === 'critical'
          ? 'medium'
          : 'low',
      protectedSurface: false,
      validationStatus:
        Number(metrics.invocationCount ?? 0) > 0 ? 'draft' : 'needs-more-data',
      taraDecision: 'review-required',
      ganeshaAssessment:
        'Proposal stays inside additive specialist surfaces and avoids protected runtime files.',
      rollbackNotes:
        'Rollback is bounded to the specialist module or its nearby tests and docs.',
      candidateDiffSummary:
        'Extend bounded metrics, validation, or heuristics for the specific specialist agent without touching protected runtime seams.',
    }),
  ];
}

function computeCriticality(report = {}) {
  const issueScore = toArray(report.issues).reduce(
    (sum, issue) => sum + severityScore(issue.severity),
    0
  );
  const failureScore = Number(report.metrics?.failedCount ?? 0) * 2;
  return issueScore + failureScore;
}

function findRelatedProposalEvents(agentEvents = [], agentName) {
  const normalizedAgentName = normalizeAgentName(agentName);

  return toArray(agentEvents).filter((entry) => {
    const payload = toObject(entry?.payload);
    const targetSubsystem = normalizeText(
      payload.targetSubsystem
    ).toLowerCase();
    const targetFiles = toStringArray(payload.targetFiles)
      .join(' ')
      .toLowerCase();
    return (
      targetSubsystem.includes(normalizedAgentName) ||
      targetFiles.includes(normalizedAgentName)
    );
  });
}

function buildApplyEventPayload(result = {}) {
  return {
    proposalId: result.proposalId ?? null,
    restorePoint: result.restorePoint ?? null,
    writtenFiles: toStringArray(result.writtenFiles),
    validation: result.validation ?? null,
    rollback: result.rollback ?? null,
    commit: result.commit ?? null,
  };
}

async function createGitRestorePoint(label) {
  try {
    const { stdout } = await execFile('git', ['stash', 'create', label], {
      cwd: REPO_ROOT,
    });
    const reference = normalizeText(stdout);

    if (!reference) {
      return null;
    }

    await execFile('git', ['stash', 'store', '-m', label, reference], {
      cwd: REPO_ROOT,
    });

    return {
      kind: 'git-stash',
      label,
      reference,
    };
  } catch (error) {
    return {
      kind: 'git-stash',
      label,
      reference: null,
      error: error instanceof Error ? error.message : 'Restore point failed',
    };
  }
}

async function runValidationCommand(validationCommand) {
  if (!validationCommand?.command) {
    return {
      status: 'skipped',
      command: null,
      output: null,
    };
  }

  try {
    const { stdout, stderr } = await execFile(
      validationCommand.command,
      validationCommand.args ?? [],
      {
        cwd:
          validationCommand.cwd && normalizeText(validationCommand.cwd)
            ? path.resolve(REPO_ROOT, validationCommand.cwd)
            : REPO_ROOT,
      }
    );

    return {
      status: 'passed',
      command: [validationCommand.command, ...(validationCommand.args ?? [])],
      output: normalizeText(`${stdout}\n${stderr}`),
    };
  } catch (error) {
    return {
      status: 'failed',
      command: [validationCommand.command, ...(validationCommand.args ?? [])],
      output:
        error instanceof Error ? normalizeText(error.message) : 'Unknown error',
    };
  }
}

function resolveWritableTargets(writes = []) {
  return toArray(writes).map((entry) => {
    const relativePath = normalizeText(entry.path);
    const absolutePath = path.resolve(REPO_ROOT, relativePath);
    const repoRelative = toRepoRelative(absolutePath);

    return {
      path: repoRelative,
      absolutePath,
      content: String(entry.content ?? ''),
      blocked:
        !repoRelative ||
        repoRelative.startsWith('..') ||
        PROTECTED_SURFACES.has(repoRelative),
    };
  });
}

function sortByCreatedAt(entries) {
  return [...entries].sort((left, right) =>
    String(left.createdAt ?? '').localeCompare(String(right.createdAt ?? ''))
  );
}

function normalizeMagnusEvaluationEvent(event) {
  const payload = event?.payload ?? {};

  return {
    createdAt: String(
      event?.createdAt ?? payload.timestamp ?? new Date().toISOString()
    ),
    accuracy: Number(payload.accuracy ?? 0),
    byCategory: payload.byCategory ?? {},
    byDifficulty: payload.byDifficulty ?? {},
    totalPositions: Number(payload.totalPositions ?? 0),
    useEngine: Boolean(payload.useEngine),
    engineComparison: payload.engineComparison ?? null,
  };
}

function normalizeMagnusTrainingCycleEvent(event) {
  const payload = event?.payload ?? {};

  return {
    createdAt: String(
      event?.createdAt ?? payload.createdAt ?? new Date().toISOString()
    ),
    focusCategory: String(payload.focusCategory ?? '')
      .trim()
      .toLowerCase(),
    preCycleAccuracy: Number(payload.preCycleAccuracy ?? 0),
    postCycleAccuracy: Number(payload.postCycleAccuracy ?? 0),
    accuracyDelta: Number(payload.accuracyDelta ?? 0),
    weakestCategoriesBefore: toStringArray(payload.weakestCategoriesBefore),
    weakestCategoriesAfter: toStringArray(payload.weakestCategoriesAfter),
  };
}

function buildMagnusCategoryTrends(evaluations) {
  const trends = {};

  for (const evaluation of evaluations) {
    for (const [category, stats] of Object.entries(
      evaluation.byCategory ?? {}
    )) {
      const bucket = trends[category] ?? [];
      bucket.push({
        createdAt: evaluation.createdAt,
        accuracy: Number(stats?.accuracy ?? 0),
        total: Number(stats?.total ?? 0),
      });
      trends[category] = bucket;
    }
  }

  return Object.fromEntries(
    Object.entries(trends).map(([category, entries]) => {
      const ordered = sortByCreatedAt(entries);
      const first = ordered[0] ?? null;
      const last = ordered.at(-1) ?? null;

      return [
        category,
        {
          latestAccuracy: Number(last?.accuracy ?? 0),
          delta: Number(
            ((last?.accuracy ?? 0) - (first?.accuracy ?? 0)).toFixed(2)
          ),
          sampleCount: ordered.length,
          points: ordered.map((entry) => ({
            date: entry.createdAt.slice(0, 10),
            accuracy: entry.accuracy,
            total: entry.total,
          })),
        },
      ];
    })
  );
}

function buildMagnusPlateauCategories(categoryTrends, trainingCycles) {
  return Object.entries(categoryTrends)
    .filter(([, trend]) => trend.sampleCount >= 2)
    .filter(([category, trend]) => {
      const relatedCycleCount = trainingCycles.filter(
        (cycle) =>
          cycle.focusCategory === category ||
          cycle.weakestCategoriesBefore.includes(category) ||
          cycle.weakestCategoriesAfter.includes(category)
      ).length;

      return relatedCycleCount > 0 && trend.delta <= 0;
    })
    .sort((left, right) => left[1].latestAccuracy - right[1].latestAccuracy)
    .map(([category]) => category);
}

function buildMagnusProposalTemplate(category, trend, advancedCoverageCount) {
  switch (category) {
    case 'pressure':
      return {
        summary:
          'Добавить 5 новых позиций на prophylaxis и preventive pressure.',
        rationale: `Категория pressure застряла на ${trend.latestAccuracy}% при delta ${trend.delta}. Magnus упирается в прямое давление, но не всегда предупреждает контригру заранее.`,
        candidateDiffSummary:
          'Expand stage-8 prophylaxis material and add harder pressure-to-prophylaxis transitions in the evaluation set.',
      };
    case 'endgame':
      return {
        summary: 'Добавить 5 новых позиций на zugzwang и waiting moves.',
        rationale: `Категория endgame не показывает роста после циклов обучения. Zugzwang-паттерны остаются узким местом при переходе к техническим окончаниям.`,
        candidateDiffSummary:
          'Grow the advanced zugzwang subsection and connect it to bounded engine-evaluation samples.',
      };
    case 'strategy':
      return {
        summary:
          'Добавить 5 новых позиций на minority attack и bishop pair vs knight pair.',
        rationale: `Категория strategy растёт медленно. Нужны более структурные темы, где план важнее одной тактики.`,
        candidateDiffSummary:
          'Increase stage-8 strategic structural drills and raise their evaluation visibility.',
      };
    case 'sacrifices':
      return {
        summary: 'Добавить 3 новые позиции на complex sacrifices.',
        rationale: `Категория sacrifices не стабилизировалась. Magnus всё ещё слабо переносит жертву из тактического паттерна в позиционную компенсацию.`,
        candidateDiffSummary:
          'Add deeper complex-sacrifice exercises and verify them with engine comparison.',
      };
    case 'advanced':
      return {
        summary:
          'Усложнить Stage 8 и добавить ещё 5 advanced evaluation позиций.',
        rationale: `В advanced-срезе уже есть ${advancedCoverageCount} упражнений, но рост зафиксировался. Нужен более высокий потолок сложности и больше контрольных позиций.`,
        candidateDiffSummary:
          'Increase advanced stage difficulty and extend the advanced evaluation subset.',
      };
    default:
      return {
        summary: `Добавить 5 новых позиций для категории ${category}.`,
        rationale: `Категория ${category} показывает plateau: latest ${trend.latestAccuracy}%, delta ${trend.delta}. Magnus нужны новые bounded patterns для выхода из плато.`,
        candidateDiffSummary: `Expand curriculum and evaluation coverage for ${category}.`,
      };
  }
}

function buildMagnusImprovementProposals(params = {}) {
  const plateauCategories = toStringArray(params.plateauCategories);
  const categoryTrends = params.categoryTrends ?? {};
  const evaluationCount = Number(params.evaluationCount ?? 0);
  const advancedCoverageCount = Number(params.advancedCoverageCount ?? 0);
  const fallbackCategories = Object.entries(categoryTrends)
    .sort((left, right) => left[1].latestAccuracy - right[1].latestAccuracy)
    .slice(0, 2)
    .map(([category]) => category);
  const selectedCategories =
    plateauCategories.length > 0
      ? plateauCategories.slice(0, 3)
      : fallbackCategories;
  const proposals = selectedCategories.map((category, index) => {
    const trend = categoryTrends[category] ?? {
      latestAccuracy: 0,
      delta: 0,
    };
    const template = buildMagnusProposalTemplate(
      category,
      trend,
      advancedCoverageCount
    );

    return createProposal({
      id: `vishva-magnus-${category}-${Date.now().toString(36)}-${index}`,
      targetSubsystem: 'magnus-chess',
      targetFiles: [
        'server/agents/magnus/training-curriculum.mjs',
        'server/agents/magnus/evaluation-dataset.json',
      ],
      summary: template.summary,
      rationale: template.rationale,
      expectedBenefit:
        'Raises Magnus coverage where evaluation trends show weak or stagnant progress.',
      riskLevel: 'low',
      protectedSurface: false,
      validationStatus: evaluationCount > 0 ? 'draft' : 'needs-more-data',
      taraDecision: 'review-required',
      ganeshaAssessment:
        'Low implementation risk because the proposal stays inside curriculum and evaluation assets.',
      rollbackNotes:
        'Rollback only requires removing the added curriculum and evaluation positions if the proposal proves noisy.',
      researchSources: [
        {
          title: 'magnus-progress-trends',
          type: 'internal',
          reference: 'LearningLedger/magnus-evaluation + magnus-training-cycle',
        },
      ],
      candidateDiffSummary: template.candidateDiffSummary,
    });
  });

  if (proposals.length > 0) {
    return proposals;
  }

  return [
    createProposal({
      targetSubsystem: 'magnus-chess',
      targetFiles: [
        'server/agents/magnus/training-curriculum.mjs',
        'server/agents/magnus/evaluation-dataset.json',
      ],
      summary: 'Собрать больше engine-evaluation данных для Magnus.',
      rationale:
        'Недостаточно исторических оценок, чтобы надёжно выделить plateau категории. Сначала нужен более плотный evaluation baseline.',
      expectedBenefit:
        'Makes future Vishva proposals evidence-backed instead of speculative.',
      riskLevel: 'low',
      protectedSurface: false,
      validationStatus: 'needs-more-data',
      taraDecision: 'review-required',
      ganeshaAssessment:
        'Data collection first is safer than forcing curriculum edits from a thin sample.',
      rollbackNotes:
        'No rollback needed because the proposal is observational.',
      researchSources: [
        {
          title: 'magnus-progress-trends',
          type: 'internal',
          reference: 'LearningLedger/magnus-evaluation + magnus-training-cycle',
        },
      ],
      candidateDiffSummary:
        'Run more engine-evaluation and training-cycle sessions before changing the curriculum again.',
    }),
  ];
}

function buildGameDomainProposals(params = {}) {
  const domainProgress = params.domainProgress ?? {};
  const entries = Object.entries(domainProgress)
    .filter(([, stats]) => Number(stats?.sessionsRun ?? 0) > 0)
    .sort(
      (left, right) =>
        Number(left[1]?.accuracy ?? 0) - Number(right[1]?.accuracy ?? 0)
    );
  const weakest = entries[0] ?? null;
  const strongest = entries.at(-1) ?? null;

  if (!weakest) {
    return [
      createProposal({
        targetSubsystem: 'game-solver-multi-game',
        targetFiles: [
          'server/agents/sudoku/training-curriculum.mjs',
          'server/agents/go/training-curriculum.mjs',
          'server/agents/shogi/training-curriculum.mjs',
        ],
        summary: 'Сначала собрать больше multi-game training history.',
        rationale:
          'Пока нет достаточной истории Sudoku/Go/Shogi, Vishva не может предложить достоверный кросс-доменный перенос паттернов.',
        expectedBenefit:
          'Makes later cross-domain proposals evidence-backed instead of speculative.',
        riskLevel: 'low',
        protectedSurface: false,
        validationStatus: 'needs-more-data',
        taraDecision: 'review-required',
        ganeshaAssessment:
          'Collecting more bounded drills is safer than changing curricula from a thin sample.',
        rollbackNotes:
          'No rollback needed because the proposal is observational.',
        researchSources: [
          {
            title: 'game-progress',
            type: 'internal',
            reference: 'templateProgress.domainProgress',
          },
        ],
        candidateDiffSummary:
          'Run more Sudoku, Go, and Shogi drills before extending cross-domain mappings.',
      }),
    ];
  }

  return [
    createProposal({
      id: `vishva-game-${weakest[0]}-${Date.now().toString(36)}`,
      targetSubsystem: 'game-solver-multi-game',
      targetFiles: [
        `server/agents/${weakest[0]}/training-curriculum.mjs`,
        'server/dialog/atman-personality-manager.mjs',
      ],
      summary: `Поднять ${weakest[0]} через перенос паттернов из ${strongest?.[0] ?? weakest[0]}.`,
      rationale: `Сейчас weakest domain — ${weakest[0]} (${weakest[1].accuracy}%), strongest — ${strongest?.[0] ?? weakest[0]} (${strongest?.[1]?.accuracy ?? weakest[1].accuracy}%). Vishva предлагает использовать сильный домен как источник объяснимых привычек решения.`,
      expectedBenefit:
        'Improves weak game domains by borrowing bounded heuristics from stronger ones instead of starting each domain from scratch.',
      riskLevel: 'low',
      protectedSurface: false,
      validationStatus: 'draft',
      taraDecision: 'review-required',
      ganeshaAssessment:
        'The proposal stays inside additive curricula and progress summaries, so implementation risk is low.',
      rollbackNotes:
        'Rollback only requires removing the extra drills or transfer hints if they do not improve the weakest domain.',
      researchSources: [
        {
          title: 'game-progress',
          type: 'internal',
          reference: 'templateProgress.domainProgress',
        },
      ],
      candidateDiffSummary:
        'Add 2-3 transfer drills and explicit comparison notes between the strongest and weakest game domains.',
    }),
  ];
}

function toRepoRelative(resolvedPath) {
  return path.relative(REPO_ROOT, resolvedPath).split(path.sep).join('/');
}

async function inspectFileTarget(targetPath, relativePath) {
  const content = await readFile(targetPath, 'utf8');
  const lines = content.split('\n');

  return {
    target: relativePath,
    kind: 'file',
    lineCount: lines.length,
    characterCount: content.length,
    preview: lines.slice(0, 3).join('\n').trim(),
    observations: [
      `File contains ${lines.length} line(s).`,
      `File preview captured from ${relativePath}.`,
    ],
  };
}

async function inspectDirectoryTarget(targetPath, relativePath) {
  const entries = await readdir(targetPath, { withFileTypes: true });
  const children = entries
    .slice(0, 8)
    .map((entry) => `${entry.name}${entry.isDirectory() ? '/' : ''}`);

  return {
    target: relativePath,
    kind: 'directory',
    entryCount: entries.length,
    children,
    observations: [
      `Directory contains ${entries.length} immediate entr${entries.length === 1 ? 'y' : 'ies'}.`,
      `Inspection remained bounded to the immediate directory surface.`,
    ],
  };
}

function createProposal(params = {}) {
  return {
    id: String(params.id ?? buildProposalId()),
    createdAt: String(params.createdAt ?? new Date().toISOString()),
    agent: 'vishva',
    targetSubsystem: String(params.targetSubsystem ?? 'unknown-subsystem'),
    targetFiles: toStringArray(params.targetFiles),
    summary: String(params.summary ?? 'No proposal summary provided yet.'),
    rationale: String(
      params.rationale ??
        'Structured proposal scaffold prepared for later Vishva slices.'
    ),
    expectedBenefit: String(
      params.expectedBenefit ??
        'Clarifies a possible bounded improvement before implementation.'
    ),
    riskLevel: String(params.riskLevel ?? 'low'),
    protectedSurface: Boolean(params.protectedSurface),
    validationStatus: String(params.validationStatus ?? 'pending'),
    taraDecision: String(params.taraDecision ?? 'review-required'),
    ganeshaAssessment: String(
      params.ganeshaAssessment ??
        'Assessment pending in a later validation slice.'
    ),
    rollbackNotes: String(
      params.rollbackNotes ??
        'No rollback action required because Slice 2 does not apply changes.'
    ),
    researchSources: buildResearchSources(params.researchSources),
    candidateDiff: params.candidateDiff ?? null,
    candidateDiffSummary: String(
      params.candidateDiffSummary ?? 'No diff generated in Slice 2.'
    ),
    autoApplyPlan: sanitizeAutoApplyPlan(params.autoApplyPlan),
  };
}

function buildProposalEvent(proposal, context = {}) {
  return {
    id: `vishva-proposal-${proposal.id}`,
    createdAt: proposal.createdAt,
    kind: 'proposal-generated',
    personalityId: context.personalityId ?? null,
    userId: context.userId ?? null,
    agentName: 'vishva',
    method: 'generateProposals',
    jobId: context.jobId ?? null,
    status: 'completed',
    trigger: context.trigger ?? 'vishva-generate-proposals',
    payload: {
      proposal: serializeProposal(proposal),
      proposalId: proposal.id,
      targetSubsystem: proposal.targetSubsystem,
      targetFiles: proposal.targetFiles,
      riskLevel: proposal.riskLevel,
      protectedSurface: proposal.protectedSurface,
      validationStatus: proposal.validationStatus,
      taraDecision: proposal.taraDecision,
      ganeshaAssessment: proposal.ganeshaAssessment,
    },
  };
}

export class VishvaAgent extends BaseAgent {
  constructor(options = {}) {
    super({
      name: 'vishva',
      description:
        'Creative specialist agent for bounded codebase analysis and proposal scaffolding.',
      tags: ['creative', 'architecture', 'analysis', 'proposal'],
      recommendedPersonalityClasses: ['Архитектор', 'Стратег', 'Программист'],
      recommendedPersonalityIds: ['architect'],
      notes: [
        'Vishva MVP Slice 1 exposes only a minimal scaffold without repository mutation.',
      ],
      queue: options.queue ?? null,
    });

    this.webScout = options.webScout ?? null;
    this.defaultScoutOptions = options.defaultScoutOptions ?? {};
    this.sandboxManager = options.sandboxManager ?? null;
    this.personalityManager = options.personalityManager ?? null;
    this.learningLedger =
      options.learningLedger ??
      this.personalityManager?.learningLedger ??
      createFallbackLearningLedger();
    this.agentRegistry = options.agentRegistry ?? null;
    this.multiModelRouter = options.multiModelRouter ?? null;
    this.prioritizer = options.prioritizer ?? createProposalPrioritizer();
    this.systemScheduler = options.systemScheduler ?? null;
    this.learningLedgerInitialized = false;
  }

  setAgentRegistry(agentRegistry) {
    this.agentRegistry = agentRegistry;
  }

  setMultiModelRouter(multiModelRouter) {
    this.multiModelRouter = multiModelRouter;
  }

  getSystemScheduler() {
    if (!this.systemScheduler) {
      this.systemScheduler = createSystemScheduler({
        vishva: this,
        learningLedger: this.learningLedger,
        prioritizer: this.prioritizer,
      });
    }

    return this.systemScheduler;
  }

  getAgentCatalogEntries() {
    return Array.isArray(this.agentRegistry?.listAgents?.())
      ? this.agentRegistry.listAgents()
      : [];
  }

  findCatalogEntry(agentName) {
    const normalizedAgentName = normalizeAgentName(agentName);
    return (
      this.getAgentCatalogEntries().find(
        (entry) => normalizeAgentName(entry.name) === normalizedAgentName
      ) ?? null
    );
  }

  getWebScout() {
    if (this.webScout) {
      return this.webScout;
    }

    this.webScout = new PantheonWebScout({
      maxFindings: 3,
      ...this.defaultScoutOptions,
    });

    return this.webScout;
  }

  async analyzeCodebase(params = {}) {
    return {
      summary:
        'Vishva Slice 1 scaffold is registered and ready for bounded codebase analysis in later slices.',
      filesCount: Number.isFinite(params.filesCount) ? params.filesCount : 0,
    };
  }

  async ensureLearningLedgerReady() {
    if (!this.learningLedger || this.learningLedgerInitialized) {
      return;
    }

    if (typeof this.learningLedger.init === 'function') {
      await this.learningLedger.init();
    }

    this.learningLedgerInitialized = true;
  }

  async generateProposals(params = {}, context = {}) {
    const agentName = normalizeAgentName(
      params.agentName ?? params.analysis?.agentName
    );
    const analysis =
      params.analysis && typeof params.analysis === 'object'
        ? params.analysis
        : {};
    const externalResearch =
      params.externalResearch && typeof params.externalResearch === 'object'
        ? params.externalResearch
        : agentName
          ? await this.researchBestPractices(
              {
                agentName,
                context: params.researchContext ?? {},
                skipLiveResearch: Boolean(params.skipLiveResearch),
              },
              context
            )
          : null;
    const webKnowledge =
      params.webKnowledge && typeof params.webKnowledge === 'object'
        ? params.webKnowledge
        : {};
    const incomingProposals = toArray(params.proposals);
    const proposals =
      incomingProposals.length > 0
        ? incomingProposals.map((proposal) => createProposal(proposal))
        : agentName
          ? buildGenericAgentProposals({
              agentName,
              metrics: params.metrics ?? {},
              issues: params.issues ?? [],
            })
          : [
              createProposal({
                targetSubsystem: String(
                  analysis.targetSubsystem ??
                    params.targetSubsystem ??
                    'specialist-agent-layer'
                ),
                targetFiles: toStringArray(
                  analysis.targetFiles ??
                    params.targetFiles ?? [
                      'server/agents/vishva/vishva-agent.mjs',
                    ]
                ),
                summary:
                  'Introduce a structured Vishva proposal contract before adding research and mutation flows.',
                rationale:
                  'Slice 2 needs a stable proposal shape so later research, repository inspection, and ledger recording can reuse the same object contract.',
                expectedBenefit:
                  'Keeps later Vishva slices additive and machine-readable instead of relying on free-form suggestion text.',
                riskLevel: String(params.riskLevel ?? 'low'),
                protectedSurface: Boolean(params.protectedSurface),
                validationStatus: String(params.validationStatus ?? 'draft'),
                taraDecision: String(params.taraDecision ?? 'review-required'),
                ganeshaAssessment: String(
                  params.ganeshaAssessment ??
                    'Low implementation risk for a non-mutating contract-only slice.'
                ),
                rollbackNotes: String(
                  params.rollbackNotes ??
                    'Rollback is limited to removing the contract output shape if later slices change direction.'
                ),
                researchSources: params.researchSources ??
                  webKnowledge.sources ?? [
                    'docs/deepseek-vishva-mvp-implementation-backlog-2026-05-23.md',
                  ],
                candidateDiffSummary: String(
                  params.candidateDiffSummary ??
                    'Return structured proposal objects from Vishva without adding routes or repository mutation.'
                ),
              }),
            ];

    const combinedSources = [
      ...toArray(webKnowledge.sources),
      ...toArray(externalResearch?.sources),
    ];
    const normalizedProposals = proposals.map((proposal) =>
      createProposal({
        ...proposal,
        researchSources:
          combinedSources.length > 0
            ? combinedSources
            : proposal.researchSources,
      })
    );

    let recordedProposalEventCount = 0;

    if (this.learningLedger?.recordAgentEvent) {
      await this.ensureLearningLedgerReady();

      for (const proposal of normalizedProposals) {
        await this.learningLedger.recordAgentEvent(
          buildProposalEvent(proposal, context)
        );
        recordedProposalEventCount += 1;
      }
    }

    return {
      summary:
        'Vishva Slice 2 returns structured proposal objects for bounded review.',
      analysis,
      webKnowledge: {
        ...webKnowledge,
        externalResearch,
      },
      proposals: normalizedProposals,
      recordedProposalEventCount,
    };
  }

  async researchBestPractices(params = {}, context = {}) {
    const agentName = normalizeAgentName(params.agentName);
    const catalogEntry = this.findCatalogEntry(agentName);
    const query = buildKnownPracticeQuery(
      agentName,
      catalogEntry,
      toObject(params.context)
    );
    const research = params.skipLiveResearch
      ? {
          summary:
            'Vishva skipped live research and returned a bounded offline best-practice placeholder.',
          query,
          status: 'offline',
          sourceCount: 0,
          sources: [],
          errors: [],
        }
      : await this.researchPattern(
          {
            query,
            maxFindings: Number(params.maxFindings ?? 3),
            urls: toStringArray(params.urls),
          },
          context
        );
    const sources =
      research.sourceCount > 0
        ? research.sources
        : [
            {
              title: `${agentName}-best-practices-offline`,
              type: 'external-offline',
              reference: query,
              snippet:
                'PantheonWebScout returned no live findings, so Vishva kept the generated best-practice query as an offline research anchor.',
            },
          ];

    return {
      summary:
        sources.length > 0
          ? 'Vishva prepared bounded best-practice evidence for the selected agent.'
          : 'Vishva could not prepare best-practice evidence for the selected agent.',
      agentName,
      query,
      status: research.status ?? 'offline',
      sourceCount: sources.length,
      sources,
      errors: toStringArray(research.errors),
    };
  }

  async researchPattern(params = {}) {
    const query = String(params.query ?? '').trim();
    const urls = toStringArray(params.urls);
    const maxFindings = Math.min(
      3,
      Math.max(1, Number(params.maxFindings ?? 3) || 3)
    );

    if (!query && urls.length === 0) {
      return {
        summary:
          'Vishva Slice 3 needs a query or explicit URLs before bounded web research can run.',
        query,
        status: 'limited',
        sourceCount: 0,
        sources: [],
        errors: ['Missing research query or URLs.'],
        fetchResultPages: false,
      };
    }

    try {
      const report = await this.getWebScout().survey({
        query: query || urls.join(' '),
        taskId: String(params.taskId ?? 'vishva-research-pattern'),
        history: toArray(params.history),
        urls,
        maxFindings,
        fetchResultPages: false,
      });
      const sources = normalizeResearchSources(report.findings);

      return {
        summary:
          sources.length > 0
            ? 'Vishva Slice 3 gathered bounded external research sources.'
            : 'Vishva Slice 3 completed with no external findings and requires manual review.',
        query: report.query,
        status: String(report.status ?? 'limited'),
        sourceCount: sources.length,
        sources,
        errors: toStringArray(report.errors),
        fetchResultPages: false,
      };
    } catch (error) {
      return {
        summary:
          'Vishva Slice 3 degraded cleanly because bounded web research is unavailable.',
        query,
        status: 'offline',
        sourceCount: 0,
        sources: [],
        errors: [
          error instanceof Error ? error.message : 'Unknown web research error',
        ],
        fetchResultPages: false,
      };
    }
  }

  async inspectSurface(params = {}) {
    const requestedTargets = toStringArray(params.targets);
    const targets =
      requestedTargets.length > 0
        ? requestedTargets
        : DEFAULT_INSPECTION_TARGETS;
    const limitedTargets = targets.slice(
      0,
      clampTargetCount(params.maxTargets)
    );
    const observations = [];
    const errors = [];

    for (const target of limitedTargets) {
      const resolvedPath = path.resolve(REPO_ROOT, target);
      const relativePath = toRepoRelative(resolvedPath);

      if (
        relativePath.startsWith('..') ||
        path.isAbsolute(relativePath) ||
        relativePath === ''
      ) {
        errors.push(`Target is outside the repository boundary: ${target}`);
        continue;
      }

      try {
        const targetStat = await stat(resolvedPath);

        if (targetStat.isDirectory()) {
          observations.push(
            await inspectDirectoryTarget(resolvedPath, relativePath)
          );
          continue;
        }

        observations.push(await inspectFileTarget(resolvedPath, relativePath));
      } catch (error) {
        errors.push(
          error instanceof Error
            ? `${target}: ${error.message}`
            : `${target}: inspection failed`
        );
      }
    }

    return {
      summary:
        observations.length > 0
          ? 'Vishva Slice 4 produced bounded repository-surface observations.'
          : 'Vishva Slice 4 could not inspect the requested repository targets.',
      scope: observations.length > 0 ? 'bounded-repository-surface' : 'limited',
      inspectedTargets: limitedTargets,
      observationCount: observations.length,
      observations,
      errors,
      mutatedFiles: [],
    };
  }

  async analyzeMagnusProgress(params = {}, context = {}) {
    const personalityId = String(params.personalityId ?? 'magnus').trim();

    if (!this.learningLedger) {
      return {
        summary:
          'Vishva could not analyze Magnus progress because no learning ledger instance is available.',
        personalityId,
        totalEvaluations: 0,
        totalTrainingCycles: 0,
        categoryTrends: {},
        plateauCategories: [],
        proposals: [],
        recordedProposalEventCount: 0,
      };
    }

    await this.ensureLearningLedgerReady();

    const evaluationEvents = sortByCreatedAt(
      this.learningLedger
        .getAtmanEvents({
          personalityId,
          kind: 'magnus-evaluation',
          limit: Number(params.limit ?? 100),
        })
        .events.map(normalizeMagnusEvaluationEvent)
    );
    const trainingCycleEvents = sortByCreatedAt(
      this.learningLedger
        .getAtmanEvents({
          personalityId,
          kind: 'magnus-training-cycle',
          limit: Number(params.limit ?? 100),
        })
        .events.map(normalizeMagnusTrainingCycleEvent)
    );
    const categoryTrends = buildMagnusCategoryTrends(evaluationEvents);
    const plateauCategories = buildMagnusPlateauCategories(
      categoryTrends,
      trainingCycleEvents
    );
    const advancedCoverageCount = listCurriculumExercises(
      'stage-8-advanced-concepts'
    ).length;
    const generated = await this.generateProposals(
      {
        analysis: {
          targetSubsystem: 'magnus-chess',
          targetFiles: [
            'server/agents/magnus/training-curriculum.mjs',
            'server/agents/magnus/evaluation-dataset.json',
          ],
          categoryTrends,
          plateauCategories,
        },
        proposals: buildMagnusImprovementProposals({
          plateauCategories,
          categoryTrends,
          evaluationCount: evaluationEvents.length,
          advancedCoverageCount,
        }),
      },
      {
        ...context,
        trigger: context.trigger ?? 'vishva-analyze-magnus-progress',
        personalityId,
      }
    );

    return {
      summary:
        generated.proposals.length > 0
          ? 'Vishva analyzed Magnus progress and generated bounded curriculum proposals.'
          : 'Vishva analyzed Magnus progress but did not produce new bounded proposals.',
      personalityId,
      totalEvaluations: evaluationEvents.length,
      totalTrainingCycles: trainingCycleEvents.length,
      categoryTrends,
      plateauCategories,
      proposals: generated.proposals,
      recordedProposalEventCount: generated.recordedProposalEventCount,
    };
  }

  async analyzeGameProgress(params = {}, context = {}) {
    const personalityId = String(params.personalityId ?? 'game-solver').trim();
    const domainProgress = params.domainProgress ?? {};
    const peerComparison = Array.isArray(params.peerComparison)
      ? params.peerComparison
      : [];
    const strongestDomains = Object.entries(domainProgress)
      .sort(
        (left, right) =>
          Number(right[1]?.accuracy ?? 0) - Number(left[1]?.accuracy ?? 0)
      )
      .slice(0, 2)
      .map(([domain]) => domain);
    const weakestDomains = Object.entries(domainProgress)
      .sort(
        (left, right) =>
          Number(left[1]?.accuracy ?? 0) - Number(right[1]?.accuracy ?? 0)
      )
      .slice(0, 2)
      .map(([domain]) => domain);
    const generated = await this.generateProposals(
      {
        analysis: {
          targetSubsystem: 'game-solver-multi-game',
          targetFiles: [
            'server/agents/sudoku/training-curriculum.mjs',
            'server/agents/go/training-curriculum.mjs',
            'server/agents/shogi/training-curriculum.mjs',
            'server/dialog/atman-personality-manager.mjs',
          ],
          strongestDomains,
          weakestDomains,
          peerComparison,
        },
        proposals: buildGameDomainProposals({
          domainProgress,
          peerComparison,
        }),
      },
      {
        ...context,
        trigger: context.trigger ?? 'vishva-analyze-game-progress',
        personalityId,
      }
    );

    return {
      summary:
        generated.proposals.length > 0
          ? 'Vishva analyzed multi-game progress and generated bounded cross-domain proposals.'
          : 'Vishva analyzed multi-game progress but did not produce new bounded proposals.',
      personalityId,
      domainProgress,
      strongestDomains,
      weakestDomains,
      peerComparison,
      proposals: generated.proposals,
      recordedProposalEventCount: generated.recordedProposalEventCount,
    };
  }

  async analyzeAgent(params = {}, context = {}) {
    const agentName = normalizeAgentName(params.agentName ?? params.agent);

    if (!agentName) {
      return {
        summary: 'Vishva analyzeAgent requires a target agent name.',
        agentName: null,
        metrics: {},
        issues: [
          {
            severity: 'medium',
            title: 'Missing agent name',
            detail: 'No target agent was provided to analyzeAgent.',
          },
        ],
        recommendations: [],
      };
    }

    const catalogEntry = this.findCatalogEntry(agentName);

    if (!catalogEntry) {
      return {
        summary: `Vishva could not find ${agentName} in the specialist registry.`,
        agentName,
        metrics: {
          registryPresent: false,
        },
        issues: [
          {
            severity: 'high',
            title: `${agentName} is missing from the specialist registry`,
            detail:
              'The requested agent is not present in the current specialist catalog.',
          },
        ],
        recommendations: [],
      };
    }

    if (agentName === 'magnus') {
      const magnus = await this.analyzeMagnusProgress(
        {
          personalityId: normalizeText(params.personalityId) || 'magnus',
          limit: params.limit,
        },
        {
          ...context,
          trigger: context.trigger ?? 'vishva-analyze-agent',
        }
      );

      return {
        summary: magnus.summary,
        agentName,
        metrics: {
          registryPresent: true,
          totalEvaluations: magnus.totalEvaluations,
          totalTrainingCycles: magnus.totalTrainingCycles,
          plateauCategories: magnus.plateauCategories,
        },
        issues: toStringArray(magnus.plateauCategories).map((category) => ({
          severity: 'medium',
          title: `Magnus plateau detected in ${category}`,
          detail: `Magnus still needs curriculum pressure in the ${category} category.`,
        })),
        recommendations: magnus.proposals,
      };
    }

    await this.ensureLearningLedgerReady();
    const agentEvents = this.learningLedger
      ? this.learningLedger.getAgentEvents({
          agentName,
          limit: Number(params.limit ?? 100),
        }).events
      : [];
    const atmanEvents = this.learningLedger
      ? this.learningLedger
          .getAtmanEvents({
            limit: Number(params.limit ?? 100),
          })
          .events.filter((entry) => {
            const kind = normalizeText(entry.kind).toLowerCase();
            const payload = JSON.stringify(entry.payload ?? {}).toLowerCase();
            return (
              kind.startsWith(`${agentName}-`) || payload.includes(agentName)
            );
          })
      : [];
    const vishvaEvents = this.learningLedger
      ? this.learningLedger.getAgentEvents({
          agentName: 'vishva',
          limit: Number(params.limit ?? 100),
        }).events
      : [];
    const methodCounts = countBy(agentEvents, (entry) => entry.method);
    const statusCounts = countBy(
      agentEvents,
      (entry) => entry.status ?? 'unknown'
    );
    const failedCount = Number(statusCounts.failed ?? 0);
    const completedCount = Number(statusCounts.completed ?? 0);
    const relatedProposalEvents = findRelatedProposalEvents(
      vishvaEvents,
      agentName
    );
    const recentErrors = agentEvents
      .map((entry) => entry.payload?.error ?? entry.error ?? null)
      .map((entry) =>
        typeof entry === 'string' ? entry : normalizeText(entry?.message)
      )
      .filter(Boolean)
      .slice(0, 4);
    const metrics = {
      registryPresent: true,
      invocationCount: agentEvents.length,
      completedCount,
      failedCount,
      successRate: computeSuccessRate(completedCount, agentEvents.length),
      methodCounts,
      statusCounts,
      relatedAtmanEventCount: atmanEvents.length,
      relatedProposalCount: relatedProposalEvents.length,
      recentErrors,
      methods: toStringArray(catalogEntry.methods),
      tags: toStringArray(catalogEntry.tags),
    };
    const issues = buildGenericIssues(agentName, metrics);
    const research = await this.researchBestPractices(
      {
        agentName,
        context: params.context,
        skipLiveResearch: Boolean(params.skipLiveResearch),
      },
      context
    );
    const generated = await this.generateProposals(
      {
        agentName,
        metrics,
        issues,
        analysis: {
          agentName,
          targetSubsystem: `${agentName}-specialist-layer`,
          targetFiles: buildGenericTargetFiles(agentName),
          metrics,
          issues,
        },
        proposals: buildGenericAgentProposals({
          agentName,
          metrics,
          issues,
        }),
        externalResearch: research,
        skipLiveResearch: true,
      },
      {
        ...context,
        trigger: context.trigger ?? `vishva-analyze-agent:${agentName}`,
      }
    );

    return {
      summary: `Vishva analyzed ${agentName} and generated ${generated.proposals.length} bounded recommendation(s).`,
      agentName,
      metrics,
      issues,
      research,
      recommendations: generated.proposals,
    };
  }

  async analyzeAllAgents(params = {}, context = {}) {
    const catalog = this.getAgentCatalogEntries();
    const reports = [];

    for (const entry of catalog) {
      reports.push(
        await this.analyzeAgent(
          {
            agentName: entry.name,
            limit: params.limit,
            skipLiveResearch: Boolean(params.skipLiveResearch),
            context: params.context,
          },
          {
            ...context,
            trigger: context.trigger ?? 'vishva-analyze-all',
          }
        )
      );
    }

    const sortedReports = [...reports].sort(
      (left, right) => computeCriticality(right) - computeCriticality(left)
    );

    return {
      summary:
        sortedReports.length > 0
          ? 'Vishva analyzed the registered specialist agents and sorted them by issue criticality.'
          : 'Vishva found no registered specialist agents to analyze.',
      generatedAt: new Date().toISOString(),
      totalAgents: sortedReports.length,
      reports: sortedReports,
      criticalAgents: sortedReports.slice(0, 5).map((report) => ({
        agentName: report.agentName,
        criticality: computeCriticality(report),
        issues: toArray(report.issues).length,
      })),
    };
  }

  async analyzeAllSpecialists(params = {}, context = {}) {
    const result = await this.analyzeAllAgents(params, context);

    return {
      ...result,
      summary:
        result.totalAgents > 0
          ? 'Vishva analyzed all registered specialists and prepared a bounded specialist overview.'
          : result.summary,
    };
  }

  async analyzeRuntime(params = {}, context = {}) {
    await this.ensureLearningLedgerReady();
    const atmanEvents =
      this.learningLedger?.getAtmanEvents({
        limit: Number(params.limit ?? 120),
      }).events ?? [];
    const agentEvents =
      this.learningLedger?.getAgentEvents({
        limit: Number(params.limit ?? 120),
      }).events ?? [];
    const allEvents = [...atmanEvents, ...agentEvents];
    const errorCount = allEvents.filter(
      (entry) =>
        classifyRuntimeIssue(entry.kind, entry.status, entry.payload) ===
        'error'
    ).length;
    const timeoutCount = allEvents.filter(
      (entry) =>
        classifyRuntimeIssue(entry.kind, entry.status, entry.payload) ===
        'timeout'
    ).length;
    const router =
      this.multiModelRouter ?? this.personalityManager?.getMultiModelRouter?.();
    const resolvedRouter =
      router && typeof router.then === 'function' ? await router : router;
    const modelStatus = resolvedRouter?.getModelStatus
      ? await resolvedRouter.getModelStatus()
      : {
          availableModels: [],
          mapping: {},
          unavailable: true,
        };
    const proposals = [];

    if (errorCount > 0) {
      proposals.push(
        createProposal({
          targetSubsystem: 'runtime-observability',
          targetFiles: ['server/dialog/atman-personality-manager.mjs'],
          summary:
            'Reduce recurrent runtime failures in the bounded ledger window.',
          rationale: `Recent bounded runtime sample contains ${errorCount} error event(s).`,
          expectedBenefit:
            'Improves reliability and reduces repeated runtime failures.',
          riskLevel: 'low',
          protectedSurface: false,
          validationStatus: 'draft',
          taraDecision: 'review-required',
          ganeshaAssessment:
            'Bounded follow-up can stay in manager or specialist layers without widening routes.',
          rollbackNotes:
            'Rollback is limited to bounded runtime-observability follow-up files.',
          candidateDiffSummary:
            'Tighten error journaling and bounded retry/guard logic in non-protected runtime-adjacent surfaces.',
        })
      );
    }

    if (timeoutCount > 0) {
      proposals.push(
        createProposal({
          targetSubsystem: 'runtime-latency',
          targetFiles: ['server/agents/vishva/vishva-agent.mjs'],
          summary: 'Investigate timeout-heavy bounded runtime paths.',
          rationale: `Recent bounded runtime sample contains ${timeoutCount} timeout-like event(s).`,
          expectedBenefit:
            'Improves latency and reduces timeout-related operator churn.',
          riskLevel: 'low',
          protectedSurface: false,
          validationStatus: 'draft',
          taraDecision: 'review-required',
          ganeshaAssessment:
            'A bounded latency follow-up can target non-protected orchestration surfaces first.',
          rollbackNotes: 'Rollback is bounded to the latency follow-up slice.',
          candidateDiffSummary:
            'Instrument and prioritize the slow bounded execution seams.',
        })
      );
    }

    return {
      summary:
        'Vishva analyzed the bounded runtime telemetry seam using ledger-backed request, error, and model-routing signals.',
      generatedAt: new Date().toISOString(),
      requestStats: {
        totalEvents: allEvents.length,
        atmanEventCount: atmanEvents.length,
        agentEventCount: agentEvents.length,
        source: 'learning-ledger-bounded-fallback',
      },
      incidents: {
        errorCount,
        timeoutCount,
      },
      ollama: {
        availableModelCount: toArray(modelStatus.availableModels).length,
        mapping: modelStatus.mapping ?? {},
        status: modelStatus.unavailable ? 'unavailable' : 'available',
      },
      proposals,
      auditNote:
        'Protected runtime operator-audit memory is not directly readable from this bounded agent seam, so Vishva uses ledger-backed runtime activity as the safe local proxy.',
    };
  }

  async analyzeInfrastructure() {
    const lichessAvailable = isLichessConfigured();
    let stockfish = {
      available: false,
      status: 'unavailable',
      error: null,
    };

    try {
      const bestMove = await getBestMove('8/8/8/8/8/8/4K3/4k3 w - - 0 1', {
        timeoutMs: 3000,
        depth: 4,
      });
      stockfish = {
        available: Boolean(bestMove?.bestMove),
        status: bestMove?.bestMove ? 'available' : 'limited',
        bestMove: bestMove?.bestMove ?? null,
        command: bestMove?.command ?? null,
      };
    } catch (error) {
      stockfish = {
        available: false,
        status: 'unavailable',
        error:
          error instanceof Error ? error.message : 'Stockfish unavailable.',
      };
    }

    const sandboxStatus = this.sandboxManager?.getStatus
      ? this.sandboxManager.getStatus()
      : {
          available: false,
          status: 'unavailable',
        };
    let disk = {
      available: false,
      status: 'unavailable',
    };

    try {
      disk = {
        available: true,
        status: 'available',
        ...(parseAvailableDisk(await statfs(REPO_ROOT)) ?? {}),
      };
    } catch (error) {
      disk = {
        available: false,
        status: 'unavailable',
        error:
          error instanceof Error ? error.message : 'Disk status unavailable.',
      };
    }

    const proposals = [];

    if (!stockfish.available) {
      proposals.push(
        createProposal({
          targetSubsystem: 'stockfish-bridge',
          targetFiles: ['server/agents/magnus/stockfish-bridge.mjs'],
          summary: 'Restore predictable Stockfish availability checks.',
          rationale:
            'Infrastructure inspection could not confirm a working Stockfish path.',
          expectedBenefit:
            'Improves chess infrastructure reliability for Magnus evaluation flows.',
          riskLevel: 'low',
          protectedSurface: false,
          validationStatus: 'draft',
          taraDecision: 'review-required',
          ganeshaAssessment:
            'The fix remains bounded to the Stockfish bridge and nearby validation.',
          rollbackNotes: 'Rollback is limited to Stockfish bridge adjustments.',
          candidateDiffSummary:
            'Harden bundled-path detection and fallback diagnostics for Stockfish.',
        })
      );
    }

    if (disk.available && Number(disk.freeGigabytes ?? 0) < 2) {
      proposals.push(
        createProposal({
          targetSubsystem: 'artifact-storage',
          targetFiles: ['data/exports'],
          summary:
            'Reduce disk pressure before the next bounded training/export cycle.',
          rationale: `Only ${disk.freeGigabytes} GB remain free in the repository volume snapshot.`,
          expectedBenefit:
            'Improves reliability of dataset export and artifact generation.',
          riskLevel: 'low',
          protectedSurface: false,
          validationStatus: 'review-required',
          taraDecision: 'review-required',
          ganeshaAssessment:
            'This remains an operator-visible bounded storage follow-up.',
          rollbackNotes:
            'No rollback is required because the proposal is operational.',
          candidateDiffSummary:
            'Archive or prune bounded exports and debug artifacts before the next run.',
        })
      );
    }

    return {
      summary:
        'Vishva analyzed bounded infrastructure dependencies, sandbox state, and repository disk availability.',
      generatedAt: new Date().toISOString(),
      externalApis: {
        lichess: {
          configured: lichessAvailable,
          status: lichessAvailable ? 'configured' : 'missing-token',
        },
        stockfish,
      },
      sandbox: sandboxStatus,
      disk,
      proposals,
    };
  }

  async generateSystemReport(params = {}, context = {}) {
    const specialists = await this.analyzeAllSpecialists(params, context);
    const runtime = await this.analyzeRuntime(params, context);
    const infrastructure = await this.analyzeInfrastructure(params, context);
    const proposals = this.prioritizer.prioritize([
      ...specialists.reports.flatMap((entry) => toArray(entry.recommendations)),
      ...toArray(runtime.proposals),
      ...toArray(infrastructure.proposals),
    ]);

    return {
      summary:
        proposals.length > 0
          ? 'Vishva generated a bounded cross-system report with prioritized proposals.'
          : 'Vishva generated a bounded cross-system report without actionable proposals.',
      generatedAt: new Date().toISOString(),
      specialists,
      runtime,
      infrastructure,
      proposals,
      groupedBySubsystem: this.prioritizer.groupBySubsystem(proposals),
      roadmapWeek: this.prioritizer.generateRoadmap(proposals, 'week'),
      roadmapMonth: this.prioritizer.generateRoadmap(proposals, 'month'),
    };
  }

  async getWeeklyReport(params = {}, context = {}) {
    const scheduler = this.getSystemScheduler();
    const latest = await scheduler.getLastWeeklyScan();

    if (latest) {
      return latest;
    }

    return scheduler.scheduleWeeklyScan(params, context);
  }

  async generateRoadmap(params = {}, context = {}) {
    const timeframe = String(params.timeframe ?? 'week').trim() || 'week';
    const report =
      params.report && typeof params.report === 'object'
        ? params.report
        : await this.generateSystemReport(params, context);

    return this.prioritizer.generateRoadmap(report.proposals ?? [], timeframe);
  }

  async safeApply(params = {}, context = {}) {
    const proposal = resolveProposalInput(params, {
      ...context,
      learningLedger: this.learningLedger,
    });
    const proposalId = normalizeText(params.proposalId ?? proposal?.id);

    if (!proposalId || !proposal) {
      return {
        summary:
          'Vishva safeApply requires a resolvable low-risk proposal in the current bounded implementation.',
        proposalId: proposalId || null,
        status: 'blocked',
        reason: 'missing-proposal',
      };
    }

    if (normalizeText(proposal.riskLevel).toLowerCase() !== 'low') {
      return {
        summary: 'Vishva safeApply only allows low-risk proposals.',
        proposalId,
        status: 'blocked',
        reason: 'risk-not-low',
      };
    }

    if (proposal.protectedSurface) {
      return {
        summary:
          'Vishva safeApply refused a proposal that touches a protected surface.',
        proposalId,
        status: 'blocked',
        reason: 'protected-surface',
      };
    }

    const plan = proposal.autoApplyPlan;

    if (!plan || !Array.isArray(plan.writes) || plan.writes.length === 0) {
      return {
        summary:
          'Vishva safeApply found no bounded file-write plan on the selected proposal.',
        proposalId,
        status: 'blocked',
        reason: 'missing-auto-apply-plan',
      };
    }

    const writableTargets = resolveWritableTargets(plan.writes);
    const blockedTargets = writableTargets.filter((entry) => entry.blocked);

    if (blockedTargets.length > 0) {
      return {
        summary:
          'Vishva safeApply blocked the proposal because at least one target is outside the repository or protected.',
        proposalId,
        status: 'blocked',
        reason: 'blocked-target',
        blockedTargets: blockedTargets.map((entry) => entry.path),
      };
    }

    if (params.dryRun) {
      return {
        summary:
          'Vishva safeApply dry-run confirmed that the low-risk proposal is structurally eligible for application.',
        proposalId,
        status: 'ready',
        writtenFiles: writableTargets.map((entry) => entry.path),
      };
    }

    const restorePoint = await createFileRestorePoint(
      proposalId,
      writableTargets
    );

    if (this.learningLedger?.recordAgentEvent) {
      await this.ensureLearningLedgerReady();
      await this.learningLedger.recordAgentEvent({
        id: `vishva-restore-point-${proposalId}`,
        kind: 'vishva-restore-point',
        agentName: 'vishva',
        method: 'safeApply',
        status: 'completed',
        trigger: context.trigger ?? 'vishva-apply-low-risk',
        personalityId: context.personalityId ?? null,
        payload: {
          proposalId,
          restorePoint,
        },
      });
    }

    for (const target of writableTargets) {
      await mkdir(path.dirname(target.absolutePath), { recursive: true });
      await writeFile(target.absolutePath, target.content, 'utf8');
    }

    const validation = await runValidationSequence(plan.validationCommand, {
      fullValidation: params.skipFullValidation !== true,
    });
    let rollback = null;
    let commit = {
      status: 'skipped',
      commitSha: null,
      message: 'Commit skipped because validation did not pass.',
    };
    let status = 'applied';
    let summary =
      'Vishva applied the bounded low-risk proposal, validated it, and created a restore point.';

    if (validation.status === 'failed') {
      rollback = await restoreFileRestorePoint(restorePoint);
      status = 'rolled-back';
      summary =
        'Vishva applied the bounded low-risk proposal, but validation failed and the restore point was rolled back automatically.';
    } else {
      commit =
        params.skipGitCommit === true
          ? {
              status: 'skipped-by-request',
              commitSha: null,
              message: 'Git commit was skipped by request.',
            }
          : await createGitCommitForProposal(proposalId, writableTargets);

      if (params.skipGitCommit !== true && commit.status !== 'committed') {
        rollback = await restoreFileRestorePoint(restorePoint);
        status = 'rolled-back';
        summary =
          'Vishva validation passed, but git commit failed, so the restore point was rolled back automatically.';
      }
    }

    const result = {
      summary,
      proposalId,
      status,
      restorePoint,
      writtenFiles: writableTargets.map((entry) => entry.path),
      validation,
      rollback,
      commit,
    };

    this.cache.clear();

    if (this.learningLedger?.recordAgentEvent) {
      await this.ensureLearningLedgerReady();
      await this.learningLedger.recordAgentEvent({
        id: `vishva-auto-applied-${proposalId}`,
        kind: 'vishva-auto-applied',
        agentName: 'vishva',
        method: 'safeApply',
        status: result.status,
        trigger: context.trigger ?? 'vishva-apply-low-risk',
        payload: buildApplyEventPayload(result),
      });
    }

    return result;
  }

  async rollback(params = {}, context = {}) {
    const proposalId = normalizeText(params.proposalId);

    if (!proposalId) {
      return {
        summary: 'Vishva rollback requires a proposalId.',
        proposalId: null,
        status: 'blocked',
      };
    }

    await this.ensureLearningLedgerReady();
    const events =
      this.learningLedger?.getAgentEvents({
        agentName: 'vishva',
        limit: 100,
      }).events ?? [];
    const restoreEvent = findRestorePointEvent(events, proposalId);
    const restorePoint = restoreEvent?.payload?.restorePoint ?? null;

    if (!restorePoint) {
      return {
        summary:
          'Vishva rollback could not find a restore point for the requested proposal.',
        proposalId,
        status: 'blocked',
      };
    }

    const rollback = await restoreFileRestorePoint(restorePoint);
    const expectedFiles = toStringArray(
      toArray(restorePoint.files).map((entry) => entry?.path)
    );
    const result = {
      summary:
        'Vishva restored the bounded proposal files from the saved restore point.',
      proposalId,
      status: 'rolled-back',
      rollback: {
        ...rollback,
        restoredFiles: toStringArray([
          ...toArray(rollback.restoredFiles),
          ...expectedFiles,
        ]),
      },
      restorePoint,
    };

    this.cache.clear();

    if (this.learningLedger?.recordAgentEvent) {
      await this.learningLedger.recordAgentEvent({
        id: `vishva-rollback-${proposalId}`,
        kind: 'vishva-rollback',
        agentName: 'vishva',
        method: 'rollback',
        status: 'completed',
        trigger: context.trigger ?? 'vishva-rollback',
        personalityId: context.personalityId ?? null,
        payload: buildApplyEventPayload(result),
      });
    }

    return result;
  }
}

export function createVishvaAgent(options = {}) {
  return new VishvaAgent(options);
}
