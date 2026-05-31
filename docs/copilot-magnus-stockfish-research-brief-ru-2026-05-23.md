# Следующий промпт для Copilot: Magnus Carlsen, Stockfish и нейросетевой шахматный трек

Ниже находится русский промпт для следующего research-first шага.
Он должен выступить как bounded instruction package для этапа, который пользователь описал как работу «креативного Вишвы».

```text
Контекст:
- Мы работаем в /Users/ogr/pantheon-4.0.0.
- Текущая стабильная база сохранена: self-learning/soak bugfix остаётся защищённым baseline.
- Redis restoration intentionally halted и не является активным execution path.
- Следующий approved direction: новый шахматный specialist track.

Твоя задача сейчас не в том, чтобы сразу писать большой код или обещать нейросеть уровня Stockfish.
Твоя задача — выполнить bounded research-and-architecture stage и подготовить проверяемый отчёт.

Сделай следующее:

1. Проверь текущую specialist-agent архитектуру в репозитории и определи, как в неё естественно встраивается новый шахматный специалист `Magnus Carlsen`.
   Изучи только ближайшие поверхности:
   - `server/agents/base-agent.mjs`
   - `server/agents/specialist-agent-registry.mjs`
   - текущие specialist docs в `docs/specialist-agents-phase1.md` и `docs/specialist-agents-phase2.md`

2. Собери bounded research package по Stockfish и соседним сильным движкам:
   - актуальная линия Stockfish;
   - роль alpha-beta search, NNUE и search heuristics;
   - сравнение с `Leela Chess Zero`, `Komodo` и ещё как минимум одним релевантным подходом.

3. Сформулируй первую реалистичную спецификацию специалиста `Magnus Carlsen`:
   - назначение;
   - стиль;
   - initial methods;
   - как он отвечает до появления собственной сильной chess model.

4. Подготовь честный roadmap для Pantheon-native chess model:
   - какие есть candidate architectures;
   - как представлять позицию и историю ходов;
   - supervised vs self-play vs hybrid training path;
   - какая evaluation harness понадобится;
   - почему цель «сводить к ничьей со Stockfish» является long-horizon research goal, а не immediate deliverable.

5. Не редактируй код на этом шаге, если это не требуется для самого отчёта.
   На этом этапе приоритет — research report и implementation recommendation, а не code patch.

6. В конце выдай единый отчёт на русском языке в Markdown со следующей структурой:
   - проверенный insertion point для `Magnus Carlsen`;
   - аналитика по Stockfish и конкурентным движкам;
   - проект специалиста `Magnus Carlsen`;
   - staged roadmap для chess model;
   - один рекомендованный первый implementation slice для репозитория.

Стоп-условие:
если данные исследования не позволяют честно обещать короткий путь к engine-level strength, зафиксируй это прямо в отчёте и не притворяйся, что задача является тривиальной.
```
