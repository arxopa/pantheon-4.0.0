# Следующий промпт для Copilot: Vishva creative block MVP

Ниже находится русский промпт для следующего bounded шага по созданию `Vishva`.
Он заменяет активный chess-first path, который сейчас отложен.

```text
Контекст:
- Мы работаем в /Users/ogr/pantheon-4.0.0.
- `Magnus Carlsen` пока отложен.
- Активный следующий трек: создание `Vishva` (`Vishvakarman`) как креативного самообучающегося блока Pantheon.
- `Vishva` должен исследовать, предлагать улучшения и помогать модифицировать другие части Pantheon.
- Но он не должен становиться неконтролируемым self-modifying runtime.

Роли в governance-модели:
- `Vishva` — креативный архитектор и генератор improvement proposals.
- `Tara` — safety и rollback guardian.
- `Ganesha` — calculation, validation и risk-estimation block.

Важно:
- не обещай сразу автономную модификацию всего репозитория;
- не обещай новую route-surface, если для неё нужно трогать защищённый `server/agent-runtime.mjs` без отдельного одобрения;
- опирайся на реальные существующие seams: specialist agents, `PantheonWebScout`, `LearningLedger`, `SandboxManager`.

Твоя задача сейчас — не реализовать полный автономный блок, а подготовить и, если это безопасно, начать минимальный MVP для `Vishva`.

Сделай следующее:

1. Проверь, как `Vishva` может быть встроен в текущую specialist-agent архитектуру.
   Изучи только ближайшие точки:
   - `server/agents/base-agent.mjs`
   - `server/agents/specialist-agent-registry.mjs`
   - `server/self_learning/learning-ledger.mjs`
   - `server/research/pantheon-web-scout.mjs`
   - `server/sandbox/manager.mjs`

2. Подтверди или опровергни первый локальный тезис:
   MVP `Vishva` можно начать как specialist agent без новых dedicated runtime routes, используя уже существующие generic agent surfaces.

3. Если тезис подтверждается, подготовь минимальный implementation plan для `Vishva` как specialist agent, который умеет:
   - анализировать выбранные repo surfaces;
   - запрашивать bounded external research через `PantheonWebScout`;
   - генерировать structured improvement proposals;
   - писать proposal events в `LearningLedger` или совместимую persist surface.

4. Определи proposal contract:
   - target subsystem;
   - rationale;
   - expected benefit;
   - risk level;
   - validation status;
   - rollback notes;
   - protected-surface marker.

5. Отдельно зафиксируй governance split:
   - что делает `Vishva`;
   - что проверяет `Tara`;
   - что рассчитывает и валидирует `Ganesha`.

6. Не делай на этом шаге broad self-editing logic.
   Если выяснится, что dedicated routes или auto-apply flow потребуют protected runtime changes, зафиксируй это как later slice, а не как часть текущего MVP.

7. В конце выдай единый отчёт на русском языке в Markdown со следующей структурой:
   - существует ли уже `Vishva` block или он создаётся с нуля;
   - подтверждённый insertion point для MVP;
   - proposal contract;
   - governance model (`Vishva`, `Tara`, `Ganesha`);
   - один рекомендованный первый implementation slice.

Стоп-условие:
если минимальный MVP потребует сразу тронуть защищённые файлы или реализовать неконтролируемое самоизменение, остановись и зафиксируй это как архитектурный риск.
```
