# Multi-Model Router

`server/integrations/multi-model-router.mjs` adds bounded task-aware Ollama model routing without touching the protected runtime files.

## Purpose

The router keeps one small persistent mapping between task classes and preferred Ollama models:

- `chess`
- `code`
- `dialogue`
- `research`
- `default`

Each mapping keeps a `primary` model and a `fallback` model. The chess and code mappings also keep a `futureModel` slot for later upgrades.

## Default Mapping

The current bounded defaults are:

- `chess`: `qwen2.5:3b` with fallback `qwen2.5:1.5b`
- `code`: `qwen2.5:3b` with fallback `qwen2.5:1.5b`
- `dialogue`: `qwen2.5:3b` with fallback `qwen2.5:1.5b`
- `research`: `qwen2.5:3b` with fallback `qwen2.5:1.5b`
- `default`: `qwen2.5:3b` with fallback `qwen2.5:1.5b`

The router persists overrides in `server/integrations/data/multi-model-router.json`.

## How It Resolves A Model

`resolveModel(taskType, preferredModel?)` uses the following bounded order:

1. explicit `preferredModel` when it is available in Ollama;
2. the configured `primary` model for the task type;
3. the configured `fallback` model for the task type;
4. the `default` mapping.

Availability is checked through Ollama `GET /api/tags`.

## Current Integration Points

The router is now used by:

- `Atman` dialogue generation for `dialogue` tasks;
- `magnus` specialist inference for `chess` tasks;
- `webresearcher` for `research` task selection metadata;
- `codereviewer` for `code` task selection metadata.

Each integrated path now exposes `modelUsed` and `modelRouterSource` in its bounded result payload.

## Self-Learn Rituals

The existing `/api/atman/self-learn` seam now supports:

- `model-status`
- `model-switch <taskType> <model>`
- `pull-model <model>`
- `compare-chess-models`

These rituals store their latest result in personality state and persist ledger-backed Atman events.

## Constraints

- no new runtime route was added for this slice;
- protected files are not part of the implementation path;
- the router only manages model selection and model-pull orchestration, not local heavy training.
