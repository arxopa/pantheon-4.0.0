# DeepSeek Slice Backlog: Latest-State Replay From `pantheon-3.0.0`

## Purpose

This document turns the bounded target delta into a real execution backlog.
It is the next step after the initial restoration plan and the first file-level change inventory.

The target source remains the sibling repository `/Users/ogr/pantheon-3.0.0`.
The bounded range remains:

- baseline tag: `5a8b585` (`v2.0.0`)
- target ref: `dd6594c`

The current repository remains the stable bugfix baseline:

- workspace: `/Users/ogr/pantheon-4.0.0`

## Protected bugfix surface

The following files remain locked regression targets and must not be overwritten from the sibling repository:

- `server/agent-runtime.mjs`
- `server/testing/beta-utils.mjs`
- `server/testing/soak-test.mjs`
- `server/research/pantheon-web-scout.mjs`

## Verified commit sequence in the bounded target range

The target range is now resolved into real commits:

1. `dfec4e0` `docs: roll post-release maintenance status`
2. `9904354` `docs: request external redis validation`
3. `0c0e7a3` `docs: add external redis validation guide`
4. `dd6594c` `validation: complete external redis smoke`

This matters because the range is not one large feature dump.
It is a small four-step sequence with three documentation commits followed by one runtime-plus-validation commit.

## Verified file impact by commit

### `dfec4e0` docs-only status roll

Touched files:

- `docs/fullreportfordeepseek.md`
- `docs/lastchanges.md`
- `docs/short-deepseek-report.md`

### `9904354` docs-only external Redis request

Touched files:

- `docs/fullreportfordeepseek.md`
- `docs/lastchanges.md`
- `docs/short-deepseek-report.md`

### `0c0e7a3` external Redis validation guide

Touched files:

- `docs/external-redis-validation-guide.md`
- `docs/fullreportfordeepseek.md`
- `docs/lastchanges.md`
- `docs/short-deepseek-report.md`

### `dd6594c` runtime and smoke completion

Touched files:

- `server/retrieval/retrieval-redis-cache.mjs`
- `server/testing/knowledge-redis-multi-instance-smoke.mjs`
- `docs/fullreportfordeepseek.md`
- `docs/lastchanges.md`
- `docs/short-deepseek-report.md`

## Newly verified feasibility facts

The runtime slice is narrower than a full repo replay, but it is not drop-in.

Verified gaps in `pantheon-4.0.0`:

- `server/retrieval/` does not currently exist;
- `package.json` does not currently include `ioredis`;
- `package.json` does not currently include `redis-memory-server`;
- the smoke test in `pantheon-3.0.0` expects `/api/knowledge/redis-status` and `/api/knowledge/redis-sync`, and those endpoints are not currently present in `pantheon-4.0.0`.

Verified non-gap:

- there is still no direct filename overlap between the bounded target slice and the four protected bugfix files.

## Consequence for the restoration strategy

The earlier high-level plan remains correct, but one implementation detail is now clearer:

- direct `git cherry-pick` from the sibling repository should not be the default path for the runtime slice;
- the docs-only commits can be replayed semantically at the end;
- the runtime commit `dd6594c` must be decomposed into prerequisites before any smoke replay is attempted.

## Execution backlog

### Slice 0. Safety anchor

Goal:

- freeze the current `pantheon-4.0.0` state as the restoration baseline before any replay begins.

Actions:

- create a safety branch;
- record the current stable state as the bugfix anchor;
- keep the protected file versions available for later semantic comparison.

Validation:

- `git status --short` must be understood before proceeding;
- no destructive cleanup is allowed.

### Slice 1. Docs-only prelude inventory

Source commits:

- `dfec4e0`
- `9904354`
- `0c0e7a3`

Goal:

- do not port these docs yet;
- extract the target wording and operator expectations so later runtime work has a documented acceptance target.

Why deferred:

- these docs describe Redis validation that the current repository cannot truthfully claim until the runtime slice is proven.

Validation:

- no executable validation required yet;
- output is a tracked checklist of intended docs changes.

### Slice 2. Runtime prerequisite assessment

Primary target:

- `server/retrieval/retrieval-redis-cache.mjs`

Goal:

- determine whether the Redis retrieval cache can exist as an isolated module in `pantheon-4.0.0` before any runtime wiring is attempted.

Questions to resolve:

- what existing knowledge-index or retrieval surface in `pantheon-4.0.0` would own this cache;
- whether the cache can be added without touching the protected bugfix files;
- whether the module can remain dormant unless `REDIS_URL` is configured.

Validation:

- narrow type or syntax validation after the module exists;
- no smoke test yet.

### Slice 3. Dependency gate

Goal:

- decide whether `ioredis` and `redis-memory-server` can be introduced safely into `pantheon-4.0.0`.

Known need:

- `server/retrieval/retrieval-redis-cache.mjs` dynamically imports `ioredis`;
- `server/testing/knowledge-redis-multi-instance-smoke.mjs` imports `redis-memory-server`.

Rule:

- add only the minimum dependencies required for the bounded Redis slice;
- do not widen the dependency set to unrelated `pantheon-3.0.0` package changes.

Validation:

- `npm run check`
- if package changes land, rerun the narrowest relevant runtime validation before proceeding.

### Slice 4. Runtime wiring prerequisite

Goal:

- identify or create the smallest viable runtime surface that would make a Redis artifact status and sync flow testable.

Verified blocker:

- `pantheon-4.0.0` does not currently expose `/api/knowledge/redis-status` or `/api/knowledge/redis-sync`.

Implication:

- the smoke script from `dd6594c` cannot be replayed honestly until this runtime surface exists.

Rule:

- if this wiring would require broad edits inside protected files or unrelated orchestration surfaces, stop and reassess instead of forcing the replay.

Validation:

- focused endpoint or health checks only for the new knowledge/redis surface.

### Slice 5. External Redis smoke implementation

Primary target:

- `server/testing/knowledge-redis-multi-instance-smoke.mjs`

Goal:

- add the smoke test only after the runtime surface exists and can publish plus hydrate Redis-backed artifacts.

Rule:

- keep the smoke isolated from the self-learning bugfix path;
- do not let this new smoke broaden beta defaults or change the protected soak behavior.

Validation:

- run the smoke directly;
- then run `npm run check`;
- if any shared runtime surfaces were touched, run the narrowest relevant beta coverage.

### Slice 6. DeepSeek report sync

Source commits:

- `dfec4e0`
- `9904354`
- `0c0e7a3`
- `dd6594c`

Goal:

- update DeepSeek-facing reports only after the runtime and smoke slices are either implemented or explicitly deferred with reasons.

Rule:

- docs must describe the real restored state in `pantheon-4.0.0`, not merely repeat wording from `pantheon-3.0.0`.

Validation:

- `prettier --check` on touched markdown files.

## Recommended first executable step

The first real implementation step should not be a cherry-pick.
It should be a narrow exploration and implementation slice around the runtime prerequisite:

1. confirm where Redis-backed knowledge artifacts would live in `pantheon-4.0.0`;
2. add the isolated cache module only if it can remain optional;
3. stop before smoke replay if knowledge/redis runtime endpoints would require a broad uncontrolled rewrite.

## Stop conditions

Stop and report instead of forcing the replay if any of the following becomes true:

- the Redis slice requires deep bootstrap changes outside a bounded retrieval or knowledge surface;
- the new runtime wiring unexpectedly requires edits to the protected self-learning bugfix files;
- the smoke test depends on runtime semantics that do not exist in `pantheon-4.0.0` and cannot be introduced incrementally.

## Final recommendation

The latest-state replay should now be treated as a seven-slice backlog, not a one-shot restoration.
The bounded target delta is real and small, but the runtime part still has prerequisite gaps that must be closed before any honest validation replay can occur.
