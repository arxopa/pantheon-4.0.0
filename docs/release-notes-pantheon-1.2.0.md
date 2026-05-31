# Pantheon 1.2.0 Release Notes

Pantheon 1.2.0 extends the validated 1.1.0 baseline with Specialist Agents Phase 2 plus the next hardening slice: FEM sandbox isolation, planner-backed routing, two new specialist modules, and broader validation coverage for this layer.

## Highlights

- `mathanalysis` now exposes worker-backed async methods `solveODE`, `feaSolve`, and `forecastTimeSeries` through a dedicated in-memory `agent-queue` contract, while `feaSolve` itself executes in a dedicated FEM sandbox process managed by `server/sandbox/manager.mjs`.
- specialist jobs now support `POST /api/agent/{agent}/{method}?async=true`, `GET /api/agent/job/{jobId}`, `DELETE /api/agent/job/{jobId}`, and command equivalents `!agent ... --async`, `!agent status`, `!agent cancel`.
- personalities can now auto-route to specialist agents without explicit `!agent` commands through `server/agents/agent-router.mjs`, with both heuristic rules and a planner layer that can be toggled through `!agent routing planner on|off|status`.
- the specialist registry now includes `ethics-validator` and `scheduler-optimizer` in addition to the Phase 2 agent set.
- `static/admin.html` now includes an `Агенты` card with catalog visibility, queue monitoring, recent jobs, and manual task invocation, while the sandbox card now exposes FEM worker visibility alongside browser/video workers.
- ledger-backed `agentEvents` plus `agent-*` operator audit entries now provide persistent visibility into specialist-agent execution.
- `beta:load` now adds `BETA_LOAD_MODE=agent-burst` for parallel queue-driven FEM jobs, and runtime coverage now executes this mode as part of `npm run coverage:runtime`.
- Monte Carlo self-learning now uses a bounded scout-oriented fast path for the default beta flow, so short validation runs no longer depend on full browser-heavy research for each learning rollout.
- `beta:soak` now records failed operations explicitly and keeps the short soak wall-clock bounded through request-level timeouts instead of silently stretching past its configured window.

## Validation

Validated for 1.2.0 with:

- `npm run verify:quality`
- `npm run beta:test`
- `npm run beta:admin`
- `npm run beta:scenarios`
- `npm run beta:load`
- `npm run beta:chaos`
- `npm run beta:soak`
- `npm run coverage:runtime`

Current Phase 2 specialist-agent regressions:

- `beta:test` passed `43/43`
- `beta:admin` passed `10/10`
- `beta:scenarios` passed `10/10`
- `beta:load` stayed healthy with `40` requests and `p95 108 ms`
- `beta:chaos` passed `5/5`
- `beta:soak` passed with `5` cycles, `20` operations, `failedOperations: 0`, and `maxOperationDurationMs: 2657`
- `verify:quality` and `coverage:runtime` both pass on the post-fix baseline

## Release Notes

- this release keeps the 1.1.0 social/sandbox/governance/runtime-coverage baseline intact and layers specialist-agent orchestration plus the first planner/sandbox hardening step on top of it;
- large FEM workloads now run in isolated child execution with dedicated crash/restart observability instead of staying inside the main runtime process;
- auto-routing remains observable and reversible, but now combines deterministic heuristics with an optional planner layer and clarification fallback rather than staying heuristic-only.
