# Pantheon 1.5.0

Pantheon 1.5.0 is the release-ready milestone that consolidates the full E-H implementation cycle and the final quality-governance closure into one public package.

## Highlights

- Multi-model inference now runs through the bounded `MultiModelRouter` for `chess`, `code`, `dialogue`, `research`, and `default` task classes.
- `Vishva Phase 2` now includes bounded runtime and infrastructure analysis, proposal prioritization, scheduling, and the stabilized `safeApply -> rollback -> inspectSurface` flow.
- Magnus now has the external training handoff package: Colab/Kaggle notebook, GGUF import path, and bounded `auto-upgrade-chess-model` support.
- Pantheon now exposes a standalone public API layer with API-key auth, rate limiting, Swagger UI, and a lightweight public web client.
- The repository now closes the stricter governance checklist at `12/12`, including strict no-emit typecheck, repository-wide import-order linting, and a standard `npm test` entrypoint.

## Validation

- `verify:quality`: passed
- `typecheck`: passed
- `lint:imports`: passed
- `npm test`: passed
- `beta:test`: `54/54`
- `beta:admin`: `10/10`
- `beta:scenarios`: `10/10`
- `beta:load`: healthy, `40` requests, `p95 122 ms`
- `beta:soak`: passed, `failedOperations: 0`
- `coverage:runtime`: passed
- `npm audit --audit-level=high`: `0` vulnerabilities

## Release Assets

- Release notes: `docs/release-notes-pantheon-1.5.0.md`
- Magnus metrics: `docs/magnus-metrics-1.5.0.json`
- Beta report HTML: `server/testing/data/beta-reports/beta-report.html`

Pantheon 1.5.0 is ready for publication once the release commit is finalized and the `v1.5.0` tag is placed on that committed state.
