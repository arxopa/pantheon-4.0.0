# Copilot Execution Brief: Restore The Latest Target State Without Reintroducing The Self-Learning Bug

## Objective

Restore the newest known target state described by the sibling repository `/Users/ogr/pantheon-3.0.0` while preserving the already repaired self-learning and soak behavior in the current `/Users/ogr/pantheon-4.0.0` workspace.

Do not copy finished files from the sibling repository.
Use that repository only for git history inspection, semantic diffing, and intent reconstruction.

## Protected bugfix surface

Treat the current versions of these files in `pantheon-4.0.0` as canonical and protected:

- `server/agent-runtime.mjs`
- `server/testing/beta-utils.mjs`
- `server/testing/soak-test.mjs`
- `server/research/pantheon-web-scout.mjs`

These files implement the stable repair for the self-learning latency and soak regression.
Their current behavior must survive the restoration unchanged in semantics.

## Verified analysis target

Use the sibling repository only as a reference:

- target repository: `/Users/ogr/pantheon-3.0.0`
- analysis target ref: `dd6594c`
- baseline tag inside sibling repo for the bounded delta: `5a8b585` (`v2.0.0`)

The bounded target delta already identified in that repo is:

- `docs/external-redis-validation-guide.md`
- `docs/fullreportfordeepseek.md`
- `docs/lastchanges.md`
- `docs/short-deepseek-report.md`
- `server/retrieval/retrieval-redis-cache.mjs`
- `server/testing/knowledge-redis-multi-instance-smoke.mjs`

The bounded commit order is:

1. `dfec4e0` docs status roll;
2. `9904354` docs request external Redis validation;
3. `0c0e7a3` docs add external Redis validation guide;
4. `dd6594c` runtime plus smoke completion.

## Hard rules

1. Never overwrite the protected bugfix surface with file contents from `pantheon-3.0.0`.
2. Never do a repo-wide copy from the sibling repository.
3. Never use `git reset --hard`.
4. Never assume the sibling repo can be cherry-picked directly onto the current tree.
5. Any overlap with the protected files must be merged manually into the current stable files.
6. Do not default to `git cherry-pick` from the sibling repository for the runtime slice; use semantic replay unless a slice is proven to be directly portable.

## Execution steps

### 1. Freeze the current stable baseline

Create a safety branch from the current `pantheon-4.0.0` worktree and commit the current state as a restoration anchor.
This branch is the source of truth for the protected files.

### 2. Build the replay backlog

Inspect the bounded delta in `/Users/ogr/pantheon-3.0.0` from `5a8b585..dd6594c` and group the work into semantic slices:

1. safety anchor in the current repo;
2. docs-only prelude inventory from `dfec4e0`, `9904354`, and `0c0e7a3`;
3. retrieval cache runtime module;
4. dependency gate for `ioredis` and `redis-memory-server`;
5. runtime wiring for knowledge/redis status and sync surfaces;
6. live validation smoke test;
7. DeepSeek-facing report updates.

Verified blocker details:

- `pantheon-4.0.0` does not currently contain `server/retrieval/`;
- `pantheon-4.0.0/package.json` does not currently include `ioredis`;
- `pantheon-4.0.0/package.json` does not currently include `redis-memory-server`;
- `pantheon-3.0.0` smoke validation expects `/api/knowledge/redis-status` and `/api/knowledge/redis-sync`, and those endpoints are not currently present in `pantheon-4.0.0`.

### 3. Reapply additive slices first

Port only the intent of additive, isolated slices first:

- new runtime modules that do not overlap the protected bugfix surface;
- new validation utilities or smoke tests;
- docs that describe the later target state.

When new files are needed, recreate them in `pantheon-4.0.0` by implementation, not by raw copying.
Do not port the smoke test before the required runtime surface exists.

### 4. Handle overlap manually

If any target behavior requires touching:

- `server/agent-runtime.mjs`
- `server/testing/beta-utils.mjs`
- `server/testing/soak-test.mjs`
- `server/research/pantheon-web-scout.mjs`

then follow this policy:

1. start from the current `pantheon-4.0.0` file;
2. inspect the intent of the later sibling-repo change;
3. re-implement only the needed later behavior inside the current stable file;
4. preserve bounded scout mode, request timeouts, and bounded soak execution.

### 5. Validate after every slice

After the first substantive edit in each slice, run the narrowest useful validation immediately.
Use this order:

- targeted test or smoke command for the touched slice;
- `npm run check` if the slice is build-sensitive;
- `npm run beta:soak` whenever the protected self-learning path is touched.

Do not postpone validation until all slices are complete.

### 6. Run the final bundle

Only after all slices land, run the full bundle:

- `npm run check`
- `npm run beta:test`
- `npm run beta:scenarios`
- `npm run beta:admin`
- `npm run beta:load`
- `npm run beta:chaos`
- `npm run beta:soak`
- `npm run verify:quality`
- `npm run coverage:runtime`

## Expected deliverables from Copilot

At the end, report:

1. which slices were replayed;
2. which files were created or edited;
3. whether any protected files changed and why;
4. which focused checks were run after each slice;
5. whether the final bundle passed.

## Stop conditions

Stop and report instead of guessing if:

- the sibling-repo change depends on infrastructure absent from `pantheon-4.0.0` in a way that cannot be introduced safely in one bounded slice;
- the bounded Redis slice still lacks the prerequisite runtime surface for status and sync and that wiring would require a broad uncontrolled rewrite;
- a later target behavior would require replacing the protected bugfix logic instead of merging around it;
- the focused validation for a slice fails and the failure indicates that the target behavior conflicts with the repaired self-learning baseline.
