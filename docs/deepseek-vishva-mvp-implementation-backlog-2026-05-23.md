# DeepSeek Backlog: Vishva MVP Implementation Slices

## Purpose

This document turns the first `Vishva` MVP report into a narrow implementation backlog.

It is intentionally smaller than a full autonomous creative-block rollout.
Its job is to define the safest first code slices that can be executed in the current repository.

## Baseline

The backlog assumes the following is already true:

- `Vishva` does not exist yet and will be created as a greenfield specialist agent;
- the first seam is the existing specialist-agent architecture;
- the first MVP must avoid protected runtime-route changes;
- `Vishva` should generate structured proposals and persist proposal events, not auto-apply changes.

## Slice 1. Specialist-agent registration

### Goal

Create the smallest viable `vishva` specialist agent and register it in the current specialist-agent system.

### Expected surfaces

- `server/agents/specialist-agent-registry.mjs`
- one new agent implementation file under `server/agents/`

### Required behavior

- `vishva` appears in the existing agent catalog;
- `vishva` exposes a minimal initial method set;
- `vishva` uses existing generic agent execution surfaces.

### Suggested initial methods

- `inspectSurface`
- `researchPattern`
- `proposeImprovements`

### Focused validation

- verify `vishva` appears in catalog metadata;
- verify one method can be called through the existing generic agent execution path;
- run `npm run check` after the slice.

## Slice 2. Structured proposal contract

### Goal

Make `vishva` return explicit structured proposal objects rather than plain-text suggestions.

### Required fields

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

### Focused validation

- verify the returned object shape from `proposeImprovements`;
- verify risk and protected-surface fields are always present;
- rerun `npm run check`.

## Slice 3. PantheonWebScout-backed research

### Goal

Allow `vishva` to gather bounded external research through the existing `PantheonWebScout` integration.

### Required behavior

- `researchPattern` can call a bounded web-scout operation;
- results are normalized into structured research sources;
- no broad crawling or uncontrolled fetch loop is introduced.

### Focused validation

- verify `researchPattern` returns structured external findings;
- ensure failure paths degrade cleanly when web research is unavailable;
- rerun `npm run check`.

## Slice 4. Repository-surface inspection

### Goal

Allow `vishva` to inspect bounded repository surfaces and produce architectural observations.

### Required behavior

- `inspectSurface` accepts bounded targets or a safe default inspection scope;
- it reports observations without mutating files;
- it can feed structured inputs into `proposeImprovements`.

### Focused validation

- verify `inspectSurface` returns deterministic structured observations for a known target;
- verify that no file writes occur in this slice;
- rerun `npm run check`.

## Slice 5. LearningLedger proposal events

### Goal

Persist `Vishva` proposal events using the existing `LearningLedger` `agentEvents` seam.

### Required behavior

- proposal generation emits a normalized event record;
- event records are queryable through existing ledger-backed visibility paths;
- no new persistence subsystem is introduced yet.

### Focused validation

- verify proposal events are written in the expected ledger shape;
- verify the event record references the generated proposal id;
- rerun `npm run check`.

## Slice 6. Bounded beta coverage

### Goal

Add the smallest regression coverage proving that `vishva` exists and returns structured proposals.

### Required behavior

- catalog exposure is covered;
- at least one `vishva` method is exercised through the existing runtime or command path;
- structured proposal output is asserted.

### Focused validation

- rerun the touched beta slice if available;
- otherwise rerun `npm run beta:test` after implementation stabilizes;
- keep the first coverage target narrow.

## Explicit Non-Goals For The First MVP

The following are intentionally out of scope for the first implementation backlog:

- dedicated `Vishva` runtime routes;
- auto-apply logic;
- rollback execution mechanics;
- automatic sandbox execution for all proposals;
- proposal-driven mutation of protected surfaces;
- broad autonomous self-modification.

## Recommended Execution Order

The implementation backlog should be executed in this order:

1. specialist-agent registration;
2. structured proposal contract;
3. web-scout-backed research;
4. repository-surface inspection;
5. ledger-backed proposal events;
6. bounded beta coverage.

## Outcome

This backlog converts the `Vishva` report stage into a concrete first coding sequence.

The next correct implementation step is Slice 1: create and register the `vishva` specialist agent through the existing generic specialist-agent architecture.
