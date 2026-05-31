# Pantheon 1.3.0 Release Notes

Pantheon 1.3.0 turns the completed 1.2.0 specialist-agent baseline into the next bounded gameplay release: Magnus Phase 6 real-play replay support, additive `game-solver` generalization beyond chess, and a synchronized release package for the current validated repository state.

## Highlights

- `magnus` now supports `lichess-game` and `analyze-last-game` through the existing `/api/atman/self-learn` seam, without introducing new runtime routes.
- `server/agents/magnus/lichess-bridge.mjs` adds a bounded Lichess integration layer with offline fixtures for regression coverage and optional token-backed live game access when `LICHESS_API_TOKEN` is present.
- recorded Magnus move sequences can now be reviewed move-by-move through the expanded `server/agents/magnus/stockfish-bridge.mjs`, which reuses a UCI session to compute post-move FEN state and engine alignment summaries.
- `game-solver` now expands beyond chess with bounded Sudoku, Go, and Shogi training loops plus a new `game-progress` ritual that compares cross-domain progress and asks Vishva for targeted proposals.
- `server/dialog/atman-personality-manager.mjs` and `server/dialog/personality-factory.mjs` now persist domain progress, replay memory, Lichess summaries, and cross-domain Vishva analysis through the existing Atman and ledger-backed event flows.
- the repository version, overview docs, and DeepSeek-facing transfer documents were synchronized for the 1.3.0 milestone.

## Magnus Evaluation Snapshot

A dedicated release report is available in `docs/magnus-evaluation-report-1.3.0.md`.

Current measured baseline on the local Ollama-backed Magnus evaluation harness:

- dataset version: `phase-5-2026-05-29`
- total evaluated positions: `50`
- exact-match accuracy against the bounded dataset: `0%`
- exact-match alignment with Stockfish on the same bounded set: `0%`

This is an honest baseline rather than a masked result: the training, replay, and evaluation machinery is working, but the current local model still requires further optimization before it can claim useful move-selection strength on the full bounded dataset.

## Validation Gate

Pantheon 1.3.0 was validated with the existing repository release gate:

- `npm run verify:quality`
- `npm run beta:test`
- `npm run beta:admin`
- `npm run beta:scenarios`
- `npm run beta:load`
- `npm run coverage:runtime`

Final observed results on the release tree:

- `verify:quality` passed with `7/7` toolchain checks and `0` audit vulnerabilities after pruning extraneous packages from `node_modules`
- `beta:test` passed `48/48`
- `beta:admin` passed `10/10`
- `beta:scenarios` passed `10/10`
- `beta:load` stayed healthy at `40` requests with `p95 127 ms`
- `coverage:runtime` completed successfully with statements `73.72%`, branches `59.56%`, functions `89.7%`, lines `73.72%`
- local Magnus Phase 6 smoke recorded `82.35%` engine alignment on `lichess-game fixture:opera-miniature`
- the same smoke produced `3` bounded recommendations through `analyze-last-game`

## Release Notes

- this release keeps the 1.2.0 specialist-agent, planner, and sandbox baseline intact while extending the bounded gameplay track in a way that stays observable and reversible;
- real-play support is intentionally fixture-first and token-optional, so the repository remains fully testable offline;
- multi-game expansion is additive and template-aware: the existing self-learn seam remains the only operator-visible execution path;
- the new Magnus evaluation report shows that the architecture is instrumented correctly, but also that raw chess strength is still a follow-up problem rather than a completed claim.
