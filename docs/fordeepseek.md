# DeepSeek Work History

## Purpose

This file is the cumulative work log for DeepSeek.
It aggregates completed implementation rounds, validation outcomes, publication work, and the latest operator-facing repository changes.

## History Entry 37: Pantheon 1.5.0 release package synchronized documentation, metrics, and final quality closure

### Scope

This stage prepares the repository for the `1.5.0` release after the E-H implementation cycle and the final `12/12` governance closure.

The goal is not a new runtime slice.
The goal is to turn the current validated tree into a release-ready package with synchronized versioning, release notes, Magnus metrics, README updates, roadmap guidance, and a final validation pass.

### Implemented

- bumped `package.json` to version `1.5.0`;
- added `docs/release-notes-pantheon-1.5.0.md` as the concise public release summary for multi-model inference, Vishva Phase 2, external Magnus training/import/upgrade, the public API layer, and the final quality-governance closure;
- added `docs/magnus-metrics-1.5.0.json` as the release metrics snapshot sourced from the current persisted Magnus state;
- updated `README.md` with the `1.5.0` release section, Pantheon agent overview, public API summary, and final `12/12` standards status;
- added `docs/pantheon-1.5.0-overview.md` and `docs/roadmap.md` to frame the release narrative and the next milestones;
- updated `docs/lastchanges.md` so the release-preparation step is recorded as the current repository-level action.

### Validation Outcome

- the repository now has a versioned `1.5.0` release documentation set that matches the current bounded implementation state;
- Magnus release metrics are now published explicitly instead of remaining implicit in ledger/personality state;
- the full release validation bundle passed: `verify:quality`, `typecheck`, `lint:imports`, `npm test`, `beta:test 54/54`, `beta:admin 10/10`, `beta:scenarios 10/10`, `beta:load`, `beta:soak`, `coverage:runtime`, and `npm audit --audit-level=high` with `0` vulnerabilities;
- the remaining release step after validation is optional publication work: tag creation and GitHub Release drafting.

### Outcome

Pantheon `1.5.0` is documented as the first fully synchronized release after the quality-governance checklist reached `12/12`.

The next correct move is release validation and, once explicitly approved by the operator, publication artifacts such as the git tag and GitHub Release draft.

## History Entry 36: Multi-model inference added bounded task-aware Ollama routing

### Scope

This stage extends the stable 1.4.0 baseline with a bounded multi-model inference layer.

The goal is not a runtime rewrite.
The goal is to stop treating Ollama model selection as one global assumption and instead route different task classes through one explicit shared model-selection layer.

### Implemented

- added `server/integrations/multi-model-router.mjs` with the first bounded `MultiModelRouter` implementation;
- defined the current task-class mapping for `chess`, `code`, `dialogue`, `research`, and `default` with `qwen2.5:3b` as primary and `qwen2.5:1.5b` as fallback;
- updated `server/dialog/atman.mjs` so the dialogue path resolves routed models for `dialogue` work;
- updated `server/agents/magnus/magnus-agent.mjs` so chess inference resolves routed models for `chess` work;
- updated `server/agents/webresearcher-agent.mjs` and `server/agents/codereviewer-agent.mjs` so they expose routed model metadata for `research` and `code` work;
- updated `server/agents/specialist-agent-registry.mjs` so the shared router is injected once and reused by the routed agents;
- extended `server/agents/magnus/evaluation-runner.mjs` with bounded `compareModels(...)` support;
- added the self-learn rituals `model-status`, `model-switch`, `pull-model`, and `compare-chess-models` through the existing `server/dialog/atman-personality-manager.mjs` seam;
- added `docs/multi-model-router.md` and synchronized README guidance for the new slice.

### Validation Outcome

- `npm run beta:test` passed `53/53` after the new multi-model case was added to `server/testing/beta-test-runner.mjs`;
- `npm run check` passed after formatting and repository-level validation;
- the protected-file diff check still showed the same pre-existing worktree diffs in the protected surface set, but this slice did not modify those files.

### Outcome

Pantheon now has a bounded task-aware model-routing layer on top of the existing Ollama baseline.

The next correct move is not to widen runtime routes.
It is to let the new routed-model layer support the next Vishva architecture slice and later Magnus model-upgrade flows.

## History Entry 35: Ollama smoke suite stabilized and Carlos Magnusen training plan prepared

### Scope

This stage closes the remaining validation caveat on the local Ollama brain and prepares the next chess-focused planning handoff.

The two explicit goals were:

- resolve whether `smoke:agent-server:ollama` can be stabilized without protected-surface edits;
- prepare a DeepSeek-facing plan for training a new chess personality named `Carlos Magnusen`.

### Implemented

- updated `server/self_learning/smoke-test.mjs` so temporary smoke-suite cases are always cleaned up;
- isolated the smoke-suite recovery check from the shared persistent test suite instead of relying on brittle global suite state;
- replaced the temporary smoke "good test" with a deterministic Atman identity check so the suite now validates block/unblock mechanics rather than reply-style drift;
- restored the persisted `server/testing/data/test-suite.json` baseline to the normal non-smoke cases after the isolated smoke flow;
- added `docs/deepseek-carlos-magnusen-training-plan-2026-05-29.md` as the DeepSeek-facing plan for the next chess-personality phase.

### Validation Outcome

- `npm run smoke:agent-server:ollama` now passes on the clean Ollama-backed runtime;
- the smoke flow no longer depends on stale duplicated test cases or on brittle pre-existing suite answers;
- the local Ollama runtime remains green on `check`, `beta:test`, `preflight:agent-server:ollama`, live `/api/atman/chat`, and now `smoke:agent-server:ollama` as well.

### Chess-Phase Outcome

The next recommended chess phase is now clearer.

`Carlos Magnusen` should begin as a bounded chess personality built on the existing `game-solver` template, chess-aware routing, and `Lichess Coach` app-bot seam.

The next correct move is not an engine-strength promise.
It is a supervised training and replay-memory slice for a new chess personality, followed only later by stronger evaluation and optional engine-assisted layers.

### Outcome

The local Ollama rollout no longer has an open smoke-suite caveat.

The repository is now ready to hand off into the next bounded chess-personality planning and implementation phase.

## History Entry 34: Local Ollama project brain rollout completed in bounded form

### Scope

This stage executes the first real local-brain rollout for Pantheon on the M1 8 GB machine.

The goal is not a broad runtime rewrite.
The goal is to operationalize the already existing Atman Ollama seam and then, only after that works, expose a bounded UI/provider-level slice.

### Implemented

- updated `server/dialog/atman.mjs` with explicit primary/fallback Ollama model support and timeout handling;
- updated `server/self_learning/preflight.mjs` to surface the new local Ollama env keys;
- added fixed npm startup commands for the local Ollama baseline in `package.json`;
- updated `server/dialog/atman-personality-manager.mjs` so an empty or malformed personality registry no longer blocks startup;
- added `ollama-local` to the frontend provider registry in `src/data/agentModel.ts`;
- updated `src/agentProviders.ts` with the correct Ollama install command;
- upgraded `src/lib/localAgentRuntime.ts` so the browser-side `ollama-local` path performs real local Ollama calls instead of only returning the older simulated path;
- added operator documentation in `docs/local-brain-ollama.md`.

### Machine And Runtime Outcome

- `Ollama` is installed locally and responds on `http://127.0.0.1:11434`;
- `qwen2.5:3b` and `qwen2.5:1.5b` are both installed;
- live `POST /api/atman/chat` confirms `report.modelType: "ollama"` and the primary-model trace path;
- the local UI/provider layer now has a working bounded `ollama-local` runtime path.

### Validation Outcome

- `npm run check` passes;
- `npm run beta:test` passes `43/43`;
- `npm run preflight:agent-server:ollama` passes;
- formatting checks on the final local-brain docs/runtime files pass.

### Protected-Surface Outcome

The rollout itself did not require edits to protected runtime surfaces.

There are separate pre-existing modifications in protected files in the current worktree, but they were not required for this rollout and did not define the implementation path.

### Outcome

The first practical Pantheon local brain is now working in bounded form through Ollama.

The next correct move is not a protected-surface rewrite.
It is either operator/process hardening around the current Ollama path or a separately approved second-stage runtime expansion.

## History Entry 33: Local project brain plan selected for the M1 8 GB machine

### Scope

This stage does not implement the local project brain yet.
Its purpose is to fix the recommended local-brain architecture before runtime integration begins.

The operator constraint is explicit:

- machine: MacBook Air M1;
- memory: 8 GB unified memory;
- target: a practical local "brain" for Pantheon, not theoretical large-scale training.

### Decision

The recommended local-brain baseline is:

1. `Ollama` as the local runtime layer;
2. `qwen2.5:3b` as the primary local model;
3. `qwen2.5:1.5b` as the fallback model for tighter memory pressure;
4. inference-first operation instead of full model training.

### Why this option was selected

This choice is not generic advice.
It is the most practical fit for the current repository.

The repository already shows three important signals:

- local-vs-server runtime fallback is already part of the client path;
- the project type system already includes `ollama` as a recognized model/runtime shape;
- the existing specialist-agent and ledger architecture benefits more from a stable local inference backend than from an attempted laptop-scale training workflow.

That means `Ollama` is the lowest-friction path for a real local brain in this repo.

### Technical assessment of the hardware limit

The local machine is not suitable for full-scale deep training of large agent models from scratch.

What is realistic on this hardware:

- local inference for small-to-medium quantized models;
- bounded prompt-driven orchestration;
- retrieval-backed and ledger-backed improvement flows;
- light experimentation with tiny adaptation workflows later, if still needed.

What is not the recommended path on this hardware:

- pretraining or full retraining of large language models;
- memory-heavy fine-tuning loops as the first project phase;
- a local stack that assumes GPU-class training throughput.

### Why other options were not selected first

- `MLX` remains a good later optimization path, but it is not the easiest first operational layer for this repo;
- `LM Studio` is useful for manual experiments, but it is weaker as the default project runtime surface;
- `llama.cpp` is useful as a low-level fallback, but it adds operational friction compared with `Ollama`;
- training-first strategy was rejected because the current machine and repository needs both favor inference-first integration.

### Planned architecture for the local brain

The local brain should be treated as a bounded local inference service for Pantheon rather than as a self-contained training platform.

The planned stack is:

1. local model runtime via `Ollama`;
2. Pantheon runtime/provider integration pointing to that local model;
3. `LearningLedger` as persistent memory and event visibility;
4. specialist-agent orchestration on top of the local model;
5. optional retrieval and moderation layers on top of the same local runtime.

### Proposed rollout order

The next practical order is:

1. install and verify `Ollama` locally on the Mac;
2. pull and benchmark `qwen2.5:3b`;
3. keep `qwen2.5:1.5b` as fallback when thermal or memory pressure appears;
4. wire a real local `ollama` runtime path into Pantheon instead of leaving it as a type-level/provider-level abstraction only;
5. expose that runtime as the first local project brain for specialist-agent and Atman-facing flows;
6. only after stable inference, consider narrow optimization work such as prompt shaping, caching, retrieval, or tiny adaptation experiments.

### Outcome

The project now has a fixed recommendation for the local-brain direction.

The correct next move is not deep local training.
It is the integration of a real local `Ollama`-backed inference brain into Pantheon, starting with `qwen2.5:3b` and a lighter fallback option.

## History Entry 32: Vishva Slice 6 bounded beta coverage implemented

### Scope

This stage executes the sixth `Vishva` MVP coding slice from the implementation backlog.

The goal is to add the smallest regression coverage that proves `Vishva` is visible in the catalog and returns structured proposals through the existing runtime specialist-agent surface.

### Implemented

- updated `server/testing/beta-test-runner.mjs` to extend the existing specialist-agent regression case;
- added a catalog assertion for `vishva`;
- added an API-level call to `/api/agent/vishva/generateProposals`;
- added a structured-output assertion for the returned `Vishva` proposal object.

### Validation Outcome

- the full `beta:test` suite passed `43/43` after the coverage update;
- the runtime regression now confirms `Vishva` catalog exposure and structured proposal output through the real runtime API;
- the slice remained bounded to existing beta coverage rather than introducing a new broad test surface.

### Outcome

The sixth `Vishva` coding slice is now complete.

The first bounded `Vishva` MVP backlog is now implemented end to end.

## History Entry 31: Vishva Slice 5 proposal events recorded in LearningLedger

### Scope

This stage executes the fifth `Vishva` MVP coding slice from the implementation backlog.

The goal is to persist proposal-generation activity through the existing `LearningLedger` `agentEvents` seam without introducing a new persistence path.

### Implemented

- updated `server/agents/vishva/vishva-agent.mjs` so `generateProposals` records a normalized `agentEvents` entry for each generated proposal when a ledger instance is available;
- fixed the event payload to reference the generated proposal id and the core governance fields;
- kept the implementation bounded to the existing `LearningLedger` integration and the `Vishva` specialist layer;
- updated `docs/vishva-agent.md` to document ledger-backed proposal-event recording.

### Validation Outcome

- proposal generation now writes queryable `agentEvents` entries through the existing ledger seam;
- each recorded event references the generated proposal id;
- the slice remains local to the `Vishva` specialist layer.

### Outcome

The fifth `Vishva` coding slice is now complete.

The next correct move is Slice 6 from the backlog: bounded beta coverage for the `Vishva` specialist surface.

## History Entry 30: Vishva Slice 4 bounded repository inspection implemented

### Scope

This stage executes the fourth `Vishva` MVP coding slice from the implementation backlog.

The goal is to add a bounded repository-surface inspection seam that produces architectural observations without mutating files.

### Implemented

- updated `server/agents/vishva/vishva-agent.mjs` with `inspectSurface` as a read-only repository-inspection method;
- added bounded target handling with a safe default scope and a small target limit;
- added structured observations for files and directories;
- added repository-boundary checks and structured errors for invalid targets.

### Validation Outcome

- `inspectSurface` returns deterministic structured observations for known repository targets;
- inspection remains non-mutating and reports `mutatedFiles: []`;
- the slice remains local to the `Vishva` specialist layer.

### Outcome

The fourth `Vishva` coding slice is now complete.

The next correct move is Slice 5 from the backlog: `LearningLedger` proposal events.

## History Entry 29: Vishva Slice 3 bounded web research implemented

### Scope

This stage executes the third `Vishva` MVP coding slice from the implementation backlog.

The goal is to add a bounded external research seam through the existing `PantheonWebScout` integration without widening routes or touching protected runtime files.

### Implemented

- updated `server/agents/vishva/vishva-agent.mjs` with `researchPattern` as a bounded research method;
- connected the method to the existing `PantheonWebScout` integration in preview mode with `fetchResultPages: false`;
- normalized research findings into structured source records;
- added clean degradation for unavailable or failing web research.

### Validation Outcome

- `researchPattern` returns structured external findings when a scout returns results;
- the same method degrades into a structured offline response when web research fails;
- the slice remains local to the `Vishva` specialist layer.

### Outcome

The third `Vishva` coding slice is now complete.

The next correct move is Slice 4 from the backlog: bounded repository-surface inspection.

## History Entry 28: Vishva Slice 2 structured proposal contract implemented

### Scope

This stage executes the second `Vishva` MVP coding slice from the implementation backlog.

The goal is to replace the placeholder proposal output with a stable structured contract that later slices can reuse for research, inspection, and ledger-backed persistence.

### Implemented

- updated `server/agents/vishva/vishva-agent.mjs` so `generateProposals` returns explicit structured proposal objects;
- fixed the first proposal contract fields: `id`, `createdAt`, `agent`, `targetSubsystem`, `targetFiles`, `summary`, `rationale`, `expectedBenefit`, `riskLevel`, `protectedSurface`, `validationStatus`, `taraDecision`, `ganeshaAssessment`, `rollbackNotes`, `researchSources`, and `candidateDiffSummary`;
- fixed the `generateProposals` method signature so it consumes the parameter-object shape already used by the shared specialist-agent execution path;
- updated `docs/vishva-agent.md` to document the new contract.

### Validation Outcome

- `generateProposals` now always returns structured proposal objects rather than an empty placeholder list;
- risk and protected-surface fields are always present in the current proposal contract;
- the slice remains bounded to the `Vishva` specialist layer and avoids protected runtime files.

### Outcome

The second `Vishva` coding slice is now complete.

The next correct move is Slice 3 from the backlog: bounded `PantheonWebScout`-backed research.

## History Entry 27: Vishva Slice 1 specialist-agent scaffold implemented

### Scope

This stage executes the first real coding slice from the `Vishva` MVP implementation backlog.

The goal of the slice is narrow:
create and register `vishva` as a specialist agent through the existing generic specialist-agent architecture without touching protected runtime files.

### Implemented

- added `server/agents/vishva/vishva-agent.mjs` with a first `VishvaAgent` scaffold built on top of `BaseAgent`;
- registered `vishva` in `server/agents/specialist-agent-registry.mjs` through the existing registry path;
- added the first bounded method surface, `analyzeCodebase` and `generateProposals`, as stubbed Slice 1 methods;
- added `docs/vishva-agent.md` and updated `docs/specialist-agents-phase1.md` to keep the specialist-agent documentation aligned with the implementation.

### Validation Outcome

- `vishva` appears in the specialist-agent catalog;
- `vishva.analyzeCodebase` executes successfully through the existing generic `SpecialistAgentRegistry.execute()` path;
- the slice was implemented without touching `server/agent-runtime.mjs`, `server/testing/beta-utils.mjs`, `server/testing/soak-test.mjs`, or `server/research/pantheon-web-scout.mjs`.

### Outcome

The first `Vishva` coding slice is now complete.

The next correct move is Slice 2 from the backlog: introduce the structured proposal contract while preserving the same no-protected-surface rule.

## History Entry 26: Vishva package assembled in one DeepSeek bundle

### Scope

This stage does not implement `Vishva` yet.
Its purpose is to assemble the current `Vishva` documentation package into one explicit DeepSeek-facing bundle inside this file before the first coding slice begins.

### Primary package files

- `docs/deepseek-vishva-creative-block-plan-2026-05-23.md`;
- `docs/deepseek-vishva-report-contract-2026-05-23.md`;
- `docs/deepseek-vishva-mvp-report-2026-05-23.md`;
- `docs/deepseek-vishva-mvp-implementation-backlog-2026-05-23.md`;
- `docs/lastchanges.md`;
- `docs/fullreportfordeepseek.md`;
- `docs/fordeepseek.md`.

### Package purpose by file

- `docs/deepseek-vishva-creative-block-plan-2026-05-23.md` defines the greenfield creation plan, governance naming, insertion point, and first-slice constraints for `Vishva`;
- `docs/deepseek-vishva-report-contract-2026-05-23.md` defines what the first DeepSeek validation report must cover before implementation approval;
- `docs/deepseek-vishva-mvp-report-2026-05-23.md` converts the plan into the first bounded MVP recommendation from real repository seams;
- `docs/deepseek-vishva-mvp-implementation-backlog-2026-05-23.md` converts that MVP recommendation into the first executable slice order for coding;
- `docs/lastchanges.md` is the rolling repository-level delta summary;
- `docs/fullreportfordeepseek.md` is the long-form narrative report;
- `docs/fordeepseek.md` is the cumulative milestone log and now also the explicit bundle index.

### Context files kept with the package

- `docs/deepseek-restoration-stop-decision-2026-05-24.md` remains the formal record of why the Redis restoration path was halted;
- `docs/deepseek-chess-specialist-and-engine-research-plan-2026-05-23.md`, `docs/deepseek-chess-research-report-contract-2026-05-23.md`, and `docs/copilot-magnus-stockfish-research-brief-ru-2026-05-23.md` remain preserved as deferred context, not as active `Vishva` deliverables.

### Outcome

The DeepSeek package for the active `Vishva` track is now explicit in one place.

The active implementation-ready sequence is:

1. creation plan;
2. report contract;
3. grounded MVP report;
4. narrow implementation backlog;
5. rolling and cumulative reporting.

The next correct move remains unchanged: execute Slice 1 from the implementation backlog and create the `vishva` specialist agent through the existing generic specialist-agent architecture.

## History Entry 25: Vishva MVP implementation backlog prepared

### Scope

This stage still does not implement `Vishva` in code.
Its purpose is to convert the validated MVP report into a narrow implementation backlog before the first coding slice begins.

### Implemented

- added `docs/deepseek-vishva-mvp-implementation-backlog-2026-05-23.md` as the slice-by-slice implementation backlog for the `Vishva` MVP;
- fixed the first implementation order around specialist-agent registration, proposal contract, bounded research, repository-surface inspection, ledger-backed proposal events, and narrow beta coverage;
- fixed explicit non-goals for the first MVP so the initial code phase does not expand into dedicated routes, auto-apply logic, rollback execution mechanics, or protected-surface mutation.

### Outcome

The repository now has both:

- the grounded `Vishva` MVP report;
- the narrow implementation backlog derived from it.

The next correct move is the first coding slice from that backlog: create and register the `vishva` specialist agent through the existing generic specialist-agent architecture.

## History Entry 24: First Vishva MVP report completed

### Scope

This stage did not implement `Vishva` yet.
Its purpose was to complete the first bounded `Vishva` MVP report from real repository seams and reduce the creation plan into one safe first implementation slice.

### Implemented

- added `docs/deepseek-vishva-mvp-report-2026-05-23.md` as the first grounded report for the `Vishva` track;
- confirmed that `Vishva` should begin as a greenfield specialist agent rather than as a new standalone runtime block;
- confirmed that the MVP can use the existing generic specialist-agent API and command surfaces instead of requiring dedicated runtime routes in the first slice;
- fixed the first structured proposal contract for `Vishva`, including risk, governance, validation, and rollback fields.

### Outcome

The initial thesis is now validated.

`Vishva` can begin safely as a specialist agent built on the existing runtime seams:

- `BaseAgent`
- `SpecialistAgentRegistry`
- `PantheonWebScout`
- `LearningLedger`
- `SandboxManager`

The next correct move is therefore a small `vishva` specialist-agent MVP that generates structured proposals and writes proposal events into `LearningLedger`, without auto-applying repository changes.

## History Entry 23: Vishva creative block planning, with Magnus deferred

### Scope

After the chess planning detour, the next requested direction changed again.

`Magnus Carlsen` is deferred for later.
The active next track is now the creation plan for `Vishva`, a self-learning creative block that can research and propose improvements for other Pantheon subsystems under explicit governance.

### Implemented

- confirmed that there is no existing `Vishva` runtime block in the repository and that the next step is a greenfield creation plan;
- added `docs/deepseek-vishva-creative-block-plan-2026-05-23.md` as the main DeepSeek-facing creation plan for `Vishva`;
- added `docs/deepseek-vishva-report-contract-2026-05-23.md` to define what the first `Vishva` planning report must deliver;
- added `docs/copilot-vishva-mvp-brief-ru-2026-05-23.md` as the Russian Copilot brief for the bounded `Vishva` MVP stage.

### Planning Outcome

The repository now treats `Vishva` as a bounded architecture initiative rather than as an uncontrolled self-modifying runtime.

The planning constraints are explicit:

- the first seam is the existing specialist-agent architecture;
- `PantheonWebScout`, `LearningLedger`, and `SandboxManager` are the nearest reusable building blocks;
- `Tara` is the safety and rollback guardian;
- `Ganesha` is the calculation and validation block;
- the first `Vishva` slice must use generic agent surfaces and avoid promising protected runtime-route edits.

### Next Step

The next correct move is the bounded `Vishva` MVP report and implementation recommendation.
That stage should define the proposal contract, governance flow, and one narrow first implementation slice before code changes begin.

## History Entry 22: Chess specialist and engine-research planning after the Redis halt

### Scope

After the Redis restoration was intentionally stopped, the next requested direction moved to a new chess-focused track.

The new request is not a continuation of the halted restoration work.
It is a new planning stage for:

1. a `Magnus Carlsen` specialist;
2. bounded technical research on `Stockfish` and adjacent engines;
3. a realistic roadmap for a Pantheon-native chess model.

### Implemented

- added `docs/deepseek-chess-specialist-and-engine-research-plan-2026-05-23.md` as the main DeepSeek-facing plan for the chess track;
- added `docs/deepseek-chess-research-report-contract-2026-05-23.md` to define what the requested “creative Vishva” stage must deliver before implementation is approved;
- added `docs/copilot-magnus-stockfish-research-brief-ru-2026-05-23.md` as the Russian Copilot brief for the bounded research pass.

### Planning Outcome

The repository now treats the chess request honestly and in stages.

The planning constraints are explicit:

- the current stable baseline remains protected;
- the chess specialist should start from the existing specialist-agent architecture;
- a model capable of drawing Stockfish is a long-horizon research target, not an immediate implementation promise.

### Next Step

The next correct move is the bounded research stage.
That stage should collect the Stockfish and competitive-engine analysis, define the first realistic `Magnus Carlsen` specialist contract, and recommend one narrow implementation slice for approval.

This track has since been deferred in favor of the `Vishva` creation plan.

## History Entry 21: Restoration halted at the protected runtime blocker

### Scope

This stage records the final operator decision taken after the real execution outcome of Slice 2 and Slice 3.

The decision was to preserve the protected-file rule strictly and stop the Redis replay at the current blocker.

### Implemented

- added `docs/deepseek-restoration-stop-decision-2026-05-24.md` as the dedicated DeepSeek-facing stop report for the halted restoration attempt;
- converted the rolling DeepSeek reports from “guarded next step” language to an explicit halt state;
- removed the temporary Redis preparation from repository manifests by deleting `ioredis` and `redis-memory-server` from declared dependencies.

### Outcome

The restoration is no longer waiting on a guarded design pass.
It is intentionally stopped.

The current repository state now reflects the chosen policy:

- no protected-file exception for `server/agent-runtime.mjs`;
- no active Redis replay under the current rules;
- the latest stable self-learning and soak bugfix remains the only active baseline.

## History Entry 20: Slice 2 and Slice 3 executed for the restoration backlog

### Scope

This stage executed the first real backlog slices for the latest-state restoration work:

1. retrieval-cache insertion-point assessment;
2. dependency gate.

The goal was to replace planning assumptions with verified runtime facts before attempting any Redis replay from the sibling repository.

### Implemented

- verified the target Redis route wiring in `/Users/ogr/pantheon-3.0.0@dd6594c` and confirmed that `/api/knowledge/redis-status` and `/api/knowledge/redis-sync` are wired directly into `server/agent-runtime.mjs` there;
- verified that current `pantheon-4.0.0` has no `/api/knowledge/*` runtime surface, no `server/retrieval/`, and no Redis-oriented Atman knowledge methods;
- temporarily added the minimum dependency set for the bounded Redis slice in `pantheon-4.0.0`: `ioredis` and `redis-memory-server`;
- added `docs/deepseek-slice-2-3-execution-report-2026-05-23.md` as the DeepSeek-facing execution report for these two slices;
- added `docs/copilot-next-step-after-slice-2-3-ru-2026-05-23.md` as the next Russian Copilot prompt derived from the real execution outcome.

### Validation

- `npm --prefix /Users/ogr/pantheon-4.0.0 run check` passed after the temporary dependency change;
- `npm --prefix /Users/ogr/pantheon-4.0.0 audit --audit-level=high` returned zero vulnerabilities at that stage.

### Outcome

Slice 2 did not produce a safe no-touch insertion point for the target Redis runtime surface.
Slice 3 did pass and removed dependency uncertainty for that moment in the assessment.

That result was later resolved by policy rather than by further implementation.
The user chose to keep the protected-file rule unchanged and stop the replay, so the temporary dependency preparation was rolled back in the next stage.

## History Entry 19: Pre-execution plan for the next two restoration steps

### Scope

This stage still does not restore code.
Its purpose is to formalize the order of the next two actions before any implementation begins.

The two planned actions are:

1. execute Slice 2 and Slice 3 of the replay backlog, which means the retrieval-cache insertion-point assessment and the dependency gate;
2. prepare the final Russian Copilot prompt for the next restoration action, but only after the real result of that assessment is known.

### Implemented

- added `docs/deepseek-pre-execution-plan-for-next-two-steps-2026-05-23.md` as the DeepSeek-facing plan for the immediate two-step execution order;
- fixed the sequencing rule so the Copilot prompt package is derived from the actual prerequisite outcome instead of being frozen in advance;
- reaffirmed that no runtime replay has started yet and that the current stable bugfix baseline remains locked.

### Outcome

The repository now has a DeepSeek-facing planning layer not only for the eventual restoration, but also for the exact order of the next two steps.
The next move remains the prerequisite assessment, and the final Russian Copilot prompt is explicitly deferred until that assessment finishes.

## History Entry 18: Restoration planning for latest-state replay without losing the bugfix

### Scope

This stage did not restore code yet.
Its purpose was to prepare a safe execution contract for bringing back the latest known target state while preserving the already repaired self-learning and soak behavior in the current repository.

The problem was that the stable bugfix is present in the current `pantheon-4.0.0` tree, while the newer target state for comparison lives in the sibling repository `pantheon-3.0.0` and cannot be copied mechanically without risking regression.

### Implemented

- added `docs/deepseek-last-commit-restoration-plan-2026-05-23.md` as the DeepSeek-facing plan for restoring the latest target state by semantic replay instead of raw file replacement;
- added `docs/copilot-last-commit-restoration-brief.md` as the Copilot execution brief with protected-file rules, bounded replay order, and mandatory focused validation;
- added `docs/deepseek-last-commit-change-inventory-2026-05-23.md` as the first bounded inventory of the target delta;
- added `docs/deepseek-last-commit-slice-backlog-2026-05-23.md` as the commit-by-commit replay backlog for the bounded target range;
- confirmed that the protected bugfix surface is currently anchored in `server/agent-runtime.mjs`, `server/testing/beta-utils.mjs`, `server/testing/soak-test.mjs`, and `server/research/pantheon-web-scout.mjs`;
- confirmed that the sibling repository should be treated only as a source of history, semantic diffing, and intent, not as a donor of finished files.

### Analysis Outcome

- the current latest target reference for analysis is `/Users/ogr/pantheon-3.0.0` at `dd6594c`;
- the first bounded target range inspected there is `5a8b585..dd6594c`, now resolved into commits `dfec4e0`, `9904354`, `0c0e7a3`, and `dd6594c`;
- the observed delta for that range is narrower than a full repo replay and currently centers on a Redis retrieval/cache and validation slice plus DeepSeek-report updates;
- no direct overlap has been confirmed between that bounded slice and the four protected bugfix files, which keeps the bugfix protection rule intact;
- however, the runtime slice is not directly replayable yet because `pantheon-4.0.0` currently lacks `server/retrieval/`, the `ioredis` and `redis-memory-server` dependencies, and the `/api/knowledge/redis-status` plus `/api/knowledge/redis-sync` runtime surfaces.

### Outcome

The repository now has a documented and bounded restoration strategy before any risky replay begins.
The next step is not a blind restoration of `dd6594c`, but the first executable backlog slice: assess the retrieval-cache insertion point and dependency gate, then decide whether the Redis runtime surface can be introduced incrementally without touching the protected bugfix path.

## History Entry 9: Specialist Agents Phase 3 follow-up on 1.2.0

### Scope

This stage implemented the next DeepSeek-guided hardening slice after Specialist Agents Phase 2.
The scope was deliberately narrow and sequential:

- isolate FEM work into a real sandboxed child process instead of leaving it inside the main runtime process;
- extend auto-routing from heuristic-only matching into a planner-assisted layer with reversible controls;
- add two new practical specialists, `ethics-validator` and `scheduler-optimizer`;
- widen validation with FEM lifecycle checks and queue-driven load.

### Implemented

- added `server/agents/fem-worker.mjs` and routed `mathanalysis.feaSolve` through `SandboxManager.runFemTask()`;
- extended `server/sandbox/manager.mjs` with FEM worker state, timeout handling, crash/restart counters, memory caps, and status/log visibility;
- added planner configuration to `agentRouting` in `server/dialog/atman-personality-manager.mjs`;
- extended `server/agents/agent-router.mjs` with planner candidates, confidence thresholds, clarification behavior, and planner-vs-heuristic route metadata;
- added control commands `!agent routing planner on`, `!agent routing planner off`, and `!agent routing planner status`;
- added `ethics-validator.validateAction()` and `scheduler-optimizer.optimizeTaskPlan()` to `server/agents/specialist-agent-registry.mjs`;
- extended `server/testing/beta-test-runner.mjs` with FEM sandbox crash/restart checks plus planner/new-agent coverage;
- extended `server/testing/load-test.mjs` with `BETA_LOAD_MODE=agent-burst` and added that mode to `server/testing/runtime-coverage-runner.mjs`;
- updated the admin sandbox card so FEM workers are operator-visible in the same surface as browser/video workers.

### Validation

- focused `beta:test -- --grep autorouting-and-async-jobs` passed after planner/FEM fixes;
- full `beta:test` passed `43/43` after FEM lifecycle regression was repaired;
- `BETA_LOAD_MODE=agent-burst BETA_LOAD_CONCURRENCY=6 BETA_LOAD_ROUNDS=2 npm run beta:load` completed green with all 12 async jobs finishing on the sandbox surface.

### Outcome

The specialist-agent layer is no longer only queue-backed orchestration inside the main runtime.
It now has a real isolated FEM execution path, a first planner tier above heuristics, two new practical operator-facing specialists, and a broader validation story for async queue behavior.

## History Entry 1: Event Stream And Audit Surface

### Scope

This stage extended Pantheon with a repo-native event and audit surface for Atman personalities.
The goal was to make runtime mutations visible, queryable, and persistent without introducing external broker infrastructure.

### Implemented

- added first-class in-memory Atman event emission in `server/dialog/atman-personality-manager.mjs`;
- recorded clone, self-learning, ethics mutation, manual ethics configuration, reset, scheduler decision-log append, multimodal profile configuration, and generic personality updates;
- added `GET /api/atman/events` for live event inspection;
- added persistence of selected Atman events into the learning ledger;
- added `GET /api/learning/atman-events` for persisted audit inspection;
- extended `static/admin.html` with live and persisted Atman event panes;
- added regression coverage for clone, self-learn, and ethics-override event visibility.

### Validation

- `npm run beta:test` passed after widening the event query window so clone events stayed visible in the returned range;
- `npm run beta:scenarios` passed after stabilizing an overly brittle analyst topic;
- `npm run beta:chaos` passed;
- `npm run check` passed.

### Outcome

Pantheon gained a practical audit surface for personality evolution and operator actions.
This created a stable runtime contract for future broker-backed or job-based expansion.

## History Entry 2: Ultra Runtime Follow-Up

### Scope

This stage implemented and stabilized Pantheon Ultra mode as a temporary multi-expert ensemble path.

### Implemented

- added `!ultra <query>` start and `!normal` stop commands;
- added per-user Ultra session lifecycle helpers with pruning and continuity;
- added canonical expert routing for `architect`, `data-analyst`, and related templates;
- added bilingual routing boosts so Russian prompts matched English-heavy specialist metadata;
- added deterministic synthesis and contradiction-resolution scoring in stub mode;
- added harmful or privacy-breaking refusal behavior in Ultra mode;
- added Ultra event recording and operator-visible response metadata;
- added regression and deep scenario coverage for activation, follow-up continuity, ethical blocking, and mode switching.

### Defects Found And Repaired

1. `mean is not defined` in contradiction scoring.
   Fixed by replacing the stale helper call with the local mean helper used by the runtime.

2. Eco-house and cross-disciplinary prompts did not consistently route to `architect` and `data-analyst`.
   Fixed with canonical template experts, bilingual intent boosts, and required domain coverage before filler experts are chosen.

3. Virtual template experts could crash on explicit `null` template configuration.
   Fixed by hardening template-config merging in both the personality manager and the shared personality factory.

### Validation

- `npm run beta:test` passed `21/21`;
- `npm run beta:scenarios` passed `9/9`;
- `npm run check` passed.

### Outcome

Pantheon Ultra became a stable repo-native ensemble mode with safe fallback behavior, deterministic testability, and reusable expert-session continuity.

## History Entry 3: Admin Ultra Operator Flow And Publication Prep

### Scope

This stage closed the three operator-facing follow-ups for Ultra mode and prepared the project for public GitHub publication.

### Implemented

- added a read-only Ultra sessions API in `server/agent-runtime.mjs`;
- added Ultra session serialization with selected experts, refusal reason, recent history, synthesis timing, and contradiction score;
- added an operator panel in `static/admin.html` for recent Ultra sessions and manual `!ultra` / `!normal` smoke flow;
- added Playwright coverage in `server/testing/admin-ui-beta.mjs` for start, follow-up, and stop transitions;
- hardened Monte Carlo self-learning with fallback evidence so scenario runs no longer fail when external findings are sparse;
- cleaned publication noise from generated personality clones and cached artifacts.

### Validation

- `npm run beta:admin` passed `6/6`;
- `npm run beta:test` passed `21/21`;
- `npm run beta:scenarios` passed `9/9`;
- `npm run check` passed.

### Git Publication

- initialized and cleaned local history;
- created feature commits including `Add Ultra operator admin flow`;
- merged safely with the already-existing public GitHub repository instead of force-pushing unrelated history;
- published the repository at `https://github.com/arxopa/pantheon1.0`.

## History Entry 4: Repository Cleanup, Release Notes, And Runtime Noise Control

### Scope

After publication, the repo needed a cleaner public face and less local git noise from runtime state files.

### Implemented

- added `docs/release-notes-pantheon-1.0.md`;
- linked release notes from `README.md`;
- expanded `.gitignore` to cover generated beta reports, multimodal cache, and runtime-generated data surfaces;
- applied local `skip-worktree` to tracked runtime-state files so day-to-day git status stays usable.

### Outcome

The public repository gained release documentation while local development became less noisy and less error-prone.

## History Entry 5: GitHub Metadata, Branch Protection, Release, And DeepSeek Report Migration

### Scope

This stage completed the three remaining repository-level actions and replaced old RTF transfer files with a markdown-based report set for DeepSeek.

### GitHub Actions Completed

1. Repository metadata updated.
   The public description now reads: `Clustered AI runtime with operator control plane, Atman personalities, Ultra expert routing, and guarded self-learning.`
   The metadata form now carries topics including `nodejs`, `typescript`, `multi-agent`, `self-learning`, `agent-platform`, `ai-runtime`, and `operator-control-plane`.

2. Classic branch protection was enabled for `main`.
   The protected branch entry now exists under Branch protection rules and applies to exactly one branch: `main`.

3. Public release published.
   `v1.0.0` was created and published at `https://github.com/arxopa/pantheon1.0/releases/tag/v1.0.0` with the Pantheon 1.0 release notes.

### DeepSeek Report Migration

- replaced `docs/fordeepseek.rtf` with this cumulative `docs/fordeepseek.md`;
- replaced `docs/pantheon.rtf` with `docs/pantheon.md`;
- created `docs/lastchanges.md` as the rolling latest-change report;
- established the convention that prior `lastchanges.md` content should be copied into this file before the next rewrite.

### Current Published State

- public repository: `https://github.com/arxopa/pantheon1.0`;
- public release: `v1.0.0`;
- protected branch: `main`;
- current local path: `/Users/ogr/Dots2`.

## History Entry 6: Docs automation and DeepSeek approval policy

### Source

Archived automatically from `docs/lastchanges.md` on 2026-05-02.

### Latest Repository-Level Actions

#### 1. Public repository metadata updated

- repository description changed to: `Clustered AI runtime with operator control plane, Atman personalities, Ultra expert routing, and guarded self-learning.`;
- repository metadata form now carries topics for `nodejs`, `typescript`, `multi-agent`, `self-learning`, `agent-platform`, `ai-runtime`, and `operator-control-plane`.

#### 2. Branch protection enabled for `main`

- a classic branch protection rule was created for `main`;
- the protection entry is now present in GitHub settings and applies to exactly one branch.

#### 3. Public GitHub release published

- published release: `v1.0.0`;
- release page: `https://github.com/arxopa/pantheon1.0/releases/tag/v1.0.0`;
- the release body was generated from the Pantheon 1.0 release notes and finalized as a public repository milestone.

## History Entry 7: Strict branch protection and repository path record

### Source

Archived automatically from `docs/lastchanges.md` on 2026-05-02.

### Latest Repository-Level Actions

#### 1. DeepSeek report rollover automation added

- added `server/reporting/roll-deepseek-reports.mjs` as the repo-native CLI for archiving the previous `docs/lastchanges.md` snapshot into `docs/fordeepseek.md`;
- added npm command `npm run report:deepseek -- --source <snapshot.md> --title <entry title>` for the rollover flow.

#### 2. Docs auto-sync automation added for GitHub

- added `npm run docs:sync` to normalize all markdown files under `docs/`;
- added GitHub workflow `Docs Sync` to run on `main` and commit refreshed `docs/` content back to the repository when markdown normalization changes the docs tree.

#### 3. DeepSeek approval gate added for non-doc changes

- added GitHub workflow `DeepSeek Approval Gate` for pull requests;
- non-doc changes now require the `deepseek-approved` label before the gate passes;
- docs-only changes remain allowed without that approval label.

#### 4. Release announcement and governance docs added

- added `docs/release-announcement-pantheon-1.0.md` with short, standard, and Telegram-ready announcement text;
- added `docs/deepseek-approval-policy.md` describing the merge policy and docs update workflow.

## History Entry 8: Strict branch protection enforcement preparation

### Source

Archived automatically from `docs/lastchanges.md` on 2026-05-02.

### Latest Repository-Level Actions

#### 1. Branch-protection-compatible docs sync finalized

- changed `Docs Sync` so it now runs on pull requests and writes normalized `docs/` updates back to the PR source branch instead of pushing directly to `main`;
- this removes the conflict between automatic docs normalization and strict protected-branch rules.

#### 2. Strict DeepSeek-governed merge policy documented

- updated the DeepSeek approval policy to require project changes outside `docs/` to go through a pull request branch, pass required checks, and carry DeepSeek approval before merge;
- this documents the intended merge flow once strict branch protection is enforced on GitHub.

#### 3. Repository path document added for DeepSeek

- added `docs/gitpath.md` with the full local repository path, Git remote URL, and public GitHub repository URL;
- updated `docs/pantheon.md` so the report set now includes `gitpath.md`.

## History Entry 9: Branch protection enforcement and repo path reporting

### Source

Archived automatically from `docs/lastchanges.md` on 2026-05-02.

### Latest Repository-Level Actions

#### 1. Branch-protection-compatible docs sync finalized

- changed `Docs Sync` so it now runs on pull requests and writes normalized `docs/` updates back to the PR source branch instead of pushing directly to `main`;
- this makes automatic GitHub-side docs normalization compatible with strict protected-branch rules.

#### 2. Strict DeepSeek-governed merge policy prepared for enforcement

- updated the DeepSeek approval policy so non-doc changes must go through a pull request branch, pass required checks, and carry DeepSeek approval before merge;
- this is the documented merge path for project changes once direct bypass of branch protection is disabled.

#### 3. Repository path document added for DeepSeek

- added `docs/gitpath.md` with the full local repository path, Git remote URL, and public GitHub repository URL;
- updated `docs/pantheon.md` so the report set explicitly includes `gitpath.md`.

#### 4. Docs-wide formatting contract completed

- expanded `format` and `format:check` to cover `.github/workflows/*.yml` and `docs/**/*.md` instead of a partial hand-picked file list;
- normalized existing markdown files in `docs/` that were previously outside the standard formatting gate, so the whole docs tree now participates in automated GitHub updates cleanly.

## History Entry 10: Security, privacy, and operator-surface hardening

### Scope

## History Entry 11: Nightly stabilization, runtime coverage, and `v1.1.0`

### Scope

This stage implemented the next DeepSeek-approved stabilization layer after the code-quality governance slice.
The target was to make regressions observable at night, expand coverage from the verifier into real runtime suites, add the next operational tests, and prepare a release-candidate package.

### Implemented

- added `.github/workflows/nightly-beta.yml` with scheduled and manual execution, artifact upload, and automatic issue creation on failure;
- added `server/testing/runtime-coverage-runner.mjs` and the new npm command `coverage:runtime` to execute real beta suites under `c8`;
- updated `.github/workflows/ci.yml` to include the runtime coverage gate;
- updated `.github/dependabot.yml` so updates target `main`, keep manual approval, and safely raise the open PR limit;
- extended `server/testing/load-test.mjs` with the new `social-governance` mode and the `social-rooms + observation` coexistence path;
- extended `server/testing/beta-test-runner.mjs` with `ultra-relation-sensitive-synthesis` and `sandbox-crash-social-continuity`;
- prepared final release notes in `docs/release-notes-pantheon-1.1.0.md` after validating the stabilized package.

### Validation

- focused `beta:load` validation passed for `social-governance` and `social-rooms` with active observation;
- `npm run beta:test` passed `41/41` after the new beta cases were added and repaired against the real NetSurfer payload contract;
- `npm run coverage:runtime` now passes with measured runtime-slice coverage `Lines 71.23%`, `Statements 71.23%`, `Functions 87.86%`, `Branches 60.30%`;
- final full validation for this stage is expected to include `verify:quality`, `beta:test`, `beta:admin`, `beta:load`, `beta:scenarios`, and `coverage:runtime`.

### Outcome

Pantheon now has a nightly regression surface, a real runtime coverage gate, stronger social and sandbox operational checks, and a prepared `v1.1.0` release package.

## History Entry 12: Specialist agents Phase 1

### Scope

This stage starts the new DeepSeek-directed expert-module track.
The goal is not yet full numerical or multimodal worker depth, but a stable architecture layer for independent specialist agents that personalities can call through one API and one command surface.

### Implemented

- added `server/agents/base-agent.mjs` as the shared execution contract with method dispatch and in-memory caching;
- added `server/agents/specialist-agent-registry.mjs` as the central registry for expert modules;
- implemented the first specialist modules: `mathanalysis`, `lingvoanalysis`, `artanalysis`, `medicalanalysis`, `legalanalysis`, `economicanalysis`, `codeanalysis`, and `gametheoryanalysis`;
- added protected runtime endpoints `GET /api/agent/catalog` and `POST /api/agent/{agentName}/{method}`;
- added the direct command surface `!agent list` and `!agent <agentName> <method> <jsonParams>` in the existing Atman control-command path;
- updated OpenAPI to publish the new specialist-agent API;
- added `docs/specialist-agents-phase1.md` with the implementation breakdown, proposed future agent blocks, and a phase-by-phase rollout plan.

### Validation

- `npm run beta:test` passed `42/42` after the new specialist-agent regression case was added;
- the new case verifies agent catalog exposure, API execution for `mathanalysis.decisionTree`, and command-path execution for `!agent lingvoanalysis paraphrase ...`.

### Outcome

Pantheon now has a first-class expert-module scaffold instead of ad-hoc future plans.
This creates the runtime seam needed for later FEM workers, forecasting engines, knowledge-backed linguistic modules, art/3D execution, and domain-specific safety layers.

## History Entry 13: Specialist agents Phase 2 and `v1.2.0`

### Scope

This stage implements the first true orchestration layer over the specialist-agent scaffold.
The goal was to make heavy math methods asynchronous, let personalities call agents automatically, and expose the new execution surface to operators.

### Implemented

- added `server/agents/agent-queue.mjs` and `server/agents/mathanalysis-worker.mjs` for async job-backed math execution;
- expanded `BaseAgent` and `SpecialistAgentRegistry` with `asyncMethods`, queue-backed execution, job lookup, and cancellation;
- added job APIs `GET/DELETE /api/agent/job/{jobId}` and admin job surfaces under `/api/admin/agent/*`;
- added `server/agents/agent-router.mjs` and personality-level `agentRouting` normalization/toggling in `AtmanPersonalityManager`;
- wired auto-routing into direct Atman dialogue so `game-solver`, `architect`, and `writer` can invoke specialist agents without manual `!agent` commands;
- extended `static/admin.html` with an `Агенты` card for queue monitoring, recent jobs, and manual invocation;
- extended `LearningLedger` with persisted `agentEvents` and synced release/docs to `v1.2.0`.

### Validation

- `npm run beta:test` passed `43/43` with the new case `autorouting-and-async-jobs`;
- `npm run beta:admin` passed `10/10` with the new `agent-panel` case;
- isolated runtime validation confirmed auto-routing to `mathanalysis.forecastTimeSeries`, async `feaSolve` job completion, and queue/history visibility through admin endpoints.

### Outcome

Pantheon now has the first end-to-end specialist-agent orchestration loop:
worker-backed jobs, personality-driven routing, operator visibility, and persistent audit.
This is the release boundary for `v1.2.0` and the execution base for deeper sandboxed workers in the next phase.

## History Entry 16: Social Phase 3 rooms and live monitoring

### Scope

This stage completes the deferred practical layer on top of the already accepted Social Phase 3 foundation.
The goal was to make social interaction room-based, operator-visible in real time, and directly usable from the existing Atman chat path.

### Implemented

- added `server/social/social-room.mjs` as a thin room manager over shared context and the existing social channel;
- added room endpoints under `/api/personality/rooms`, including create, join, leave, delete, room snapshot reads, and room-scoped message delivery;
- added direct chat commands `!room create`, `!room list`, `!room send`, and `!room leave` in the direct Atman dialogue path;
- added live room monitoring through `/ws/social/room/{roomId}`;
- extended `static/admin.html` with a `Социальные комнаты` operator card for room creation, membership actions, live connection, and transcript viewing;
- expanded OpenAPI coverage for room endpoints and the room websocket stream;
- expanded `beta:test`, `beta:admin`, and `beta:load` to cover room REST, room commands, live monitoring, and load traffic across multiple rooms.

### Validation

- `npm --prefix /Users/ogr/Dots2 run beta:test` passed `33/33`;
- the final green beta report file is `server/testing/data/beta-reports/beta-test-2026-05-03T18-57-32-780Z.json`.

### Outcome

Social Phase 3 is now practical, not only foundational.
Operators can create rooms, join personalities, send room-scoped messages, and observe live dialogue flow in the admin plane.
This clears the path for Phase 4 relationship modeling, coalitions, and conflict-aware group behavior.

This stage closed the main DeepSeek review items around admin security, observation privacy, protected-route coverage, auditability, and operator-facing runtime documentation.

### Implemented

- confirmed and regression-tested admin authentication with Basic Auth for `/admin.html` and bearer-token protection for sensitive operator APIs;
- expanded protected-route coverage for operator-only runtime surfaces;
- added focused rate limiting for high-impact protected routes such as observation control/report, scheduler config/run, and self-learning in admin-token mode;
- added a bounded operator audit trail at `/api/admin/audit-log` and extended event capture for failed auth, observation actions, scheduler actions, and self-learning triggers;
- hardened observation privacy so only metadata is collected, no raw typed content is retained, and observation can be throttled with a minimum interval;
- persisted observation reports into the learning ledger as `observation-insight` events;
- verified that Ultra and observation can coexist in the same runtime flow;
- added baseline OpenAPI output through `/api/openapi.json` and `/api-docs`;
- upgraded load testing with Ultra-oriented traffic and `p95` latency reporting.

### Validation

- `beta:test` passed with the expanded admin, observation, and protected-route checks;
- `beta:admin` passed with the audit-trail UI flow;
- `beta:scenarios` passed with the Ultra-plus-observation compatibility scenario;
- `beta:load` smoke passed with the upgraded latency summary.

### Outcome

Pantheon is now materially safer and easier to operate.
The project moved from "implemented but still brittle" into a state with explicit privacy guardrails, more realistic protected-route coverage, auditable operator actions, and a documented operator API surface.

## History Entry 11: Multimodal Generation Phase 1

### Scope

After observation Phase 0 became stable, the next requested step was to let Atman generate multimodal artifacts directly from dialogue and observation context without replacing the already existing media backend.

### Implemented

- added `server/multimodal/audio-gen.mjs`, `server/multimodal/image-gen.mjs`, and `server/multimodal/video-gen.mjs` as thin adapters over the validated `PersonalityMultimodal` backend;
- added `server/multimodal/multimodal-queue.mjs` as a bounded in-memory orchestration layer with priority handling;
- introduced a Shiva-style ethical generation filter via `EthicalCore.validateAction(...)` inside the queue layer;
- added direct dialogue commands:
  - `!generate image <prompt>`
  - `!generate audio <text>`
  - `!generate video <prompt>`
  - `!generate video confirm <prompt>`
- blocked unsafe generation prompts in the command path instead of letting them flow into the backend generator;
- required explicit confirmation for video generation as the current expensive-action path;
- extended observation learning reports with `suggested_actions`, so Atman can propose generation based on the observed operator context;
- updated `README.md` and added `docs/multimodal-guide.md` for operator-facing usage.

### Why this implementation was chosen

The repository already had stable multimodal runtime primitives in `server/integrations/personality-multimodal.mjs` and stable `/api/atman/media/*` endpoints.
The correct next step was therefore not to build a second generation stack, but to add orchestration:

- one dialogue-level command surface;
- one queue;
- one safety gate;
- one observation-to-generation suggestion path.

This keeps the blast radius low and reuses already validated media behavior.

### Validation

- added beta coverage for the `!generate` command path;
- beta now verifies successful image/audio generation, explicit confirmation for video generation, and refusal of an unsafe image-generation request;
- observation beta coverage now also checks that reports expose `suggested_actions`.

### Outcome

Atman can now move from observing to proposing and producing multimodal artifacts inside the same runtime contract.
This is the first practical generation phase, not a final media platform, but it is enough to support the next iteration around richer providers, stronger moderation, and personality-specific creative workflows.

## History Entry 12: Final approval and Phase 2 preparation

### Scope

After Multimodal Generation Phase 1 was validated as stable, the next step was to convert the approval state and DeepSeek recommendations into repository-native preparation artifacts for the Phase 2 follow-up.

### Implemented

- added `docs/deepseek-multimodal-phase2-approval-2026-05-02.md` as a short sendable approval note confirming that the current report set is coherent and that the completed work is sufficient for final approval of this stage;
- added `docs/copilot-multimodal-phase2-instructions.md` so the next multimodal phase is captured as a concrete implementation brief inside the repository instead of remaining only in chat history;
- fixed the next-phase scope around six explicit tracks:
  - provider flexibility;
  - personality-aware multimodal settings;
  - async queue status and cancellation;
  - stronger moderation;
  - result caching;
  - OpenAPI expansion.

### Why this matters

Phase 1 already solved the orchestration baseline.
The next risk is not missing functionality but uncontrolled growth.
By writing the approval note and the Phase 2 execution brief into the repo, the next round can start from a stable contract instead of re-litigating what was already accepted.

### Outcome

The current repository state is now both approved and staged for the next multimodal step.
Future work can start directly from a bounded Phase 2 brief that matches the verified runtime state and the accepted DeepSeek guidance.

## History Entry 13: Multimodal Phase 2 first three items implemented

### Scope

After the Phase 2 brief was accepted, the next required step was to implement the first three concrete items instead of only documenting them:

- provider flexibility;
- personality-aware multimodal settings;
- async queue status and cancellation.

### Implemented

- extended `server/dialog/atman-personality-manager.mjs` so personalities now carry multimodal provider preferences and nested style configuration instead of only the original flat voice and image fields;
- upgraded `configureMultimodalProfile(...)` to merge nested multimodal settings safely, including style and music subfields;
- extended `server/integrations/personality-multimodal.mjs` so image, audio, and video generation now resolve a provider from the request or the stored personality profile, and shape generation prompts from personality-specific multimodal style;
- kept the existing validated multimodal backend path instead of introducing a second media subsystem;
- upgraded `server/multimodal/multimodal-queue.mjs` with explicit job tracking, progress percentage, async submission support, queue inspection, and queue-level cancellation;
- added new command-path controls in `server/agent-runtime.mjs`:
  - `!generate status`
  - `!generate status <jobId>`
  - `!generate cancel <jobId>`
- added queue-oriented runtime APIs:
  - `/api/multimodal/generate`
  - `/api/multimodal/queue/status`
  - `/api/multimodal/queue/cancel`
- expanded `/api/atman/media/status`, `/api/atman/media/tasks`, and `/api/atman/media/cancel` so operator-visible queue state is available alongside backend media task state;
- extended `static/admin.html` so operators can configure multimodal providers and style defaults per personality and inspect the richer queue/task output.

### Why this implementation was chosen

The repository already had a working and validated multimodal backend plus a newly added dialogue queue.
The correct Phase 2 move was therefore to deepen those existing abstractions rather than fork them:

- keep one multimodal backend;
- keep one dialogue command surface;
- add provider selection through config;
- add personality-aware style shaping at the same generation layer;
- make the existing queue visible and controllable instead of replacing it.

This keeps the runtime contract coherent and reduces the chance of the multimodal system splitting into incompatible paths.

### Validation

- `npm --prefix /Users/ogr/Dots2 run beta:test` passed `29/29` with the new Phase 2 multimodal regression case included;
- `npm --prefix /Users/ogr/Dots2 run beta:admin` passed `6/6` after the admin media panel changes;
- `npm --prefix /Users/ogr/Dots2 run check` passed after formatting the touched runtime and beta files.

### Outcome

Pantheon now supports configurable multimodal providers, personality-shaped generation defaults, and queue-visible long-running multimodal work without replacing the Phase 1 architecture.
This completes the first three Phase 2 items and creates a stable base for the remaining Phase 2 work around moderation, stronger caching policy, and fuller external API documentation.

## History Entry 14: Multimodal Phase 2 completed

### Scope

After provider flexibility, personality-aware settings, and queue controls were in place, the remaining Phase 2 work was to complete:

- stronger moderation;
- result caching;
- OpenAPI expansion.

### Implemented

- upgraded `server/multimodal/multimodal-queue.mjs` so multimodal requests now pass through a two-step moderation model instead of only the original keyword gate;
- kept a local regex-based moderation fallback for dangerous, privacy-breaking, self-harm, sexual-exploitation, and hate/extremism prompts;
- added optional Ollama-backed prompt review so a configured local model can participate in pre-generation moderation without forcing a remote dependency;
- added a lightweight post-generation artifact review path based on prompt and artifact metadata so generated outputs also receive a second local safety pass;
- formalized multimodal result caching inside `server/integrations/personality-multimodal.mjs` with TTL, bounded in-memory eviction, cache status reporting, and cache clear support;
- added operator-facing cache controls through:
  - `!generate cache clear`
  - `/api/multimodal/cache/status`
  - `/api/multimodal/cache/clear`
- expanded `server/openapi/pantheon-openapi.mjs` so the multimodal contract now explicitly documents:
  - `/api/multimodal/generate`
  - `/api/multimodal/queue/status`
  - `/api/multimodal/queue/cancel`
  - `/api/multimodal/cache/status`
  - `/api/multimodal/cache/clear`
- updated the API docs page copy and the multimodal guide so the repo-native documentation matches the implemented runtime surface.

### Why this implementation was chosen

The existing architecture already had the right three anchors:

- queue-level gating in `MultimodalQueue`;
- generation caching inside `PersonalityMultimodal`;
- a live OpenAPI builder already served through `/api/openapi.json` and `/api-docs`.

Completing Phase 2 by deepening those exact abstractions was the lowest-risk path.
It avoids introducing a second moderation service, a second cache layer, or a second API documentation mechanism.

### Validation

- `npm --prefix /Users/ogr/Dots2 run beta:test` now includes multimodal checks for moderation, cache hits, cache clearing, and OpenAPI presence;
- `beta:admin` remains relevant for the existing media panel and queue/operator surfaces;
- `check` remains the final repository-wide validation gate after code and docs changes.

### Outcome

Multimodal Phase 2 is now complete inside the current architecture.
Pantheon has configurable providers, personality-aware generation defaults, queue-visible async multimodal work, stronger moderation, practical result caching, and a published API contract for the multimodal control surface.

## History Entry 15: Social Phase 3 foundation

### Scope

After Multimodal Phase 2 was accepted, the next concrete step was to begin Phase 3 social modeling without jumping straight into rooms or live admin streaming.
The required first slice was:

- a personality-to-personality message protocol;
- shared context memory for small groups;
- explicit emotional state that affects replies.

### Implemented

- added `server/social/shared-context.mjs` as a file-backed store for social channels, shared facts, channel topic, and recent transcript fragments;
- added `server/social/social-channel.mjs` as a bounded orchestration layer for internal personality messaging with per-pair rate limiting and serialized delivery;
- added guarded runtime endpoints:
  - `/api/personality/talk`
  - `/api/personality/shared-context`
- extended `server/dialog/atman-personality-manager.mjs` so each personality now carries explicit `emotion: { type, intensity, volatility, updatedAt }` state instead of relying only on `dynamicState.lastEmotion`;
- updated social exchange evolution so successful and tense interactions now move both `dynamicState.lastEmotion` and the richer `emotion` object;
- extended `server/dialog/atman.mjs` so the current personality emotion is injected into prompt construction and stub dialogue style;
- extended `server/self_learning/learning-ledger.mjs` with persisted `socialExchanges` and `sharedContextEvents`;
- extended `server/openapi/pantheon-openapi.mjs` with social talk and shared-context endpoint documentation plus `type=social` audit filtering support;
- extended `server/testing/beta-test-runner.mjs` with a dedicated social Phase 3 regression covering shared context creation, personality talk, emotion updates, social audit visibility, and OpenAPI presence.

### Why this implementation was chosen

The repository already had three strong local anchors:

- `AtmanPersonalityManager` already owned personality persistence and social-evolution logic;
- `Atman` already accepted personality prompt profiles for response shaping;
- the runtime already had guarded operator APIs and a published OpenAPI surface.

The correct Phase 3 move was therefore to deepen these abstractions instead of inventing an external broker, room scheduler, or second dialogue stack.
This keeps the first social slice small, testable, and reversible while still adding a real multi-agent dimension to the system.

### Validation

- targeted isolated runtime validation confirmed:
  - shared context creation succeeded;
  - `/api/personality/talk` produced a responder message;
  - social transcript length reached `2`;
  - shared fact count reached `2` (explicit fact plus current topic);
  - responder emotion and source emotion were both returned with updated structured emotion state;
  - `/api/admin/audit-log?type=social` returned social audit entries;
- a dedicated beta regression case was added for this slice;
- repository diagnostics for the touched files were clean after the implementation.

### Outcome

Pantheon now has a real Social Phase 3 foundation: personalities can exchange internal messages through a guarded API, share bounded group context, and evolve explicit emotional state that changes how they answer.
Rooms, live WebSocket observation, and user-facing `!room` commands remain intentionally out of scope for this first slice.

## History Entry 17: Archived Last Changes Snapshot 2026-05-24

### Source

Archived automatically from `docs/lastchanges.md` on 2026-05-24.

### Latest Repository-Level Actions

#### 1. Specialist Agents Phase 3 follow-up completed on the 1.2.0 line

- moved `mathanalysis.feaSolve` out of the main runtime process into a dedicated FEM sandbox worker managed by `server/sandbox/manager.mjs`;
- extended specialist routing from heuristic-only matching to a planner layer with `!agent routing planner on|off|status` and clarification-question fallback;
- added `ethics-validator` and `scheduler-optimizer` to the specialist registry;
- extended sandbox status/admin visibility to include FEM workers and added `agent-burst` load coverage;
- latest focused validation before the full bundle is green: `beta:test` passed `43/43`, and `BETA_LOAD_MODE=agent-burst` completed with all 12 jobs finished through the sandbox surface.

#### 2. Next implementation step prepared for the following phase

- next priority is planner depth and operator polish: richer planner confidence/reporting, broader admin controls for FEM jobs, and deeper OpenAPI/doc sync for the specialist-agent layer.

#### 3. Full validation bundle queued after doc sync

- after this report update the remaining execution step is the full validation bundle: `verify:quality`, `beta:test`, `beta:admin`, `beta:scenarios`, `beta:load`, and `coverage:runtime`.

#### 4. Copilot instruction set added for the Atman observation milestone

- added `docs/copilot-atman-observation-instructions.md` describing how Copilot should expand Atman into a real-time, explicitly consented local observer before any multimodal generation work begins;
- the new instruction package covers architecture, module boundaries, event and ledger integration, safety rules, report format, and clarification-question behavior.

#### 2. Practical rollout backlog and docs-only PR package prepared

- added `docs/copilot-atman-observation-backlog.md` with a phase-by-phase implementation backlog tied to files, endpoints, validation steps, and rollout order;
- added `docs/deepseek-observation-docs-pr-package.md` with a docs-only pull request package, isolation checklist, PR title/body draft, and a summary of how the current docs reflect the latest DeepSeek instruction set.

#### 3. Copilot regression scenarios extended for observation work

- expanded `docs/copilot-test-scenarios.md` with observation-specific checks for consent defaults, scope escalation, learning reports, privacy guardrails, and coexistence with Ultra;
- this makes the planned observation milestone testable before implementation starts.

#### 4. Project dossier updated for the next Atman extension

- updated `docs/pantheon.md` so the repository dossier now includes the planned `server/observation/` and `server/analysis/` layers and references the new Copilot observation brief;
- this keeps the DeepSeek-facing documentation aligned with the next planned architecture phase.

#### 5. Runtime hardening for Ultra and self-learning completed

- Ultra expert collection now isolates per-expert failures, records the failures, and returns a degraded fallback reply instead of throwing a server-wide `500` when all experts fail;
- self-learning now uses a per-personality in-memory lock so duplicate in-flight runs return `409 Conflict` instead of overlapping silently.

#### 6. Beta coverage expanded for the new safety paths

- added permanent `beta:test` cases for admin auth guarding, degraded Ultra fallback behavior, and self-learning conflict handling;
- this turns the current hardening work into stable regression coverage instead of one-off manual checks.

#### 7. Copilot approval guidance documented from verified repo state

- added `docs/copilot-optimization-instructions.md` with repository-specific editing and validation rules for future Copilot work;
- added `docs/copilot-test-scenarios.md` with the minimum runtime and governance scenarios to rerun before DeepSeek approval.

#### 8. Branch-protection-compatible docs sync finalized

- changed `Docs Sync` so it now runs on pull requests and writes normalized `docs/` updates back to the PR source branch instead of pushing directly to `main`;
- this makes automatic GitHub-side docs normalization compatible with strict protected-branch rules.

#### 9. DeepSeek approval gate made branch-protection-ready

- updated `DeepSeek Approval Gate` so it also runs on pushes to `main` as a no-op context publisher and keeps real enforcement on pull requests;
- this makes the approval gate visible as a stable GitHub status check that can be required by branch protection.

#### 10. Strict DeepSeek-governed merge policy prepared for enforcement

- updated the DeepSeek approval policy so non-doc changes must go through a pull request branch, pass required checks, and carry DeepSeek approval before merge;
- this is the documented merge path for project changes once direct bypass of branch protection is disabled.

#### 11. Repository path document added for DeepSeek

- added `docs/gitpath.md` with the full local repository path, Git remote URL, and public GitHub repository URL;
- updated `docs/pantheon.md` so the report set explicitly includes `gitpath.md`.

#### 12. Docs-wide formatting contract completed

- expanded `format` and `format:check` to cover `.github/workflows/*.yml` and `docs/**/*.md` instead of a partial hand-picked file list;
- normalized existing markdown files in `docs/` that were previously outside the standard formatting gate, so the whole docs tree now participates in automated GitHub updates cleanly.

#### 13. Admin authentication is implemented, not just tested

- the runtime already protects `/admin` and `/admin.html` with optional HTTP Basic Auth when `ADMIN_USER` and `ADMIN_PASS` are configured;
- protected admin APIs also support bearer-token checks so the static admin console can authenticate without exposing credentials in every request;
- `beta:test` and `beta:admin` now validate this path as a real runtime behavior, not only as a planned requirement.

#### 14. Observation Phase 0 is now implemented in the runtime and admin plane

- added the `server/observation/` runtime layer with bounded in-memory observation state, consent-aware queueing, and safe activity collection for window and typing metadata;
- added observation endpoints for status, control, report generation, and data snapshots, plus `!observe ...` and `!report now` control commands;
- extended the admin panel with observation controls so operators can enable, inspect, sample, and report on the current observation session.

#### 15. Atman scheduler expanded from one task into a task-plan runner

- Atman scheduler configuration now persists a structured `taskPlan` instead of only an interval and daily budget;
- manual and scheduled runs can now execute Monte Carlo self-learning, network research, deep-cycle analysis, architecture review, and observation-report generation;
- the admin UI now loads, saves, and triggers this richer scheduler plan for each personality.

#### 16. Regression coverage updated for observation and scheduler work

- `beta:test` now covers the observation status/control/report/data flow and the richer scheduler task-plan runtime path;
- event-feed reads were adjusted so key lifecycle events like `personality-cloned`, `personality-self-learned`, and `ethics-manually-configured` remain visible in limited personality-scoped responses;
- latest focused validation passed with `26/26` beta cases green and `6/6` admin cases green.

#### 17. DeepSeek-facing admin review and Copilot admin-completion brief added

- added `docs/deepseek-admin-panel-review-2026-05-02.md` so the latest DeepSeek review can use the live repository state instead of the earlier incomplete assumptions about missing admin auth and missing observation implementation;
- added `docs/copilot-admin-completion-instructions.md` with a corrected completion plan for the admin panel that focuses on route coverage, audit logging, rate limiting, operator UX, and observation integration without re-implementing the existing auth path.

#### 18. Admin plane now exposes an operator audit trail

- added a bounded in-memory operator audit log in `server/agent-runtime.mjs` and exposed it through the protected endpoint `/api/admin/audit-log`;
- the runtime now records failed admin auth attempts, admin page opens, observation-control actions, observation report generation, scheduler config changes, manual scheduler runs, and self-learning triggers;
- the static admin panel now shows the operator audit trail and clearer bearer-token state messaging, while beta coverage now verifies that the audit endpoint is protected and the admin UI loads the new audit surface.

#### 19. Protected-route coverage and admin rate limiting were hardened

- expanded the protected operator-route coverage beyond the original admin prefixes so more operator-only surfaces now stay behind the existing bearer-token gate;
- added focused rate limiting for high-impact protected admin routes such as observation control, observation reporting, scheduler config, scheduler run, and self-learning when admin-token mode is enabled;
- added beta coverage for the new protected-route scope and for `429` behavior plus audit recording on rate-limited requests.

#### 20. Observation privacy, ledger integration, and Ultra coexistence were extended

- observation capture now enforces a minimum sampling interval to avoid over-collecting metadata and reduce runtime churn;
- observation reports are now persisted into the learning ledger as `observation-insight` events instead of existing only in transient runtime memory;
- beta coverage now asserts that observation data stays metadata-only and does not expose raw typed content;
- `beta:scenarios` now verifies that Ultra mode and observation can run in parallel without breaking the Ultra session or observation reporting.

#### 21. Baseline OpenAPI docs and improved load testing were added

- added a minimal OpenAPI spec generator in `server/openapi/pantheon-openapi.mjs` and exposed it through `/api/openapi.json` plus a lightweight `/api-docs` page;
- upgraded `beta:load` so it can exercise Ultra-oriented traffic, report `p95` latency, and optionally include an observation flow during load runs.

#### 22. Multimodal Generation Phase 1 was wired into the dialogue path

- added `server/multimodal/audio-gen.mjs`, `image-gen.mjs`, `video-gen.mjs`, and `multimodal-queue.mjs` as a thin orchestration layer over the existing `PersonalityMultimodal` backend;
- added direct commands `!generate image <prompt>`, `!generate audio <text>`, and `!generate video confirm <prompt>`;
- added a Shiva-style ethical generation filter that blocks unsafe content and requires explicit confirmation for video generation;
- observation learning reports now expose `suggested_actions` so Atman can propose context-aware multimodal generation from observation signals;
- beta coverage now verifies the command path for image/audio/video generation plus unsafe-request blocking.

#### 23. DeepSeek final approval text and Multimodal Phase 2 preparation were added

- added a short sendable DeepSeek approval note in `docs/deepseek-multimodal-phase2-approval-2026-05-02.md` confirming that the current reports are internally consistent and that Phase 1 is complete;
- added `docs/copilot-multimodal-phase2-instructions.md` to turn the next multimodal step into a concrete repo-level execution plan instead of an informal chat-only recommendation set;
- fixed the next-phase scope around six concrete targets: provider flexibility, personality-aware generation settings, async queue status and cancellation, stronger moderation, result caching, and OpenAPI expansion for multimodal integrations.

#### 24. Multimodal Phase 2 first implementation slice is now in the runtime

- extended personality multimodal profiles so each personality can now persist `audioProvider`, `imageProvider`, `videoProvider`, and nested style settings such as palette, image tone, voice delivery, and music pacing;
- updated the existing `PersonalityMultimodal` backend to honor provider selection through config, shape prompts and descriptions from the personality multimodal style, and carry the selected provider into task and artifact metadata;
- upgraded the in-memory multimodal queue with explicit job records, progress percentage, async dispatch support, queue inspection, and cancellation state;
- added dialogue commands `!generate status` and `!generate cancel <jobId>` plus new runtime APIs `/api/multimodal/generate`, `/api/multimodal/queue/status`, and `/api/multimodal/queue/cancel` for queue-driven workflows;
- expanded the admin media panel so operators can edit provider and style settings per personality and inspect queue jobs alongside backend media tasks;
- validation is green after the change set: `beta:test` passed `29/29`, `beta:admin` passed `6/6`, and `check` was rerun after formatting fixes.

#### 25. Multimodal Phase 2 moderation, caching, and OpenAPI were completed

- upgraded the multimodal safety path from a keyword-only gate into a two-step moderation flow with regex fallback, optional Ollama prompt review, and lightweight post-generation artifact review metadata;
- formalized multimodal result caching in the existing `PersonalityMultimodal` backend with TTL, bounded in-memory eviction, explicit cache status reporting, and cache clear controls;
- added the command `!generate cache clear` plus runtime endpoints `/api/multimodal/cache/status` and `/api/multimodal/cache/clear` for operator-visible cache management;
- expanded `server/openapi/pantheon-openapi.mjs` and `/api-docs` coverage so multimodal generate, queue, and cache endpoints are now present in the published API contract;
- extended regression coverage for stronger moderation, cache hits, cache clearing, and multimodal OpenAPI presence.

#### 26. Social Phase 3 – Personality interaction and shared context

- [x] Реализован протокол обмена сообщениями между личностями через `/api/personality/talk` с внутренней последовательной доставкой и rate limiting.
- [x] Добавлена shared memory в `server/social/shared-context.mjs` для общих фактов, темы канала и истории недавних социальных сообщений.
- [x] В конфиг личности добавлено явное эмоциональное состояние `emotion`, которое обновляется на social exchange и влияет на стиль ответа.
- [ ] Добавлены команды управления комнатами (`!room create/list/send`).
- [ ] Реализован WebSocket для просмотра живых диалогов в админке.
- [x] Добавлены beta-проверки и OpenAPI-документация для social talk и shared context foundation.

#### 27. Social Phase 3 – Rooms and live WebSocket monitoring

- [x] Реализованы комнаты поверх shared context через `server/social/social-room.mjs` и новые runtime endpoints `/api/personality/rooms*`.
- [x] Добавлены команды `!room create`, `!room list`, `!room send`, `!room leave` в прямой Atman chat path.
- [x] Добавлен WebSocket `/ws/social/room/<roomId>` с live-трансляцией room transcript и room events.
- [x] Админ-панель получила блок `Социальные комнаты` с созданием, выбором комнаты, отправкой сообщений и live-просмотром.
- [x] OpenAPI расширен room endpoints и WebSocket room stream path.
- [x] `beta:test` расширен room REST/WebSocket и `!room` chat command coverage.
- [x] `beta:admin` расширен smoke-сценарием для комнаты и live transcript в admin UI.
- [x] `beta:load` получил режим `social-rooms` для параллельных социальных разговоров в нескольких комнатах.

#### 28. Social Phase 3 – Manual validation hardening and sandbox plan

- [x] Ручные проверки Social Phase 3 прогнаны на изолированном runtime с временным ledger/storage, без использования основной runtime state.
- [x] Подтверждено, что `POST /api/personality/shared-context` и `POST /api/personality/talk` создают social exchange в ledger и обновляют emotion у личности-адресата.
- [x] Исправлена совместимость `POST /api/personality/talk` с alias-полем `to`, чтобы ручные и внешние клиенты не зависели только от `targetPersonalityId`.
- [x] Подтверждено, что негативный social exchange переводит личность в `guarded`, и этот emotion реально меняет тон ответа в `POST /api/atman/personality-chat`.
- [x] Подтвержден social rate limiting: первые 6 сообщений проходят, 7-е получает `429 Too Many Requests`.
- [x] Добавлен отдельный operator audit event `social-talk-rate-limited` для наблюдаемости social `429` через `/api/admin/audit-log?type=social`.
- [x] `beta:test` усилен focused regression case на `to` alias, emotion carry-over и social rate-limit audit.
- [x] Добавлен repo-level sandbox plan в `docs/component-sandboxing-plan.md` для browser/media workers как следующего приоритета после social rooms.

#### 29. Sandboxing foundation for browser and video workers

- [x] Добавлен `server/sandbox/manager.mjs` как общий manager для browser и video sandbox execution с таймаутами, логами, авто-перезапуском browser worker и ограничением video concurrency.
- [x] NetSurfer execution переведён с прямого runtime Playwright path на отдельный browser worker через `server/sandbox/browser-worker.mjs`.
- [x] Video generation переведена на isolated worker execution через `server/sandbox/video-worker.mjs` и `server/sandbox/video-task.mjs` с сохранением текущего artifact/cache contract.
- [x] Добавлены runtime endpoints `/api/sandbox/status` и `/api/sandbox/logs` для operator-visible sandbox observability.
- [x] `GET /api/netsurfer/status` теперь показывает sandbox metadata рядом с browser snapshot.
- [x] `beta:test` расширен sandbox observability checks и прошёл зелёным после интеграции: `34/34`.
- [x] При локальной регрессии из-за stale `prewarmed` reference в NetSurfer action path выполнен root-cause fix, после чего self-learn и scheduler beta cases снова стали зелёными.

#### 30. Sandbox operator surface and crash resilience

- [x] Добавлена команда `!sandbox status` в control command path, чтобы operator мог получить browser/video sandbox status прямо из диалога.
- [x] Runtime получил защищённые control endpoints `/api/sandbox/restart` и `/api/sandbox/crash`, а read-only `/api/sandbox/status` и `/api/sandbox/logs` сохранены как operator-visible observability surface.
- [x] `server/sandbox/manager.mjs` теперь хранит crash/restart counters, lastCrash/lastRestart timestamps и manual restart counters для browser/video sandbox state.
- [x] `static/admin.html` получила карточку `Sandbox` с live status, логами и ручным restart browser/video workers через существующий bearer-token flow.
- [x] `beta:test` получил focused resilience cases на forced browser worker crash + auto-restart и на video concurrency limit.
- [x] `beta:admin` получил smoke coverage для sandbox card и ручного browser restart из admin UI.
- [x] Финальная валидация зелёная: `beta:test` `36/36`, `beta:admin` `8/8`.

#### 31. Social Phase 4 – Relationships, coalitions/conflicts, and Ultra relation awareness

- [x] Добавлен persistent directed relationship store `server/social/relationship-matrix.mjs` с метриками `trust`, `affection`, и `dominance` для каждой пары личностей.
- [x] `server/social/social-channel.mjs` теперь обновляет relationship matrix после social exchange и возвращает relation metadata в social delivery payload.
- [x] `server/dialog/atman-personality-manager.mjs` и `server/dialog/atman.mjs` теперь прокидывают directed relationship context в prompt, поэтому прямой ответ личности учитывает доверие, симпатию и доминирование к собеседнику.
- [x] Runtime получил `GET/POST /api/personality/relationships` и команду `!relation show <personality>` для operator-visible relationship inspection.
- [x] `server/social/shared-context.mjs` и `server/social/social-room.mjs` расширены coalition/conflict state и room-level mutations для создания коалиций, присоединения, выхода, объявления и разрешения конфликтов.
- [x] Добавлены room endpoints `/api/personality/rooms/coalition/*` и `/api/personality/rooms/conflict/*`, а также chat-команды `!room coalition create/join/leave` и `!room conflict declare/resolve` в Atman chat paths.
- [x] Room broadcast теперь учитывает coalition membership, а direct delivery блокируется с `409`, если между участниками активен room conflict.
- [x] Ultra synthesis теперь видит inter-expert relationship metadata и может отмечать tension/компромисс прямо в deterministic и model-backed synthesis path.
- [x] OpenAPI расширен relationship и room coalition/conflict endpoints.
- [x] `beta:test` расширен focused Phase 4 coverage и финально зелёный: `39/39` (`server/testing/data/beta-reports/beta-test-2026-05-03T20-19-08-187Z.json`).

#### 32. Social Phase 4 – Admin UI for coalitions and conflicts

- [x] `static/admin.html` получила отдельную карточку `Коалиции и конфликты` с выбором комнаты, созданием коалиции, добавлением/удалением участников, удалением коалиции, объявлением и разрешением конфликта.
- [x] В admin UI добавлена lightweight trust matrix по участникам выбранной комнаты на основе `/api/personality/relationships`.
- [x] Runtime расширен admin-friendly routes: `GET /api/personality/rooms/{roomId}`, `POST /api/personality/rooms/coalition/delete`, path-style `.../coalition/{coalitionId}/add|remove|delete`, и `.../conflict/{conflictId}/resolve`.
- [x] `server/social/shared-context.mjs` и `server/social/social-room.mjs` получили полный coalition lifecycle, включая delete.
- [x] `server/testing/admin-ui-beta.mjs` расширен end-to-end сценарием на coalition/conflict lifecycle через реальный admin UI.
- [x] `docs/social-guide.md` обновлён под Phase 4 admin governance surface.
- [x] Финальная валидация после operator slice зелёная: `beta:admin` `9/9` (`server/testing/data/beta-reports/beta-admin-2026-05-03T20-43-19-170Z.json`) и `beta:test` `39/39` (`server/testing/data/beta-reports/beta-test-2026-05-03T20-43-40-586Z.json`).

#### 33. Code quality toolchain and governance

- [x] Расширен formatter scope до всего репозитория через `prettier --write .` и `.prettierignore`, а репозиторий приведён к единому стилю после реального прогона форматтера.
- [x] Сохранён и подтверждён `.editorconfig`, добавлен `CODE_STYLE.md`, а `CONTRIBUTING.md` и PR template обновлены под ручной запуск quality-gates и установку hooks.
- [x] В `package.json` добавлены quality scripts: `quality:test`, `quality:coverage`, `check:deps`, `audit:ci`, `verify:quality`.
- [x] Внедрены `commitlint` и новые git hooks `commit-msg` + `pre-push`, при сохранении существующего `pre-commit` через `.githooks`.
- [x] Добавлен `dependency-cruiser` c правилами границ между `server/`, `src/`, `static/` и test utilities.
- [x] Добавлены GitHub workflows для CI quality gate, weekly security audit и formatter autofix, а также `Dependabot` и issue templates.
- [x] Добавлен автоматический verifier `server/testing/quality-toolchain-check.mjs`, который воспроизводит негативные кейсы для formatter, typecheck, pre-commit, commit convention, dependency rules и security audit на временных фикстурах и temp-repo.
- [x] Реализован bootstrap coverage gate для verifier через `c8`; текущий подтверждённый baseline после прогона: `Lines 98.21%`, `Functions 100%`, `Branches 80.55%`, `Statements 98.21%`.
- [x] Финальная валидация зелёная: `npm run verify:quality` и `npm run quality:coverage` проходят полностью, `npm audit --audit-level=high` чистый.

#### 34. DeepSeek-directed edit and debug workflow hardening

- [x] Структура правки кода стала более жёсткой: repo-wide formatter и hooks теперь переводят style drift из «ручной договорённости» в обязательный gate перед commit/push.
- [x] Структура дебага стала воспроизводимой: для code-quality добавлен отдельный verifier с falsifiable negative cases вместо разовых ручных проб.
- [x] Архитектурный дебаг теперь опирается на формальные dependency rules, которые сразу показывают недопустимые импорты между runtime, UI и test-утилитами.
- [x] Quality gate теперь разделён на уровни: focused local scripts, hook-level blocking, CI enforcement, scheduled security audit, и auto-fix для formatting drift.

#### 35. Nightly beta automation, runtime coverage, and safe dependency governance

- [x] Добавлен GitHub workflow `.github/workflows/nightly-beta.yml` с nightly и manual trigger, прогоном `beta:test`, `beta:admin`, `beta:scenarios`, двумя load-профилями и artifact upload для `server/testing/data/beta-reports/`.
- [x] При nightly failure workflow теперь автоматически создаёт GitHub issue с ссылкой на упавший run и приложенными beta-report artifacts.
- [x] Добавлен `server/testing/runtime-coverage-runner.mjs` и npm script `coverage:runtime`, который гоняет реальные runtime suites под `c8` вместо verifier-only coverage.
- [x] `.github/workflows/ci.yml` расширен новым runtime coverage gate, а `Dependabot` теперь целится в `main` и держит manual-review-only policy с `open-pull-requests-limit: 10`.

#### 36. DeepSeek follow-up tests A-E and release candidate `v1.1.0-rc1`

- [x] `server/testing/load-test.mjs` получил новый режим `social-governance` для coalition/conflict throughput и расширение `social-rooms + observation` с отдельным observation report id и health-check.
- [x] `server/testing/beta-test-runner.mjs` расширен новыми кейсами `ultra-relation-sensitive-synthesis` и `sandbox-crash-social-continuity`.
- [x] Runtime coverage gate (`coverage:runtime`) закрывает DeepSeek test E, а nightly/CI теперь прогоняют новые сценарии как first-class checks; подтверждённый baseline текущего runtime slice: `Lines 71.13%`, `Statements 71.13%`, `Functions 87.86%`, `Branches 60.23%`.
- [x] Подготовлен release-candidate документ `docs/release-notes-pantheon-1.1.0-rc1.md` и синхронизированы DeepSeek-facing docs под текущую стадию стабилизации.

#### 37. Final release packaging for `v1.1.0`

- [x] Версия проекта в `package.json` поднята до `1.1.0`, а для финального пакета добавлены отдельные release notes `docs/release-notes-pantheon-1.1.0.md`.
- [x] `nightly-beta.yml` переведён на validated load parameters и на deduplicated issue flow c label `nightly-regression` вместо бесконтрольного создания новых issues.
- [x] `README.md` и `docs/fordeepseek.md` синхронизированы с финальным release state вместо `RC1`-формулировок.

#### 38. Specialist agents Phase 1 scaffold

- [x] Добавлены `server/agents/base-agent.mjs` и `server/agents/specialist-agent-registry.mjs` как базовый execution contract и единый реестр экспертных модулей.
- [x] Реализованы первые независимые specialist agents: `mathanalysis`, `lingvoanalysis`, `artanalysis`, `medicalanalysis`, `legalanalysis`, `economicanalysis`, `codeanalysis`, `gametheoryanalysis`.
- [x] Runtime получил защищённые endpoints `GET /api/agent/catalog` и `POST /api/agent/{agentName}/{method}` плюс новый command path `!agent ...`.
- [x] OpenAPI обновлён под specialist-agent surface, а `beta:test` расширен новым case `specialist-agent-api-and-command`; текущий итоговый прогон: `42/42`.
- [x] Добавлен отчёт `docs/specialist-agents-phase1.md` с описанием реализации, рекомендованных новых блоков и следующих фаз внедрения.
- [x] Финальный full validation bundle для `1.1.0` зелёный: `verify:quality`, `beta:admin`, `beta:scenarios`, `beta:load`, `coverage:runtime`; актуальный runtime coverage baseline: `Lines 71.23%`, `Statements 71.23%`, `Functions 87.86%`, `Branches 60.30%`.

#### 39. Specialist agents Phase 2 and release `v1.2.0`

- [x] Добавлены `server/agents/agent-queue.mjs`, `server/agents/mathanalysis-worker.mjs` и async specialist-job contract для `solveODE`, `feaSolve`, `forecastTimeSeries`.
- [x] Runtime получил job management endpoints `GET/DELETE /api/agent/job/{jobId}` и admin surfaces `GET /api/admin/agents/catalog`, `GET /api/admin/agent/queue/status`, `GET /api/admin/agent/jobs`, `DELETE /api/admin/agent/job/{jobId}`.
- [x] Реализован `server/agents/agent-router.mjs` и personality-aware auto-routing без явного `!agent`, плюс toggle `!agent routing on|off|status`.
- [x] `LearningLedger` расширен persisted `agentEvents`, а operator audit теперь хранит `agent-*` trail для specialist execution и queue lifecycle.
- [x] `static/admin.html` получила карточку `Агенты` с catalog visibility, queue status, recent jobs, manual invoke и cancel action.
- [x] `beta:test` расширен новым case `autorouting-and-async-jobs` и теперь зелёный `43/43`, а `beta:admin` расширен case `agent-panel` и теперь зелёный `10/10`.
- [x] Репозиторий поднят до `v1.2.0`, добавлены `docs/release-notes-pantheon-1.2.0.md` и `docs/specialist-agents-phase2.md`.
