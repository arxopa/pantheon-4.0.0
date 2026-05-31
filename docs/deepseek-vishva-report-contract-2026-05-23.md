# DeepSeek Report Contract: Vishva MVP Planning And Validation Stage

## Purpose

This document defines what the next `Vishva`-focused report must contain before implementation begins.

The goal is to keep the requested creative self-learning block bounded, reviewable, and technically honest.

## Required Report Sections

### 1. Repository insertion point

The report must identify the real runtime seam for `Vishva`.

It must state explicitly:

- whether `Vishva` starts as a specialist agent;
- which existing files and abstractions own that seam;
- whether the first slice can avoid protected runtime-route edits.

### 2. Vishva responsibilities

The report must define what `Vishva` does in the MVP and what it does not do yet.

At minimum it should separate:

- repository analysis;
- web-driven research;
- proposal generation;
- sandbox-backed validation;
- direct repository mutation.

### 3. Governance split

The report must define the intended responsibilities of:

- `Vishva`;
- `Tara`;
- `Ganesha`.

It must explain how manual approval and rollback are enforced for sensitive changes.

### 4. Proposal model

The report must define the structure of a `Vishva` proposal object.

At minimum it should include:

- target;
- rationale;
- benefit;
- risk;
- validation status;
- rollback notes;
- protected-surface flag.

### 5. Validation strategy

The report must specify how low-risk and high-risk proposals are treated differently.

It must also specify:

- what can be sandbox-tested automatically;
- what requires manual review;
- how validation outcomes are stored in `LearningLedger` or adjacent state.

### 6. Narrow first implementation slice

The report must end with one bounded first implementation slice that can be executed safely in the current repository.

That slice must not assume uncontrolled self-editing or automatic changes to protected surfaces.

## Acceptance Criteria

The report is acceptable only if it:

- starts from real existing repository seams;
- treats `Vishva` as a greenfield block rather than pretending it already exists;
- preserves the stable baseline and protected-file discipline;
- gives one implementable first slice instead of a broad autonomous rewrite promise.
