# Last Changes

## Latest Repository-Level Actions

### Pantheon 1.5.0 release package synchronized docs, metrics, and final governance closure

- bumped the repository version to `1.5.0` and added `docs/release-notes-pantheon-1.5.0.md` as the final public release summary;
- added `docs/magnus-metrics-1.5.0.json` as the release metrics snapshot for Magnus and linked it from the release notes;
- updated `README.md` with the `1.5.0` release summary, Pantheon agent overview, public API section, and the final `12/12` quality-governance status;
- added `docs/pantheon-1.5.0-overview.md` and created `docs/roadmap.md` for the post-release direction toward `1.6.0` and later;
- updated DeepSeek-facing history/reporting docs so the repository now records the final release-preparation state before optional tagging and publication;
- closed the full release gate successfully with `verify:quality`, `typecheck`, `lint:imports`, `npm test`, `beta:test 54/54`, `beta:admin 10/10`, `beta:scenarios 10/10`, `beta:load p95 122 ms`, `beta:soak failedOperations 0`, `coverage:runtime`, and `npm audit --audit-level=high` at `0` vulnerabilities.

### Pantheon 1.4.0 post-release slice added multi-model inference and task-aware Ollama routing

- added `server/integrations/multi-model-router.mjs` as the bounded model-routing layer for `chess`, `code`, `dialogue`, `research`, and `default` task classes;
- updated Atman, Magnus, Web Researcher, and Code Reviewer so they now resolve task-aware model metadata through the shared router instead of using isolated static model assumptions;
- added four new self-learn rituals through the existing `/api/atman/self-learn` seam: `model-status`, `model-switch`, `pull-model`, and `compare-chess-models`;
- extended Magnus evaluation with bounded `compareModels(...)` support and persisted the comparison result through a new ledger-backed Atman event;
- added `docs/multi-model-router.md`, updated the README, and closed the slice with `beta:test 53/53` plus green `npm run check` validation.

### Pantheon 1.4.0 release package synchronized Magnus autonomous training, dataset export, and new specialist rituals

- bumped the repository version to `1.4.0` and synchronized the main overview documents plus the new `docs/release-notes-pantheon-1.4.0.md` release summary;
- documented that `magnus` now supports an autonomous training loop plus bounded training-data download and cloud-export rituals through the existing `/api/atman/self-learn` seam;
- documented that the specialist catalog now includes `webresearcher` and `codereviewer`, with persisted outputs under `selfLearning.specialistRituals` and Vishva-aware analysis support;
- fixed the generic specialist self-learn contract so topic-embedded payloads work for both `web-research <query-or-url>` and `code-review <code-snippet>` without protected runtime-route changes;
- closed the executable 1.4.0 release gate with `verify:quality`, `beta:test`, `beta:admin`, `beta:scenarios`, `beta:load`, `beta:soak`, `coverage:runtime`, and explicit `npm audit --audit-level=high` validation;
- recorded the final 1.4.0 validation snapshot: `beta:test 52/52`, `beta:admin 10/10`, `beta:scenarios 10/10`, `beta:load p95 121 ms`, `beta:soak failedOperations 0`, and runtime coverage `73.88/59.7/89.75/73.88` for statements/branches/functions/lines;
- captured one residual release note honestly: the protected-file diff check still reports existing worktree diffs in `server/agent-runtime.mjs`, `server/testing/beta-utils.mjs`, `server/testing/soak-test.mjs`, and `server/research/pantheon-web-scout.mjs`, although this release work did not edit them.

### Pantheon 1.3.0 release package synchronized Magnus Phase 6 and multi-game game-solver expansion

- bumped the repository version to `1.3.0` and synchronized the main overview documents, release notes, and DeepSeek-facing transfer report for the current bounded milestone;
- added `docs/release-notes-pantheon-1.3.0.md` and `docs/magnus-evaluation-report-1.3.0.md` so the release package now includes both the milestone summary and the final Magnus measurement snapshot;
- documented that `magnus` now supports `lichess-game` plus `analyze-last-game` through the existing `/api/atman/self-learn` seam with fixture-first offline validation and optional live-token support;
- documented that `game-solver` now extends beyond chess with bounded Sudoku, Go, and Shogi drills plus a Vishva-backed `game-progress` report;
- captured the current honest Magnus baseline for the 1.3.0 package: full bounded evaluation and engine-comparison both currently sit at `0%`, while the local Phase 6 fixture smoke still showed `82.35%` move alignment on the recorded Opera miniature replay and produced `3` bounded post-game recommendations.
- closed the release gate successfully with `verify:quality`, `beta:test`, `beta:admin`, `beta:scenarios`, `beta:load`, and `coverage:runtime` on the 1.3.0 tree.

### 1. Vishva MVP Slice 6 added bounded beta coverage

- updated `server/testing/beta-test-runner.mjs` so the existing specialist-agent regression now verifies that `vishva` appears in the catalog;
- added a bounded API-level assertion for `vishva.generateProposals` through `/api/agent/vishva/generateProposals`;
- fixed the beta coverage so it now asserts the returned proposal object keeps the expected structured fields, including `id`, `riskLevel`, and `protectedSurface`;
- reran the full `beta:test` suite successfully after the coverage expansion.

### 2. Vishva MVP Slice 5 added LearningLedger-backed proposal events

- updated `server/agents/vishva/vishva-agent.mjs` so `generateProposals` now emits normalized `agentEvents` through the existing `LearningLedger` seam when a ledger instance is available;
- fixed the recorded `Vishva` proposal-event shape to include the generated proposal id and the core proposal governance fields in the ledger payload;
- kept proposal-event recording local to the `Vishva` specialist layer without adding any new persistence subsystem or runtime routes;
- updated the `Vishva` documentation to reflect that proposal generation now records ledger-backed events.

### 3. Vishva MVP Slice 4 added bounded repository-surface inspection

- updated `server/agents/vishva/vishva-agent.mjs` with a new `inspectSurface` method for bounded read-only repository inspection;
- fixed the Slice 4 inspection path to accept bounded targets or a safe default scope and return structured observations for files and directories;
- fixed repository-boundary handling so inspection stays inside the current repository and reports invalid targets as structured errors;
- kept the slice non-mutating by using read-only file and directory inspection with no file writes.

### 4. Vishva MVP Slice 3 added bounded PantheonWebScout-backed research

- updated `server/agents/vishva/vishva-agent.mjs` with a new `researchPattern` method that uses the existing `PantheonWebScout` integration in bounded preview mode;
- fixed the Slice 3 research path to normalize external findings into structured source records instead of returning raw scout payloads;
- fixed failure handling so unavailable web research degrades into a structured offline result rather than breaking the `Vishva` execution path;
- kept the research slice bounded by limiting findings, disabling result-page fetching, and avoiding any route or protected runtime-file changes.

### 5. Vishva MVP Slice 2 added the first structured proposal contract

- updated `server/agents/vishva/vishva-agent.mjs` so `generateProposals` now returns explicit structured proposal objects instead of an empty placeholder list;
- fixed the first contract fields for `Vishva` proposals: id, timestamps, subsystem and file targeting, rationale, expected benefit, risk, protected-surface marker, validation state, governance fields, rollback notes, research sources, and candidate diff summary;
- fixed the local `Vishva` method contract so `generateProposals` now correctly accepts the parameter object passed through the shared `BaseAgent` execution path;
- kept the Slice 2 implementation bounded to the `Vishva` specialist module and documentation, without adding routes or touching protected runtime files.

### 6. Vishva MVP Slice 1 was implemented as a registered specialist scaffold

- added `server/agents/vishva/vishva-agent.mjs` with the first bounded `VishvaAgent` scaffold on top of `BaseAgent`;
- registered `vishva` through the existing `SpecialistAgentRegistry` without touching `server/agent-runtime.mjs` or introducing dedicated runtime routes;
- fixed the initial Slice 1 method surface to `analyzeCodebase` and `generateProposals` as stubbed structured methods;
- added `docs/vishva-agent.md` and updated `docs/specialist-agents-phase1.md` so the specialist layer documentation now includes `Vishva`;
- verified that `vishva` appears in the existing specialist catalog and can be executed through the generic specialist-agent execution path.

### 7. A narrow implementation backlog was prepared for the Vishva MVP

- added `docs/deepseek-vishva-mvp-implementation-backlog-2026-05-23.md` to convert the first `Vishva` MVP report into an executable slice-by-slice implementation sequence;
- fixed the first coding order explicitly: specialist-agent registration, proposal contract, web-scout-backed research, repository-surface inspection, ledger-backed proposal events, then bounded beta coverage;
- fixed the first non-goals explicitly: no dedicated `Vishva` routes, no auto-apply logic, no rollback execution mechanics, and no protected-surface mutation in the first MVP;
- fixed the next correct coding step as Slice 1: create and register the `vishva` specialist agent through the existing generic specialist-agent architecture.

### 8. The first bounded Vishva MVP report was prepared from real repository seams

- added `docs/deepseek-vishva-mvp-report-2026-05-23.md` as the first grounded report for the new `Vishva` track;
- confirmed that `Vishva` should start as a greenfield specialist agent built on top of `BaseAgent`, `SpecialistAgentRegistry`, `LearningLedger`, `PantheonWebScout`, and `SandboxManager`;
- confirmed that the MVP can begin through the existing generic specialist-agent surfaces without introducing dedicated runtime routes in the first slice;
- fixed the first proposal contract for `Vishva`, including risk level, protected-surface marker, validation status, governance fields, and rollback notes;
- fixed the first implementation recommendation explicitly: start with a `vishva` specialist agent that generates structured proposals and records proposal events, but does not auto-apply repository changes.

### 9. Planning was prepared for the Vishva creative block, while Magnus was deferred

- confirmed that there is no existing `Vishva` runtime block in the current repository and that the correct next path is a greenfield creation plan rather than a redesign of an existing implementation;
- added `docs/deepseek-vishva-creative-block-plan-2026-05-23.md` as the DeepSeek-facing creation plan for a self-learning creative block built on top of specialist agents, `PantheonWebScout`, `LearningLedger`, and `SandboxManager`;
- added `docs/deepseek-vishva-report-contract-2026-05-23.md` to define what the first `Vishva` planning-and-validation report must contain before implementation is approved;
- added `docs/copilot-vishva-mvp-brief-ru-2026-05-23.md` as the Russian Copilot brief for a bounded `Vishva` MVP;
- fixed the governance naming layer for the new track: `Vishva` as creative architect, `Tara` as safety and rollback guardian, and `Ganesha` as the calculation and validation block;
- fixed the first-slice constraint explicitly: `Vishva` MVP should start through the existing generic specialist-agent surfaces and must not promise uncontrolled self-editing or protected runtime-route changes.

### 10. Planning was prepared for the chess specialist and engine-research track

- added `docs/deepseek-chess-specialist-and-engine-research-plan-2026-05-23.md` to lock the next approved direction after the Redis halt: a docs-first `Magnus Carlsen` specialist and Stockfish research track;
- added `docs/deepseek-chess-research-report-contract-2026-05-23.md` to define what the requested “creative Vishva” research phase must return before implementation begins;
- added `docs/copilot-magnus-stockfish-research-brief-ru-2026-05-23.md` as the Russian Copilot brief for the bounded research-and-architecture stage;
- fixed the planning constraint explicitly: a Pantheon-native model that can draw Stockfish must be treated as a long-horizon research objective, not as an immediate repository promise.

- this track is now deferred in favor of the new `Vishva` creation plan.

### 11. The restoration was explicitly halted after the Slice 2 and Slice 3 outcome

- added `docs/deepseek-restoration-stop-decision-2026-05-24.md` to record the operator decision taken after the real blocker assessment;
- confirmed that the user chose the strict branch: no protected-file exception for `server/agent-runtime.mjs`, and no continuation of the Redis replay under the current policy;
- rolled back the temporary Redis preparation from the repository manifests by removing `ioredis` and `redis-memory-server`, because the repository is no longer preparing for the halted replay path;
- superseded the previously prepared “guarded next step” as an active execution path: the current state is an intentional halt, not a pending runtime design pass.

### 12. Pre-execution reporting was prepared for the next two restoration steps

- added `docs/deepseek-pre-execution-plan-for-next-two-steps-2026-05-23.md` to lock the plan before any further restoration work starts;
- fixed the next two steps as: first execute Slice 2 and Slice 3 prerequisite assessment, then prepare the final Russian Copilot prompt from the real assessment outcome;
- confirmed that no runtime replay has started yet and that the prompt package must not be finalized before the prerequisite gate is resolved.

### 13. Safe restoration planning was prepared for replaying the latest target state

- added `docs/deepseek-last-commit-restoration-plan-2026-05-23.md` as the DeepSeek-facing plan for restoring the newest known target state without reintroducing the repaired self-learning bug;
- confirmed that the current protected bugfix surface is still the active source of truth in `server/agent-runtime.mjs`, `server/testing/beta-utils.mjs`, `server/testing/soak-test.mjs`, and `server/research/pantheon-web-scout.mjs`;
- confirmed that the latest target reference for analysis is the sibling repository `/Users/ogr/pantheon-3.0.0` at `dd6594c`, and that it must be used only for history and semantic diffing, not for file copying.

### 14. Copilot execution brief was prepared for the restoration run

- added `docs/copilot-last-commit-restoration-brief.md` with hard rules for protected files, bounded replay order, stop conditions, and mandatory focused validation after each slice;
- fixed the execution contract so Copilot restores the latest target state by semantic replay rather than by wholesale replacement or blind cherry-pick.

### 15. Initial bounded change inventory was extracted from the target repository

- added `docs/deepseek-last-commit-change-inventory-2026-05-23.md` with the first bounded target delta from `pantheon-3.0.0` range `5a8b585..dd6594c`;
- identified the current latest target slice as a narrow Redis-oriented package with runtime, smoke-test, and DeepSeek-reporting changes instead of a repo-wide uncontrolled replay.

### 16. Detailed slice backlog was extracted for the bounded latest-target replay

- added `docs/deepseek-last-commit-slice-backlog-2026-05-23.md` with the real commit order `dfec4e0`, `9904354`, `0c0e7a3`, `dd6594c` and a seven-slice replay plan;
- confirmed that the runtime slice is not directly cherry-pickable because `pantheon-4.0.0` currently lacks `server/retrieval/`, the `ioredis` and `redis-memory-server` dependencies, and the `/api/knowledge/redis-status` plus `/api/knowledge/redis-sync` runtime surfaces;
- refined the Copilot execution brief so the first executable step is a runtime prerequisite slice, not a blind replay of the smoke commit.

### 17. Self-learning latency and soak stability were repaired on the 1.2.0 line

- added request-level timeout support to `server/testing/beta-utils.mjs`, so beta harness HTTP calls can fail fast instead of hanging indefinitely;
- updated `server/testing/soak-test.mjs` so soak records failed operations explicitly and no longer lets one long `self-learn` request stretch a short soak far past its intended wall-clock window;
- narrowed Monte Carlo self-learning in `server/agent-runtime.mjs` to a fast bounded web-scout path for the default learning flow, and stopped routing that path through navigation plus NetSurfer on every rollout;
- extended `server/research/pantheon-web-scout.mjs` with a bounded search-preview mode, so self-learning still uses external evidence but no longer depends on full remote page fetches for the default beta path.

### 18. The full post-fix beta bundle was rerun and is green

- `npm run check` passed after formatting and build validation;
- `npm run beta:test` passed `43/43` with fresh average case duration `409.16 ms`;
- `npm run beta:scenarios` passed `10/10` with average case duration `485 ms`, eliminating the earlier runaway self-learning timings from the scenario report;
- `npm run beta:admin` passed `10/10`, `npm run beta:load` stayed healthy at `40` requests with `p95 108 ms`, and `npm run beta:chaos` passed `5/5`;
- `npm run beta:soak` is green again on the default configuration with `5` cycles, `20` operations, `failedOperations: 0`, `maxOperationDurationMs: 2657`, and `unhealthySnapshots: 0`;
- `npm run beta:report` regenerated the consolidated outputs at `server/testing/data/beta-reports/beta-report-index.json` and `server/testing/data/beta-reports/beta-report.html`;
- `npm audit fix --package-lock-only` cleared the current audit blocker in the lockfile, after which `verify:quality` and `coverage:runtime` were rerun on the same post-fix baseline.

### 19. DeepSeek-facing beta guidance was synchronized with the repaired runtime behavior

- `docs/beta-testing.md` now reflects that the short soak is expected to stay bounded, and that self-learning inside the beta harness uses a fast scout-oriented path instead of a full browser-heavy research cycle;
- the current DeepSeek-facing report set now matches the fresh validated baseline rather than the older pre-fix soak behavior.

### 20. Current restoration state after the stop decision

- the Redis replay is intentionally halted at the runtime-wiring blocker;
- no guarded design pass for `server/agent-runtime.mjs` is active anymore;
- the restoration can resume only if the protected-file policy changes in a later explicitly approved step.
