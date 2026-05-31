# Last Changes

## Latest Repository-Level Actions

### 1. Self-learning latency and soak stability were repaired on the 1.2.0 line

- added request-level timeout support to `server/testing/beta-utils.mjs`, so beta harness HTTP calls can fail fast instead of hanging indefinitely;
- updated `server/testing/soak-test.mjs` so soak records failed operations explicitly and no longer lets one long `self-learn` request stretch a short soak far past its intended wall-clock window;
- narrowed Monte Carlo self-learning in `server/agent-runtime.mjs` to a fast bounded web-scout path for the default learning flow, and stopped routing that path through navigation plus NetSurfer on every rollout;
- extended `server/research/pantheon-web-scout.mjs` with a bounded search-preview mode, so self-learning still uses external evidence but no longer depends on full remote page fetches for the default beta path.

### 2. The full post-fix beta bundle was rerun and is green

- `npm run check` passed after formatting and build validation;
- `npm run beta:test` passed `43/43` with fresh average case duration `409.16 ms`;
- `npm run beta:scenarios` passed `10/10` with average case duration `485 ms`, eliminating the earlier runaway self-learning timings from the scenario report;
- `npm run beta:admin` passed `10/10`, `npm run beta:load` stayed healthy at `40` requests with `p95 108 ms`, and `npm run beta:chaos` passed `5/5`;
- `npm run beta:soak` is green again on the default configuration with `5` cycles, `20` operations, `failedOperations: 0`, `maxOperationDurationMs: 2657`, and `unhealthySnapshots: 0`;
- `npm run beta:report` regenerated the consolidated outputs at `server/testing/data/beta-reports/beta-report-index.json` and `server/testing/data/beta-reports/beta-report.html`;
- `npm audit fix --package-lock-only` cleared the current audit blocker in the lockfile, after which `verify:quality` and `coverage:runtime` were rerun on the same post-fix baseline.

### 3. DeepSeek-facing beta guidance was synchronized with the repaired runtime behavior

- `docs/beta-testing.md` now reflects that the short soak is expected to stay bounded, and that self-learning inside the beta harness uses a fast scout-oriented path instead of a full browser-heavy research cycle;
- the current DeepSeek-facing report set now matches the fresh validated baseline rather than the older pre-fix soak behavior.

### 4. Next implementation step after the stabilization slice

- the next priority after this repair is planner depth and operator polish for the specialist-agent layer, while preserving the now-bounded self-learning and soak behavior as a regression target.
