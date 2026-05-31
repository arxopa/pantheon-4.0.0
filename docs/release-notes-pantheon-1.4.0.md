# Pantheon 1.4.0 Release Notes

Pantheon 1.4.0 extends the 1.3.0 bounded gameplay baseline with the next Magnus training slice plus two new specialist agents. The release keeps all work inside the existing runtime and self-learn seams: autonomous Magnus improvement, Magnus dataset/export packaging, and topic-driven `webresearcher` and `codereviewer` rituals all land without protected-surface route changes.

## Highlights

- `server/agents/magnus/auto-trainer.mjs` adds an autonomous training loop that coordinates curriculum runs, evaluation, progress reporting, and bounded Vishva proposal analysis through `start-auto-train`, `stop-auto-train`, and `auto-train-status` rituals.
- `server/agents/magnus/data-pipeline.mjs` adds bounded raw, curated, dataset, and cloud-export generation for Magnus training artifacts, with outputs rooted under `data/raw/magnus-pgn`, `data/curated/magnus`, `data/datasets/magnus`, and `data/exports/magnus`.
- `server/dialog/atman-personality-manager.mjs` and `server/dialog/personality-factory.mjs` now persist Magnus training-cycle state, dataset/export metadata, and generic specialist ritual outputs through the existing Atman personality and ledger-backed event paths.
- the specialist catalog now includes `webresearcher` and `codereviewer`, while `server/agents/vishva/vishva-agent.mjs` can analyze and target them in bounded proposal flows.
- generic specialist self-learn rituals now support topic-embedded payloads: `web-research <query-or-url>` and `code-review <code-snippet>`.

## Validation Gate

Pantheon 1.4.0 is validated on the release tree with:

- `npm run verify:quality`
- `npm run beta:test`
- `npm run beta:admin`
- `npm run beta:scenarios`
- `npm run beta:load`
- `npm run beta:soak`
- `npm run coverage:runtime`
- `npm audit --audit-level=high`

Final observed results on the 1.4.0 tree:

- `npm run verify:quality` passed end-to-end, including `check`, dependency-boundary validation, `npm audit --audit-level=high`, and `quality:test` with `7/7` checks green.
- `npm run beta:test` passed `52/52` with healthy runtime metrics and `0` critical failures.
- `npm run beta:admin` passed `10/10`.
- `npm run beta:scenarios` passed `10/10`.
- `npm run beta:load` stayed healthy at `40` requests with `p95 121 ms` and `max 122 ms`.
- `npm run beta:soak` passed with `5` cycles, `20` operations, `failedOperations: 0`, and `maxOperationDurationMs: 2817`.
- `npm run coverage:runtime` completed successfully with statements `73.88%`, branches `59.7%`, functions `89.75%`, and lines `73.88%`.
- the explicit standalone `npm audit --audit-level=high` run also reported `0` vulnerabilities.

Protected-surface audit note:

- the required diff check found existing worktree modifications in `server/agent-runtime.mjs`, `server/testing/beta-utils.mjs`, `server/testing/soak-test.mjs`, and `server/research/pantheon-web-scout.mjs`; this 1.4.0 work did not modify those files, but the worktree is not clean on the protected surface set.

## Release Notes

- this release keeps the 1.3.0 Magnus replay and multi-game baseline intact while adding the first bounded autonomous-improvement and dataset-export path for the chess specialist;
- the new specialist agents intentionally stay deterministic and bounded so they can be validated through the existing catalog, ledger, and self-learn surfaces;
- the release does not add new protected runtime routes and instead hardens the current self-learn contract to carry topic-embedded specialist payloads end-to-end.
