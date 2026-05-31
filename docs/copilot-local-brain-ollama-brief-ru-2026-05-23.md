# Следующий промпт для Copilot: локальный Ollama-мозг для Pantheon на MacBook Air M1

Ниже находится скорректированный русский промпт для следующего bounded шага.
Он не предполагает, что Ollama-интеграцию нужно изобретать с нуля: в репозитории уже есть частичный локальный Ollama path, и задача состоит в том, чтобы превратить его в рабочий baseline для машины M1 с 8 ГБ памяти без затрагивания защищённых файлов.

```text
Контекст:
- Мы работаем в /Users/ogr/pantheon-4.0.0.
- Машина: MacBook Air M1, 8 ГБ unified memory.
- Цель: внедрить практический локальный inference brain для Pantheon через Ollama.
- Основная модель: qwen2.5:3b.
- Fallback-модель: qwen2.5:1.5b.
- Режим: inference-first, не training-first.

Защищённые файлы, которые нельзя менять без отдельного явного одобрения:
- server/agent-runtime.mjs
- server/testing/beta-utils.mjs
- server/testing/soak-test.mjs
- server/research/pantheon-web-scout.mjs

Важно:
- не придумывай новый runtime surface, если нужный seam уже существует;
- не начинай с broad route surgery;
- не обещай интеграцию specialist-agent server path, если она потребует правки server/agent-runtime.mjs;
- действуй через существующие точки расширения и делай минимальные правки;
- после первого substantive edit сразу запускай focused validation.

Уже подтверждённые реальные seams в репозитории:
- server/dialog/atman.mjs уже содержит локальный Ollama dialogue path:
  - ATMAN_OLLAMA_URL
  - ATMAN_OLLAMA_MODEL
  - getModelType()
  - generateWithOllama()
  - fallback на stub при недоступности Ollama
- server/multimodal/multimodal-queue.mjs уже использует Ollama для moderation-related flows;
- src/lib/agentClient.ts и src/lib/localAgentRuntime.ts уже содержат local/server bridge, но local runtime там пока симулированный;
- src/data/agentModel.ts и src/agentProviders.ts уже являются реестром provider-like integration metadata.

Твоя задача: не строить новый мозг с нуля, а последовательно operationalize существующий локальный Ollama path и только затем, если это безопасно, довести его до UI/provider-level visibility.

Сделай следующее.

1. Сначала проверь, не решается ли задача уже конфигурацией без правок кода.
   Исследуй только ближайшие точки:
   - server/dialog/atman.mjs
   - server/multimodal/multimodal-queue.mjs
   - server/self_learning/preflight.mjs
   - src/lib/agentClient.ts
   - src/lib/localAgentRuntime.ts
   - src/data/agentModel.ts
   - src/agentProviders.ts
   - src/types/agent.ts

2. Подтверди или опровергни первый локальный тезис:
   для базового локального мозга Pantheon уже достаточно существующего Atman Ollama path в server/dialog/atman.mjs, а не новой server-side route surface.

3. Установка и машинная проверка Ollama.
   Выполни по порядку:
   - проверь наличие Ollama: ollama list;
   - если Ollama отсутствует, установи через Homebrew;
   - подними Ollama daemon, если он не запущен;
   - загрузи qwen2.5:3b и qwen2.5:1.5b;
   - проверь обе модели прямыми вызовами через ollama run или HTTP API;
   - зафиксируй фактическое поведение по времени ответа и по памяти/стабильности настолько, насколько это видно из локального запуска.

4. Если конфигурации уже достаточно, начни именно с неё, а не с рефакторинга.
   Сначала попробуй поднять локальный brain через существующие переменные окружения:
   - ATMAN_OLLAMA_URL
   - ATMAN_OLLAMA_MODEL=qwen2.5:3b
   При необходимости добавь только минимальный недостающий configuration/documentation layer в НЕзащищённых файлах.

5. Если конфигурационного пути недостаточно, сделай минимальный bounded code slice в НЕзащищённых файлах.
   Приоритетный порядок такой:
   - сначала server/dialog/atman.mjs;
   - затем server/self_learning/preflight.mjs;
   - затем docs/*;
   - только потом, если это реально нужно, src/data/agentModel.ts, src/agentProviders.ts, src/lib/localAgentRuntime.ts, src/types/agent.ts.

6. Разрешённые улучшения для первого bounded slice:
   - добавить явную поддержку fallback-модели через отдельную переменную окружения, например ATMAN_OLLAMA_FALLBACK_MODEL;
   - добавить более явный trace/report о том, что был использован primary model или fallback model;
   - улучшить error handling и timeout behavior для локального Ollama path;
   - добавить preflight/smoke validation для Ollama readiness;
   - задокументировать локальный запуск и переключение на Ollama.

7. Неразрешённые или отложенные действия для этого шага:
   - не менять server/agent-runtime.mjs;
   - не добавлять новые protected routes;
   - не пытаться сразу переводить весь specialist-agent runtime на Ollama, если это требует protected runtime wiring;
   - не раздувать задачу до общего provider rewrite всего приложения.

8. Отдельно проверь, нужен ли вообще UI/provider-level slice прямо сейчас.
   Если серверный Atman path уже даёт работающий локальный brain, то UI/provider registration через:
   - src/data/agentModel.ts
   - src/agentProviders.ts
   - src/lib/localAgentRuntime.ts
   должен рассматриваться только как второй шаг.
   Делай его только если он реально нужен для пользовательского сценария и не тянет за собой лишнюю архитектурную перестройку.

9. Focused validation после первого substantive edit:
   - сначала узкая проверка Ollama readiness или узкий runtime smoke;
   - затем npm run check;
   - затем только те runtime проверки, которые относятся к затронутому срезу;
   - npm run beta:test, если менялся реальный dialogue/runtime behavior;
   - npm run beta:soak только если есть пересечение с путём self-learning/soak.

10. Обязательно проверь, что защищённые файлы не были затронуты:
   git diff -- server/agent-runtime.mjs server/testing/beta-utils.mjs server/testing/soak-test.mjs server/research/pantheon-web-scout.mjs

11. Документация.
   Добавь или обнови один repo-native документ с практической инструкцией:
   - как установить Ollama локально;
   - какие env vars нужны;
   - как включить qwen2.5:3b;
   - как включить fallback qwen2.5:1.5b;
   - какие ограничения у M1 8 GB;
   - какие проверки показывают, что Pantheon реально пошёл через Ollama.

12. Финальный отчёт должен содержать:
   - подтвердился ли тезис, что базовый local brain уже почти готов через server/dialog/atman.mjs;
   - какие файлы реально пришлось изменить;
   - удалось ли обойтись без protected files;
   - какие команды запускались;
   - что прошло из validation;
   - что осталось как второй этап;
   - есть ли безопасный путь позже вывести Ollama на specialist-agent/UI provider layer без правки protected runtime.

Стоп-условие:
если следующий необходимый шаг требует правки server/agent-runtime.mjs или другой защищённой поверхности, остановись, не продолжай, и зафиксируй это как архитектурный blocker второго этапа.
```
