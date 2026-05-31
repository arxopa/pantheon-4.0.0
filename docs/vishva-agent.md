# Vishva Creative Agent

## Purpose

`Vishva` is a self-learning creative block intended to generate bounded improvement proposals for other Pantheon subsystems.

## Current Status

Pantheon 1.4.0 development now extends Vishva beyond the MVP Slice 6 baseline.

The current implementation still keeps the original scaffold, structured proposal contract, bounded web research, repository inspection, proposal-event recording, and beta coverage.
On top of that baseline, Vishva now adds universal registered-agent analysis, runtime and infrastructure analysis, proposal prioritization, weekly scan persistence, roadmap generation, and a stronger bounded safe-apply flow with restore-points and rollback.

It still does not introduce dedicated routes or any protected-surface changes.

## Phase 2: Full Architect

Phase 2 turns Vishva into a bounded system architect for Pantheon.

The new system-level methods are:

- `analyzeAllSpecialists`: runs `analyzeAgent` for every registered specialist and returns a sorted aggregate report.
- `analyzeRuntime`: inspects bounded runtime telemetry through `LearningLedger`, counts recent errors/timeouts, and checks Ollama availability through `MultiModelRouter`.
- `analyzeInfrastructure`: checks Lichess configuration, Stockfish availability, sandbox status when available, and repository-volume free space.
- `generateSystemReport`: aggregates specialist, runtime, and infrastructure analysis and returns prioritized proposals plus weekly/monthly roadmaps.
- `generateRoadmap`: builds a bounded week or month roadmap from prioritized proposals.
- `rollback`: restores a previously applied low-risk proposal through the recorded restore-point.

## Methods

- `analyzeCodebase`: minimal structured analysis method;
- `generateProposals`: returns structured `Vishva` proposal objects with bounded governance and rollback fields.
- `researchPattern`: calls bounded `PantheonWebScout` research in preview mode and normalizes external findings into structured sources.
- `inspectSurface`: performs bounded read-only inspection of selected repository files or directories and returns structured observations.
- `researchBestPractices`: builds an agent-specific best-practice query, uses `researchPattern`, and degrades into a bounded offline evidence record when live findings are unavailable.
- `analyzeAgent`: analyzes one registered specialist agent, reuses `analyzeMagnusProgress` for Magnus, and returns `{ agentName, metrics, issues, recommendations }`.
- `analyzeAllAgents`: runs `analyzeAgent` across the registered specialist catalog and sorts the resulting reports by criticality.
- `analyzeAllSpecialists`: alias layer for the full specialist sweep used by Phase 2 system reporting.
- `analyzeRuntime`: bounded runtime health and Ollama availability analysis.
- `analyzeInfrastructure`: bounded infrastructure analysis for external chess dependencies, sandbox state, and disk headroom.
- `generateSystemReport`: aggregates all Phase 2 analysis slices and prioritizes proposals.
- `generateRoadmap`: groups prioritized proposals into week/month execution buckets.
- `safeApply`: validates a low-risk non-protected proposal, creates a file-backed restore-point, applies the bounded write plan, runs validation, and records rollback/commit state.
- `rollback`: restores files from the recorded restore-point for a previously applied proposal.

`generateProposals` now also records proposal events through the existing `LearningLedger` `agentEvents` seam when a ledger instance is provided.
When called for a concrete agent, it also merges bounded best-practice evidence into the returned proposal sources.

## Proposal Contract

The current `generateProposals` output includes the first structured contract fields required by the MVP backlog:

- `id`
- `createdAt`
- `agent`
- `targetSubsystem`
- `targetFiles`
- `summary`
- `rationale`
- `expectedBenefit`
- `riskLevel`
- `protectedSurface`
- `validationStatus`
- `taraDecision`
- `ganeshaAssessment`
- `rollbackNotes`
- `researchSources`
- `candidateDiffSummary`
- `candidateDiff`
- `autoApplyPlan`

## Bounded Research

`researchPattern` uses the existing `PantheonWebScout` integration in bounded mode:

- `maxFindings` is clamped to a small limit;
- `fetchResultPages` stays disabled for this slice;
- failures degrade into a structured offline result instead of throwing uncontrolled runtime errors.

## Repository Inspection

`inspectSurface` uses bounded read-only repository inspection:

- targets are limited to a small count;
- inspection stays inside the repository boundary;
- directory inspection is limited to immediate entries;
- file inspection returns lightweight metadata and a short preview;
- no file writes occur in this slice.

## Proposal Events

When `LearningLedger` is available, `generateProposals` records a normalized `agentEvents` entry for each generated proposal.

Each recorded event references the generated proposal id and keeps the event queryable through the existing ledger-backed agent-event visibility path.

## Integration

`Vishva` is registered through the existing specialist-agent architecture and is exposed through the current generic catalog and execution surfaces.

Pantheon 1.4.0 also extends that same catalog with two new bounded specialists that Vishva can now analyze, research, and target in proposal flows:

- `webresearcher`: bounded external or explicit-URL research through the existing `PantheonWebScout` seam with normalized `{ summary, query, status, sourceCount, findings, errors }` output.
- `codereviewer`: deterministic lightweight code review with heuristic findings such as dynamic code execution, debug logging, and overlong lines.

The self-learn seam now supports the original Vishva rituals plus the new Phase 2 rituals through the existing personality API when an architect/Vishva operator personality is used:

- `vishva-analyze-all`
- `vishva-scheduled-scan`
- `vishva-system-health`
- `vishva-weekly-report`
- `vishva-roadmap`
- `vishva-apply-low-risk <proposal-id>`
- `vishva-rollback <proposal-id>`

`vishva-analyze-all` stores the aggregated report as an Atman event with kind `vishva-agent-analysis`.
`vishva-scheduled-scan` stores the prioritized report as an Atman event with kind `vishva-scheduled-scan`.
`vishva-system-health` stores the full system report as an Atman event with kind `vishva-system-health`.
`vishva-weekly-report` stores the latest weekly scan as an Atman event with kind `vishva-weekly-scan`.
`vishva-roadmap` stores the generated roadmap as an Atman event with kind `vishva-roadmap`.
`vishva-apply-low-risk` stores its result as an Atman event with kind `vishva-auto-applied` and records both `vishva-restore-point` and `vishva-auto-applied` agent events for Tara-friendly rollback tracing.
`vishva-rollback` stores its result as an Atman event with kind `vishva-rollback`.

The same self-learn seam now supports generic specialist rituals as well:

- `web-research <query-or-url>` runs `webresearcher.researchTopic` and persists the normalized result under `selfLearning.specialistRituals.lastResearch`.
- `code-review <code-snippet>` runs `codereviewer.reviewCode` and persists the normalized result under `selfLearning.specialistRituals.lastCodeReview`.

These specialist rituals intentionally accept topic-embedded payloads so they remain compatible with the current generic self-learn request seam without introducing new protected runtime routes.

## Scheduled Scan And Prioritization

`server/agents/vishva/proposal-prioritizer.mjs` now exposes `ProposalPrioritizer`.

The prioritizer:

- sorts proposals by criticality first (`errors > performance > style`);
- then uses expected benefit as a positive score;
- pushes `protectedSurface=true` proposals to the end with `manualReviewRequired`.

`server/agents/vishva/system-scheduler.mjs` now exposes `SystemScheduler`.

The scheduler:

- runs the Phase 2 system report flow;
- persists the result to `LearningLedger` as `vishva-weekly-scan`;
- stores a top-10 recommendation list for operator review;
- provides the basis for `vishva-weekly-report` and `vishva-roadmap`.

## Safe Apply

The current safe-apply flow is intentionally bounded and stricter than the MVP dry-run gate.

It checks that:

- `riskLevel` is `low`;
- `protectedSurface` is `false`;
- the proposal can be resolved either from the explicit proposal object, a bounded in-memory proposal list, or a ledger-recorded Vishva proposal event;
- every target path stays inside the repository and outside the protected-file set;
- the proposal carries an explicit `autoApplyPlan` with file writes.

Before applying a real write plan, Vishva creates a file-backed restore-point under `data/exports/vishva/restore-points/` and records it as `vishva-restore-point` in the ledger.
In the default full path, `safeApply` then runs `npm run check` and `npm run beta:test`, and only after that attempts a git commit.
If validation fails or the commit fails, Vishva automatically restores the saved files through `rollback` logic.
For bounded tests, `safeApply` also supports explicit skip flags so the lifecycle can be exercised without recursively launching the full repository suite.

`safeApply` is now also used by the Magnus autonomous trainer during `start-auto-train` when Vishva returns low-risk non-protected proposals.

Current Tara/Ganesha interaction model:

- `Tara`: restore-point reference plus post-apply status are written into the auto-apply event so rollback context survives the run;
- `Ganesha`: proposal risk level, protected-surface check, and optional validation command together form the bounded execution gate.

## Beta Coverage

The existing specialist-agent beta regression now verifies that:

- `vishva` appears in the specialist catalog;
- `generateProposals` is callable through the existing runtime agent API;
- the returned proposal object keeps the expected structured fields, including `id`, `riskLevel`, and `protectedSurface`.
- `analyzeAllSpecialists` inspects multiple registered agents, including `magnus` and non-chess specialists;
- `generateSystemReport` aggregates specialist, runtime, and infrastructure analysis into prioritized proposals;
- `generateRoadmap` returns bounded week-level execution phases;
- research-backed proposal generation keeps at least one bounded best-practice evidence source;
- `vishva-scheduled-scan` persists a prioritized top-recommendation list;
- `safeApply` confirms low-risk eligibility in dry-run mode;
- `safeApply` can create a restore-point for a bounded temporary file and `rollback` can remove it again;
- `vishva-system-health`, `vishva-weekly-report`, and `vishva-roadmap` persist their outputs through the existing self-learn seam.
