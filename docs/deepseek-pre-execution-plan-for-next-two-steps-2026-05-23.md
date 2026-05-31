# DeepSeek Pre-Execution Plan For The Next Two Restoration Steps

## Purpose

This document records the plan that must be fixed in DeepSeek-facing reports before the next two restoration steps are executed.

Those next two steps are:

1. execute Slice 2 and Slice 3 of the bounded replay backlog, meaning the retrieval-cache insertion-point assessment and the dependency gate;
2. prepare the final operator-ready Russian Copilot prompt for the actual restoration run, but only after the outcome of the prerequisite assessment is known.

This is a planning artifact only.
No runtime replay has started yet.

## Current baseline

The current stable baseline remains `/Users/ogr/pantheon-4.0.0` with the repaired self-learning and soak behavior.

The protected bugfix surface remains:

- `server/agent-runtime.mjs`
- `server/testing/beta-utils.mjs`
- `server/testing/soak-test.mjs`
- `server/research/pantheon-web-scout.mjs`

The current target reference for restoration analysis remains `/Users/ogr/pantheon-3.0.0` at `dd6594c`.

## Why the next two steps must be separated

The bounded Redis-oriented target slice is not directly replayable yet.
It still has unresolved prerequisites:

- `server/retrieval/` does not currently exist in `pantheon-4.0.0`;
- `package.json` does not currently include `ioredis`;
- `package.json` does not currently include `redis-memory-server`;
- `/api/knowledge/redis-status` and `/api/knowledge/redis-sync` are not currently exposed in `pantheon-4.0.0`.

Because of that, the final Copilot restoration prompt should not be frozen as if the replay path were already known.
It must be based on the real result of the prerequisite assessment.

## Planned Step 1: Slice 2 and Slice 3 execution

### Scope

This step will assess whether the Redis retrieval slice can be introduced incrementally without disturbing the repaired self-learning path.

It covers:

- the insertion point for `server/retrieval/retrieval-redis-cache.mjs` inside `pantheon-4.0.0`;
- whether the module can remain optional and dormant when Redis is not configured;
- whether `ioredis` and `redis-memory-server` can be introduced as the minimum dependency set for the bounded Redis slice.

### Required outputs

- a clear decision on whether the retrieval module is locally integrable;
- a clear decision on whether the dependency gate is safe;
- a list of missing runtime surfaces, if any remain after the assessment;
- a refined stop/go decision for the later smoke replay.

### Validation plan

- use narrow syntax, build, and dependency checks first;
- do not run the Redis smoke before prerequisite runtime surfaces exist;
- if a protected file would need to change, stop and report before editing it.

## Planned Step 2: Final Russian Copilot prompt package

### Scope

This step will produce the operator-ready Russian prompt for Copilot Chat that tells Copilot how to continue the restoration safely.

### Dependency on Step 1

This prompt must be written after Step 1 because the prompt has to reflect one of two real outcomes:

1. the Redis prerequisite slice is safely integrable, so Copilot may continue with bounded runtime wiring and smoke preparation;
2. the Redis prerequisite slice is not safely integrable in one bounded slice, so Copilot must stop, preserve the bugfix baseline, and report the blocker instead of forcing the replay.

### Required prompt qualities

- it must be specific to the actual result of the prerequisite assessment;
- it must preserve the protected bugfix surface;
- it must forbid repo-wide copying from `pantheon-3.0.0`;
- it must define the next executable slice and the exact validation to run afterward.

## Execution order

The correct order is strict:

1. finish DeepSeek-facing plan reporting;
2. execute Slice 2 and Slice 3 assessment work;
3. summarize the real outcome;
4. only then issue the final Russian Copilot prompt for the next restoration action.

## Final recommendation to DeepSeek

Before any further restoration work is attempted, the repository should treat the next move as a two-stage decision flow rather than a single implementation burst.
The prerequisite assessment comes first.
The final Copilot prompt comes second and must depend on the assessment result.
