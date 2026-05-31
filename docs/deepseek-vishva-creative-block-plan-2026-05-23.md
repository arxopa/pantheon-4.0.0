# DeepSeek Plan: Vishva Creative Self-Learning Block

## Purpose

This document records the new approved direction after the temporary chess detour.

`Magnus Carlsen` is deferred for later.
The active next track is now the creation plan for a Pantheon-wide creative block named `Vishva`.

`Vishva` is short for `Vishvakarman`.
In this repository context, it means a self-learning creative architect that:

- learns from the web through the existing NetSurfer and web-scout capabilities;
- inspects the current repository and runtime architecture;
- proposes improvements for other Pantheon subsystems;
- can suggest changes even for high-sensitivity surfaces such as `Shiva`, but only through manual approval and rollback-aware governance.

## Current Reality Check

There is no existing runtime block named `Vishva` in the repository.

What already exists instead are the nearest reusable seams:

- the specialist-agent architecture;
- `PantheonWebScout` for bounded external research;
- `LearningLedger` for persisted events and proposal history;
- `SandboxManager` for isolated execution and validation.

This means `Vishva` should be planned as a greenfield block built on top of these existing seams.

## Governance Naming Layer

The requested governance triangle is best expressed as:

- `Vishva` (`Vishvakarman`) — creative architect and improvement proposer;
- `Tara` — safety and rollback guardian;
- `Ganesha` — calculation, validation, and risk-estimation block.

This planning stage treats `Ganesha` as the correct name for the calculation and evaluation role that checks proposed changes before they can affect the stable baseline.

## Core Design Constraint

`Vishva` must not become an uncontrolled self-modifying agent.

The safe contract is narrower:

1. research and analyze;
2. generate bounded proposals;
3. run low-risk validation in isolation when possible;
4. require manual approval for real repository changes;
5. retain rollback discipline for any approved change;
6. treat `Shiva` and other protected surfaces as high-sensitivity targets.

## Recommended Architecture

### Layer 1. `Vishva` specialist agent MVP

The first implementation seam should be the current specialist-agent architecture.

That allows `Vishva` to start without introducing a brand-new route framework.

Recommended anchor files:

- `server/agents/base-agent.mjs`
- `server/agents/specialist-agent-registry.mjs`
- `server/self_learning/learning-ledger.mjs`
- `server/research/pantheon-web-scout.mjs`
- `server/sandbox/manager.mjs`

### Layer 2. Proposal objects, not direct self-editing

`Vishva` should initially produce proposal records rather than automatically mutating the repo.

Each proposal should contain:

- target subsystem;
- rationale;
- expected benefit;
- risk level;
- whether sandbox validation exists;
- whether the target touches a protected or high-sensitivity surface;
- rollback notes.

### Layer 3. Tara and Ganesha gates

The governance layer should be explicit in the plan even if implementation is incremental.

Recommended split:

- `Tara` gate:
  - policy guard;
  - protected-surface blocklist and approval discipline;
  - rollback requirement before apply;
- `Ganesha` gate:
  - quantitative validation and risk scoring;
  - test requirement checks;
  - proposal fitness summaries.

## Important Route Constraint

The repository currently exposes generic specialist-agent API and command surfaces.

That matters because the first `Vishva` slice should avoid promising new dedicated runtime routes if they would require a protected `server/agent-runtime.mjs` change.

Therefore the honest MVP path is:

- register `Vishva` in the existing specialist-agent registry;
- use existing generic agent catalog and execution surfaces for early operation;
- defer dedicated `Vishva` routes until a safe extension seam is explicitly approved.

## Recommended Execution Order

### Slice 1. Insertion-point and governance plan

Prepare the implementation contract for a greenfield `Vishva` block and lock the governance roles for `Tara` and `Ganesha`.

### Slice 2. `Vishva` specialist MVP

Implement a specialist agent that can:

- inspect repository metadata and selected file surfaces;
- call bounded external research through `PantheonWebScout`;
- generate structured improvement proposals.

No real repo writes should happen in this slice.

### Slice 3. Ledger-backed proposal history

Persist `Vishva` proposal events and proposal review outcomes into `LearningLedger`.

### Slice 4. Sandbox-backed low-risk validation

Allow low-risk proposals to run validation in isolated copies or bounded synthetic checks using `SandboxManager` or equivalent isolated flows.

### Slice 5. Manual approval and rollback discipline

Only after the proposal model is stable, define the manual approval flow and rollback record structure for approved changes.

### Slice 6. High-sensitivity governance

Only after the previous slices are stable, define how `Vishva` may propose changes affecting `Shiva` or other protected surfaces without bypassing the current stable baseline rules.

## Immediate Deliverables

This planning stage should produce:

1. a DeepSeek plan for creating `Vishva` from scratch;
2. a DeepSeek report contract for the first research-and-architecture stage;
3. a Russian Copilot implementation brief for a bounded `Vishva` MVP.

## Outcome Of This Planning Stage

The repository does not yet implement `Vishva`.

It now has a grounded creation plan:

- `Magnus Carlsen` is deferred;
- `Vishva` becomes the active next architecture track;
- the first safe implementation target is a proposal-generating specialist agent built on current runtime seams;
- `Tara` and `Ganesha` are fixed as the intended safety and calculation governance roles.
