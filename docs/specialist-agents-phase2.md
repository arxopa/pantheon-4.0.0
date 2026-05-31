# Specialist Agents Phase 2

## Purpose

Этот документ фиксирует второй реализованный слой specialist agents:

- как тяжёлые math methods вынесены в async worker path;
- как личности теперь автоматически вызывают specialist agents без `!agent`;
- как operator surface и audit были добавлены в admin plane.

## Implemented Now

- добавлен `server/agents/agent-queue.mjs` как отдельная очередь задач specialist agents;
- добавлен `server/agents/mathanalysis-worker.mjs` с async worker methods `solveODE`, `feaSolve`, `forecastTimeSeries`;
- `BaseAgent` теперь поддерживает `asyncMethods`, `executeAsync()`, queue-backed jobs и async metadata в catalog;
- `SpecialistAgentRegistry` теперь управляет queue status, job history, job lookup и cancellation;
- runtime получил новые endpoints:
  - `GET /api/agent/job/{jobId}`
  - `DELETE /api/agent/job/{jobId}`
  - `GET /api/admin/agents/catalog`
  - `GET /api/admin/agent/queue/status`
  - `GET /api/admin/agent/jobs`
  - `DELETE /api/admin/agent/job/{jobId}`;
- command surface расширен на:
  - `!agent <agent> <method> <json> --async`
  - `!agent status <jobId>`
  - `!agent cancel <jobId>`
  - `!agent routing on|off|status`;
- добавлен `server/agents/agent-router.mjs` для personality-aware specialist auto-routing;
- `server/dialog/atman-personality-manager.mjs` теперь нормализует `agentRouting` rules и умеет persist toggle enabled/disabled per personality;
- `server/dialog/atman.mjs` теперь получает specialist routing hint в prompt;
- `static/admin.html` получила карточку `Агенты` с catalog, queue, recent jobs и manual invoke;
- `LearningLedger` теперь хранит `agentEvents` alongside existing runtime event streams.

## How It Was Implemented

### 1. Async math workers

Phase 2 не стал просто добавлять флаг `async` поверх старых sync methods.
Вместо этого heavy methods были вынесены в отдельный worker module `mathanalysis-worker.mjs`, а runtime execution переведён в explicit `AgentQueue`.

Практический effect:

- sync HTTP replies больше не обязаны ждать тяжёлый numerical path;
- job имеет `jobId`, status lifecycle и result retrieval;
- один и тот же contract доступен через API, command path и admin UI.

### 2. Personality auto-routing

`AgentAutoRouter` работает как pre-pass перед обычным `activeAtman.generateResponse()`.

Он:

- читает `personality.agentRouting`;
- применяет deterministic keyword heuristics;
- вызывает подходящий specialist agent;
- встраивает structured routing summary в Atman prompt;
- добавляет user-visible note, чтобы operator и пользователь видели, что specialist module действительно был вызван.

В Phase 2 это реализовано для первых personality classes:

- `architect` -> `mathanalysis.feaSolve`;
- `game-solver` / `Игрок` -> `mathanalysis.forecastTimeSeries`;
- `writer` / `Писатель` -> `lingvoanalysis.paraphrase`.

### 3. Operator surface and audit

Operator visibility добавлена на двух уровнях:

- bounded runtime queue/job view через admin endpoints;
- persisted `agentEvents` в learning ledger плюс `agent-*` operator audit log entries.

Это даёт сразу три independent surfaces:

- live queue status;
- recent job list;
- persisted audit/history trail.

## Validation

- `npm run beta:test` passed `43/43` with the new case `autorouting-and-async-jobs`;
- `npm run beta:admin` passed `10/10` with the new `agent-panel` browser case;
- isolated runtime validation confirmed:
  - auto-routing from `game-solver` to `mathanalysis.forecastTimeSeries`;
  - async `feaSolve` job queueing and completion;
  - admin queue/history endpoints returning live and ledger-backed state.

## Next Step

Phase 3 should focus on deeper execution isolation and richer routing:

- move large FEM workloads into sandboxed child execution instead of in-process async workers;
- extend auto-routing beyond heuristics into planner-backed routing;
- add more domain agents such as `ethics-validator`, `scheduler-optimizer`, and `game-adapter` on top of the current registry/queue contract.
