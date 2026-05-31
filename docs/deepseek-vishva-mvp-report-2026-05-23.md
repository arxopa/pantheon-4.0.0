# DeepSeek Report: Vishva MVP Insertion Point, Proposal Contract, And Governance

## Purpose

This document is the first bounded `Vishva` MVP report after the creation plan was approved.

Its purpose is not to implement `Vishva` yet.
Its purpose is to verify the real repository insertion point, define the proposal contract, and identify the narrowest safe first implementation slice.

## 1. Repository insertion point

### Result

`Vishva` should start as a greenfield specialist agent.

This conclusion is supported by the repository's already-implemented specialist-agent architecture:

- `server/agents/base-agent.mjs` already provides a uniform execution contract, cache key handling, and catalog metadata;
- `server/agents/specialist-agent-registry.mjs` already provides agent registration, catalog exposure, async support, and shared dependency injection;
- the repository already exposes generic specialist-agent surfaces through:
  - `GET /api/agent/catalog`
  - `POST /api/agent/{agentName}/{method}`
  - `!agent list`
  - `!agent <agentName> <method> <jsonParams>`
- `LearningLedger` already persists `agentEvents`;
- `PantheonWebScout` already provides bounded external research;
- `SandboxManager` already provides isolated execution primitives.

### Practical conclusion

The first `Vishva` slice can avoid new dedicated runtime routes.

That is the key architectural win for the MVP.
It means `Vishva` can begin through the existing generic specialist-agent surfaces without immediately requiring a protected `server/agent-runtime.mjs` change.

## 2. Vishva responsibilities in the MVP

### What `Vishva` does in the first slice

The MVP should allow `Vishva` to:

- inspect selected repository surfaces and summarize architectural observations;
- request bounded external research through `PantheonWebScout`;
- generate structured improvement proposals for Pantheon subsystems;
- classify proposal risk and protected-surface sensitivity;
- write proposal-related events into `LearningLedger`.

### What `Vishva` does not do yet

The MVP should not:

- apply repository changes automatically;
- bypass manual approval;
- mutate protected surfaces directly;
- promise a new dedicated route family if that would require protected runtime edits;
- act as an uncontrolled self-modifying loop.

## 3. Governance split

### `Vishva`

`Vishva` is the creative architect.

Its role is to:

- research;
- inspect;
- synthesize;
- propose.

It is not the final authority on applying change.

### `Tara`

`Tara` is the safety and rollback guardian.

Its role is to:

- identify whether a proposal touches protected or high-sensitivity surfaces;
- require manual approval before any real apply flow;
- enforce rollback notes and baseline-preservation discipline;
- reject proposals that imply uncontrolled self-editing.

### `Ganesha`

`Ganesha` is the calculation and validation block.

Its role is to:

- score proposal risk and expected benefit;
- define or run the narrowest available validation checks;
- determine whether a proposal can be sandbox-tested automatically or must remain manual-review-only;
- contribute quantitative evidence before approval.

## 4. Proposal model

The MVP proposal object should be explicit and reviewable.

Recommended fields:

- `id`
- `createdAt`
- `agent`: `vishva`
- `targetSubsystem`
- `targetFiles`
- `summary`
- `rationale`
- `expectedBenefit`
- `riskLevel`: `low | medium | high | critical`
- `protectedSurface`: `boolean`
- `validationStatus`: `not-run | sandbox-pass | sandbox-fail | manual-review-required`
- `taraDecision`: `pending | blocked | review | approved-for-manual-apply`
- `ganeshaAssessment`
- `rollbackNotes`
- `researchSources`
- `candidateDiffSummary`

This is intentionally broader than a plain text suggestion.
It turns each `Vishva` output into a structured review object that later slices can persist, score, and, if approved, apply carefully.

## 5. Validation strategy

### Low-risk proposals

Low-risk proposals may later be eligible for bounded sandbox-backed validation.

Typical low-risk examples:

- documentation improvements;
- additive specialist docs updates;
- non-protected low-blast-radius helper refinements.

For such proposals, `Ganesha` may require:

- a narrow synthetic check;
- or a bounded repository validation such as `npm run check` if the slice is small enough.

### High-risk or protected-surface proposals

High-risk proposals, especially anything touching `Shiva` or other protected surfaces, must remain manual-review-first.

For these proposals:

- `Tara` should immediately mark the proposal as protected-surface-sensitive;
- `Ganesha` should provide a risk and validation recommendation;
- no auto-apply or autonomous mutation should occur.

### Persistence

The repository already has the correct persistence seam for early `Vishva` history:

- `LearningLedger` `agentEvents`.

That means the first MVP does not need a new persistence subsystem just to record proposals.

## 6. Recommended first implementation slice

The first bounded implementation slice should be:

### `Vishva` specialist agent MVP without auto-apply

Implement a new specialist agent `vishva` that can expose a small initial method set such as:

- `inspectSurface`
- `researchPattern`
- `proposeImprovements`

The slice should:

- register `vishva` in the current specialist-agent registry;
- use existing generic catalog and agent execution surfaces;
- inject `PantheonWebScout`, `LearningLedger`, and optionally `SandboxManager` through the existing registry dependency path;
- produce structured proposal objects;
- record proposal events in `LearningLedger`.

The slice should explicitly avoid:

- dedicated `Vishva` routes;
- autonomous repository mutation;
- protected runtime edits;
- rollback/apply mechanics in the same first step.

## 7. Final assessment

The MVP thesis is confirmed.

`Vishva` can begin safely as a specialist agent built on existing generic surfaces.
That is the narrowest and most defensible first step in the current repository.

The next correct move after this report is therefore not a broad autonomous creative block.
It is a small `vishva` specialist-agent implementation slice with structured proposal output and ledger-backed event recording.
