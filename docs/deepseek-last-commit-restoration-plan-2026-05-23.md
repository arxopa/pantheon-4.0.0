# DeepSeek Report: Safe Plan To Restore The Latest Commit Without Reintroducing The Self-Learning Bug

## Purpose

This report defines the safe restoration strategy before any code replay begins.
The goal is to recover the newest known project state from the sibling repository `pantheon-3.0.0` while preserving the already repaired self-learning and soak behavior in the current `pantheon-4.0.0` tree.

This is intentionally a planning report, not an implementation report.
No code from `pantheon-3.0.0` should be copied file-for-file into this repository.
The sibling repository is treated only as a source of history, intent, commit ordering, and change scope.

## Verified starting point

The current `pantheon-4.0.0` repository contains the stable post-fix behavior described in the latest local reports:

- `docs/lastchanges.md` records the self-learning latency and soak stabilization as the latest validated change;
- `docs/fullreportfordeepseek.md` confirms the same repair and the green post-fix validation bundle.

The repaired behavior that must be preserved is:

- request-level timeout handling in `server/testing/beta-utils.mjs`;
- bounded soak execution and explicit failed-operation recording in `server/testing/soak-test.mjs`;
- fast bounded scout-based default self-learning flow in `server/agent-runtime.mjs`;
- bounded search-preview support in `server/research/pantheon-web-scout.mjs`.

These four files are the protected bugfix surface:

- `server/agent-runtime.mjs`
- `server/testing/beta-utils.mjs`
- `server/testing/soak-test.mjs`
- `server/research/pantheon-web-scout.mjs`

They must remain semantically equivalent to the current stable state throughout the restoration.

## Verified target reference for analysis

A sibling repository exists at `/Users/ogr/pantheon-3.0.0`.
Its current `HEAD` is:

- `dd6594c` `validation: complete external redis smoke`

That repository is not just one commit ahead of the current `pantheon-4.0.0` branch.
It is a later product line with at least:

- package version `2.0.0` instead of `1.2.0`;
- new runtime and validation surfaces;
- new dependencies such as `openai`, `ioredis`, `hnswlib-node`, and `redis-memory-server`.

Because of that, the restoration cannot be performed as a naive file copy or blind cherry-pick.
It must be handled as a controlled replay of intent.

## High-level conclusion

The correct migration strategy is:

1. treat the current `pantheon-4.0.0` working tree as the canonical bugfix baseline;
2. treat `pantheon-3.0.0@dd6594c` as the target behavior reference;
3. reconstruct the delta in small semantic slices;
4. re-implement or merge each slice into `pantheon-4.0.0` without overwriting the protected bugfix surface;
5. validate after every slice and rerun the full bundle only after the last slice lands.

## Why direct copying is unsafe

Direct copying from `pantheon-3.0.0` would be unsafe for three reasons:

1. The current stable fix lives in files that also changed later, especially `server/agent-runtime.mjs`.
2. The target repository line has newer infrastructure and dependency shifts that do not map one-to-one onto the current local git history.
3. The current repository already contains many uncommitted advanced features, so replacing files wholesale would silently discard validated local repairs and local operator-facing work.

Therefore the sibling repository should be used only to answer these questions:

- what changed;
- in what order it changed;
- which feature slices are required to reach the latest intended behavior;
- which slices overlap the protected bugfix surface.

## Planned restoration procedure

### Step 1. Freeze the stable baseline

Before any restoration work starts:

- create a dedicated safety branch from the current `pantheon-4.0.0` working tree;
- commit the current tree as a local restoration anchor;
- tag or otherwise record this point as the bugfix baseline.

This snapshot is the source of truth for the protected files.

### Step 2. Build a change inventory from `pantheon-3.0.0`

Use `git log`, `git diff --name-only`, and commit summaries from `pantheon-3.0.0` to group the target delta into semantic slices instead of raw file copies.

The minimum expected buckets are:

1. dependency and package changes;
2. data/runtime infrastructure changes;
3. self-learning and research-related overlaps;
4. agent-routing and specialist evolution;
5. admin, docs, and validation updates;
6. new external integrations such as Redis and knowledge-index work.

At this stage the goal is not to port code yet.
The goal is to produce a replay backlog with explicit overlap markers for the protected files.

### Step 3. Lock the protected bugfix surface

During the entire restoration, the following rule must hold:

- changes from `pantheon-3.0.0` may inform edits to the protected files;
- but those files must not be replaced from the sibling repository;
- any overlapping logic must be merged manually around the existing bugfix.

Practical rule:

- if a later feature needs a change inside one of the four protected files, that change must be re-applied by hand into the current stable file, preserving the bounded self-learning and soak behavior already present here.

### Step 4. Replay changes in bounded slices

The replay should not be done in one large patch.
It should proceed in narrow slices, each with a focused check immediately after it.

Recommended order:

1. dependency and build-script alignment that is required for later slices;
2. isolated new modules and new files that do not overlap the bugfix surface;
3. runtime wiring for those modules;
4. overlapping edits in shared orchestration files such as `server/agent-runtime.mjs`;
5. docs and validation updates;
6. final cross-slice cleanup.

This order minimizes the chance of hiding regressions under a large multi-file merge.

### Step 5. Apply overlap handling rules

When a target slice touches one of the protected files, use the following merge policy:

1. start from the current `pantheon-4.0.0` version of the file;
2. inspect the semantic intent of the later `pantheon-3.0.0` change;
3. re-implement only the required later feature inside the current stable file;
4. preserve the bounded scout path, timeout behavior, and soak bounds;
5. rerun the narrowest relevant validation before moving on.

This is a manual semantic merge, not a mechanical one.

### Step 6. Validate after every slice

The first validation after any slice must be narrow and behavior-scoped.
Recommended checks include:

- `npm run check` for build-safe slices;
- focused beta cases for the touched area;
- `npm run beta:soak` whenever the protected self-learning path is touched;
- `npm run beta:scenarios` whenever self-learning, planning, or Atman orchestration is touched.

Do not postpone all validation until the very end.

### Step 7. Run the final bundle only after all slices land

Once all planned slices are replayed, rerun the full validation bundle:

- `npm run check`
- `npm run beta:test`
- `npm run beta:scenarios`
- `npm run beta:admin`
- `npm run beta:load`
- `npm run beta:chaos`
- `npm run beta:soak`
- `npm run verify:quality`
- `npm run coverage:runtime`

The restored state should only be treated as complete after this full bundle is green.

## Concrete overlap risk already confirmed

The sibling repository differs from the current repository in several core files that are likely to participate in the restoration:

- `server/agent-runtime.mjs`
- `server/agents/agent-router.mjs`
- `server/dialog/atman-personality-manager.mjs`
- DeepSeek-facing documentation files such as `docs/lastchanges.md`, `docs/fordeepseek.md`, and `docs/fullreportfordeepseek.md`

This confirms that the final restoration will include real merge work in orchestration and reporting layers, not only additive new files.

## Explicit non-goals

This restoration plan intentionally forbids the following shortcuts:

- copying finished files from `pantheon-3.0.0` into `pantheon-4.0.0`;
- replacing `server/agent-runtime.mjs` wholesale;
- trusting raw file timestamps or worktree state more than validated behavior;
- skipping intermediate validation and hoping the final bundle will reveal everything.

## Recommended next execution artifact

After this report is accepted, the next artifact should be a Copilot execution brief with:

- the protected-file rule;
- the target reference `pantheon-3.0.0@dd6594c`;
- the requirement to use the sibling repository only for history and semantic diffing;
- a bounded replay order;
- mandatory focused validation after each slice.

## Final recommendation to DeepSeek

The restoration should proceed as a controlled semantic replay from `pantheon-3.0.0@dd6594c` onto the current stable `pantheon-4.0.0` bugfix baseline.
The current repaired self-learning and soak behavior must be treated as a locked regression target and must survive every replay step unchanged in semantics.
