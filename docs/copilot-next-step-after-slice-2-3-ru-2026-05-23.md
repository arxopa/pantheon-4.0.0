# Следующий промпт для Copilot после Slice 2 и Slice 3

Ниже находится скорректированный русский промпт для следующего шага
восстановления.
Он основан не на предположении, а на реальном результате Slice 2 и Slice 3.

```text
Контекст:
- Мы работаем в /Users/ogr/pantheon-4.0.0.
- Slice 2 и Slice 3 уже выполнены.
- Dependency gate пройден: в текущем репозитории уже добавлены `ioredis` и
   `redis-memory-server`, `npm run check` проходит,
   `npm audit --audit-level=high` чистый.
- При этом Slice 2 показал реальный blocker: в текущем репозитории нет
   безопасной точки встраивания Redis knowledge routes вне защищённого
   `server/agent-runtime.mjs`.
- В target-линии `/Users/ogr/pantheon-3.0.0@dd6594c` endpoints
   `/api/knowledge/redis-status` и `/api/knowledge/redis-sync` регистрируются
   напрямую в `server/agent-runtime.mjs`.
- В текущем `pantheon-4.0.0` также отсутствуют методы
   `rebuildKnowledgeIndex()`, `getKnowledgeStatus()`,
   `getKnowledgeRedisStatus()` и `syncKnowledgeRedisArtifacts()` в
   `server/dialog/atman.mjs`.

Защищённая bugfix-поверхность, которую нельзя ломать:
- server/agent-runtime.mjs
- server/testing/beta-utils.mjs
- server/testing/soak-test.mjs
- server/research/pantheon-web-scout.mjs

Важно:
- не копируй готовые файлы из /Users/ogr/pantheon-3.0.0;
- не делай blind cherry-pick;
- не трогай защищённые bugfix-файлы до тех пор, пока не будет показан
   минимальный и обоснованный change set.

Твоя задача сейчас не в том, чтобы сразу портировать Redis slice.
Твоя задача — подготовить и, если он локально безопасен, реализовать
минимальный guarded design для knowledge/Redis runtime surface.

Сделай следующее:

1. Изучи target-реализацию только на уровне смысла для этих точек:
   - `server/retrieval/retrieval-redis-cache.mjs`
   - knowledge-related методы в `server/dialog/atman.mjs`
   - маршруты `/api/knowledge/redis-status` и `/api/knowledge/redis-sync` в `server/agent-runtime.mjs`

2. Сформулируй минимальный change set для `pantheon-4.0.0`, который нужен, чтобы:
   - добавить retrieval cache как опциональный модуль;
   - добавить knowledge/redis методы в `server/dialog/atman.mjs`;
   - определить, требуется ли действительно ограниченное изменение `server/agent-runtime.mjs` для двух knowledge endpoints.

3. Если без изменения `server/agent-runtime.mjs` задача нерешаема, не скрывай
   это.
   Явно покажи, что protected-file exception нужна именно для knowledge routes,
   а не для self-learning bugfix logic.

4. Если ограниченное изменение `server/agent-runtime.mjs` действительно
   необходимо, предложи минимальный guarded patch plan:
   - какие именно строки/ветки нужно добавить;
   - почему это не затрагивает bugfix-путь self-learning/soak;
   - какой focused validation должен сразу опровергнуть регрессию.

5. Если найдёшь способ реализовать нужную knowledge/redis surface без правки `server/agent-runtime.mjs`, покажи его и реализуй только этот минимальный путь.

6. После первого substantive edit немедленно выполни focused validation:
   - `npm run check`
   - затем только тот самый узкий runtime/knowledge check, который относится к сделанному изменению
    - `npm run beta:soak` только если был затронут путь, который может
       пересечься с защищённым bugfix behavior

7. В конце отчитайся:
   - нужен ли exception для `server/agent-runtime.mjs`;
   - какие файлы реально пришлось бы менять;
   - какие проверки прошли;
   - можно ли переходить к реальному переносу Redis smoke slice.

Стоп-условие:
если минимальный guarded design всё равно требует затронуть bugfix-логику
self-learning/soak или ломает текущую стабильную архитектуру, остановись и не
продолжай перенос.
```
