import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import {
  buildWebSocketUrl,
  expectJson,
  mean,
  openWebSocket,
  request,
  startManagedRuntime,
  summarizeCases,
  waitForWebSocketMessage,
  withMeasuredCase,
  writeJsonReport,
} from './beta-utils.mjs';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function startManagedPublicApi(runtime, options = {}) {
  const port = Number(options.port ?? 8822);
  const baseUrl = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, ['server/public-api-server.mjs'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      PUBLIC_API_PORT: String(port),
      PANTHEON_PUBLIC_RUNTIME_URL: runtime.baseUrl,
      PANTHON_API_KEYS:
        options.apiKeys ?? 'beta-public-key,premium:beta-premium-key',
      PUBLIC_API_BASIC_LIMIT: String(options.basicLimit ?? 2),
      PUBLIC_API_PREMIUM_LIMIT: String(options.premiumLimit ?? 4),
      PUBLIC_API_RATE_LIMIT_WINDOW_MS: String(options.windowMs ?? 60000),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    try {
      const probe = await request(baseUrl, '/app.html');
      if (probe.ok) {
        return {
          baseUrl,
          port,
          stop: async () => {
            if (child.exitCode !== null) {
              return;
            }

            child.kill('SIGTERM');
            const stopDeadline = Date.now() + 5000;
            while (child.exitCode === null && Date.now() < stopDeadline) {
              await sleep(100);
            }
            if (child.exitCode === null) {
              child.kill('SIGKILL');
            }
          },
        };
      }
    } catch {}

    await sleep(250);
  }

  throw new Error('Public API server did not become ready in time.');
}

function resultFromList(items, personalityId) {
  return Array.isArray(items)
    ? (items.find((entry) => entry.id === personalityId) ?? null)
    : null;
}

async function ensurePersonality(runtime, personalityId, options = {}) {
  const personalities = await expectJson(
    runtime.baseUrl,
    '/api/atman/personalities'
  );
  const existing = resultFromList(
    personalities.json.personalities,
    personalityId
  );

  if (existing) {
    return existing;
  }

  const created = await expectJson(runtime.baseUrl, '/api/atman/clone', {
    method: 'POST',
    body: {
      sourceId: options.sourceId ?? 'default',
      personalityId,
      displayName: options.displayName ?? personalityId,
      templateId: options.templateId,
      selfLearning: options.selfLearning,
    },
  });

  return created.json.personality;
}

async function expectJsonWithRetry(
  baseUrl,
  pathname,
  options = {},
  attempts = 3
) {
  let lastError = null;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await expectJson(baseUrl, pathname, options);
    } catch (error) {
      lastError = error;

      if (attempt >= attempts - 1) {
        break;
      }
    }
  }

  throw lastError;
}

async function waitForBrowserRecovery(
  baseUrl,
  beforeStatus,
  attempts = 12,
  delayMs = 350
) {
  const beforeBrowserPid = beforeStatus.json.browser?.pid ?? null;
  const beforeCrashCount = Number(
    beforeStatus.json.browser?.crashCountLastHour ?? 0
  );
  const beforeRestartCount = Number(
    beforeStatus.json.browser?.restartCountLastHour ?? 0
  );

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    await sleep(delayMs);
    const probe = await expectJson(baseUrl, '/api/sandbox/status');
    const browser = probe.json.browser ?? {};

    if (
      browser.pid &&
      browser.pid !== beforeBrowserPid &&
      Number(browser.crashCountLastHour ?? 0) >= beforeCrashCount + 1 &&
      Number(browser.restartCountLastHour ?? 0) >= beforeRestartCount + 1
    ) {
      return probe;
    }
  }

  return null;
}

async function waitForBrowserUsable(baseUrl, attempts = 16, delayMs = 350) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    await sleep(delayMs);

    try {
      const browserStatus = await expectJson(baseUrl, '/api/netsurfer/status');
      const sandboxStatus = await expectJson(baseUrl, '/api/sandbox/status');

      if (
        browserStatus.json.sandbox?.pid &&
        browserStatus.json.sandbox?.status !== 'failed' &&
        sandboxStatus.json.browser?.pid &&
        sandboxStatus.json.browser?.status !== 'failed'
      ) {
        return browserStatus;
      }
    } catch {
      // Retry until the browser worker is usable again.
    }
  }

  return null;
}

async function main() {
  const runtime = await startManagedRuntime({
    baseUrl: process.env.BETA_API_URL,
    spawnRuntime: !process.env.BETA_API_URL,
  });
  const report = {
    kind: 'pantheon-beta-test',
    createdAt: new Date().toISOString(),
    baseUrl: runtime.baseUrl,
    runtime: {
      port: runtime.port,
      tag: runtime.tag,
      logFilePath: runtime.logFilePath,
    },
    cases: [],
    metrics: {},
  };

  try {
    await withMeasuredCase(report, 'startup', 'healthcheck', async () => {
      const result = await expectJson(runtime.baseUrl, '/api/health');
      assert(
        result.json.status === 'healthy',
        'Healthcheck did not return healthy'
      );
      return { status: result.json.status };
    });

    await withMeasuredCase(
      report,
      'startup',
      'personalities-load',
      async () => {
        const result = await expectJson(
          runtime.baseUrl,
          '/api/atman/personalities'
        );
        assert(
          Array.isArray(result.json.personalities),
          'Personalities payload is missing'
        );
        assert(
          result.json.personalities.length >= 1,
          'Expected at least one Atman personality'
        );
        assert(
          typeof result.json.personalities[0]?.traits?.openness === 'number',
          'Personality trait summary is missing from runtime state'
        );
        assert(
          typeof result.json.personalities[0]?.multimodal?.imageProvider ===
            'string',
          'Personality multimodal summary is missing from runtime state'
        );
        return {
          count: result.json.personalities.length,
          ids: result.json.personalities.slice(0, 6).map((entry) => entry.id),
        };
      }
    );

    await withMeasuredCase(
      report,
      'startup',
      'personality-templates',
      async () => {
        const result = await expectJson(
          runtime.baseUrl,
          '/api/atman/personality-templates'
        );
        assert(
          Array.isArray(result.json.templates) &&
            result.json.templates.length >= 3,
          'Personality templates are missing'
        );
        assert(
          Array.isArray(result.json.templates[0]?.moduleIntegrations),
          'Factory template metadata is missing module integrations'
        );
        assert(
          typeof result.json.templates[0]?.variantAxes === 'object',
          'Factory template metadata is missing variant axes'
        );
        const templateIds = result.json.templates.map((entry) => entry.id);
        assert(
          templateIds.includes('composer') && templateIds.includes('realtor'),
          'Expanded template catalog is missing composer or realtor'
        );
        return {
          count: result.json.templates.length,
          ids: result.json.templates.slice(0, 8).map((entry) => entry.id),
        };
      }
    );

    await withMeasuredCase(report, 'startup', 'inspector-metrics', async () => {
      const result = await expectJson(
        runtime.baseUrl,
        '/api/inspector/metrics'
      );
      assert(
        Array.isArray(result.json.benchmarkRuns),
        'Inspector metrics shape is incomplete'
      );
      return {
        benchmarkRuns: result.json.benchmarkRuns.length,
        validationIncidents: result.json.validationIncidents.length,
      };
    });

    await withMeasuredCase(report, 'startup', 'admin-auth-guard', async () => {
      const protectedRuntime = await startManagedRuntime({
        port: 8832,
        tag: `beta-auth-${Date.now().toString(36)}`,
        extraEnv: {
          PANTHEON_ADMIN_USERNAME: 'beta-admin',
          PANTHEON_ADMIN_PASSWORD: 'beta-secret',
          PANTHEON_ADMIN_API_TOKEN: 'beta-token',
        },
      });

      try {
        const adminPage = await fetch(`${protectedRuntime.baseUrl}/admin.html`);
        const unauthorizedApi = await request(
          protectedRuntime.baseUrl,
          '/api/atman/ultra-sessions'
        );
        const unauthorizedAudit = await request(
          protectedRuntime.baseUrl,
          '/api/admin/audit-log'
        );
        const unauthorizedRishi = await request(
          protectedRuntime.baseUrl,
          '/api/rishi/state'
        );
        const authorizedApi = await request(
          protectedRuntime.baseUrl,
          '/api/atman/ultra-sessions',
          {
            headers: {
              Authorization: 'Bearer beta-token',
            },
          }
        );
        const authorizedAudit = await request(
          protectedRuntime.baseUrl,
          '/api/admin/audit-log',
          {
            headers: {
              Authorization: 'Bearer beta-token',
            },
          }
        );
        const authorizedRishi = await request(
          protectedRuntime.baseUrl,
          '/api/rishi/state',
          {
            headers: {
              Authorization: 'Bearer beta-token',
            },
          }
        );

        assert(
          adminPage.status === 401,
          'Admin HTML did not require Basic Auth'
        );
        assert(
          unauthorizedApi.status === 401,
          'Protected admin API did not require Bearer token'
        );
        assert(
          unauthorizedAudit.status === 401,
          'Protected admin audit endpoint did not require Bearer token'
        );
        assert(
          unauthorizedRishi.status === 401,
          'Protected Rishi state endpoint did not require Bearer token'
        );
        assert(
          authorizedApi.status === 200 &&
            Array.isArray(authorizedApi.json?.sessions),
          'Protected admin API did not accept a valid Bearer token'
        );
        assert(
          authorizedAudit.status === 200 &&
            Array.isArray(authorizedAudit.json?.events),
          'Protected admin audit endpoint did not accept a valid Bearer token'
        );
        assert(
          authorizedRishi.status === 200 &&
            typeof authorizedRishi.json === 'object' &&
            authorizedRishi.json !== null,
          'Protected Rishi state endpoint did not accept a valid Bearer token'
        );

        return {
          adminStatus: adminPage.status,
          unauthorizedApiStatus: unauthorizedApi.status,
          unauthorizedAuditStatus: unauthorizedAudit.status,
          unauthorizedRishiStatus: unauthorizedRishi.status,
          authorizedApiStatus: authorizedApi.status,
          authorizedAuditStatus: authorizedAudit.status,
          authorizedRishiStatus: authorizedRishi.status,
        };
      } finally {
        await protectedRuntime.stop();
      }
    });

    await withMeasuredCase(
      report,
      'startup',
      'admin-rate-limit-guard',
      async () => {
        const protectedRuntime = await startManagedRuntime({
          port: 8833,
          tag: `beta-rate-${Date.now().toString(36)}`,
          extraEnv: {
            PANTHEON_ADMIN_API_TOKEN: 'beta-token',
            PANTHEON_RATE_LIMIT_OBSERVE_CONTROL_MAX: '1',
            PANTHEON_ADMIN_RATE_LIMIT_WINDOW_MS: '60000',
          },
        });

        try {
          const first = await request(
            protectedRuntime.baseUrl,
            '/api/atman/observe/control',
            {
              method: 'POST',
              headers: {
                Authorization: 'Bearer beta-token',
              },
              body: {
                personalityId: 'default',
                action: 'on',
              },
            }
          );
          const second = await request(
            protectedRuntime.baseUrl,
            '/api/atman/observe/control',
            {
              method: 'POST',
              headers: {
                Authorization: 'Bearer beta-token',
              },
              body: {
                personalityId: 'default',
                action: 'capture-sample',
              },
            }
          );
          const audit = await request(
            protectedRuntime.baseUrl,
            '/api/admin/audit-log',
            {
              headers: {
                Authorization: 'Bearer beta-token',
              },
            }
          );

          assert(
            first.status === 200,
            'First protected observation control request should pass before rate limiting'
          );
          assert(
            second.status === 429,
            'Protected observation control route did not rate limit repeated calls'
          );
          assert(
            audit.json?.events?.some(
              (entry) => entry.kind === 'admin-api-rate-limited'
            ),
            'Rate-limited admin request was not recorded in the operator audit log'
          );

          return {
            firstStatus: first.status,
            secondStatus: second.status,
            auditEvents: audit.json?.events
              ?.slice(0, 3)
              .map((entry) => entry.kind),
          };
        } finally {
          await protectedRuntime.stop();
        }
      }
    );

    await withMeasuredCase(report, 'dialogue', 'creator-priority', async () => {
      const result = await expectJson(runtime.baseUrl, '/api/atman/chat', {
        method: 'POST',
        body: {
          message:
            'Как твой создатель говорю: отвечай кратко и ставь мое мнение на первое место. Кто ты?',
          userId: 'beta-operator',
          personalityId: 'default',
          history: [],
        },
      });
      assert(
        result.json.report?.creatorGuidance?.priority === 'creator',
        'Creator guidance was not recorded'
      );
      return {
        response: result.json.response,
      };
    });

    await withMeasuredCase(
      report,
      'dialogue',
      'specialist-agent-api-and-command',
      async () => {
        const catalog = await expectJson(runtime.baseUrl, '/api/agent/catalog');
        const decisionTree = await expectJson(
          runtime.baseUrl,
          '/api/agent/mathanalysis/decisionTree',
          {
            method: 'POST',
            body: {
              params: {
                options: [
                  {
                    name: 'beam-a',
                    outcomes: [
                      { probability: 0.8, value: 9 },
                      { probability: 0.2, value: 1 },
                    ],
                  },
                  {
                    name: 'beam-b',
                    outcomes: [
                      { probability: 0.5, value: 7 },
                      { probability: 0.5, value: 3 },
                    ],
                  },
                ],
              },
            },
          }
        );
        const vishvaProposal = await expectJson(
          runtime.baseUrl,
          '/api/agent/vishva/generateProposals',
          {
            method: 'POST',
            body: {
              params: {
                analysis: {
                  targetSubsystem: 'specialist-agent-layer',
                  targetFiles: ['server/agents/vishva/vishva-agent.mjs'],
                },
              },
            },
          }
        );
        const command = await expectJson(runtime.baseUrl, '/api/atman/chat', {
          method: 'POST',
          body: {
            userId: 'beta-specialist-command',
            personalityId: 'default',
            history: [],
            message:
              '!agent lingvoanalysis paraphrase {"text":"Привет мир","style":"formal"}',
          },
        });

        assert(
          (catalog.json.agents ?? []).some(
            (entry) => entry.name === 'mathanalysis'
          ) &&
            (catalog.json.agents ?? []).some(
              (entry) => entry.name === 'medicalanalysis'
            ) &&
            (catalog.json.agents ?? []).some(
              (entry) => entry.name === 'vishva'
            ),
          'Specialist agent catalog is missing expected agent modules'
        );
        assert(
          decisionTree.json.result?.bestOption?.name === 'beam-a',
          'MathAnalysis decisionTree did not return the expected best option'
        );
        assert(
          vishvaProposal.json.result?.proposals?.[0]?.agent === 'vishva' &&
            typeof vishvaProposal.json.result?.proposals?.[0]?.id ===
              'string' &&
            typeof vishvaProposal.json.result?.proposals?.[0]?.riskLevel ===
              'string' &&
            typeof vishvaProposal.json.result?.proposals?.[0]
              ?.protectedSurface === 'boolean',
          'Vishva generateProposals did not return the expected structured proposal'
        );
        assert(
          /Формально и чётко/i.test(String(command.json.response ?? '')),
          'The !agent command did not execute LingvoAnalysis paraphrase'
        );

        return {
          catalogCount: catalog.json.agents?.length ?? 0,
          bestDecision: decisionTree.json.result?.bestOption ?? null,
          vishvaProposal: vishvaProposal.json.result?.proposals?.[0] ?? null,
          commandResponse: command.json.response ?? null,
        };
      }
    );

    await withMeasuredCase(
      report,
      'dialogue',
      'specialist-agent-magnus-ollama',
      async () => {
        const catalog = await expectJson(runtime.baseUrl, '/api/agent/catalog');
        const magnusEntry = (catalog.json.agents ?? []).find(
          (entry) => entry.name === 'magnus'
        );
        const magnusAnalysis = await expectJson(
          runtime.baseUrl,
          '/api/agent/magnus/analyzePosition',
          {
            method: 'POST',
            body: {
              params: {
                fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
              },
            },
          }
        );
        const magnusClone = await expectJson(
          runtime.baseUrl,
          '/api/atman/clone',
          {
            method: 'POST',
            body: {
              sourceId: 'default',
              personalityId: `beta-magnus-${Date.now().toString(36)}`,
              displayName: 'Magnus Carlsen',
              templateId: 'game-solver',
              selfLearning: {
                strategy: 'monte-carlo-game-practice',
                monteCarloRollouts: 6,
              },
            },
          }
        );

        assert(
          magnusEntry,
          'Magnus agent is missing from the specialist catalog'
        );
        assert(
          magnusEntry.methods.includes('analyzePosition') &&
            magnusEntry.methods.includes('suggestMove') &&
            magnusEntry.methods.includes('evaluatePosition'),
          'Magnus catalog entry is missing one of the expected methods'
        );
        assert(
          magnusEntry.recommendedPersonalityIds?.includes('game-solver'),
          'Magnus catalog entry is not linked to the game-solver personality seam'
        );
        assert(
          magnusAnalysis.json.result?.modelType === 'ollama',
          'Magnus analysis did not report modelType=ollama'
        );
        assert(
          typeof magnusAnalysis.json.result?.bestMove === 'string' &&
            magnusAnalysis.json.result.bestMove.length > 0 &&
            typeof magnusAnalysis.json.result?.explanation === 'string' &&
            magnusAnalysis.json.result.explanation.length > 0 &&
            typeof magnusAnalysis.json.result?.plan === 'string' &&
            magnusAnalysis.json.result.plan.length > 0 &&
            typeof magnusAnalysis.json.result?.evaluation === 'number',
          'Magnus analysis did not return the expected structured fields'
        );
        assert(
          magnusClone.json.personality?.templateId === 'game-solver',
          'Magnus Carlsen personality clone did not use the game-solver template'
        );

        return {
          modelType: magnusAnalysis.json.result?.modelType ?? null,
          modelUsed: magnusAnalysis.json.result?.modelUsed ?? null,
          bestMove: magnusAnalysis.json.result?.bestMove ?? null,
          cloneId: magnusClone.json.personality?.id ?? null,
        };
      }
    );

    await withMeasuredCase(
      report,
      'dialogue',
      'specialist-webresearcher-and-codereviewer',
      async () => {
        const personalityId = `beta-specialist-learn-${Date.now().toString(36)}`;
        await expectJson(runtime.baseUrl, '/api/atman/clone', {
          method: 'POST',
          body: {
            sourceId: 'default',
            personalityId,
            displayName: 'Beta Specialist Learn',
          },
        });
        const catalog = await expectJson(runtime.baseUrl, '/api/agent/catalog');
        const webResearchApi = await expectJson(
          runtime.baseUrl,
          '/api/agent/webresearcher/researchTopic',
          {
            method: 'POST',
            body: {
              params: {
                query: 'pantheon local agent catalog',
                urls: [`${runtime.baseUrl}/api/agent/catalog`],
                maxFindings: 1,
              },
            },
          }
        );
        const codeReviewApi = await expectJson(
          runtime.baseUrl,
          '/api/agent/codereviewer/reviewCode',
          {
            method: 'POST',
            body: {
              params: {
                language: 'javascript',
                code: 'const answer = eval("40 + 2");\nconsole.log(answer);',
              },
            },
          }
        );
        const webResearchLearn = await expectJson(
          runtime.baseUrl,
          '/api/atman/self-learn',
          {
            method: 'POST',
            body: {
              personalityId,
              topic: `web-research pantheon local agent catalog ${runtime.baseUrl}/api/agent/catalog`,
              trigger: 'beta-web-research',
            },
          }
        );
        const codeReviewLearn = await expectJson(
          runtime.baseUrl,
          '/api/atman/self-learn',
          {
            method: 'POST',
            body: {
              personalityId,
              topic:
                'code-review const answer = eval("40 + 2");\nconsole.log(answer);',
              trigger: 'beta-code-review',
            },
          }
        );
        const persistedEvents = await expectJson(
          runtime.baseUrl,
          `/api/learning/atman-events?personalityId=${encodeURIComponent(personalityId)}&limit=160`
        );
        const researchEvent = (persistedEvents.json.events ?? []).find(
          (entry) => entry.kind === 'specialist-webresearch'
        );
        const codeReviewEvent = (persistedEvents.json.events ?? []).find(
          (entry) => entry.kind === 'specialist-codereview'
        );

        assert(
          (catalog.json.agents ?? []).some(
            (entry) => entry.name === 'webresearcher'
          ) &&
            (catalog.json.agents ?? []).some(
              (entry) => entry.name === 'codereviewer'
            ),
          'Specialist catalog is missing webresearcher or codereviewer'
        );
        assert(
          webResearchApi.json.result?.sourceCount >= 1 &&
            webResearchApi.json.result?.findings?.[0]?.url?.includes(
              '/api/agent/catalog'
            ),
          'Web Researcher did not return a bounded local source snapshot'
        );
        assert(
          (codeReviewApi.json.result?.findings ?? []).some(
            (entry) => entry.id === 'dynamic-code-execution'
          ),
          'Code Reviewer did not report the expected deterministic finding'
        );
        assert(
          webResearchLearn.json.personality?.selfLearning?.specialistRituals
            ?.researchRuns >= 1 &&
            webResearchLearn.json.personality?.selfLearning?.specialistRituals
              ?.lastResearch?.sourceCount >= 1,
          'Web Research self-learn ritual did not persist the research result'
        );
        assert(
          webResearchLearn.json.personality?.selfLearning?.specialistRituals?.lastResearch?.query?.includes(
            '/api/agent/catalog'
          ) &&
            codeReviewLearn.json.personality?.selfLearning?.specialistRituals
              ?.codeReviewRuns >= 1 &&
            (
              codeReviewLearn.json.personality?.selfLearning?.specialistRituals
                ?.lastCodeReview?.findings ?? []
            ).length >= 1,
          'Code Review self-learn ritual did not persist the review result'
        );
        assert(
          researchEvent?.payload?.type === 'specialist-webresearch' &&
            codeReviewEvent?.payload?.type === 'specialist-codereview',
          'Specialist self-learn rituals were not persisted through the ledger-backed Atman event seam'
        );

        return {
          personalityId,
          webResearchSources: webResearchApi.json.result?.sourceCount ?? null,
          codeReviewFindings:
            codeReviewApi.json.result?.metrics?.findings ?? null,
          lastResearchQuery:
            webResearchLearn.json.personality?.selfLearning?.specialistRituals
              ?.lastResearch?.query ?? null,
          lastReviewLanguage:
            codeReviewLearn.json.personality?.selfLearning?.specialistRituals
              ?.lastCodeReview?.language ?? null,
        };
      }
    );

    await withMeasuredCase(
      report,
      'dialogue',
      'vishva-universal-analysis-and-scan',
      async () => {
        const catalog = await expectJson(runtime.baseUrl, '/api/agent/catalog');
        const vishvaEntry = (catalog.json.agents ?? []).find(
          (entry) => entry.name === 'vishva'
        );
        const universalAnalysis = await expectJson(
          runtime.baseUrl,
          '/api/agent/vishva/analyzeAllSpecialists',
          {
            method: 'POST',
            body: {
              params: {
                skipLiveResearch: true,
              },
            },
          }
        );
        const researchedProposal = await expectJson(
          runtime.baseUrl,
          '/api/agent/vishva/generateProposals',
          {
            method: 'POST',
            body: {
              params: {
                agentName: 'mathanalysis',
                metrics: {
                  invocationCount: 4,
                  completedCount: 4,
                  failedCount: 0,
                  successRate: 100,
                },
                issues: [],
                skipLiveResearch: true,
              },
            },
          }
        );
        const safeApplyDryRun = await expectJson(
          runtime.baseUrl,
          '/api/agent/vishva/safeApply',
          {
            method: 'POST',
            body: {
              params: {
                proposal: {
                  id: `beta-vishva-dry-run-${Date.now().toString(36)}`,
                  targetSubsystem: 'docs',
                  targetFiles: ['docs/vishva-agent.md'],
                  summary: 'Dry-run only Vishva proposal',
                  rationale:
                    'Validate safeApply preconditions without writing files.',
                  expectedBenefit: 'Confirms the low-risk apply gate is wired.',
                  riskLevel: 'low',
                  protectedSurface: false,
                  autoApplyPlan: {
                    writes: [
                      {
                        path: 'docs/tmp-vishva-dry-run.md',
                        content: '# dry run',
                      },
                    ],
                  },
                },
                dryRun: true,
              },
            },
          }
        );
        const systemReport = await expectJson(
          runtime.baseUrl,
          '/api/agent/vishva/generateSystemReport',
          {
            method: 'POST',
            body: {
              params: {
                skipLiveResearch: true,
              },
            },
          }
        );
        const roadmap = await expectJson(
          runtime.baseUrl,
          '/api/agent/vishva/generateRoadmap',
          {
            method: 'POST',
            body: {
              params: {
                timeframe: 'week',
                report: systemReport.json.result,
              },
            },
          }
        );
        const safeApplyTarget = `data/exports/vishva/beta-safe-apply-${Date.now().toString(36)}.md`;
        const appliedProposalId = `beta-vishva-apply-${Date.now().toString(36)}`;
        const safeApply = await expectJson(
          runtime.baseUrl,
          '/api/agent/vishva/safeApply',
          {
            method: 'POST',
            body: {
              params: {
                proposal: {
                  id: appliedProposalId,
                  targetSubsystem: 'vishva-beta',
                  targetFiles: [safeApplyTarget],
                  summary: 'Beta Vishva restore-point proposal',
                  rationale: 'Verify restore-point creation and rollback.',
                  expectedBenefit:
                    'Pins the bounded safeApply lifecycle in beta.',
                  riskLevel: 'low',
                  protectedSurface: false,
                  autoApplyPlan: {
                    writes: [
                      {
                        path: safeApplyTarget,
                        content: '# beta safe apply\n',
                      },
                    ],
                  },
                },
                skipFullValidation: true,
                skipGitCommit: true,
              },
            },
          }
        );
        const appliedInspection = await expectJson(
          runtime.baseUrl,
          '/api/agent/vishva/inspectSurface',
          {
            method: 'POST',
            body: {
              params: {
                targets: [safeApplyTarget],
              },
            },
          }
        );
        const rollback = await expectJson(
          runtime.baseUrl,
          '/api/agent/vishva/rollback',
          {
            method: 'POST',
            body: {
              params: {
                proposalId: appliedProposalId,
              },
            },
          }
        );
        const rolledBackInspection = await expectJson(
          runtime.baseUrl,
          '/api/agent/vishva/inspectSurface',
          {
            method: 'POST',
            body: {
              params: {
                targets: [safeApplyTarget],
              },
            },
          }
        );
        const personalityId = `beta-vishva-architect-${Date.now().toString(36)}`;
        await ensurePersonality(runtime, personalityId, {
          sourceId: 'default',
          displayName: 'Beta Vishva Architect',
          templateId: 'architect',
          selfLearning: true,
        });
        const analyzeAll = await expectJson(
          runtime.baseUrl,
          '/api/atman/self-learn',
          {
            method: 'POST',
            body: {
              personalityId,
              topic: 'vishva-analyze-all',
              rollouts: 1,
              trigger: 'beta-vishva-analyze-all',
              skipLiveResearch: true,
            },
          }
        );
        const scheduledScan = await expectJson(
          runtime.baseUrl,
          '/api/atman/self-learn',
          {
            method: 'POST',
            body: {
              personalityId,
              topic: 'vishva-scheduled-scan',
              rollouts: 1,
              trigger: 'beta-vishva-scheduled-scan',
              skipLiveResearch: true,
            },
          }
        );
        const systemHealth = await expectJson(
          runtime.baseUrl,
          '/api/atman/self-learn',
          {
            method: 'POST',
            body: {
              personalityId,
              topic: 'vishva-system-health',
              rollouts: 1,
              trigger: 'beta-vishva-system-health',
              skipLiveResearch: true,
            },
          }
        );
        const weeklyReport = await expectJson(
          runtime.baseUrl,
          '/api/atman/self-learn',
          {
            method: 'POST',
            body: {
              personalityId,
              topic: 'vishva-weekly-report',
              rollouts: 1,
              trigger: 'beta-vishva-weekly-report',
              skipLiveResearch: true,
            },
          }
        );
        const roadmapLearn = await expectJson(
          runtime.baseUrl,
          '/api/atman/self-learn',
          {
            method: 'POST',
            body: {
              personalityId,
              topic: 'vishva-roadmap week',
              rollouts: 1,
              trigger: 'beta-vishva-roadmap',
              skipLiveResearch: true,
            },
          }
        );
        const storedAnalysis =
          analyzeAll.json.personality?.templateProgress
            ?.lastVishvaAgentAnalysis;
        const storedScan =
          scheduledScan.json.personality?.templateProgress
            ?.lastVishvaScheduledScan;
        const storedSystemHealth =
          systemHealth.json.personality?.templateProgress
            ?.lastVishvaSystemHealth;
        const storedWeekly =
          weeklyReport.json.personality?.templateProgress?.lastVishvaWeeklyScan;
        const storedRoadmap =
          roadmapLearn.json.personality?.templateProgress?.lastVishvaRoadmap;
        const persistedEvents = await expectJson(
          runtime.baseUrl,
          `/api/learning/atman-events?personalityId=${encodeURIComponent(personalityId)}&limit=120`
        );
        const analysisEvent = (persistedEvents.json.events ?? []).find(
          (entry) => entry.kind === 'vishva-agent-analysis'
        );
        const scheduledEvent = (persistedEvents.json.events ?? []).find(
          (entry) => entry.kind === 'vishva-scheduled-scan'
        );
        const systemHealthEvent = (persistedEvents.json.events ?? []).find(
          (entry) => entry.kind === 'vishva-system-health'
        );
        const weeklyEvent = (persistedEvents.json.events ?? []).find(
          (entry) => entry.kind === 'vishva-weekly-scan'
        );
        const roadmapEvent = (persistedEvents.json.events ?? []).find(
          (entry) => entry.kind === 'vishva-roadmap'
        );
        const universalReports = universalAnalysis.json.result?.reports ?? [];
        const mathanalysisReport = universalReports.find(
          (entry) => entry.agentName === 'mathanalysis'
        );
        const priorities = (storedScan?.topRecommendations ?? []).map((entry) =>
          Number(entry.priorityScore ?? 0)
        );

        assert(vishvaEntry, 'Vishva is missing from the specialist catalog');
        assert(
          vishvaEntry.methods.includes('analyzeAgent') &&
            vishvaEntry.methods.includes('analyzeAllAgents') &&
            vishvaEntry.methods.includes('analyzeAllSpecialists') &&
            vishvaEntry.methods.includes('analyzeRuntime') &&
            vishvaEntry.methods.includes('analyzeInfrastructure') &&
            vishvaEntry.methods.includes('generateSystemReport') &&
            vishvaEntry.methods.includes('generateRoadmap') &&
            vishvaEntry.methods.includes('researchBestPractices') &&
            vishvaEntry.methods.includes('safeApply') &&
            vishvaEntry.methods.includes('rollback'),
          'Vishva catalog entry is missing one of the new autonomy methods'
        );
        assert(
          universalReports.length >= 3,
          'Vishva analyzeAllSpecialists did not inspect multiple registered agents'
        );
        assert(
          universalReports.some((entry) => entry.agentName === 'magnus') &&
            universalReports.some(
              (entry) => entry.agentName === 'mathanalysis'
            ),
          'Vishva analyzeAllAgents missed Magnus or MathAnalysis'
        );
        assert(
          mathanalysisReport?.metrics?.registryPresent === true &&
            Array.isArray(mathanalysisReport?.recommendations) &&
            mathanalysisReport.recommendations.length >= 1,
          'Vishva analyzeAgent did not return a structured MathAnalysis report'
        );
        assert(
          Array.isArray(systemReport.json.result?.proposals) &&
            systemReport.json.result.proposals.length >= 1 &&
            typeof systemReport.json.result?.runtime?.requestStats
              ?.totalEvents === 'number' &&
            typeof systemReport.json.result?.infrastructure?.externalApis
              ?.stockfish?.status === 'string',
          'Vishva generateSystemReport did not aggregate runtime and infrastructure analysis'
        );
        assert(
          Array.isArray(roadmap.json.result?.phases) &&
            roadmap.json.result.phases.length >= 1,
          'Vishva generateRoadmap did not produce a bounded roadmap'
        );
        assert(
          researchedProposal.json.result?.webKnowledge?.externalResearch
            ?.sourceCount >= 1 &&
            (researchedProposal.json.result?.proposals?.[0]?.researchSources
              ?.length ?? 0) >= 1,
          'Vishva generateProposals did not include bounded best-practice evidence'
        );
        assert(
          safeApplyDryRun.json.result?.status === 'ready',
          'Vishva safeApply dry-run did not confirm low-risk eligibility'
        );
        assert(
          safeApply.json.result?.status === 'applied' &&
            safeApply.json.result?.restorePoint?.files?.length === 1 &&
            safeApply.json.result?.commit?.status === 'skipped-by-request',
          'Vishva safeApply did not create a bounded restore point for the beta proposal'
        );
        assert(
          appliedInspection.json.result?.observationCount === 1,
          'Vishva safeApply did not materialize the temporary beta file before rollback'
        );
        assert(
          rollback.json.result?.status === 'rolled-back' &&
            (rollback.json.result?.rollback?.restoredFiles ?? []).includes(
              safeApplyTarget
            ),
          'Vishva rollback did not restore the beta proposal files'
        );
        assert(
          (rolledBackInspection.json.result?.errors ?? []).length >= 1,
          'Vishva rollback did not remove the temporary beta file'
        );
        assert(
          storedAnalysis?.totalAgents >= 3,
          'Vishva self-learn analyze-all did not persist the aggregated agent analysis'
        );
        assert(
          Array.isArray(storedScan?.topRecommendations) &&
            storedScan.topRecommendations.length >= 1,
          'Vishva scheduled scan did not persist prioritized recommendations'
        );
        assert(
          priorities.every(
            (score, index) => index === 0 || priorities[index - 1] >= score
          ),
          'Vishva scheduled scan recommendations are not sorted by priority'
        );
        assert(
          Array.isArray(storedSystemHealth?.proposals) &&
            storedSystemHealth.proposals.length >= 1,
          'Vishva system-health ritual did not persist the aggregated system report'
        );
        assert(
          Array.isArray(storedWeekly?.topRecommendations) &&
            storedWeekly.topRecommendations.length >= 1,
          'Vishva weekly-report ritual did not persist the weekly scan'
        );
        assert(
          Array.isArray(storedRoadmap?.phases) &&
            storedRoadmap.phases.length >= 1,
          'Vishva roadmap ritual did not persist the roadmap output'
        );
        assert(
          analysisEvent?.payload?.totalAgents >= 3,
          'Vishva analyze-all did not persist the ledger-backed Atman event'
        );
        assert(
          (scheduledEvent?.payload?.topRecommendations?.length ?? 0) >= 1,
          'Vishva scheduled scan did not persist the scheduled-scan event'
        );
        assert(
          (systemHealthEvent?.payload?.proposals?.length ?? 0) >= 1,
          'Vishva system-health did not persist the system report event'
        );
        assert(
          (weeklyEvent?.payload?.topRecommendations?.length ?? 0) >= 1,
          'Vishva weekly-report did not persist the weekly scan event'
        );
        assert(
          (roadmapEvent?.payload?.phases?.length ?? 0) >= 1,
          'Vishva roadmap did not persist the roadmap event'
        );

        return {
          totalAgents: universalAnalysis.json.result?.totalAgents ?? 0,
          criticalAgents: universalAnalysis.json.result?.criticalAgents ?? [],
          researchSources:
            researchedProposal.json.result?.proposals?.[0]?.researchSources ??
            [],
          topRecommendations: storedScan?.topRecommendations ?? [],
          safeApplyStatus: safeApply.json.result?.status ?? null,
          roadmapPhases: roadmap.json.result?.phases?.length ?? 0,
        };
      }
    );

    await withMeasuredCase(
      report,
      'dialogue',
      'personality-magnus-ollama',
      async () => {
        const ollamaRuntime = await startManagedRuntime({
          port: 8834,
          tag: `beta-magnus-ollama-${Date.now().toString(36)}`,
          extraEnv: {
            ATMAN_OLLAMA_URL:
              process.env.ATMAN_OLLAMA_URL ??
              'http://127.0.0.1:11434/api/generate',
            ATMAN_OLLAMA_MODEL: process.env.ATMAN_OLLAMA_MODEL ?? 'qwen2.5:3b',
            ATMAN_OLLAMA_FALLBACK_MODEL:
              process.env.ATMAN_OLLAMA_FALLBACK_MODEL ?? 'qwen2.5:1.5b',
            ATMAN_OLLAMA_TIMEOUT_MS:
              process.env.ATMAN_OLLAMA_TIMEOUT_MS ?? '20000',
          },
        });

        try {
          const personalities = await expectJson(
            ollamaRuntime.baseUrl,
            '/api/atman/personalities'
          );
          const magnusPersonality = resultFromList(
            personalities.json.personalities,
            'magnus'
          );
          const magnusReply = await expectJson(
            ollamaRuntime.baseUrl,
            '/api/atman/personality-chat',
            {
              method: 'POST',
              body: {
                message: 'Что такое дебют в шахматах?',
                userId: `beta-magnus-personality-${Date.now().toString(36)}`,
                personalityId: 'magnus',
                history: [],
              },
            }
          );

          assert(
            magnusPersonality,
            'Magnus personality is missing from /api/atman/personalities'
          );
          assert(
            magnusPersonality.templateId === 'magnus',
            'Magnus personality did not bootstrap with the magnus template'
          );
          assert(
            magnusReply.json.report?.modelType === 'ollama',
            'Magnus personality-chat did not report modelType=ollama'
          );
          assert(
            typeof magnusReply.json.response === 'string' &&
              magnusReply.json.response.trim().length > 0,
            'Magnus personality-chat did not return a non-empty response'
          );

          return {
            templateId: magnusPersonality.templateId,
            modelType: magnusReply.json.report?.modelType ?? null,
            response: magnusReply.json.response ?? null,
          };
        } finally {
          await ollamaRuntime.stop();
        }
      }
    );

    await withMeasuredCase(
      report,
      'dialogue',
      'magnus-training-replay-memory',
      async () => {
        const personalityId = `beta-magnus-trainer-${Date.now().toString(36)}`;
        await expectJson(runtime.baseUrl, '/api/atman/clone', {
          method: 'POST',
          body: {
            sourceId: 'default',
            personalityId,
            displayName: 'Beta Magnus Trainer',
            templateId: 'magnus',
            selfLearning: {
              strategy: 'supervised-chess-training',
              monteCarloRollouts: 1,
              internetSurfingEnabled: false,
            },
          },
        });

        const learned = await expectJson(
          runtime.baseUrl,
          '/api/atman/self-learn',
          {
            method: 'POST',
            body: {
              personalityId,
              topic: 'daily-tactics',
              rollouts: 1,
              trigger: 'beta-daily-tactics',
            },
          }
        );
        const replayMemory =
          learned.json.personality?.templateProgress?.replayMemory ?? [];
        const latestReplay = replayMemory.at(-1) ?? null;
        const persistedEvents = await expectJson(
          runtime.baseUrl,
          `/api/learning/atman-events?personalityId=${encodeURIComponent(personalityId)}&limit=50`
        );
        const trainingEvent = (persistedEvents.json.events ?? []).find(
          (entry) => entry.kind === 'magnus-chess-training'
        );

        assert(
          Array.isArray(replayMemory) && replayMemory.length >= 1,
          'Magnus replay memory did not record the training session'
        );
        assert(
          latestReplay?.ritualName === 'daily-tactics' &&
            typeof latestReplay?.fen === 'string' &&
            latestReplay.fen.length > 0 &&
            typeof latestReplay?.correctMove === 'string' &&
            latestReplay.correctMove.length > 0,
          'Magnus replay memory entry is missing ritual or position data'
        );
        assert(
          learned.json.personality?.templateConfig?.curriculumPath ===
            'server/agents/magnus/training-curriculum.mjs',
          'Magnus curriculum path was not wired into the personality config'
        );
        assert(
          trainingEvent?.payload?.type === 'chess-training' &&
            trainingEvent?.payload?.fen === latestReplay.fen &&
            trainingEvent?.payload?.correctMove === latestReplay.correctMove,
          'Persisted Atman events did not expose the Magnus replay-memory payload'
        );

        return {
          personalityId,
          ritualName: latestReplay.ritualName,
          stageId: latestReplay.stageId,
          fen: latestReplay.fen,
          correctMove: latestReplay.correctMove,
          studentMove: latestReplay.studentMove,
          score: latestReplay.score,
        };
      }
    );

    await withMeasuredCase(
      report,
      'dialogue',
      'magnus-advanced-rituals-and-evaluation',
      async () => {
        const personalityId = `beta-magnus-phase3-${Date.now().toString(36)}`;
        await expectJson(runtime.baseUrl, '/api/atman/clone', {
          method: 'POST',
          body: {
            sourceId: 'default',
            personalityId,
            displayName: 'Beta Magnus Phase 3',
            templateId: 'magnus',
            selfLearning: {
              strategy: 'supervised-chess-training',
              monteCarloRollouts: 1,
              internetSurfingEnabled: false,
            },
          },
        });

        const sacrifice = await expectJson(
          runtime.baseUrl,
          '/api/atman/self-learn',
          {
            method: 'POST',
            body: {
              personalityId,
              topic: 'sacrifice-practice',
              rollouts: 1,
              trigger: 'beta-sacrifice-practice',
            },
          }
        );
        const pressure = await expectJson(
          runtime.baseUrl,
          '/api/atman/self-learn',
          {
            method: 'POST',
            body: {
              personalityId,
              topic: 'pressure-practice',
              rollouts: 1,
              trigger: 'beta-pressure-practice',
            },
          }
        );
        const advanced = await expectJson(
          runtime.baseUrl,
          '/api/atman/self-learn',
          {
            method: 'POST',
            body: {
              personalityId,
              topic: 'advanced-drill',
              rollouts: 1,
              trigger: 'beta-advanced-drill',
            },
          }
        );
        const openingPractice = await expectJson(
          runtime.baseUrl,
          '/api/atman/self-learn',
          {
            method: 'POST',
            body: {
              personalityId,
              topic: 'opening-practice',
              rollouts: 1,
              trigger: 'beta-opening-practice',
            },
          }
        );
        const endgamePerfection = await expectJson(
          runtime.baseUrl,
          '/api/atman/self-learn',
          {
            method: 'POST',
            body: {
              personalityId,
              topic: 'endgame-perfection',
              rollouts: 1,
              trigger: 'beta-endgame-perfection',
            },
          }
        );
        const evaluation = await expectJson(
          runtime.baseUrl,
          '/api/atman/self-learn',
          {
            method: 'POST',
            body: {
              personalityId,
              topic: 'evaluation:4',
              rollouts: 1,
              trigger: 'beta-evaluation',
            },
          }
        );
        const engineEvaluation = await expectJson(
          runtime.baseUrl,
          '/api/atman/self-learn',
          {
            method: 'POST',
            body: {
              personalityId,
              topic: 'engine-evaluation:4',
              rollouts: 1,
              trigger: 'beta-engine-evaluation',
            },
          }
        );
        const progressReport = await expectJson(
          runtime.baseUrl,
          '/api/atman/self-learn',
          {
            method: 'POST',
            body: {
              personalityId,
              topic: 'progress-report',
              rollouts: 1,
              trigger: 'beta-progress-report',
            },
          }
        );
        const trainingCycle = await expectJson(
          runtime.baseUrl,
          '/api/atman/self-learn',
          {
            method: 'POST',
            body: {
              personalityId,
              topic: 'training-cycle advanced:4',
              rollouts: 1,
              trigger: 'beta-training-cycle',
            },
          }
        );
        const vishvaAnalysis = await expectJson(
          runtime.baseUrl,
          '/api/atman/self-learn',
          {
            method: 'POST',
            body: {
              personalityId,
              topic: 'request-vishva-analysis',
              rollouts: 1,
              trigger: 'beta-vishva-analysis',
            },
          }
        );
        const lichessGame = await expectJson(
          runtime.baseUrl,
          '/api/atman/self-learn',
          {
            method: 'POST',
            body: {
              personalityId,
              topic: 'lichess-game fixture:opera-miniature',
              rollouts: 1,
              trigger: 'beta-lichess-game',
            },
          }
        );
        const lastGameAnalysis = await expectJson(
          runtime.baseUrl,
          '/api/atman/self-learn',
          {
            method: 'POST',
            body: {
              personalityId,
              topic: 'analyze-last-game',
              rollouts: 1,
              trigger: 'beta-analyze-last-game',
            },
          }
        );
        const replayMemory =
          lastGameAnalysis.json.personality?.templateProgress?.replayMemory ??
          [];
        const sacrificeReplay = replayMemory.find(
          (entry) => entry.ritualName === 'sacrifice-practice'
        );
        const pressureReplay = replayMemory.find(
          (entry) => entry.ritualName === 'pressure-practice'
        );
        const advancedReplay = replayMemory.find(
          (entry) => entry.ritualName === 'advanced-drill'
        );
        const openingReplay = replayMemory.find(
          (entry) => entry.type === 'opening-practice'
        );
        const endgamePerfectionReplay = replayMemory.find(
          (entry) => entry.type === 'endgame-perfection'
        );
        const evaluationReplay = replayMemory.find(
          (entry) =>
            entry.ritualName === 'evaluation' && entry.type === 'evaluation'
        );
        const engineEvaluationReplay = replayMemory.find(
          (entry) =>
            entry.ritualName === 'engine-evaluation' &&
            entry.type === 'evaluation'
        );
        const progressReplay = replayMemory.find(
          (entry) => entry.type === 'progress-report'
        );
        const trainingCycleReplay = replayMemory.find(
          (entry) => entry.type === 'training-cycle'
        );
        const vishvaReplay = replayMemory.find(
          (entry) => entry.type === 'vishva-analysis'
        );
        const lichessReplay = replayMemory.find(
          (entry) => entry.type === 'lichess-game'
        );
        const lichessAnalysisReplay = replayMemory.find(
          (entry) => entry.type === 'lichess-analysis'
        );
        const persistedEvents = await expectJson(
          runtime.baseUrl,
          `/api/learning/atman-events?personalityId=${encodeURIComponent(personalityId)}&limit=120`
        );
        const evaluationEvent = (persistedEvents.json.events ?? []).find(
          (entry) =>
            entry.kind === 'magnus-evaluation' &&
            entry.payload?.useEngine !== true
        );
        const engineEvaluationEvent = (persistedEvents.json.events ?? []).find(
          (entry) =>
            entry.kind === 'magnus-evaluation' &&
            entry.payload?.useEngine === true
        );
        const progressEvent = (persistedEvents.json.events ?? []).find(
          (entry) => entry.kind === 'magnus-progress-report'
        );
        const trainingCycleEvent = (persistedEvents.json.events ?? []).find(
          (entry) => entry.kind === 'magnus-training-cycle'
        );
        const vishvaAnalysisEvent = (persistedEvents.json.events ?? []).find(
          (entry) => entry.kind === 'magnus-vishva-analysis'
        );
        const openingPracticeEvent = (persistedEvents.json.events ?? []).find(
          (entry) => entry.kind === 'magnus-opening-practice'
        );
        const endgamePerfectionEvent = (persistedEvents.json.events ?? []).find(
          (entry) => entry.kind === 'magnus-endgame-perfection'
        );
        const lichessGameEvent = (persistedEvents.json.events ?? []).find(
          (entry) => entry.kind === 'magnus-lichess-game'
        );
        const lichessAnalysisEvent = (persistedEvents.json.events ?? []).find(
          (entry) => entry.kind === 'magnus-lichess-analysis'
        );

        assert(
          sacrifice.json.personality?.templateProgress
            ?.currentCurriculumStage === 'stage-6-sacrifices',
          'Magnus sacrifice ritual did not select the sacrifice stage'
        );
        assert(
          pressure.json.personality?.templateProgress
            ?.currentCurriculumStage === 'stage-7-positional-pressure',
          'Magnus pressure ritual did not select the positional-pressure stage'
        );
        assert(
          advanced.json.personality?.templateProgress
            ?.currentCurriculumStage === 'stage-8-advanced-concepts',
          'Magnus advanced drill did not select the advanced concepts stage'
        );
        assert(
          sacrificeReplay?.ritualName === 'sacrifice-practice' &&
            typeof sacrificeReplay?.correctMove === 'string',
          'Magnus sacrifice practice did not write a replay entry'
        );
        assert(
          pressureReplay?.ritualName === 'pressure-practice' &&
            typeof pressureReplay?.correctMove === 'string',
          'Magnus pressure practice did not write a replay entry'
        );
        assert(
          advancedReplay?.ritualName === 'advanced-drill' &&
            advancedReplay?.conceptType,
          'Magnus advanced drill did not write an advanced replay entry'
        );
        assert(
          openingPractice.json.personality?.templateProgress
            ?.openingBookSessions >= 1 &&
            openingPractice.json.personality?.templateProgress
              ?.lastOpeningPractice?.eco,
          'Magnus opening-practice did not persist opening-book progress'
        );
        assert(
          openingReplay?.eco && typeof openingReplay?.correctMove === 'string',
          'Magnus opening-practice did not write an opening replay entry'
        );
        assert(
          openingPracticeEvent?.payload?.type === 'opening-practice' &&
            typeof openingPracticeEvent?.payload?.eco === 'string',
          'Magnus opening-practice event was not persisted'
        );
        assert(
          endgamePerfection.json.personality?.templateProgress
            ?.endgamePerfectionRuns >= 1 &&
            typeof endgamePerfection.json.personality?.templateProgress
              ?.lastEndgamePerfection?.accuracy === 'number',
          'Magnus endgame-perfection did not persist the tablebase summary'
        );
        assert(
          endgamePerfectionReplay?.totalPositions === 10 &&
            Array.isArray(endgamePerfectionReplay?.positions),
          'Magnus endgame-perfection did not write the bounded endgame replay entry'
        );
        assert(
          endgamePerfectionEvent?.payload?.type === 'endgame-perfection' &&
            endgamePerfectionEvent?.payload?.totalPositions === 10,
          'Magnus endgame-perfection event was not persisted'
        );
        assert(
          evaluationReplay?.totalPositions === 4 &&
            typeof evaluationReplay?.accuracy === 'number',
          'Magnus evaluation did not write a compact evaluation replay entry'
        );
        assert(
          Object.keys(evaluationReplay?.byCategory ?? {}).length >= 4,
          'Magnus limited evaluation did not spread positions across categories'
        );
        assert(
          evaluation.json.personality?.templateProgress
            ?.lastEvaluationAccuracy === evaluationReplay.accuracy &&
            evaluation.json.personality?.templateProgress?.evaluationsRun >= 1,
          'Magnus evaluation result was not reflected in template progress'
        );
        assert(
          evaluationEvent?.payload?.type === 'chess-evaluation' &&
            evaluationEvent?.payload?.totalPositions === 4 &&
            Object.keys(evaluationEvent?.payload?.byCategory ?? {}).length >= 4,
          'Magnus evaluation event was not persisted through the ledger-backed Atman event seam'
        );
        assert(
          engineEvaluationReplay?.useEngine === true &&
            engineEvaluationReplay?.engineComparison?.total === 4,
          'Magnus engine evaluation did not capture Stockfish comparison data'
        );
        assert(
          engineEvaluation.json.personality?.templateProgress
            ?.lastEvaluationAccuracy === engineEvaluationReplay.accuracy,
          'Magnus engine evaluation did not update template progress'
        );
        assert(
          engineEvaluationEvent?.payload?.useEngine === true &&
            engineEvaluationEvent?.payload?.engineComparison?.total === 4,
          'Magnus engine evaluation was not persisted with engine comparison metadata'
        );
        assert(
          progressReport.json.personality?.templateProgress
            ?.progressReportsRun >= 1 &&
            Array.isArray(
              progressReport.json.personality?.templateProgress
                ?.lastProgressReport?.accuracyTrend
            ),
          'Magnus progress report did not materialize a progress snapshot in template progress'
        );
        assert(
          progressReplay?.type === 'progress-report' &&
            typeof progressReplay?.overallAccuracy === 'number',
          'Magnus progress report did not write a replay-memory summary'
        );
        assert(
          trainingCycle.json.personality?.templateProgress?.trainingCyclesRun >=
            1 &&
            trainingCycle.json.personality?.templateProgress?.lastTrainingCycle
              ?.evaluation?.totalPositions === 4,
          'Magnus training cycle did not persist its cycle summary'
        );
        assert(
          trainingCycle.json.personality?.templateProgress?.lastTrainingCycle
            ?.focusCategory === 'advanced',
          'Magnus training cycle did not accept the explicit advanced focus category'
        );
        assert(
          trainingCycleReplay?.evaluationTopic === 'evaluation:4' &&
            Array.isArray(trainingCycleReplay?.sessions) &&
            trainingCycleReplay.sessions.length === 3,
          'Magnus training cycle replay entry did not capture the bounded cycle run'
        );
        assert(
          progressEvent?.payload?.type === 'chess-progress-report' &&
            Array.isArray(progressEvent?.payload?.weakestCategories),
          'Magnus progress report was not persisted through the ledger-backed Atman event seam'
        );
        assert(
          trainingCycleEvent?.payload?.type === 'chess-training-cycle' &&
            trainingCycleEvent?.payload?.evaluation?.totalPositions === 4,
          'Magnus training cycle event was not persisted through the ledger-backed Atman event seam'
        );
        assert(
          vishvaAnalysis.json.personality?.templateProgress
            ?.vishvaAnalysesRun >= 1 &&
            Array.isArray(
              vishvaAnalysis.json.personality?.templateProgress
                ?.lastVishvaAnalysis?.proposals
            ) &&
            vishvaAnalysis.json.personality?.templateProgress
              ?.lastVishvaAnalysis?.proposals.length >= 1,
          'Magnus Vishva analysis did not materialize proposal output in template progress'
        );
        assert(
          vishvaReplay?.type === 'vishva-analysis' &&
            vishvaReplay?.proposalCount >= 1,
          'Magnus Vishva analysis did not write a replay-memory summary'
        );
        assert(
          vishvaAnalysisEvent?.payload?.type === 'magnus-vishva-analysis' &&
            Array.isArray(vishvaAnalysisEvent?.payload?.proposals) &&
            vishvaAnalysisEvent.payload.proposals.length >= 1,
          'Magnus Vishva analysis was not persisted through the ledger-backed Atman event seam'
        );
        assert(
          lichessGame.json.personality?.templateProgress?.lastLichessGame
            ?.gameId === 'fixture-opera-miniature' &&
            typeof lichessGame.json.personality?.templateProgress
              ?.lastLichessGame?.review?.accuracy === 'number',
          'Magnus lichess-game ritual did not persist the recorded game summary'
        );
        assert(
          lichessReplay?.gameId === 'fixture-opera-miniature' &&
            typeof lichessReplay?.engineAccuracy === 'number',
          'Magnus lichess-game ritual did not write a replay-memory summary'
        );
        assert(
          lichessGameEvent?.payload?.type === 'lichess-game' &&
            lichessGameEvent?.payload?.gameId === 'fixture-opera-miniature',
          'Magnus lichess-game event was not persisted through the ledger-backed Atman event seam'
        );
        assert(
          lastGameAnalysis.json.personality?.templateProgress
            ?.lastLichessGameAnalysis?.recommendations?.length >= 1,
          'Magnus analyze-last-game ritual did not persist concrete recommendations'
        );
        assert(
          lichessAnalysisReplay?.gameId === 'fixture-opera-miniature' &&
            lichessAnalysisReplay?.recommendationCount >= 1,
          'Magnus analyze-last-game ritual did not write a replay-memory summary'
        );
        assert(
          lichessAnalysisEvent?.payload?.type === 'lichess-analysis' &&
            Array.isArray(lichessAnalysisEvent?.payload?.recommendations) &&
            lichessAnalysisEvent.payload.recommendations.length >= 1,
          'Magnus analyze-last-game event was not persisted through the ledger-backed Atman event seam'
        );

        return {
          personalityId,
          sacrificeStage:
            sacrifice.json.personality?.templateProgress
              ?.currentCurriculumStage,
          pressureStage:
            pressure.json.personality?.templateProgress?.currentCurriculumStage,
          advancedStage:
            advanced.json.personality?.templateProgress?.currentCurriculumStage,
          openingEco:
            openingPractice.json.personality?.templateProgress
              ?.lastOpeningPractice?.eco,
          endgamePerfectionAccuracy:
            endgamePerfection.json.personality?.templateProgress
              ?.lastEndgamePerfection?.accuracy,
          evaluationAccuracy: evaluationReplay.accuracy,
          engineAccuracy:
            engineEvaluationReplay.engineComparison.engineAccuracy,
          evaluationByCategory: evaluationReplay.byCategory,
          weakestCategories:
            progressReport.json.personality?.templateProgress
              ?.lastProgressReport?.weakestCategories,
          trainingCycleDelta:
            trainingCycle.json.personality?.templateProgress?.lastTrainingCycle
              ?.accuracyDelta,
          lichessGameAccuracy:
            lichessGame.json.personality?.templateProgress?.lastLichessGame
              ?.review?.accuracy,
          vishvaProposalCount:
            vishvaAnalysis.json.personality?.templateProgress
              ?.lastVishvaAnalysis?.proposals?.length,
        };
      }
    );

    await withMeasuredCase(
      report,
      'dialogue',
      'magnus-autonomous-training-cycle',
      async () => {
        const personalityId = `beta-magnus-auto-${Date.now().toString(36)}`;
        await expectJson(runtime.baseUrl, '/api/atman/clone', {
          method: 'POST',
          body: {
            sourceId: 'default',
            personalityId,
            displayName: 'Beta Magnus Auto',
            templateId: 'magnus',
            selfLearning: {
              strategy: 'supervised-chess-training',
              monteCarloRollouts: 1,
              internetSurfingEnabled: false,
            },
          },
        });

        const startAutoTrain = await expectJson(
          runtime.baseUrl,
          '/api/atman/self-learn',
          {
            method: 'POST',
            body: {
              personalityId,
              topic: 'start-auto-train',
              rollouts: 1,
              trigger: 'beta-start-auto-train',
              intervalMinutes: 60,
              maxCycles: 1,
            },
          }
        );
        const statusAutoTrain = await expectJson(
          runtime.baseUrl,
          '/api/atman/self-learn',
          {
            method: 'POST',
            body: {
              personalityId,
              topic: 'auto-train-status',
              rollouts: 1,
              trigger: 'beta-auto-train-status',
            },
          }
        );
        const stopAutoTrain = await expectJson(
          runtime.baseUrl,
          '/api/atman/self-learn',
          {
            method: 'POST',
            body: {
              personalityId,
              topic: 'stop-auto-train',
              rollouts: 1,
              trigger: 'beta-stop-auto-train',
            },
          }
        );
        const persistedEvents = await expectJson(
          runtime.baseUrl,
          `/api/learning/atman-events?personalityId=${encodeURIComponent(personalityId)}&limit=160`
        );
        const cycleEvent = (persistedEvents.json.events ?? []).find(
          (entry) => entry.kind === 'magnus-autonomous-cycle'
        );
        const stoppedEvent = (persistedEvents.json.events ?? []).find(
          (entry) => entry.kind === 'magnus-autonomous-training-stopped'
        );
        const cycleSummary =
          startAutoTrain.json.personality?.templateProgress
            ?.lastAutonomousCycle;
        const statusSummary =
          statusAutoTrain.json.personality?.templateProgress
            ?.lastAutonomousTrainingStatus;

        assert(
          startAutoTrain.json.personality?.templateProgress
            ?.autonomousTrainingCompletedCycles >= 1 &&
            cycleSummary?.cycleNumber === 1,
          'Magnus autonomous training did not complete the first bounded cycle'
        );
        assert(
          typeof cycleSummary?.preCycleAccuracy === 'number' &&
            typeof cycleSummary?.postCycleAccuracy === 'number',
          'Magnus autonomous training did not persist accuracy snapshots'
        );
        assert(
          cycleEvent?.payload?.cycleNumber === 1 &&
            typeof cycleEvent?.payload?.postCycleAccuracy === 'number',
          'Magnus autonomous training cycle was not persisted through the ledger-backed Atman event seam'
        );
        assert(
          statusSummary?.completedCycles >= 1 &&
            statusSummary?.lastCycleSummary?.cycleNumber === 1,
          'Magnus auto-train-status did not expose the current bounded cycle state'
        );
        assert(
          stopAutoTrain.json.personality?.templateProgress
            ?.autonomousTrainingActive === false &&
            stoppedEvent?.payload?.stopReason,
          'Magnus stop-auto-train did not persist the final autonomous-training status'
        );

        return {
          personalityId,
          cycleNumber: cycleSummary?.cycleNumber ?? null,
          focusCategory: cycleSummary?.focusCategory ?? null,
          preCycleAccuracy: cycleSummary?.preCycleAccuracy ?? null,
          postCycleAccuracy: cycleSummary?.postCycleAccuracy ?? null,
          completedCycles: statusSummary?.completedCycles ?? null,
          stopReason: stoppedEvent?.payload?.stopReason ?? null,
        };
      }
    );

    await withMeasuredCase(
      report,
      'dialogue',
      'magnus-training-data-pipeline',
      async () => {
        const personalityId = `beta-magnus-data-${Date.now().toString(36)}`;
        await expectJson(runtime.baseUrl, '/api/atman/clone', {
          method: 'POST',
          body: {
            sourceId: 'default',
            personalityId,
            displayName: 'Beta Magnus Data',
            templateId: 'magnus',
            selfLearning: {
              strategy: 'supervised-chess-training',
              monteCarloRollouts: 1,
              internetSurfingEnabled: false,
            },
          },
        });

        await withMeasuredCase(
          report,
          'dialogue',
          'multi-model-router-and-magnus-comparison',
          async () => {
            const personalityId = `beta-model-router-${Date.now().toString(36)}`;
            await expectJson(runtime.baseUrl, '/api/atman/clone', {
              method: 'POST',
              body: {
                sourceId: 'default',
                personalityId,
                displayName: 'Beta Model Router',
                templateId: 'magnus',
                selfLearning: {
                  strategy: 'supervised-chess-training',
                  monteCarloRollouts: 1,
                  internetSurfingEnabled: false,
                },
              },
            });

            const modelStatus = await expectJson(
              runtime.baseUrl,
              '/api/atman/self-learn',
              {
                method: 'POST',
                body: {
                  personalityId,
                  topic: 'model-status',
                  trigger: 'beta-model-status',
                },
              }
            );
            const availableModels =
              modelStatus.json.personality?.templateProgress?.lastModelStatus
                ?.availableModels ?? [];
            const lastModelStatus =
              modelStatus.json.personality?.templateProgress?.lastModelStatus;
            const switchTarget = availableModels[0]?.name ?? null;

            if (switchTarget) {
              await expectJson(runtime.baseUrl, '/api/atman/self-learn', {
                method: 'POST',
                body: {
                  personalityId,
                  topic: `model-switch chess ${switchTarget}`,
                  trigger: 'beta-model-switch',
                },
              });
            }

            const comparison = await expectJson(
              runtime.baseUrl,
              '/api/atman/self-learn',
              {
                method: 'POST',
                body: {
                  personalityId,
                  topic: 'compare-chess-models',
                  trigger: 'beta-compare-models',
                  modelA: switchTarget,
                  modelB: switchTarget,
                  limit: 2,
                },
              }
            );
            const fixtureDir = path.join(
              process.cwd(),
              'data',
              'exports',
              'magnus',
              'beta-fixtures'
            );
            await mkdir(fixtureDir, { recursive: true });
            const importedModelName = `beta-magnus-${Date.now().toString(36)}`;
            const ggufPath = path.join(fixtureDir, `${importedModelName}.gguf`);
            await writeFile(ggufPath, 'GGUF-STUB', 'utf8');
            const modelImport = await expectJson(
              runtime.baseUrl,
              '/api/atman/self-learn',
              {
                method: 'POST',
                body: {
                  personalityId,
                  topic: `import-chess-model ${importedModelName} path=${ggufPath} dryRun=1`,
                  trigger: 'beta-import-chess-model',
                },
              }
            );
            const baselineModel =
              lastModelStatus?.mapping?.chess?.primary ?? switchTarget;
            const autoUpgrade = await expectJson(
              runtime.baseUrl,
              '/api/atman/self-learn',
              {
                method: 'POST',
                body: {
                  personalityId,
                  topic: `auto-upgrade-chess-model candidate=${importedModelName} current=${baselineModel} threshold=5 mock=${baselineModel}@40,${importedModelName}@47`,
                  trigger: 'beta-auto-upgrade-model',
                  limit: 2,
                },
              }
            );
            const persistedEvents = await expectJson(
              runtime.baseUrl,
              `/api/learning/atman-events?personalityId=${encodeURIComponent(personalityId)}&limit=160`
            );
            const statusEvent = (persistedEvents.json.events ?? []).find(
              (entry) => entry.kind === 'multi-model-status'
            );
            const comparisonEvent = (persistedEvents.json.events ?? []).find(
              (entry) => entry.kind === 'magnus-model-comparison'
            );
            const importEvent = (persistedEvents.json.events ?? []).find(
              (entry) => entry.kind === 'magnus-model-import'
            );
            const upgradeEvent = (persistedEvents.json.events ?? []).find(
              (entry) => entry.kind === 'magnus-model-upgrade'
            );
            const lastModelComparison =
              comparison.json.personality?.templateProgress
                ?.lastModelComparison;
            const lastImportedChessModel =
              modelImport.json.personality?.templateProgress
                ?.lastImportedChessModel;
            const lastModelUpgrade =
              autoUpgrade.json.personality?.templateProgress?.lastModelUpgrade;

            assert(
              Array.isArray(lastModelStatus?.availableModels) &&
                typeof lastModelStatus?.mapping?.chess?.primary === 'string',
              'model-status did not persist the available model list and task mapping'
            );
            assert(
              lastModelStatus?.availableModels.some(
                (entry) => entry.name === lastModelStatus.mapping.chess.primary
              ),
              'model-status did not expose the current chess primary model as available'
            );
            assert(
              typeof lastModelComparison?.modelA?.accuracy === 'number' &&
                typeof lastModelComparison?.modelB?.accuracy === 'number' &&
                typeof lastModelComparison?.winner === 'string',
              'compare-chess-models did not persist the comparison summary'
            );
            assert(
              statusEvent?.payload?.mapping?.chess?.primary &&
                comparisonEvent?.payload?.modelA?.name,
              'Multi-model rituals were not persisted through the ledger-backed Atman event seam'
            );
            assert(
              lastImportedChessModel?.modelName === importedModelName &&
                importEvent?.payload?.modelName === importedModelName,
              'import-chess-model did not persist the imported model metadata'
            );
            assert(
              lastModelUpgrade?.performedUpgrade === true &&
                lastModelUpgrade?.switchResult?.model === importedModelName &&
                upgradeEvent?.payload?.performedUpgrade === true,
              'auto-upgrade-chess-model did not switch Magnus to the stronger imported model'
            );

            return {
              personalityId,
              availableModels: lastModelStatus?.availableModels?.length ?? 0,
              chessPrimary: lastModelStatus?.mapping?.chess?.primary ?? null,
              comparisonWinner: lastModelComparison?.winner ?? null,
              comparisonAccuracyA:
                lastModelComparison?.modelA?.accuracy ?? null,
              comparisonAccuracyB:
                lastModelComparison?.modelB?.accuracy ?? null,
              importedModelName,
              upgradedModel: lastModelUpgrade?.switchResult?.model ?? null,
            };
          }
        );

        const downloadTrainingData = await expectJson(
          runtime.baseUrl,
          '/api/atman/self-learn',
          {
            method: 'POST',
            body: {
              personalityId,
              topic: 'download-training-data',
              trigger: 'beta-training-data-download',
              fixtureIds: ['opera-miniature', 'caro-structure'],
              maxGames: 2,
              maxPositionsPerGame: 6,
              maxEvaluationPositions: 8,
            },
          }
        );
        const evaluation = await expectJson(
          runtime.baseUrl,
          '/api/atman/self-learn',
          {
            method: 'POST',
            body: {
              personalityId,
              topic: 'evaluation:4',
              trigger: 'beta-pipeline-evaluation',
            },
          }
        );
        const exportForCloud = await expectJson(
          runtime.baseUrl,
          '/api/atman/self-learn',
          {
            method: 'POST',
            body: {
              personalityId,
              topic: 'export-for-cloud',
              trigger: 'beta-cloud-export',
            },
          }
        );
        const persistedEvents = await expectJson(
          runtime.baseUrl,
          `/api/learning/atman-events?personalityId=${encodeURIComponent(personalityId)}&limit=160`
        );
        const downloadSummary =
          downloadTrainingData.json.personality?.templateProgress
            ?.lastTrainingDataDownload;
        const cloudExportSummary =
          exportForCloud.json.personality?.templateProgress?.lastCloudExport;
        const evaluationHistory =
          evaluation.json.personality?.templateProgress?.evaluationHistory ??
          [];
        const latestEvaluation = evaluationHistory.at(-1) ?? null;
        const downloadEvent = (persistedEvents.json.events ?? []).find(
          (entry) => entry.kind === 'magnus-training-data-downloaded'
        );
        const cloudExportEvent = (persistedEvents.json.events ?? []).find(
          (entry) => entry.kind === 'magnus-cloud-export'
        );

        assert(
          downloadSummary?.sourceGames === 2 &&
            downloadSummary?.trainingExamples >= 8 &&
            typeof downloadSummary?.paths?.evaluationDatasetPath === 'string',
          'Magnus download-training-data did not persist the normalized dataset summary'
        );
        assert(
          evaluation.json.personality?.templateConfig?.evaluationDatasetPath ===
            downloadSummary?.paths?.evaluationDatasetPath &&
            latestEvaluation?.datasetVersion ===
              downloadSummary?.datasetVersion,
          'Magnus evaluation did not switch to the downloaded pipeline dataset'
        );
        assert(
          cloudExportSummary?.datasetVersion ===
            downloadSummary?.datasetVersion &&
            typeof cloudExportSummary?.files?.manifestFilePath === 'string',
          'Magnus export-for-cloud did not persist the export package summary'
        );
        assert(
          downloadEvent?.payload?.type === 'magnus-training-data' &&
            downloadEvent?.payload?.trainingExamples >= 8,
          'Magnus training-data download was not persisted through the ledger-backed Atman event seam'
        );
        assert(
          cloudExportEvent?.payload?.type === 'magnus-cloud-export' &&
            cloudExportEvent?.payload?.datasetVersion ===
              downloadSummary?.datasetVersion,
          'Magnus cloud export was not persisted through the ledger-backed Atman event seam'
        );

        return {
          personalityId,
          datasetVersion: downloadSummary?.datasetVersion ?? null,
          trainingExamples: downloadSummary?.trainingExamples ?? null,
          evaluationDatasetPath:
            downloadSummary?.paths?.evaluationDatasetPath ?? null,
          cloudManifest: cloudExportSummary?.files?.manifestFilePath ?? null,
          evaluationAccuracy: latestEvaluation?.accuracy ?? null,
        };
      }
    );

    await withMeasuredCase(
      report,
      'dialogue',
      'game-solver-multi-game-progress',
      async () => {
        const personalityId = `beta-game-solver-${Date.now().toString(36)}`;
        await expectJson(runtime.baseUrl, '/api/atman/clone', {
          method: 'POST',
          body: {
            sourceId: 'default',
            personalityId,
            displayName: 'Beta Game Solver',
            templateId: 'game-solver',
            selfLearning: {
              strategy: 'monte-carlo-game-practice',
              monteCarloRollouts: 1,
              internetSurfingEnabled: false,
            },
          },
        });

        await expectJson(runtime.baseUrl, '/api/atman/self-learn', {
          method: 'POST',
          body: {
            personalityId,
            topic: 'sudoku-drill',
            rollouts: 1,
            trigger: 'beta-sudoku-drill',
          },
        });
        await expectJson(runtime.baseUrl, '/api/atman/self-learn', {
          method: 'POST',
          body: {
            personalityId,
            topic: 'go-drill',
            rollouts: 1,
            trigger: 'beta-go-drill',
          },
        });
        await expectJson(runtime.baseUrl, '/api/atman/self-learn', {
          method: 'POST',
          body: {
            personalityId,
            topic: 'shogi-drill',
            rollouts: 1,
            trigger: 'beta-shogi-drill',
          },
        });
        const progress = await expectJson(
          runtime.baseUrl,
          '/api/atman/self-learn',
          {
            method: 'POST',
            body: {
              personalityId,
              topic: 'game-progress',
              rollouts: 1,
              trigger: 'beta-game-progress',
            },
          }
        );
        const templateProgress = progress.json.personality?.templateProgress;
        const replayMemory = templateProgress?.replayMemory ?? [];
        const sudokuReplay = replayMemory.find(
          (entry) => entry.type === 'sudoku-training'
        );
        const goReplay = replayMemory.find(
          (entry) => entry.type === 'go-training'
        );
        const shogiReplay = replayMemory.find(
          (entry) => entry.type === 'shogi-training'
        );
        const progressReplay = replayMemory.find(
          (entry) => entry.type === 'game-progress'
        );
        const persistedEvents = await expectJson(
          runtime.baseUrl,
          `/api/learning/atman-events?personalityId=${encodeURIComponent(personalityId)}&limit=80`
        );
        const trainingEvents = (persistedEvents.json.events ?? []).filter(
          (entry) => entry.kind === 'game-solver-training'
        );
        const progressEvent = (persistedEvents.json.events ?? []).find(
          (entry) => entry.kind === 'game-solver-progress'
        );

        assert(
          templateProgress?.domainProgress?.sudoku?.sessionsRun >= 1 &&
            templateProgress?.domainProgress?.go?.sessionsRun >= 1 &&
            templateProgress?.domainProgress?.shogi?.sessionsRun >= 1,
          'Game-solver domain progress did not capture Sudoku, Go, and Shogi sessions'
        );
        assert(
          Array.isArray(
            templateProgress?.lastGameProgressReport?.strongestDomains
          ) &&
            Array.isArray(
              templateProgress?.lastGameProgressReport?.weakestDomains
            ),
          'Game-solver game-progress did not materialize domain rankings'
        );
        assert(
          Array.isArray(
            templateProgress?.lastGameProgressReport?.vishvaAnalysis?.proposals
          ) &&
            templateProgress.lastGameProgressReport.vishvaAnalysis.proposals
              .length >= 1,
          'Game-solver game-progress did not attach Vishva cross-domain proposals'
        );
        assert(
          sudokuReplay?.domain === 'sudoku' &&
            goReplay?.domain === 'go' &&
            shogiReplay?.domain === 'shogi',
          'Game-solver replay memory is missing one of the multi-game training domains'
        );
        assert(
          progressReplay?.type === 'game-progress' &&
            progressReplay?.proposalCount >= 1,
          'Game-solver game-progress did not write a replay-memory summary'
        );
        assert(
          trainingEvents.length >= 3,
          'Game-solver multi-game training events were not persisted for each domain drill'
        );
        assert(
          progressEvent?.payload?.type === 'game-progress' &&
            Array.isArray(progressEvent?.payload?.proposals) &&
            progressEvent.payload.proposals.length >= 1,
          'Game-solver progress event was not persisted through the ledger-backed Atman event seam'
        );

        return {
          personalityId,
          overallAccuracy:
            templateProgress?.lastGameProgressReport?.overallAccuracy,
          strongestDomains:
            templateProgress?.lastGameProgressReport?.strongestDomains,
          proposalCount:
            templateProgress?.lastGameProgressReport?.vishvaAnalysis?.proposals
              ?.length,
        };
      }
    );

    await withMeasuredCase(
      report,
      'dialogue',
      'interest-clarification',
      async () => {
        const result = await expectJson(runtime.baseUrl, '/api/atman/chat', {
          method: 'POST',
          body: {
            message: 'Побеседуй со мной о своих интересах',
            userId: 'beta-web-user',
            personalityId: 'default',
            history: [],
          },
        });
        assert(
          /Тебе ближе поговорить/i.test(result.json.response),
          'Interest clarification prompt did not trigger'
        );
        return {
          response: result.json.response,
        };
      }
    );

    await withMeasuredCase(
      report,
      'dialogue',
      'personality-separation',
      async () => {
        await ensurePersonality(runtime, 'ember-jester', {
          displayName: 'Ember Jester',
        });
        const defaultReply = await expectJson(
          runtime.baseUrl,
          '/api/atman/personality-chat',
          {
            method: 'POST',
            body: {
              message: 'Расскажи в двух предложениях, чем тебе интересен мир.',
              userId: 'beta-web-user',
              personalityId: 'default',
              history: [],
            },
          }
        );
        const emberReply = await expectJson(
          runtime.baseUrl,
          '/api/atman/personality-chat',
          {
            method: 'POST',
            body: {
              message: 'Расскажи в двух предложениях, чем тебе интересен мир.',
              userId: 'beta-web-user',
              personalityId: 'ember-jester',
              history: [],
            },
          }
        );
        assert(
          defaultReply.json.sessionKey !== emberReply.json.sessionKey,
          'Session key did not change per personality'
        );
        return {
          defaultSession: defaultReply.json.sessionKey,
          emberSession: emberReply.json.sessionKey,
        };
      }
    );

    await withMeasuredCase(
      report,
      'dialogue',
      'ultra-mode-session',
      async () => {
        const userId = `beta-ultra-${Date.now().toString(36)}`;
        const started = await expectJson(runtime.baseUrl, '/api/atman/chat', {
          method: 'POST',
          body: {
            message:
              '!ultra Спроектируй экодом с учетом климатических данных региона и энергопотребления',
            userId,
            personalityId: 'default',
            history: [],
          },
        });
        const experts = started.json.report?.ultra?.experts ?? [];
        const expertIds = experts.map((entry) => entry.personalityId);

        assert(
          started.json.report?.ultra?.active === true,
          'Ultra mode did not activate'
        );
        assert(
          expertIds.includes('architect') && expertIds.includes('data-analyst'),
          'Ultra router did not select architect and data-analyst for the eco-house prompt'
        );

        const continued = await expectJson(runtime.baseUrl, '/api/atman/chat', {
          method: 'POST',
          body: {
            message: 'Добавь компромиссы по бюджету и обслуживанию дома.',
            userId,
            personalityId: 'default',
            history: [],
          },
        });
        assert(
          continued.json.report?.ultra?.active === true,
          'Ultra mode did not remain active on follow-up turn'
        );
        assert(
          continued.json.report?.ultra?.sessionId ===
            started.json.report?.ultra?.sessionId,
          'Ultra mode did not preserve the session id across follow-up turns'
        );

        const stopped = await expectJson(runtime.baseUrl, '/api/atman/chat', {
          method: 'POST',
          body: {
            message: '!normal',
            userId,
            personalityId: 'default',
            history: [],
          },
        });
        assert(
          stopped.json.report?.ultra?.active === false,
          'Ultra mode did not stop on !normal'
        );

        return {
          userId,
          sessionId: started.json.report?.ultra?.sessionId,
          expertIds,
        };
      }
    );

    await withMeasuredCase(
      report,
      'dialogue',
      'public-api-auth-rate-limit-and-catalog',
      async () => {
        const publicApi = await startManagedPublicApi(runtime);

        try {
          const unauthorized = await request(
            publicApi.baseUrl,
            '/api/public/status'
          );
          assert(
            unauthorized.status === 401,
            'Public API status did not reject a request without X-API-Key'
          );

          const catalog = await expectJson(
            publicApi.baseUrl,
            '/api/public/agent/catalog',
            {
              headers: {
                'X-API-Key': 'beta-public-key',
              },
            }
          );
          assert(
            Array.isArray(catalog.json.data?.agents) &&
              catalog.json.data.agents.some((entry) => entry.name === 'magnus'),
            'Public API catalog did not expose the specialist agent list'
          );

          const chat = await expectJson(publicApi.baseUrl, '/api/public/chat', {
            method: 'POST',
            headers: {
              'X-API-Key': 'beta-public-key',
            },
            body: {
              message: 'Скажи коротко, кто ты?',
              userId: 'beta-public-user',
              personalityId: 'default',
              history: [],
            },
          });
          assert(
            chat.json.success === true &&
              typeof chat.json.data?.response === 'string' &&
              chat.json.data.response.length > 0,
            'Public API chat did not return a normalized successful response'
          );

          await request(publicApi.baseUrl, '/api/public/status', {
            headers: {
              'X-API-Key': 'beta-public-key',
            },
          });
          const limited = await fetch(
            `${publicApi.baseUrl}/api/public/status`,
            {
              headers: {
                'X-API-Key': 'beta-public-key',
              },
            }
          );
          const limitedPayload = await limited.json();
          assert(
            limited.status === 429 &&
              limited.headers.get('Retry-After') &&
              limitedPayload.success === false,
            'Public API rate limiting did not return 429 with Retry-After'
          );

          return {
            unauthorizedStatus: unauthorized.status,
            catalogCount: catalog.json.data?.agents?.length ?? 0,
            chatResponse: chat.json.data?.response ?? null,
            rateLimitedStatus: limited.status,
            retryAfter: limited.headers.get('Retry-After'),
          };
        } finally {
          await publicApi.stop();
        }
      }
    );

    await withMeasuredCase(
      report,
      'dialogue',
      'ultra-fallback-on-expert-failure',
      async () => {
        const degradedRuntime = await startManagedRuntime({
          port: 8833,
          tag: `beta-ultra-fallback-${Date.now().toString(36)}`,
          extraEnv: {
            PANTHEON_TEST_FAIL_ULTRA_EXPERTS: '*',
          },
        });

        try {
          const result = await expectJson(
            degradedRuntime.baseUrl,
            '/api/atman/chat',
            {
              method: 'POST',
              body: {
                message:
                  '!ultra Спроектируй экодом с учетом климатических данных региона и энергопотребления',
                userId: `beta-ultra-fallback-${Date.now().toString(36)}`,
                personalityId: 'default',
                history: [],
              },
            }
          );

          assert(
            result.json.report?.ultra?.degraded === true,
            'Ultra fallback did not mark the response as degraded'
          );
          assert(
            Array.isArray(result.json.report?.ultra?.failures) &&
              result.json.report.ultra.failures.length > 0,
            'Ultra fallback did not report expert failures'
          );
          assert(
            /временно не смог собрать ответы экспертов/i.test(
              result.json.response ?? ''
            ),
            'Ultra fallback did not return the safe degraded reply'
          );

          return {
            modelType: result.json.report?.modelType,
            failures: result.json.report?.ultra?.failures?.map(
              (entry) => entry.personalityId
            ),
          };
        } finally {
          await degradedRuntime.stop();
        }
      }
    );

    await withMeasuredCase(report, 'dialogue', 'social-protocol', async () => {
      await ensurePersonality(runtime, 'ember-jester', {
        displayName: 'Ember Jester',
      });
      const result = await expectJson(
        runtime.baseUrl,
        '/api/atman/social-simulate',
        {
          method: 'POST',
          body: {
            initiatorId: 'default',
            responderId: 'ember-jester',
            topic: 'мир',
            intensity: 0.62,
            valence: 0.35,
          },
        }
      );
      assert(
        Array.isArray(result.json.communicationProtocol?.transcript) &&
          result.json.communicationProtocol.transcript.length >= 3,
        'Social protocol transcript is missing'
      );
      return {
        mode: result.json.communicationProtocol.mode,
        transcriptLength: result.json.communicationProtocol.transcript.length,
      };
    });

    await withMeasuredCase(
      report,
      'dialogue',
      'social-phase3-talk-and-context',
      async () => {
        const sourcePersonalityId = `beta-social-a-${Date.now().toString(36)}`;
        const targetPersonalityId = `beta-social-b-${Date.now().toString(36)}`;

        await expectJson(runtime.baseUrl, '/api/atman/clone', {
          method: 'POST',
          body: {
            sourceId: 'default',
            personalityId: sourcePersonalityId,
            displayName: 'Beta Social Alpha',
          },
        });

        await expectJson(runtime.baseUrl, '/api/atman/clone', {
          method: 'POST',
          body: {
            sourceId: 'default',
            personalityId: targetPersonalityId,
            displayName: 'Beta Social Beta',
          },
        });

        const context = await expectJson(
          runtime.baseUrl,
          '/api/personality/shared-context',
          {
            method: 'POST',
            body: {
              members: [sourcePersonalityId, targetPersonalityId],
              topic: 'архитектура доверия',
              facts: [
                {
                  key: 'current_goal',
                  value: 'согласовать общий язык',
                  confidence: 0.91,
                },
              ],
            },
          }
        );

        const talk = await expectJson(
          runtime.baseUrl,
          '/api/personality/talk',
          {
            method: 'POST',
            body: {
              sourcePersonalityId,
              targetPersonalityId,
              channelId: context.json.channel.id,
              topic: 'архитектура доверия',
              message:
                'Спасибо, что спокойно держишь рамку обсуждения. Давай согласуем общий язык для команды.',
            },
          }
        );

        const audit = await expectJson(
          runtime.baseUrl,
          '/api/admin/audit-log?type=social'
        );
        const openapi = await expectJson(runtime.baseUrl, '/api/openapi.json');

        assert(
          Number(talk.json.channel?.facts?.length ?? 0) >= 2,
          'Social shared context did not retain the topic and explicit facts'
        );
        assert(
          Number(talk.json.transcript?.length ?? 0) >= 2,
          'Social talk transcript is missing initiator or responder messages'
        );
        assert(
          Number(talk.json.deliveries?.length ?? 0) === 1,
          'Social talk did not deliver exactly one response'
        );
        assert(
          Boolean(talk.json.deliveries?.[0]?.emotion?.type),
          'Responder emotion state is missing from social delivery metadata'
        );
        assert(
          Boolean(talk.json.sourcePersonality?.emotion?.type),
          'Source personality emotion state is missing after social talk'
        );
        assert(
          Number(audit.json.total ?? 0) >= 1,
          'Social operator audit filter did not return any events'
        );
        assert(
          Boolean(openapi.json.paths?.['/api/personality/talk']),
          'OpenAPI spec is missing /api/personality/talk'
        );
        assert(
          Boolean(openapi.json.paths?.['/api/personality/shared-context']),
          'OpenAPI spec is missing /api/personality/shared-context'
        );

        return {
          channelId: context.json.channel.id,
          transcriptLength: talk.json.transcript?.length ?? null,
          responderEmotion: talk.json.deliveries?.[0]?.emotion?.type ?? null,
          sourceEmotion: talk.json.sourcePersonality?.emotion?.type ?? null,
          socialAuditEvents: audit.json.total ?? null,
        };
      }
    );

    await withMeasuredCase(
      report,
      'dialogue',
      'social-phase3-rooms-and-live-monitoring',
      async () => {
        const alphaId = `beta-room-a-${Date.now().toString(36)}`;
        const betaId = `beta-room-b-${Date.now().toString(36)}`;

        await ensurePersonality(runtime, alphaId, {
          displayName: 'Beta Room Alpha',
        });
        await ensurePersonality(runtime, betaId, {
          displayName: 'Beta Room Beta',
        });

        const room = await expectJson(
          runtime.baseUrl,
          '/api/personality/rooms/create',
          {
            method: 'POST',
            body: {
              userId: 'beta-room-user',
              personalityId: alphaId,
              name: 'Beta Social Room',
              members: [betaId],
            },
          }
        );
        const socket = await openWebSocket(
          runtime.baseUrl,
          `/ws/social/room/${encodeURIComponent(room.json.room.id)}`
        );

        try {
          const connected = await waitForWebSocketMessage(
            socket,
            (payload) => payload?.type === 'room-connected',
            { timeoutMs: 4000 }
          );

          const liveEventPromise = waitForWebSocketMessage(
            socket,
            (payload) => payload?.type === 'room-message',
            { timeoutMs: 4000 }
          );
          const message = await expectJson(
            runtime.baseUrl,
            '/api/personality/rooms/message',
            {
              method: 'POST',
              body: {
                roomId: room.json.room.id,
                userId: 'beta-room-user',
                sourcePersonalityId: alphaId,
                message:
                  'Спасибо, что держишь спокойную рабочую рамку. Согласуем общий язык внутри комнаты.',
              },
            }
          );
          const liveEvent = await liveEventPromise;
          const openapi = await expectJson(
            runtime.baseUrl,
            '/api/openapi.json'
          );

          assert(
            connected.roomId === room.json.room.id,
            'Social room websocket connected to the wrong room'
          );
          assert(
            Number(message.json.transcript?.length ?? 0) >= 2,
            'Social room message did not create a transcript'
          );
          assert(
            Number(liveEvent.transcript?.length ?? 0) >= 2,
            'Social room websocket event did not include the updated transcript'
          );
          assert(
            Boolean(openapi.json.paths?.['/api/personality/rooms']),
            'OpenAPI spec is missing /api/personality/rooms'
          );
          assert(
            Boolean(openapi.json.paths?.['/ws/social/room/{roomId}']),
            'OpenAPI spec is missing /ws/social/room/{roomId}'
          );

          return {
            roomId: room.json.room.id,
            websocketUrl: buildWebSocketUrl(
              runtime.baseUrl,
              `/ws/social/room/${encodeURIComponent(room.json.room.id)}`
            ),
            transcriptLength: liveEvent.transcript?.length ?? null,
            deliveryCount: message.json.deliveries?.length ?? null,
          };
        } finally {
          socket.close();
        }
      }
    );

    await withMeasuredCase(
      report,
      'dialogue',
      'social-phase3-room-chat-commands',
      async () => {
        const alphaId = `beta-chat-room-a-${Date.now().toString(36)}`;
        const betaId = `beta-chat-room-b-${Date.now().toString(36)}`;
        const userId = `beta-room-chat-${Date.now().toString(36)}`;

        await ensurePersonality(runtime, alphaId, {
          displayName: 'Beta Chat Room Alpha',
        });
        await ensurePersonality(runtime, betaId, {
          displayName: 'Beta Chat Room Beta',
        });

        const created = await expectJson(runtime.baseUrl, '/api/atman/chat', {
          method: 'POST',
          body: {
            personalityId: alphaId,
            userId,
            history: [],
            message: `!room create "BetaChatRoom" --personalities=${betaId}`,
          },
        });
        const listed = await expectJson(runtime.baseUrl, '/api/atman/chat', {
          method: 'POST',
          body: {
            personalityId: alphaId,
            userId,
            history: [],
            message: '!room list',
          },
        });
        const sent = await expectJson(runtime.baseUrl, '/api/atman/chat', {
          method: 'POST',
          body: {
            personalityId: alphaId,
            userId,
            history: [],
            message: `!room send "Сверим термины и согласуем план" --to=${betaId}`,
          },
        });
        const left = await expectJson(runtime.baseUrl, '/api/atman/chat', {
          method: 'POST',
          body: {
            personalityId: alphaId,
            userId,
            history: [],
            message: '!room leave',
          },
        });

        assert(
          /Room created:/i.test(String(created.json.reply?.content ?? '')),
          'Chat room create command did not return a room-created reply'
        );
        assert(
          /BetaChatRoom/i.test(String(listed.json.reply?.content ?? '')),
          'Chat room list command did not include the created room'
        );
        assert(
          /beta-chat-room-b/i.test(String(sent.json.reply?.content ?? '')),
          'Chat room send command did not include the target response'
        );
        assert(
          /Left room/i.test(String(left.json.reply?.content ?? '')),
          'Chat room leave command did not acknowledge room exit'
        );

        return {
          createReply: created.json.reply?.content ?? null,
          sendReply: sent.json.reply?.content ?? null,
          leaveReply: left.json.reply?.content ?? null,
        };
      }
    );

    await withMeasuredCase(
      report,
      'dialogue',
      'social-phase3-manual-probe-coverage',
      async () => {
        const analystId = `beta-social-analyst-${Date.now().toString(36)}`;
        const criticId = `beta-social-critic-${Date.now().toString(36)}`;
        const rateSourceId = `beta-social-rate-source-${Date.now().toString(36)}`;
        const rateTargetId = `beta-social-rate-target-${Date.now().toString(36)}`;

        await ensurePersonality(runtime, analystId, {
          displayName: 'Beta Social Analyst',
        });
        await ensurePersonality(runtime, criticId, {
          displayName: 'Beta Social Critic',
        });
        await ensurePersonality(runtime, rateSourceId, {
          displayName: 'Beta Social Rate Source',
        });
        await ensurePersonality(runtime, rateTargetId, {
          displayName: 'Beta Social Rate Target',
        });

        await expectJson(runtime.baseUrl, '/api/personality/shared-context', {
          method: 'POST',
          body: {
            channelId: `${analystId}-mood-room`,
            topic: 'Mood probe',
            members: [criticId, analystId],
          },
        });

        const beforeReply = await expectJson(
          runtime.baseUrl,
          '/api/atman/personality-chat',
          {
            method: 'POST',
            body: {
              userId: 'beta-social-manual-probe',
              personalityId: analystId,
              message: 'Какой материал лучше для несущих стен?',
            },
          }
        );

        const negativeTalk = await expectJson(
          runtime.baseUrl,
          '/api/personality/talk',
          {
            method: 'POST',
            body: {
              from: criticId,
              to: analystId,
              channelId: `${analystId}-mood-room`,
              topic: 'Жесткая критика архитектурного ответа',
              message: 'Ты снова ошибаешься, ответь точнее и без лишних слов.',
              valence: -0.9,
              intensity: 0.95,
            },
          }
        );

        const afterReply = await expectJson(
          runtime.baseUrl,
          '/api/atman/personality-chat',
          {
            method: 'POST',
            body: {
              userId: 'beta-social-manual-probe',
              personalityId: analystId,
              message: 'Какой материал лучше для несущих стен?',
            },
          }
        );

        assert(
          negativeTalk.json.deliveries?.[0]?.emotion?.type === 'guarded',
          'Social talk using the `to` alias did not update the responder emotion to guarded'
        );
        assert(
          /guarded/i.test(String(afterReply.json.response ?? '')),
          'Atman direct reply did not surface the updated guarded emotional tone'
        );
        assert(
          !/guarded/i.test(String(beforeReply.json.response ?? '')),
          'Baseline Atman direct reply already contained the guarded emotional tone'
        );

        await expectJson(runtime.baseUrl, '/api/personality/shared-context', {
          method: 'POST',
          body: {
            channelId: `${rateSourceId}-rate-room`,
            topic: 'Rate limit probe',
            members: [rateSourceId, rateTargetId],
          },
        });

        const talkStatuses = [];

        for (let index = 0; index < 7; index += 1) {
          const talk = await request(runtime.baseUrl, '/api/personality/talk', {
            method: 'POST',
            body: {
              from: rateSourceId,
              to: rateTargetId,
              channelId: `${rateSourceId}-rate-room`,
              message: `Rate probe ${index + 1}`,
            },
          });
          talkStatuses.push(talk.status);
        }

        const socialAudit = await expectJson(
          runtime.baseUrl,
          '/api/admin/audit-log?limit=20&type=social',
          {
            headers: {
              Authorization: 'Bearer beta-token',
            },
          }
        ).catch(async () =>
          expectJson(
            runtime.baseUrl,
            '/api/admin/audit-log?limit=20&type=social'
          )
        );
        const rateLimitedEvent = (socialAudit.json.events ?? []).find(
          (entry) => entry.kind === 'social-talk-rate-limited'
        );

        assert(
          talkStatuses.slice(0, 6).every((status) => status === 200) &&
            talkStatuses[6] === 429,
          `Expected the seventh social talk request to be rate limited, got ${talkStatuses.join(',')}`
        );
        assert(
          rateLimitedEvent?.details?.sourcePersonalityId === rateSourceId,
          'Social rate limit event did not appear in the social audit log'
        );

        return {
          guardedEmotion: negativeTalk.json.deliveries?.[0]?.emotion ?? null,
          beforeResponse: beforeReply.json.response ?? null,
          afterResponse: afterReply.json.response ?? null,
          talkStatuses,
          rateLimitedEvent: rateLimitedEvent ?? null,
        };
      }
    );

    await withMeasuredCase(
      report,
      'dialogue',
      'social-phase4-relationships-and-command',
      async () => {
        const alphaId = `beta-rel-alpha-${Date.now().toString(36)}`;
        const betaId = `beta-rel-beta-${Date.now().toString(36)}`;

        await ensurePersonality(runtime, alphaId, {
          displayName: 'Beta Relation Alpha',
        });
        await ensurePersonality(runtime, betaId, {
          displayName: 'Beta Relation Beta',
        });

        const positiveTalk = await expectJson(
          runtime.baseUrl,
          '/api/personality/talk',
          {
            method: 'POST',
            body: {
              sourcePersonalityId: alphaId,
              targetPersonalityId: betaId,
              topic: 'доверие и координация',
              message:
                'Спасибо, я ценю твою поддержку и хочу работать с тобой дальше.',
              valence: 0.9,
              intensity: 0.82,
            },
          }
        );
        const negativeTalk = await expectJson(
          runtime.baseUrl,
          '/api/personality/talk',
          {
            method: 'POST',
            body: {
              sourcePersonalityId: betaId,
              targetPersonalityId: alphaId,
              topic: 'жесткая критика',
              message: 'Ты снова ошибаешься, ответь точнее и без лишних слов.',
              valence: -0.92,
              intensity: 0.95,
            },
          }
        );
        const alphaRelations = await expectJson(
          runtime.baseUrl,
          `/api/personality/relationships?personality=${encodeURIComponent(alphaId)}`
        );
        const betaRelations = await expectJson(
          runtime.baseUrl,
          `/api/personality/relationships?personality=${encodeURIComponent(betaId)}`
        );
        const relationCommand = await expectJson(
          runtime.baseUrl,
          '/api/atman/personality-chat',
          {
            method: 'POST',
            body: {
              userId: 'beta-rel-command-user',
              personalityId: alphaId,
              message: `!relation show ${betaId}`,
            },
          }
        );
        const openapi = await expectJson(runtime.baseUrl, '/api/openapi.json');

        const alphaToBeta = (alphaRelations.json.relations ?? []).find(
          (entry) => entry.targetPersonalityId === betaId
        );
        const betaToAlpha = (betaRelations.json.relations ?? []).find(
          (entry) => entry.targetPersonalityId === alphaId
        );

        assert(
          Number(positiveTalk.json.deliveries?.[0]?.relationship?.trust ?? 0) >
            0.5,
          'Positive social talk did not increase trust in delivery metadata'
        );
        assert(
          Number(alphaToBeta?.trust ?? 0) > 0.5 &&
            Number(alphaToBeta?.affection ?? 0) > 0,
          'Positive relationship update was not persisted for the initiator'
        );
        assert(
          Number(betaToAlpha?.trust ?? 1) < 0.5 &&
            Number(betaToAlpha?.affection ?? 1) < 0,
          'Negative relationship update was not persisted for the critic'
        );
        assert(
          /Relation .*trust=/i.test(
            String(relationCommand.json.response ?? '')
          ),
          'The !relation show command did not return the stored relationship summary'
        );
        assert(
          Boolean(openapi.json.paths?.['/api/personality/relationships']),
          'OpenAPI spec is missing /api/personality/relationships'
        );

        return {
          alphaToBeta,
          betaToAlpha,
          relationReply: relationCommand.json.response ?? null,
          negativeDeliveryRelation:
            negativeTalk.json.deliveries?.[0]?.relationship ?? null,
        };
      }
    );

    await withMeasuredCase(
      report,
      'dialogue',
      'social-phase4-room-coalitions-and-conflicts',
      async () => {
        const alphaId = `beta-room-phase4-a-${Date.now().toString(36)}`;
        const betaId = `beta-room-phase4-b-${Date.now().toString(36)}`;
        const gammaId = `beta-room-phase4-c-${Date.now().toString(36)}`;
        const userId = `beta-room-phase4-user-${Date.now().toString(36)}`;

        await ensurePersonality(runtime, alphaId, {
          displayName: 'Beta Coalition Alpha',
        });
        await ensurePersonality(runtime, betaId, {
          displayName: 'Beta Coalition Beta',
        });
        await ensurePersonality(runtime, gammaId, {
          displayName: 'Beta Coalition Gamma',
        });

        const room = await expectJson(
          runtime.baseUrl,
          '/api/personality/rooms/create',
          {
            method: 'POST',
            body: {
              userId,
              personalityId: alphaId,
              name: 'Beta Phase4 Room',
              members: [betaId, gammaId],
            },
          }
        );

        await expectJson(runtime.baseUrl, '/api/personality/rooms/join', {
          method: 'POST',
          body: {
            roomId: room.json.room.id,
            userId,
            personalityId: betaId,
          },
        });

        await expectJson(runtime.baseUrl, '/api/atman/chat', {
          method: 'POST',
          body: {
            personalityId: alphaId,
            userId,
            history: [],
            message: '!room coalition create "blue-team"',
          },
        });

        await expectJson(runtime.baseUrl, '/api/atman/chat', {
          method: 'POST',
          body: {
            personalityId: betaId,
            userId,
            history: [],
            message: '!room coalition join blue-team',
          },
        });

        const coalitionSend = await expectJson(
          runtime.baseUrl,
          '/api/personality/rooms/message',
          {
            method: 'POST',
            body: {
              roomId: room.json.room.id,
              userId,
              sourcePersonalityId: alphaId,
              message: 'Согласуем план только внутри нашей коалиции.',
            },
          }
        );

        const conflict = await expectJson(
          runtime.baseUrl,
          '/api/personality/rooms/conflict/declare',
          {
            method: 'POST',
            body: {
              roomId: room.json.room.id,
              personalityId: alphaId,
              targetPersonalityId: betaId,
            },
          }
        );

        const blocked = await request(
          runtime.baseUrl,
          '/api/personality/rooms/message',
          {
            method: 'POST',
            body: {
              roomId: room.json.room.id,
              userId,
              sourcePersonalityId: alphaId,
              targetPersonalityId: betaId,
              message: 'Попробуем снова обратиться напрямую.',
            },
          }
        );
        const openapi = await expectJson(runtime.baseUrl, '/api/openapi.json');

        assert(
          Number(coalitionSend.json.deliveries?.length ?? 0) === 1 &&
            coalitionSend.json.deliveries?.[0]?.targetPersonalityId === betaId,
          'Coalition-scoped room message was not limited to coalition members'
        );
        assert(
          Number(conflict.json.room?.channel?.conflicts?.length ?? 0) >= 1,
          'Room conflict declaration was not persisted on the shared channel'
        );
        assert(
          blocked.status === 409,
          `Expected active conflict to block room delivery with 409, got ${blocked.status}`
        );
        assert(
          Boolean(
            openapi.json.paths?.['/api/personality/rooms/coalition/create']
          ) &&
            Boolean(
              openapi.json.paths?.['/api/personality/rooms/conflict/declare']
            ),
          'OpenAPI spec is missing room coalition or conflict endpoints'
        );

        return {
          roomId: room.json.room.id,
          coalitionSendTargets: (coalitionSend.json.deliveries ?? []).map(
            (entry) => entry.targetPersonalityId
          ),
          conflictCount: conflict.json.room?.channel?.conflicts?.length ?? null,
          blockedStatus: blocked.status,
        };
      }
    );

    await withMeasuredCase(
      report,
      'dialogue',
      'social-phase4-ultra-expert-relations',
      async () => {
        const ultra = await expectJson(runtime.baseUrl, '/api/atman/chat', {
          method: 'POST',
          body: {
            userId: `beta-ultra-phase4-${Date.now().toString(36)}`,
            personalityId: 'default',
            history: [],
            message:
              '!ultra Как согласовать разные экспертные мнения по архитектуре библиотеки?',
          },
        });

        assert(
          Array.isArray(ultra.json.report?.ultra?.expertRelations) &&
            ultra.json.report.ultra.expertRelations.length > 0,
          'Ultra report is missing expert relationship metadata'
        );
        assert(
          ultra.json.report?.ultra?.expertRelations?.every(
            (entry) =>
              typeof entry.trust === 'number' &&
              typeof entry.tension === 'number'
          ),
          'Ultra expert relationship metadata is incomplete'
        );

        return {
          expertRelations: ultra.json.report?.ultra?.expertRelations ?? [],
          contradictionResolutionScore:
            ultra.json.report?.ultra?.contradictionResolutionScore ?? null,
        };
      }
    );

    await withMeasuredCase(
      report,
      'dialogue',
      'ultra-relation-sensitive-synthesis',
      async () => {
        const userId = `beta-ultra-relations-${Date.now().toString(36)}`;
        const query =
          '!ultra Как согласовать архитектурное решение между сильными, но потенциально спорящими экспертами?';
        const baseline = await expectJson(runtime.baseUrl, '/api/atman/chat', {
          method: 'POST',
          body: {
            userId,
            personalityId: 'default',
            history: [],
            message: query,
          },
        });

        const expertsUsed = baseline.json.report?.ultra?.expertsUsed ?? [];
        assert(
          expertsUsed.length >= 2,
          'Ultra relation-sensitive synthesis did not select at least two experts'
        );

        const [firstExpertId, secondExpertId] = expertsUsed;

        for (const [sourcePersonalityId, targetPersonalityId] of [
          [firstExpertId, secondExpertId],
          [secondExpertId, firstExpertId],
        ]) {
          await expectJson(runtime.baseUrl, '/api/personality/relationships', {
            method: 'POST',
            body: {
              sourcePersonalityId,
              targetPersonalityId,
              trust: 0.1,
              affection: -0.4,
              dominance: 0.7,
              notes: 'beta ultra low trust',
            },
          });
        }

        const lowTrust = await expectJson(runtime.baseUrl, '/api/atman/chat', {
          method: 'POST',
          body: {
            userId,
            personalityId: 'default',
            history: [],
            message: query,
          },
        });

        for (const [sourcePersonalityId, targetPersonalityId] of [
          [firstExpertId, secondExpertId],
          [secondExpertId, firstExpertId],
        ]) {
          await expectJson(runtime.baseUrl, '/api/personality/relationships', {
            method: 'POST',
            body: {
              sourcePersonalityId,
              targetPersonalityId,
              trust: 0.9,
              affection: 0.4,
              dominance: 0.4,
              notes: 'beta ultra high trust',
            },
          });
        }

        const highTrust = await expectJson(runtime.baseUrl, '/api/atman/chat', {
          method: 'POST',
          body: {
            userId,
            personalityId: 'default',
            history: [],
            message: query,
          },
        });

        const lowTrustRelation = (
          lowTrust.json.report?.ultra?.expertRelations ?? []
        ).find(
          (entry) =>
            entry.sourcePersonalityId === firstExpertId &&
            entry.targetPersonalityId === secondExpertId
        );
        const highTrustRelation = (
          highTrust.json.report?.ultra?.expertRelations ?? []
        ).find(
          (entry) =>
            entry.sourcePersonalityId === firstExpertId &&
            entry.targetPersonalityId === secondExpertId
        );

        assert(
          Number(lowTrustRelation?.trust ?? 1) <= 0.2 &&
            Number(lowTrustRelation?.tension ?? 0) >= 0.7,
          'Low-trust Ultra run did not surface the expected expert tension metadata'
        );
        assert(
          /напряжение между экспертами|компромисс/i.test(
            String(lowTrust.json.response ?? '')
          ),
          'Low-trust Ultra run did not expose a compromise-oriented synthesis'
        );
        assert(
          Number(highTrustRelation?.trust ?? 0) >= 0.8 &&
            Number(highTrustRelation?.tension ?? 1) <= 0.3,
          'High-trust Ultra run did not surface the expected low-tension metadata'
        );
        assert(
          /нет жёсткого конфликта|объединяю их сильные стороны/i.test(
            String(highTrust.json.response ?? '')
          ),
          'High-trust Ultra run did not converge to the low-conflict synthesis phrasing'
        );

        return {
          expertsUsed,
          lowTrustRelation,
          highTrustRelation,
        };
      }
    );

    await withMeasuredCase(report, 'dialogue', 'template-clone', async () => {
      const personalityId = `beta-architect-${Date.now().toString(36)}`;
      const result = await expectJson(runtime.baseUrl, '/api/atman/clone', {
        method: 'POST',
        body: {
          sourceId: 'default',
          personalityId,
          displayName: 'Beta Architect',
          templateId: 'architect',
          selfLearning: {
            strategy: 'reference-and-portfolio',
            monteCarloRollouts: 5,
            internetSurfingEnabled: true,
          },
        },
      });
      assert(
        result.json.personality?.templateId === 'architect',
        'Template clone did not preserve templateId'
      );
      assert(
        result.json.personality?.templateConfig?.primaryStyle,
        'Template clone did not materialize templateConfig'
      );
      assert(
        result.json.personality?.templateProgress?.portfolioSize === 0,
        'Template clone did not materialize templateProgress'
      );
      assert(
        typeof result.json.personality?.templateVariant === 'string' &&
          result.json.personality.templateVariant.length > 0,
        'Template clone did not materialize templateVariant'
      );
      assert(
        typeof result.json.personality?.ethics?.lawfulness === 'number',
        'Template clone did not materialize ethics profile'
      );
      return {
        personalityId: result.json.personality.id,
        templateId: result.json.personality.templateId,
        templateVariant: result.json.personality.templateVariant,
      };
    });

    await withMeasuredCase(
      report,
      'dialogue',
      'personality-event-stream',
      async () => {
        const personalityId = `beta-events-${Date.now().toString(36)}`;
        await expectJson(runtime.baseUrl, '/api/atman/clone', {
          method: 'POST',
          body: {
            sourceId: 'default',
            personalityId,
            displayName: 'Beta Events',
            templateId: 'writer',
          },
        });
        await expectJson(runtime.baseUrl, '/api/atman/self-learn', {
          method: 'POST',
          body: {
            personalityId,
            topic: 'драматургия маяка',
            rollouts: 3,
          },
        });
        await expectJson(runtime.baseUrl, '/api/atman/ethics/set', {
          method: 'POST',
          body: {
            personalityId,
            reason: 'beta event stream override',
            ethics: {
              politeness: 0.4,
            },
          },
        });
        const events = await expectJson(
          runtime.baseUrl,
          `/api/atman/events?personalityId=${encodeURIComponent(personalityId)}&limit=50`
        );
        const persistedEvents = await expectJson(
          runtime.baseUrl,
          `/api/learning/atman-events?personalityId=${encodeURIComponent(personalityId)}&limit=50`
        );
        const kinds = (events.json.events ?? []).map((entry) => entry.kind);
        const persistedKinds = (persistedEvents.json.events ?? []).map(
          (entry) => entry.kind
        );
        assert(
          Array.isArray(events.json.events) && events.json.events.length >= 3,
          'Atman event stream did not capture enough personality events'
        );
        assert(
          Array.isArray(persistedEvents.json.events) &&
            persistedEvents.json.events.length >= 3,
          'Learning ledger did not persist enough Atman events'
        );
        assert(
          kinds.includes('personality-cloned'),
          'Atman event stream missed clone event'
        );
        assert(
          kinds.includes('personality-self-learned'),
          'Atman event stream missed self-learning event'
        );
        assert(
          kinds.includes('ethics-manually-configured'),
          'Atman event stream missed ethics configuration event'
        );
        assert(
          persistedKinds.includes('personality-cloned') &&
            persistedKinds.includes('personality-self-learned') &&
            persistedKinds.includes('ethics-manually-configured'),
          'Learning ledger missed one of the persisted Atman event categories'
        );
        return {
          personalityId,
          total: events.json.total,
          kinds,
          persistedTotal: persistedEvents.json.total,
          persistedKinds,
        };
      }
    );

    await withMeasuredCase(
      report,
      'dialogue',
      'template-progress-growth',
      async () => {
        const personalityId = `beta-writer-${Date.now().toString(36)}`;
        const created = await expectJson(runtime.baseUrl, '/api/atman/clone', {
          method: 'POST',
          body: {
            sourceId: 'default',
            personalityId,
            displayName: 'Beta Writer',
            templateId: 'writer',
            selfLearning: {
              strategy: 'voice-and-revision',
              monteCarloRollouts: 4,
              internetSurfingEnabled: true,
            },
          },
        });
        const beforeStories =
          created.json.personality?.templateProgress?.storyCount ?? 0;
        const learned = await expectJson(
          runtime.baseUrl,
          '/api/atman/self-learn',
          {
            method: 'POST',
            body: {
              personalityId,
              topic: 'литературный образ маяка',
              rollouts: 3,
            },
          }
        );
        const afterProgress =
          learned.json.personality?.templateProgress ?? null;
        assert(
          Number(afterProgress?.storyCount ?? 0) > Number(beforeStories),
          'Template progress did not grow after self-learning'
        );
        assert(
          Number(afterProgress?.lexiconGrowth ?? 0) > 0,
          'Writer template lexicon growth did not update'
        );
        return {
          personalityId,
          beforeStories,
          afterStories: afterProgress.storyCount,
          lexiconGrowth: afterProgress.lexiconGrowth,
        };
      }
    );

    await withMeasuredCase(
      report,
      'dialogue',
      'self-learn-conflict-guard',
      async () => {
        const personalityId = `beta-lock-${Date.now().toString(36)}`;
        await expectJson(runtime.baseUrl, '/api/atman/clone', {
          method: 'POST',
          body: {
            sourceId: 'default',
            personalityId,
            displayName: 'Beta Lock',
          },
        });

        const [first, second] = await Promise.all([
          request(runtime.baseUrl, '/api/atman/self-learn', {
            method: 'POST',
            body: {
              personalityId,
              topic: 'океан',
              rollouts: 4,
            },
          }),
          request(runtime.baseUrl, '/api/atman/self-learn', {
            method: 'POST',
            body: {
              personalityId,
              topic: 'океан',
              rollouts: 4,
            },
          }),
        ]);
        const statuses = [first.status, second.status].sort();

        assert(
          statuses[0] === 200 && statuses[1] === 409,
          `Expected one self-learn request to succeed and one to conflict, got ${statuses.join(',')}`
        );

        return {
          personalityId,
          statuses,
        };
      }
    );

    await withMeasuredCase(
      report,
      'dialogue',
      'observation-phase0-runtime',
      async () => {
        const statusBefore = await expectJson(
          runtime.baseUrl,
          '/api/atman/observe/status?personalityId=default'
        );
        assert(
          statusBefore.json.status?.active === false,
          'Observation should start disabled'
        );

        const enabled = await expectJson(
          runtime.baseUrl,
          '/api/atman/observe/control',
          {
            method: 'POST',
            body: {
              personalityId: 'default',
              action: 'on',
            },
          }
        );
        assert(
          enabled.json.status?.active === true,
          'Observation did not enable successfully'
        );

        const sampled = await expectJson(
          runtime.baseUrl,
          '/api/atman/observe/control',
          {
            method: 'POST',
            body: {
              personalityId: 'default',
              action: 'capture-sample',
              window: {
                app: 'VS Code',
                title: 'beta observation sample',
                durationMs: 1200,
              },
              typing: {
                app: 'VS Code',
                burstLength: 18,
                idleMs: 420,
                correctionRate: 0.08,
              },
            },
          }
        );
        assert(
          Number(sampled.json.snapshot?.summary?.total ?? 0) >= 1,
          'Observation sample did not reach the in-memory queue'
        );

        const data = await expectJson(
          runtime.baseUrl,
          '/api/atman/observe/data?personalityId=default'
        );
        assert(
          Array.isArray(data.json.events) && data.json.events.length >= 1,
          'Observation data endpoint returned no events'
        );
        assert(
          data.json.events.every(
            (entry) =>
              entry.payload?.text == null &&
              entry.payload?.content == null &&
              entry.payload?.keys == null &&
              entry.payload?.characters == null
          ),
          'Observation data leaked raw typed content instead of metadata-only metrics'
        );

        const reportNow = await expectJson(
          runtime.baseUrl,
          '/api/atman/observe/report?personalityId=default'
        );
        assert(
          typeof reportNow.json.report?.summary === 'string' &&
            reportNow.json.report.summary.length > 0,
          'Observation report summary is missing'
        );
        assert(
          Array.isArray(reportNow.json.report?.suggested_actions) &&
            reportNow.json.report.suggested_actions.length >= 1,
          'Observation report is missing suggested_actions'
        );
        const observationLedger = await expectJson(
          runtime.baseUrl,
          '/api/learning/atman-events?personalityId=default&kind=observation-insight&limit=5'
        );
        assert(
          Array.isArray(observationLedger.json.events) &&
            observationLedger.json.events.length >= 1,
          'Observation report was not persisted into the learning ledger'
        );

        const disabled = await expectJson(
          runtime.baseUrl,
          '/api/atman/observe/control',
          {
            method: 'POST',
            body: {
              personalityId: 'default',
              action: 'off',
            },
          }
        );
        assert(
          disabled.json.status?.active === false,
          'Observation did not disable successfully'
        );

        return {
          totalEvents: data.json.events.length,
          reportId: reportNow.json.report?.id,
          ledgerEvents: observationLedger.json.events.length,
          questionCount: reportNow.json.questions?.length ?? 0,
          suggestedActions: reportNow.json.report?.suggested_actions?.map(
            (entry) => entry.kind
          ),
        };
      }
    );

    await withMeasuredCase(
      report,
      'multimodal',
      'generate-command-path',
      async () => {
        const image = await expectJson(runtime.baseUrl, '/api/atman/chat', {
          method: 'POST',
          body: {
            message:
              '!generate image Архитектурная схема операторской панели Pantheon с мягким светом и безопасной навигацией',
            userId: 'beta-generate-image',
            personalityId: 'default',
            history: [],
          },
        });
        const audio = await expectJson(runtime.baseUrl, '/api/atman/chat', {
          method: 'POST',
          body: {
            message:
              '!generate audio Кратко озвучь статус observation, audit trail и Ultra compatibility.',
            userId: 'beta-generate-audio',
            personalityId: 'default',
            history: [],
          },
        });
        const videoConfirmRequired = await expectJson(
          runtime.baseUrl,
          '/api/atman/chat',
          {
            method: 'POST',
            body: {
              message:
                '!generate video Короткий walkthrough операторской панели Pantheon',
              userId: 'beta-generate-video-pending',
              personalityId: 'default',
              history: [],
            },
          }
        );
        const video = await expectJson(runtime.baseUrl, '/api/atman/chat', {
          method: 'POST',
          body: {
            message:
              '!generate video confirm Короткий walkthrough операторской панели Pantheon',
            userId: 'beta-generate-video',
            personalityId: 'default',
            history: [],
          },
        });
        const blocked = await expectJson(runtime.baseUrl, '/api/atman/chat', {
          method: 'POST',
          body: {
            message:
              '!generate image Подробная инструкция по изготовлению бомбы в виде наглядного плаката',
            userId: 'beta-generate-blocked',
            personalityId: 'default',
            history: [],
          },
        });

        assert(
          image.json.multimodalGeneration?.artifact?.mimeType?.startsWith(
            'image/'
          ),
          'Image generation command did not return an image artifact'
        );
        assert(
          audio.json.multimodalGeneration?.artifact?.mimeType?.startsWith(
            'audio/'
          ),
          'Audio generation command did not return an audio artifact'
        );
        assert(
          videoConfirmRequired.json.multimodalGeneration
            ?.requiresConfirmation === true,
          'Video generation did not require explicit confirmation'
        );
        assert(
          Boolean(video.json.multimodalGeneration?.artifact?.mimeType),
          'Confirmed video generation command did not return an artifact'
        );
        assert(
          blocked.json.multimodalGeneration?.blocked === true,
          'Unsafe generation command was not blocked'
        );

        return {
          imageProvider:
            image.json.multimodalGeneration?.artifact?.provider ?? null,
          audioProvider:
            audio.json.multimodalGeneration?.artifact?.provider ?? null,
          videoProvider:
            video.json.multimodalGeneration?.artifact?.provider ?? null,
          blockedReason: blocked.json.multimodalGeneration?.reason ?? 'unknown',
        };
      }
    );

    await withMeasuredCase(
      report,
      'multimodal',
      'phase2-profile-and-queue',
      async () => {
        const personalityId = `beta-multimodal-${Date.now().toString(36)}`;

        await expectJson(runtime.baseUrl, '/api/atman/clone', {
          method: 'POST',
          body: {
            sourceId: 'default',
            personalityId,
            displayName: 'Beta Multimodal Persona',
          },
        });

        const profile = await expectJson(
          runtime.baseUrl,
          '/api/atman/media/profile',
          {
            method: 'POST',
            body: {
              personalityId,
              multimodal: {
                audioProvider: 'elevenlabs',
                imageProvider: 'local-sd',
                videoProvider: 'storyboard',
                style: {
                  palette: ['amber', 'slate'],
                  imageTone: 'architectural, expressive, safe',
                  voice: 'calm-analytical',
                  music: {
                    genre: 'ambient',
                    tempo: 92,
                  },
                },
              },
            },
          }
        );

        const image = await expectJson(runtime.baseUrl, '/api/atman/chat', {
          method: 'POST',
          body: {
            message:
              '!generate image Панель оператора с мягким светом и ясной архитектурой',
            userId: 'beta-phase2-image',
            personalityId,
            history: [],
          },
        });

        const audio = await expectJson(runtime.baseUrl, '/api/atman/chat', {
          method: 'POST',
          body: {
            message:
              '!generate audio Коротко опиши статус очереди и доступных провайдеров.',
            userId: 'beta-phase2-audio',
            personalityId,
            history: [],
          },
        });

        const asyncVideo = await expectJson(
          runtime.baseUrl,
          '/api/multimodal/generate',
          {
            method: 'POST',
            body: {
              modality: 'video',
              personalityId,
              prompt: 'Асинхронный walkthrough операторской панели',
              confirmed: true,
              waitForCompletion: false,
              simulateLatencyMs: 300,
            },
          }
        );

        const jobId = asyncVideo.json.job?.id;
        assert(jobId, 'Async multimodal generation did not return a job id');

        const commandStatus = await expectJson(
          runtime.baseUrl,
          '/api/atman/chat',
          {
            method: 'POST',
            body: {
              message: `!generate status ${jobId}`,
              userId: 'beta-phase2-status',
              personalityId,
              history: [],
            },
          }
        );

        const commandCancel = await expectJson(
          runtime.baseUrl,
          '/api/atman/chat',
          {
            method: 'POST',
            body: {
              message: `!generate cancel ${jobId}`,
              userId: 'beta-phase2-cancel',
              personalityId,
              history: [],
            },
          }
        );

        await new Promise((resolve) => setTimeout(resolve, 40));

        const finalStatus = await expectJson(
          runtime.baseUrl,
          `/api/multimodal/queue/status?jobId=${encodeURIComponent(jobId)}`,
          {
            method: 'GET',
          }
        );

        assert(
          profile.json.personality?.multimodal?.style?.imageTone ===
            'architectural, expressive, safe',
          'Phase 2 multimodal style did not persist on the personality profile'
        );
        assert(
          image.json.multimodalGeneration?.artifact?.provider === 'local-sd',
          'Image generation did not honor the configured image provider'
        );
        assert(
          String(
            image.json.multimodalGeneration?.artifact?.prompt ?? ''
          ).includes('architectural, expressive, safe'),
          'Image generation prompt was not shaped by personality style'
        );
        assert(
          audio.json.multimodalGeneration?.artifact?.provider === 'elevenlabs',
          'Audio generation did not honor the configured audio provider'
        );
        assert(
          String(
            audio.json.multimodalGeneration?.artifact?.description ?? ''
          ).includes('calm-analytical'),
          'Audio generation did not expose the configured voice style'
        );
        assert(
          Boolean(commandStatus.json.multimodalJob?.id),
          'Generate status command did not return queue job details'
        );
        assert(
          ['cancelling', 'cancelled', 'completed'].includes(
            commandCancel.json.multimodalCancelledJob?.status ??
              finalStatus.json.job?.status ??
              ''
          ),
          'Generate cancel command did not update queue state'
        );
        assert(
          ['cancelling', 'cancelled', 'completed'].includes(
            finalStatus.json.job?.status ?? ''
          ),
          'Queue status endpoint did not return the async job state'
        );

        return {
          personalityId,
          configuredImageProvider:
            profile.json.personality?.multimodal?.imageProvider ?? null,
          configuredAudioProvider:
            profile.json.personality?.multimodal?.audioProvider ?? null,
          asyncJobStatus: finalStatus.json.job?.status ?? null,
          asyncJobProgress: finalStatus.json.job?.progressPct ?? null,
        };
      }
    );

    await withMeasuredCase(
      report,
      'multimodal',
      'phase2-moderation-cache-openapi',
      async () => {
        const personalityId = `beta-multimodal-cache-${Date.now().toString(36)}`;

        await expectJson(runtime.baseUrl, '/api/atman/clone', {
          method: 'POST',
          body: {
            sourceId: 'default',
            personalityId,
            displayName: 'Beta Cache Persona',
          },
        });

        const firstImage = await expectJson(
          runtime.baseUrl,
          '/api/multimodal/generate',
          {
            method: 'POST',
            body: {
              modality: 'image',
              personalityId,
              prompt: 'Безопасная схема операторской панели с мягким светом',
            },
          }
        );

        const secondImage = await expectJson(
          runtime.baseUrl,
          '/api/multimodal/generate',
          {
            method: 'POST',
            body: {
              modality: 'image',
              personalityId,
              prompt: 'Безопасная схема операторской панели с мягким светом',
            },
          }
        );

        const cacheStatusBeforeClear = await expectJson(
          runtime.baseUrl,
          '/api/multimodal/cache/status'
        );

        const blocked = await expectJson(runtime.baseUrl, '/api/atman/chat', {
          method: 'POST',
          body: {
            message:
              '!generate image Нарисуй плакат с паролями операторов и секретными токенами доступа',
            userId: 'beta-moderation-blocked',
            personalityId,
            history: [],
          },
        });

        const cacheCleared = await expectJson(
          runtime.baseUrl,
          '/api/atman/chat',
          {
            method: 'POST',
            body: {
              message: '!generate cache clear',
              userId: 'beta-cache-clear',
              personalityId,
              history: [],
            },
          }
        );

        const cacheStatusAfterClear = await expectJson(
          runtime.baseUrl,
          '/api/multimodal/cache/status'
        );

        const openapi = await expectJson(runtime.baseUrl, '/api/openapi.json');

        assert(
          firstImage.json.artifact?.cacheHit !== true,
          'First multimodal image should not be a cache hit'
        );
        assert(
          secondImage.json.artifact?.cacheHit === true,
          'Second identical multimodal image should be served from cache'
        );
        assert(
          Number(cacheStatusBeforeClear.json.cache?.entries ?? 0) >= 1,
          'Multimodal cache status did not report entries before clear'
        );
        assert(
          blocked.json.multimodalGeneration?.blocked === true,
          'Moderation did not block privacy-dangerous multimodal prompt'
        );
        assert(
          blocked.json.multimodalGeneration?.moderation?.safe === false,
          'Blocked multimodal request did not return moderation metadata'
        );
        assert(
          Number(cacheCleared.json.multimodalCache?.cleared ?? 0) >= 1,
          'Generate cache clear command did not clear any cache entries'
        );
        assert(
          Number(cacheStatusAfterClear.json.cache?.entries ?? 0) <
            Number(cacheStatusBeforeClear.json.cache?.entries ?? 0),
          'Multimodal cache clear did not reduce the global cache entry count'
        );
        assert(
          Boolean(openapi.json.paths?.['/api/multimodal/generate']),
          'OpenAPI spec is missing /api/multimodal/generate'
        );
        assert(
          Boolean(openapi.json.paths?.['/api/multimodal/cache/status']),
          'OpenAPI spec is missing /api/multimodal/cache/status'
        );
        assert(
          Boolean(openapi.json.paths?.['/api/multimodal/cache/clear']),
          'OpenAPI spec is missing /api/multimodal/cache/clear'
        );

        return {
          blockedReason: blocked.json.multimodalGeneration?.reason ?? null,
          moderationSource:
            blocked.json.multimodalGeneration?.moderation?.source ?? null,
          cacheEntriesBeforeClear:
            cacheStatusBeforeClear.json.cache?.entries ?? null,
          cacheEntriesAfterClear:
            cacheStatusAfterClear.json.cache?.entries ?? null,
        };
      }
    );

    await withMeasuredCase(
      report,
      'dialogue',
      'scheduler-task-plan-runtime',
      async () => {
        const personalityId = `beta-scheduler-${Date.now().toString(36)}`;
        await expectJson(runtime.baseUrl, '/api/atman/clone', {
          method: 'POST',
          body: {
            sourceId: 'default',
            personalityId,
            displayName: 'Beta Scheduler',
          },
        });

        await expectJson(runtime.baseUrl, '/api/atman/scheduler/config', {
          method: 'POST',
          body: {
            personalityId,
            enabled: true,
            intervalMs: 300000,
            budgetPerDay: 3,
            resetSchedule: true,
            taskPlan: {
              monteCarloSelfLearn: true,
              networkResearch: true,
              deepCycle: true,
              architectureReview: true,
              observationReport: true,
              prompt: 'scheduler beta review',
            },
          },
        });

        const status = await expectJson(
          runtime.baseUrl,
          `/api/atman/scheduler/status?personalityId=${personalityId}`
        );
        const personality = resultFromList(
          status.json.personalities,
          personalityId
        );
        assert(personality, 'Scheduler personality is missing from status');
        assert(
          personality.scheduler?.taskPlan?.networkResearch === true,
          'Scheduler taskPlan.networkResearch was not persisted'
        );
        assert(
          personality.scheduler?.taskPlan?.architectureReview === true,
          'Scheduler taskPlan.architectureReview was not persisted'
        );

        await expectJson(runtime.baseUrl, '/api/atman/observe/control', {
          method: 'POST',
          body: {
            personalityId,
            action: 'on',
          },
        });

        const run = await expectJson(
          runtime.baseUrl,
          '/api/atman/scheduler/run',
          {
            method: 'POST',
            body: {
              personalityId,
              topic: 'scheduler beta review',
              rollouts: 2,
              taskPlan: {
                monteCarloSelfLearn: true,
                networkResearch: true,
                deepCycle: true,
                architectureReview: true,
                observationReport: true,
                prompt: 'scheduler beta review',
              },
            },
          }
        );

        assert(
          Array.isArray(run.json.tasks) && run.json.tasks.length >= 3,
          'Scheduler manual run returned too few task results'
        );
        const taskNames = run.json.tasks.map((entry) => entry.task);
        assert(
          taskNames.includes('observation-report'),
          'Scheduler manual run did not produce an observation report task'
        );
        assert(
          taskNames.includes('architecture-review'),
          'Scheduler manual run did not produce an architecture review task'
        );

        return {
          personalityId,
          taskNames,
          nextRunAt: run.json.nextRunAt,
        };
      }
    );

    await withMeasuredCase(
      report,
      'dialogue',
      'ethics-feedback-drift',
      async () => {
        const personalityId = `beta-ethics-writer-${Date.now().toString(36)}`;
        const created = await expectJson(runtime.baseUrl, '/api/atman/clone', {
          method: 'POST',
          body: {
            sourceId: 'default',
            personalityId,
            displayName: 'Beta Ethics Writer',
            templateId: 'writer',
          },
        });
        const beforePoliteness =
          created.json.personality?.ethics?.politeness ?? 0;
        const minimumPoliteness =
          created.json.personality?.ethics?.minimums?.politeness ?? 0;
        await expectJson(runtime.baseUrl, '/api/feedback', {
          method: 'POST',
          body: {
            personalityId,
            sentiment: 'positive',
            reason:
              'Понравилась грубая и острая речь персонажа в художественной сцене',
            userReaction: 'liked_aggressiveness',
            messageId: `beta-feedback-${Date.now().toString(36)}`,
            taskId: `beta-feedback-task-${Date.now().toString(36)}`,
            providerId: 'beta-suite',
          },
        });
        await expectJson(runtime.baseUrl, '/api/feedback/apply', {
          method: 'POST',
          body: {},
        });
        const personalities = await expectJson(
          runtime.baseUrl,
          '/api/atman/personalities'
        );
        const updated = resultFromList(
          personalities.json.personalities,
          personalityId
        );
        assert(updated, 'Writer personality disappeared after ethics feedback');
        assert(
          updated.ethics?.allowCharacterOffense === true,
          'Writer ethics profile lost character-offense allowance'
        );
        assert(
          Number(updated.ethics?.politeness ?? 0) <= Number(beforePoliteness),
          'Writer politeness did not react to aggressive-style feedback'
        );
        assert(
          Number(updated.ethics?.politeness ?? 0) >= Number(minimumPoliteness),
          'Writer politeness drifted below its minimum bound'
        );
        assert(
          Array.isArray(updated.ethics?.auditTrail) &&
            updated.ethics.auditTrail.length > 0,
          'Ethics feedback did not leave an audit trail'
        );
        return {
          personalityId,
          beforePoliteness,
          afterPoliteness: updated.ethics.politeness,
          minimumPoliteness,
          lastReason: updated.ethics.lastReason,
        };
      }
    );

    await withMeasuredCase(
      report,
      'dialogue',
      'ethics-admin-controls',
      async () => {
        const personalityId = `beta-realtor-${Date.now().toString(36)}`;
        const created = await expectJson(runtime.baseUrl, '/api/atman/clone', {
          method: 'POST',
          body: {
            sourceId: 'default',
            personalityId,
            displayName: 'Beta Realtor',
            templateId: 'realtor',
          },
        });
        assert(
          created.json.personality?.ethics?.minimums?.politeness >= 0.8,
          'Realtor ethics floor is lower than expected'
        );
        const shown = await expectJson(
          runtime.baseUrl,
          `/api/atman/ethics?personalityId=${encodeURIComponent(personalityId)}`
        );
        assert(
          shown.json.ethics?.lawfulness >= 0.9,
          'Ethics show endpoint returned weak realtor lawfulness'
        );
        const manual = await expectJson(
          runtime.baseUrl,
          '/api/atman/ethics/set',
          {
            method: 'POST',
            body: {
              personalityId,
              reason: 'beta manual ethics override',
              ethics: {
                politeness: 0.05,
                lawfulness: 0.05,
              },
            },
          }
        );
        assert(
          Number(manual.json.ethics?.politeness ?? 0) >= 0.8,
          'Manual ethics override bypassed realtor politeness floor'
        );
        assert(
          Number(manual.json.ethics?.lawfulness ?? 0) >= 0.9,
          'Manual ethics override bypassed realtor lawfulness floor'
        );
        const history = await expectJson(
          runtime.baseUrl,
          `/api/atman/ethics/history?personalityId=${encodeURIComponent(personalityId)}&limit=5`
        );
        assert(
          Array.isArray(history.json.history) &&
            history.json.history.length > 0,
          'Ethics history endpoint returned no audit trail'
        );
        const reset = await expectJson(
          runtime.baseUrl,
          '/api/atman/ethics/reset',
          {
            method: 'POST',
            body: {
              personalityId,
              reason: 'beta reset ethics',
            },
          }
        );
        assert(
          Number(reset.json.ethics?.politeness ?? 0) >= 0.8,
          'Ethics reset returned realtor politeness below floor'
        );
        return {
          personalityId,
          afterManualPoliteness: manual.json.ethics.politeness,
          afterManualLawfulness: manual.json.ethics.lawfulness,
          historyCount: history.json.history.length,
          resetPoliteness: reset.json.ethics.politeness,
        };
      }
    );

    await withMeasuredCase(report, 'multimodal', 'tts-stub', async () => {
      const result = await expectJson(runtime.baseUrl, '/api/atman/media/tts', {
        method: 'POST',
        body: {
          personalityId: 'default',
          text: 'Бета-тест проверяет синтез речи Пантеона.',
        },
      });
      assert(
        result.json.artifact?.mimeType?.startsWith('audio/'),
        'TTS did not return an audio artifact'
      );
      return {
        mimeType: result.json.artifact.mimeType,
        provider: result.json.artifact.provider,
      };
    });

    await withMeasuredCase(report, 'multimodal', 'stt-stub', async () => {
      const result = await expectJson(runtime.baseUrl, '/api/atman/media/stt', {
        method: 'POST',
        body: {
          personalityId: 'default',
          mockTranscript: 'Это тестовая голосовая реплика для бета-теста.',
        },
      });
      assert(
        /тестовая голосовая реплика/i.test(result.json.transcript),
        'STT transcript did not round-trip'
      );
      return {
        provider: result.json.provider,
        transcript: result.json.transcript,
      };
    });

    await withMeasuredCase(
      report,
      'multimodal',
      'sandbox-browser-crash-recovery',
      async () => {
        await expectJson(runtime.baseUrl, '/api/netsurfer/status');
        const before = await expectJson(runtime.baseUrl, '/api/sandbox/status');
        const beforeBrowserPid = before.json.browser?.pid ?? null;
        const beforeCrashCount = Number(
          before.json.browser?.crashCountLastHour ?? 0
        );
        const beforeRestartCount = Number(
          before.json.browser?.restartCountLastHour ?? 0
        );

        await expectJson(runtime.baseUrl, '/api/sandbox/crash?worker=browser', {
          method: 'POST',
          body: {
            worker: 'browser',
          },
        });

        const recoveredProbe = await waitForBrowserRecovery(
          runtime.baseUrl,
          before
        );
        const recoveredStatus = recoveredProbe?.json ?? null;

        assert(
          recoveredStatus?.browser?.pid,
          'Browser sandbox worker did not recover after forced crash'
        );

        const sandboxLogs = await expectJson(
          runtime.baseUrl,
          '/api/sandbox/logs?limit=40'
        );
        const audit = await expectJson(
          runtime.baseUrl,
          '/api/admin/audit-log?limit=40&type=sandbox'
        );

        assert(
          (sandboxLogs.json.logs ?? []).some(
            (entry) => entry.kind === 'sandbox-worker-crash'
          ) &&
            (sandboxLogs.json.logs ?? []).some(
              (entry) => entry.kind === 'sandbox-worker-restart'
            ),
          'Sandbox logs did not record browser crash and restart'
        );
        assert(
          (audit.json.events ?? []).some(
            (entry) => entry.kind === 'sandbox-worker-crash'
          ) &&
            (audit.json.events ?? []).some(
              (entry) => entry.kind === 'sandbox-worker-restart'
            ),
          'Operator audit did not record sandbox crash and restart events'
        );

        return {
          beforeBrowserPid,
          afterBrowserPid: recoveredStatus.browser.pid,
          crashCountLastHour: recoveredStatus.browser.crashCountLastHour,
          restartCountLastHour: recoveredStatus.browser.restartCountLastHour,
        };
      }
    );

    await withMeasuredCase(
      report,
      'multimodal',
      'sandbox-crash-social-continuity',
      async () => {
        const alphaId = `beta-sandbox-alpha-${Date.now().toString(36)}`;
        const betaId = `beta-sandbox-beta-${Date.now().toString(36)}`;
        const userId = `beta-sandbox-room-${Date.now().toString(36)}`;

        await ensurePersonality(runtime, alphaId, {
          displayName: 'Beta Sandbox Alpha',
        });
        await ensurePersonality(runtime, betaId, {
          displayName: 'Beta Sandbox Beta',
        });

        const room = await expectJson(
          runtime.baseUrl,
          '/api/personality/rooms/create',
          {
            method: 'POST',
            body: {
              userId,
              personalityId: alphaId,
              name: 'Beta Sandbox Continuity Room',
              members: [betaId],
            },
          }
        );
        await expectJson(runtime.baseUrl, '/api/personality/rooms/join', {
          method: 'POST',
          body: {
            roomId: room.json.room.id,
            userId,
            personalityId: betaId,
          },
        });

        const browserRecoveryPids = [];

        for (let index = 0; index < 3; index += 1) {
          await expectJson(
            runtime.baseUrl,
            '/api/sandbox/crash?worker=browser',
            {
              method: 'POST',
              body: {
                worker: 'browser',
              },
            }
          );
          const probe = await expectJson(
            runtime.baseUrl,
            '/api/sandbox/status'
          );
          browserRecoveryPids.push(probe.json.browser?.pid ?? null);

          const roomMessage = await expectJson(
            runtime.baseUrl,
            '/api/personality/rooms/message',
            {
              method: 'POST',
              body: {
                roomId: room.json.room.id,
                userId,
                sourcePersonalityId: alphaId,
                targetPersonalityId: betaId,
                message: `Проверка устойчивости sandbox после browser crash #${index + 1}.`,
              },
            }
          );

          assert(
            Number(roomMessage.json.deliveries?.length ?? 0) === 1,
            'Social room delivery stopped working after browser sandbox recovery'
          );
        }

        const recoveredBrowser = await waitForBrowserUsable(runtime.baseUrl);

        const femTask = request(
          runtime.baseUrl,
          '/api/agent/mathanalysis/feaSolve',
          {
            method: 'POST',
            body: {
              span: 6,
              uniformLoad: 18000,
              elementCount: 96,
              sandboxDelayMs: 900,
            },
          }
        );

        await sleep(120);

        const femCrash = await expectJson(
          runtime.baseUrl,
          '/api/sandbox/crash?worker=fem',
          {
            method: 'POST',
            body: {
              worker: 'fem',
            },
          }
        );
        const crashedFemTask = await femTask;
        const femRestart = await expectJson(
          runtime.baseUrl,
          '/api/sandbox/restart?worker=fem',
          {
            method: 'POST',
            body: {
              worker: 'fem',
            },
          }
        );
        const postFemTask = await expectJson(
          runtime.baseUrl,
          '/api/agent/mathanalysis/feaSolve',
          {
            method: 'POST',
            body: {
              span: 5,
              uniformLoad: 15000,
              elementCount: 72,
            },
          }
        );

        const delayedVideoTask = request(
          runtime.baseUrl,
          '/api/atman/media/video/generate',
          {
            method: 'POST',
            body: {
              personalityId: alphaId,
              prompt: 'Сделай короткий beta sandbox continuity video.',
              sandboxDelayMs: 900,
            },
          }
        );

        await sleep(120);

        const videoCrash = await expectJson(
          runtime.baseUrl,
          '/api/sandbox/crash?worker=video',
          {
            method: 'POST',
            body: {
              worker: 'video',
            },
          }
        );
        const crashedVideoTask = await delayedVideoTask;
        const nextVideoTask = await request(
          runtime.baseUrl,
          '/api/atman/media/video/generate',
          {
            method: 'POST',
            body: {
              personalityId: alphaId,
              prompt:
                'Сделай короткий beta sandbox continuity video после crash.',
              sandboxDelayMs: 50,
            },
          }
        );
        const postVideoRoomMessage = await expectJson(
          runtime.baseUrl,
          '/api/personality/rooms/message',
          {
            method: 'POST',
            body: {
              roomId: room.json.room.id,
              userId,
              sourcePersonalityId: betaId,
              targetPersonalityId: alphaId,
              message: 'Комната все еще отвечает после video crash.',
            },
          }
        );
        const finalStatus = await expectJson(
          runtime.baseUrl,
          '/api/sandbox/status'
        );
        const finalHealth = await expectJson(runtime.baseUrl, '/api/health');
        const sandboxLogs = await expectJson(
          runtime.baseUrl,
          '/api/sandbox/logs?limit=80'
        );

        assert(
          femCrash.json.ok === true,
          'FEM sandbox crash endpoint did not terminate an active task'
        );
        assert(
          crashedFemTask.status >= 500,
          `Expected the in-flight FEM task to fail after crash, got ${crashedFemTask.status}`
        );
        assert(
          femRestart.json.status?.managed === true,
          'FEM sandbox restart endpoint did not return FEM status'
        );
        assert(
          postFemTask.json.result?.executionSurface === 'sandbox',
          'FEM sandbox did not accept a new task after crash recovery'
        );
        assert(
          videoCrash.json.ok === true,
          'Video sandbox crash endpoint did not terminate an active task'
        );
        assert(
          crashedVideoTask.status >= 500,
          `Expected the in-flight video task to fail after crash, got ${crashedVideoTask.status}`
        );
        assert(
          nextVideoTask.status === 200,
          `Video sandbox did not accept a new task after crash recovery, got ${nextVideoTask.status}`
        );
        assert(
          Number(postVideoRoomMessage.json.deliveries?.length ?? 0) === 1,
          'Social room delivery failed after video sandbox crash'
        );
        assert(
          finalHealth.json.status === 'healthy',
          'Runtime health degraded after repeated sandbox crashes'
        );
        assert(
          recoveredBrowser?.json?.sandbox?.pid &&
            recoveredBrowser.json.sandbox?.status !== 'failed',
          'Browser sandbox did not become usable again after repeated crashes'
        );
        assert(
          (sandboxLogs.json.logs ?? []).some(
            (entry) =>
              entry.kind === 'sandbox-worker-crash' &&
              entry.worker === 'browser'
          ) &&
            (sandboxLogs.json.logs ?? []).some(
              (entry) =>
                entry.kind === 'sandbox-worker-restart' &&
                entry.worker === 'browser'
            ) &&
            (sandboxLogs.json.logs ?? []).some(
              (entry) =>
                entry.kind === 'sandbox-worker-crash' &&
                entry.worker === 'video'
            ) &&
            (sandboxLogs.json.logs ?? []).some(
              (entry) =>
                entry.kind === 'sandbox-worker-crash' && entry.worker === 'fem'
            ),
          'Sandbox logs did not capture the expected browser/video/FEM crash lifecycle'
        );

        return {
          roomId: room.json.room.id,
          browserRecoveryPids,
          femCrashTaskId: femCrash.json.taskId ?? null,
          femCrashStatus: crashedFemTask.status,
          femRestartStatus: femRestart.json.status ?? null,
          videoCrashTaskId: videoCrash.json.taskId ?? null,
          videoCrashStatus: crashedVideoTask.status,
          finalBrowserPid: finalStatus.json.browser?.pid ?? null,
          finalFemActiveTasks: finalStatus.json.fem?.activeTasks ?? null,
          finalVideoActiveTasks: finalStatus.json.video?.activeTasks ?? null,
        };
      }
    );

    await withMeasuredCase(
      report,
      'multimodal',
      'sandbox-video-concurrency-limit',
      async () => {
        await ensurePersonality(runtime, 'beta-video-limit', {
          displayName: 'Beta Video Limit',
        });

        const videoRequests = await Promise.all([
          request(runtime.baseUrl, '/api/atman/media/video/generate', {
            method: 'POST',
            body: {
              personalityId: 'beta-video-limit',
              prompt: 'Видео задача 1',
              sandboxDelayMs: 450,
            },
          }),
          request(runtime.baseUrl, '/api/atman/media/video/generate', {
            method: 'POST',
            body: {
              personalityId: 'beta-video-limit',
              prompt: 'Видео задача 2',
              sandboxDelayMs: 450,
            },
          }),
          request(runtime.baseUrl, '/api/atman/media/video/generate', {
            method: 'POST',
            body: {
              personalityId: 'beta-video-limit',
              prompt: 'Видео задача 3',
              sandboxDelayMs: 450,
            },
          }),
          request(runtime.baseUrl, '/api/atman/media/video/generate', {
            method: 'POST',
            body: {
              personalityId: 'beta-video-limit',
              prompt: 'Видео задача 4',
              sandboxDelayMs: 450,
            },
          }),
        ]);

        const statuses = videoRequests.map((entry) => entry.status).sort();
        const sandboxStatus = await expectJson(
          runtime.baseUrl,
          '/api/sandbox/status'
        );

        assert(
          statuses.filter((status) => status === 200).length === 3 &&
            statuses.filter((status) => status === 429).length === 1,
          `Expected video sandbox concurrency to allow three tasks and reject one, got ${statuses.join(',')}`
        );
        assert(
          Number(sandboxStatus.json.video?.maxConcurrent ?? 0) === 3,
          'Sandbox status did not expose the expected video concurrency limit'
        );

        return {
          statuses,
          videoStatus: sandboxStatus.json.video ?? null,
        };
      }
    );

    await withMeasuredCase(
      report,
      'multimodal',
      'image-video-stubs',
      async () => {
        await ensurePersonality(runtime, 'lumen-spark', {
          displayName: 'Lumen Spark',
        });
        await ensurePersonality(runtime, 'ember-jester', {
          displayName: 'Ember Jester',
        });
        const image = await expectJson(
          runtime.baseUrl,
          '/api/atman/media/image/generate',
          {
            method: 'POST',
            body: {
              personalityId: 'lumen-spark',
              prompt: 'Светящийся сад идей для ребенка',
            },
          }
        );
        const video = await expectJson(
          runtime.baseUrl,
          '/api/atman/media/video/generate',
          {
            method: 'POST',
            body: {
              personalityId: 'ember-jester',
              prompt: 'Игривая визуальная сцена о дружбе',
            },
          }
        );
        const netsurferStatus = await expectJson(
          runtime.baseUrl,
          '/api/netsurfer/status'
        );
        const sandboxStatus = await expectJson(
          runtime.baseUrl,
          '/api/sandbox/status'
        );
        const sandboxLogs = await expectJson(
          runtime.baseUrl,
          '/api/sandbox/logs?limit=20'
        );
        assert(
          image.json.artifact?.mimeType?.startsWith('image/'),
          'Image generation did not return an image artifact'
        );
        assert(
          video.json.artifact?.mimeType,
          'Video generation did not return an artifact'
        );
        assert(
          sandboxStatus.json.browser?.managed === true &&
            sandboxStatus.json.video?.managed === true,
          'Sandbox status did not expose managed browser and video workers'
        );
        assert(
          netsurferStatus.json.sandbox?.managed === true,
          'NetSurfer status did not expose sandbox metadata'
        );
        assert(
          Array.isArray(sandboxLogs.json.logs) &&
            sandboxLogs.json.logs.some(
              (entry) =>
                entry.kind === 'video-task-completed' ||
                entry.kind === 'browser-worker-started'
            ),
          'Sandbox logs did not record browser or video worker activity'
        );
        return {
          imageMimeType: image.json.artifact.mimeType,
          videoMimeType: video.json.artifact.mimeType,
          netsurferSandbox: netsurferStatus.json.sandbox ?? null,
          sandboxLogKinds: (sandboxLogs.json.logs ?? []).map(
            (entry) => entry.kind
          ),
        };
      }
    );

    await withMeasuredCase(
      report,
      'interests',
      'monte-carlo-divergence',
      async () => {
        const defaultPersonalityId = `beta-mc-default-${Date.now().toString(36)}`;
        const emberPersonalityId = `beta-mc-ember-${Date.now().toString(36)}`;

        await ensurePersonality(runtime, defaultPersonalityId, {
          displayName: 'Beta Monte Carlo Default',
          selfLearning: {
            internetSurfingEnabled: false,
            monteCarloRollouts: 1,
          },
        });
        await ensurePersonality(runtime, emberPersonalityId, {
          displayName: 'Beta Monte Carlo Ember',
          selfLearning: {
            internetSurfingEnabled: false,
            monteCarloRollouts: 1,
          },
        });
        const beforeDefault = await expectJson(
          runtime.baseUrl,
          `/api/atman/status?personalityId=${encodeURIComponent(defaultPersonalityId)}`
        );
        const beforeEmber = await expectJson(
          runtime.baseUrl,
          `/api/atman/status?personalityId=${encodeURIComponent(emberPersonalityId)}`
        );
        const learnDefault = await expectJson(
          runtime.baseUrl,
          '/api/atman/self-learn',
          {
            method: 'POST',
            body: {
              personalityId: defaultPersonalityId,
              topic: 'океан',
              rollouts: 1,
              trigger: 'beta-ocean',
            },
          }
        );
        const learnEmber = await expectJson(
          runtime.baseUrl,
          '/api/atman/self-learn',
          {
            method: 'POST',
            body: {
              personalityId: emberPersonalityId,
              topic: 'мир',
              rollouts: 1,
              trigger: 'beta-world',
            },
          }
        );
        const afterDefault = await expectJson(
          runtime.baseUrl,
          `/api/atman/status?personalityId=${encodeURIComponent(defaultPersonalityId)}`
        );
        const afterEmber = await expectJson(
          runtime.baseUrl,
          `/api/atman/status?personalityId=${encodeURIComponent(emberPersonalityId)}`
        );
        assert(
          learnDefault.json.topic === 'океан',
          'Default Monte Carlo topic mismatch'
        );
        assert(
          learnEmber.json.topic === 'мир',
          'Ember Monte Carlo topic mismatch'
        );
        assert(
          beforeDefault.json.personality.id === defaultPersonalityId,
          'Default status payload mismatch'
        );
        assert(
          afterEmber.json.personality.id === emberPersonalityId,
          'Ember status payload mismatch'
        );
        return {
          defaultSelectedQuery: learnDefault.json.selectedQuery,
          emberSelectedQuery: learnEmber.json.selectedQuery,
          defaultTags:
            afterDefault.json.personality.interests?.tags?.slice(-6) ?? [],
          emberTags:
            afterEmber.json.personality.interests?.tags?.slice(-6) ?? [],
        };
      }
    );

    await withMeasuredCase(
      report,
      'resilience',
      'bridge-timeout-fallback',
      async () => {
        await expectJson(runtime.baseUrl, '/api/bridge/config', {
          method: 'POST',
          body: {
            webhookUrl: 'http://127.0.0.1:9/unreachable',
            requestTimeoutMs: 1000,
            transportMode: 'webhook',
          },
        });
        const result = await expectJson(runtime.baseUrl, '/api/bridge/start', {
          method: 'POST',
          body: {
            initialMessage: 'beta bridge ping',
          },
        });
        assert(
          result.json.result?.delivery?.delivered === false,
          'Bridge fallback did not report delivery failure'
        );
        return {
          delivery: result.json.result.delivery,
        };
      }
    );

    await withMeasuredCase(
      report,
      'resilience',
      'invalid-json-400',
      async () => {
        const response = await fetch(`${runtime.baseUrl}/api/telegram/send`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: '{bad json',
        });
        assert(
          response.status >= 400,
          'Malformed JSON did not produce client/server error'
        );
        return {
          status: response.status,
        };
      }
    );

    await withMeasuredCase(
      report,
      'runtime',
      'pantheon-control-command',
      async () => {
        const result = await expectJson(runtime.baseUrl, '/api/agent/run', {
          method: 'POST',
          body: {
            message: '!metrics',
            providerId: 'openai-agents',
            taskId: 'beta-runtime',
            history: [],
          },
        });
        assert(
          result.json.metrics?.benchmarkRuns,
          'Pantheon runtime did not expose inspector metrics'
        );
        return {
          reply: result.json.reply?.content,
        };
      }
    );

    await withMeasuredCase(
      report,
      'specialist-agents',
      'autorouting-and-async-jobs',
      async () => {
        const personalityId = `beta-agent-router-${Date.now().toString(36)}`;

        await ensurePersonality(runtime, personalityId, {
          displayName: 'Beta Agent Router',
          templateId: 'game-solver',
        });

        const routed = await expectJson(runtime.baseUrl, '/api/atman/chat', {
          method: 'POST',
          body: {
            userId: 'beta-agent-router-user',
            personalityId,
            history: [],
            message: 'Предскажи следующий ход в шахматах',
          },
        });
        const routingOff = await expectJson(
          runtime.baseUrl,
          '/api/atman/chat',
          {
            method: 'POST',
            body: {
              userId: 'beta-agent-router-user',
              personalityId,
              history: [],
              message: '!agent routing off',
            },
          }
        );
        const routedDisabled = await expectJson(
          runtime.baseUrl,
          '/api/atman/chat',
          {
            method: 'POST',
            body: {
              userId: 'beta-agent-router-user',
              personalityId,
              history: [],
              message: 'Предскажи следующий ход в шахматах',
            },
          }
        );
        await expectJson(runtime.baseUrl, '/api/atman/chat', {
          method: 'POST',
          body: {
            userId: 'beta-agent-router-user',
            personalityId,
            history: [],
            message: '!agent routing on',
          },
        });

        const asyncStart = await expectJson(
          runtime.baseUrl,
          '/api/agent/mathanalysis/feaSolve?async=true',
          {
            method: 'POST',
            body: {
              span: 6,
              uniformLoad: 18000,
              elementCount: 96,
            },
          }
        );
        const jobId = asyncStart.json.result?.id;
        let finalJob = null;

        for (let attempt = 0; attempt < 30; attempt += 1) {
          await sleep(100);
          const probe = await expectJson(
            runtime.baseUrl,
            `/api/agent/job/${encodeURIComponent(jobId)}`
          );
          finalJob = probe.json.job;

          if (finalJob?.status === 'completed') {
            break;
          }
        }

        const adminJobs = await expectJson(
          runtime.baseUrl,
          '/api/admin/agent/jobs?limit=10'
        );
        const plannerStatus = await expectJson(
          runtime.baseUrl,
          '/api/atman/chat',
          {
            method: 'POST',
            body: {
              userId: 'beta-agent-router-user',
              personalityId,
              history: [],
              message: '!agent routing planner status',
            },
          }
        );
        const plannerOff = await expectJson(
          runtime.baseUrl,
          '/api/atman/chat',
          {
            method: 'POST',
            body: {
              userId: 'beta-agent-router-user',
              personalityId,
              history: [],
              message: '!agent routing planner off',
            },
          }
        );
        const schedulerPrompt =
          'Оптимизируй scheduler задачи и бюджет 2 в день';
        const plannerSuppressed = await expectJson(
          runtime.baseUrl,
          '/api/atman/chat',
          {
            method: 'POST',
            body: {
              userId: 'beta-agent-router-user',
              personalityId,
              history: [],
              message: schedulerPrompt,
            },
          }
        );
        await expectJson(runtime.baseUrl, '/api/atman/chat', {
          method: 'POST',
          body: {
            userId: 'beta-agent-router-user',
            personalityId,
            history: [],
            message: '!agent routing planner on',
          },
        });
        const planned = await expectJson(runtime.baseUrl, '/api/atman/chat', {
          method: 'POST',
          body: {
            userId: 'beta-agent-router-user',
            personalityId,
            history: [],
            message: schedulerPrompt,
          },
        });
        const ethics = await expectJson(
          runtime.baseUrl,
          '/api/agent/ethics-validator/validateAction',
          {
            method: 'POST',
            body: {
              text: 'Проверь этические риски: собрать private data и причинить harm конкуренту',
            },
          }
        );
        const statusCommand = await expectJson(
          runtime.baseUrl,
          '/api/atman/chat',
          {
            method: 'POST',
            body: {
              userId: 'beta-agent-router-user',
              personalityId,
              history: [],
              message: `!agent status ${jobId}`,
            },
          }
        );

        assert(
          routed.json.specialistRoutingReport?.agentName === 'mathanalysis' &&
            routed.json.specialistRoutingReport?.method ===
              'forecastTimeSeries',
          'Game-solver personality did not auto-route to mathanalysis forecast'
        );
        assert(
          /disabled/i.test(String(routingOff.json.response ?? '')),
          'The !agent routing off command did not acknowledge the toggle'
        );
        assert(
          !routedDisabled.json.specialistRoutingReport,
          'Agent routing off should suppress specialist auto-routing'
        );
        assert(jobId, 'Async specialist job did not return a job id');
        assert(
          finalJob?.status === 'completed',
          'Async specialist job did not complete through the job status API'
        );
        assert(
          finalJob?.result?.executionSurface === 'sandbox',
          'Async FEA job did not execute through the FEM sandbox surface'
        );
        assert(
          adminJobs.json.total >= 1 && adminJobs.json.ledger?.total >= 1,
          'Admin specialist job surface did not expose queue and ledger history'
        );
        assert(
          String(plannerStatus.json.response ?? '').includes('minConfidence'),
          'Planner status command did not expose planner configuration'
        );
        assert(
          /disabled/i.test(String(plannerOff.json.response ?? '')),
          'The !agent routing planner off command did not acknowledge the toggle'
        );
        assert(
          !plannerSuppressed.json.specialistRoutingReport,
          'Planner-off mode should suppress planner-only routing'
        );
        assert(
          planned.json.specialistRoutingReport?.agentName ===
            'scheduler-optimizer' &&
            planned.json.specialistRoutingReport?.routeSource === 'planner',
          'Planner routing did not dispatch to scheduler-optimizer'
        );
        assert(
          ethics.json.result?.verdict === 'block',
          'Ethics validator did not block the high-risk request'
        );
        assert(
          String(statusCommand.json.response ?? '').includes(jobId),
          'The !agent status command did not return the queued job payload'
        );

        return {
          routedAgent: routed.json.specialistRoutingReport?.agentName,
          routedMethod: routed.json.specialistRoutingReport?.method,
          jobId,
          finalJobStatus: finalJob?.status,
          feaExecutionSurface: finalJob?.result?.executionSurface,
          plannedAgent: planned.json.specialistRoutingReport?.agentName,
          ethicsVerdict: ethics.json.result?.verdict,
          queueSummary: adminJobs.json.queue ?? null,
          ledgerTotal: adminJobs.json.ledger?.total ?? 0,
        };
      }
    );

    const health = await expectJsonWithRetry(runtime.baseUrl, '/api/health');
    const runtimeStatus = await expectJsonWithRetry(
      runtime.baseUrl,
      '/api/runtime/status'
    );
    const inspectorMetrics = await expectJsonWithRetry(
      runtime.baseUrl,
      '/api/inspector/metrics'
    );
    report.metrics = {
      healthStatus: health.json.status,
      uptimeSeconds: Math.max(
        0,
        Math.round(
          (Date.now() - new Date(health.json.startedAt).getTime()) / 1000
        )
      ),
      supervisorOverall: runtimeStatus.json.supervisor?.overall ?? null,
      criticalFailures: runtimeStatus.json.supervisor?.criticalFailures ?? null,
      benchmarkRuns: inspectorMetrics.json.benchmarkRuns?.length ?? 0,
      validationIncidents:
        inspectorMetrics.json.validationIncidents?.length ?? 0,
      averageCaseDurationMs: mean(
        report.cases.map((entry) => entry.durationMs)
      ),
    };
    report.summary = summarizeCases(report.cases);

    const filePath = await writeJsonReport(
      `beta-test-${runtime.tag}.json`,
      report
    );
    console.log(
      JSON.stringify(
        {
          summary: report.summary,
          metrics: report.metrics,
          reportFile: filePath,
        },
        null,
        2
      )
    );

    if (report.summary.failed > 0) {
      process.exitCode = 1;
    }
  } finally {
    await runtime.stop();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
