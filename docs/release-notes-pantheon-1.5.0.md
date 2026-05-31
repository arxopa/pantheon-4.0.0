# Pantheon 1.5.0 Release Notes

Pantheon 1.5.0 is the release-ready package that consolidates the full E-H implementation cycle and the final quality-governance closure into one documented public milestone.

## What Is New

### Multi-model inference (E)

- added the bounded `MultiModelRouter` for `chess`, `code`, `dialogue`, `research`, and `default` task classes;
- operator rituals now include `model-status`, `model-switch`, `pull-model`, and `compare-chess-models` through the existing self-learn seam;
- Magnus and specialist routing now resolve task-aware model metadata instead of relying on one static Ollama selection.

### Vishva Phase 2 (F)

- Vishva now exposes bounded analysis and orchestration primitives including `analyseAllSpecialists`, `analyseRuntime`, `analyseInfrastructure`, `safeApply`, `rollback`, `system-scheduler`, and `proposal-prioritizer`;
- the bounded repair slice also stabilized `safeApply -> rollback -> inspectSurface` through the real runtime path;
- runtime regression coverage now keeps the Vishva specialist surface green through the generic agent contract.

### External Magnus training handoff (G)

- added the Colab/Kaggle notebook `docs/chess-model-training.ipynb` for external GPU training handoff;
- added `server/agents/magnus/model-importer.mjs` for GGUF import into the Magnus/Ollama flow;
- added the `auto-upgrade-chess-model` path for bounded automatic model promotion;
- documented the full operator workflow in `docs/chess-neural-network-guide.md`.

### Public API (H)

- added `server/public-api-server.mjs` as the standalone public API entry point outside the protected runtime files;
- public consumers can authenticate with API keys, are subject to bounded rate limits, and can inspect the public OpenAPI surface;
- Swagger UI is available in `static/api-docs.html` and the lightweight public client is available in `static/app.html`;
- deployment and usage guidance is documented in `docs/public-api-guide.md`.

### Quality standards: 12/12

- the repository now closes the final three governance gaps with a strict no-emit typecheck command, repository-wide import-order enforcement, and a conventional `npm test` entrypoint;
- CI now runs explicit steps for `typecheck`, `lint:imports`, and `npm test`;
- release governance is now complete at `12/12`.

## Validation Snapshot

- `beta:test`: `54/54`;
- runtime coverage baseline: lines `73.88%`, statements `73.88%`, functions `89.75%`, branches `59.7%`;
- `npm audit --audit-level=high`: `0` vulnerabilities.

## Magnus Metrics

The release metrics snapshot for Magnus is stored in `docs/magnus-metrics-1.5.0.json`.

## Release Outcome

Pantheon 1.5.0 is release-ready on the current tree after the full validation cycle: multi-model routing, Vishva Phase 2, Magnus external-training infrastructure, the public API layer, and the final quality-governance closure are now documented as one coherent milestone.
