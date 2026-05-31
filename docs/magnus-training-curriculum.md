# Magnus Training Curriculum

Этот документ фиксирует актуальное состояние chess-personality `magnus` / `Carlos Magnusen`: расширенный curriculum из 11 стадий, ritual execution через existing personality API, replay memory, evaluation harness, Phase 4 progress tracking loop, Phase 5 objective-improvement extensions, Phase 6 bounded real-play hooks, Phase 7-9 deep-learning extensions, Phase 10 autonomous loop и Phase 11 training-data pipeline.

## Purpose

Curriculum нужен для трёх вещей:

- удерживать personality в chess-only домене;
- связать trainable ritual loop с existing Lichess Coach template;
- отделить функциональную проверку personality от проверки силы игры.

## Status

Текущий статус: Phase 11 завершена.

В репозитории теперь есть:

- `server/agents/magnus/training-curriculum.mjs` с учебными позициями и stage metadata;
- Stage 6 `Sacrifices`, Stage 7 `Positional Pressure` и Stage 8 `Advanced Concepts` внутри того же curriculum модуля;
- ritual execution для `daily-tactics`, `endgame-drill` и `game-review` через existing `/api/atman/self-learn` seam;
- ritual execution для `sacrifice-practice`, `pressure-practice`, `advanced-drill`, `evaluation` и `engine-evaluation` через тот же `/api/atman/self-learn` seam;
- ritual execution для `progress-report`, `training-cycle`, `request-vishva-analysis`, `lichess-game` и `analyze-last-game` через тот же `/api/atman/self-learn` seam;
- replay memory в `templateProgress.replayMemory` плюс persisted `magnus-chess-training` events в `LearningLedger` через existing Atman event sink.
- `server/agents/magnus/evaluation-dataset.json` и `server/agents/magnus/evaluation-runner.mjs` для измеримого progress tracking.
- `server/agents/magnus/progress-tracker.mjs` для операторского progress report и анализа слабых категорий.
- `server/agents/magnus/stockfish-bridge.mjs` для локального UCI bridge и objective move comparison.
- `server/agents/magnus/opening-book.mjs` для bounded дебютной книги и practice prompts.
- `server/agents/magnus/endgame-table.mjs` для exact endgame baselines и table-style verdicts.
- `server/agents/magnus/historical-games.mjs` для bounded classic-game study moments.
- `server/agents/magnus/study-session.mjs` для унифицированного move-study parsing поверх Ollama.
- `server/agents/magnus/auto-trainer.mjs` для автономного training -> evaluation -> Vishva cycle.
- `server/agents/magnus/data-pipeline.mjs` для PGN/game ingestion, FEN -> move preprocessing и cloud export packaging.
- `server/agents/vishva/vishva-agent.mjs` для Magnus-specific plateau analysis и proposal generation.

## Phase 2-3 Scope

В текущем срезе curriculum опирается на уже существующие безопасные seams:

- personality template `magnus`;
- specialist agent `magnus` для bounded FEN analysis;
- app-bot template `Lichess Coach`;
- local Ollama dialogue path через `qwen2.5:3b` с fallback `qwen2.5:1.5b`.

Цель текущей фазы не в том, чтобы измерять Elo или engine-strength. Цель в том, чтобы personality:

- присутствовала в `/api/atman/personalities`;
- отвечала через `modelType: ollama`;
- сохраняла разговор в шахматном домене;
- была видна как рекомендованная personality для `Lichess Coach`.
- умела запускать bounded training rituals и копить replay memory;
- умела запускать bounded evaluation passes и сохранять сводку прогресса во времени.
- умела собирать progress report и запускать автоматический цикл `training -> evaluation -> weak-spot analysis`.

## Curriculum Structure

Curriculum хранит упражнения с одинаковой структурой полей:

- `stageId`
- `id`
- `title`
- `fen`
- `correctMove`
- `plan`
- `explanation`
- `difficulty`
- `category`

## Stages

### 1. Board Literacy

- 5 позиций на нотацию и простые ходы.
- 5 позиций на понимание ценности фигур и выгодных разменов.

### 2. Tactics

- 5 задач на вилки.
- 5 задач на связки.
- 5 задач на вскрытые нападения.
- 3 задачи на мат в 1 ход.

### 3. Opening Discipline

- 5 позиций на оценку дебюта.
- Акцент на центре, развитии фигур и безопасности короля.

### 4. Middlegame Planning

- 5 позиций на выбор плана.
- 3 позиции на пешечную структуру.

### 5. Endgame Technique

- 5 пешечных окончаний.
- 3 ладейных окончания.
- 2 позиции на матование одинокого короля.

### 6. Sacrifices

- 5 позиций на позиционные жертвы.
- 5 позиций на тактические жертвы.
- Дополнительные поля упражнений: `followUp`, `sacrificeType`, `sacrificedPiece`.

### 7. Positional Pressure

- 5 позиций на форпосты для коня.
- 5 позиций на давление по открытой линии.
- 3 позиции на пешечное и фигурное давление.
- Дополнительное поле упражнений: `pressureType`.

### 8. Advanced Concepts

- 23 позиции на prophylaxis, imbalances, weak squares, exchange decisions и conversion planning.
- Новый ritual `advanced-drill` выбирает упражнения только из этой стадии.
- Дополнительное поле упражнений: `conceptType`.

### 9. Opening Book

- bounded дебютная книга с 12 canonical lines и зафиксированными FEN/setup positions.
- ritual `opening-practice` выбирает одну линию, проверяет рекомендованное продолжение и пишет replay entry с `eco`, `openingName` и `theoreticalEvaluation`.

### 10. Endgame Tables

- bounded набор exact endgame baselines поверх `endgame-table.mjs`.
- ritual `endgame-perfection` больше не зависит от 10 отдельных Ollama calls и пишет deterministic table-style summary с `totalPositions`, `correct`, `accuracy` и per-position verdicts.

### 11. Classic Games

- bounded набор исторических партий и ключевых моментов для повторяемого study flow.
- ritual `study-classic-game` выбирает один annotated moment и пишет replay entry с полями `gameId`, `title`, `players`, `year` и `annotation`.

## Ritual Loop

Операторски видимые ritual hooks для `magnus`:

- `daily-tactics`
- `endgame-drill`
- `game-review`
- `sacrifice-practice`
- `pressure-practice`
- `advanced-drill`
- `opening-practice`
- `endgame-perfection`
- `study-classic-game`
- `tournament-game`
- `evaluation`
- `engine-evaluation`
- `progress-report`
- `training-cycle`
- `request-vishva-analysis`
- `download-training-data`
- `export-for-cloud`
- `lichess-game`
- `analyze-last-game`

Ожидаемое поведение:

- каждая сессия выбирает один узкий chess objective;
- объяснение остаётся терпеливым и буквальным;
- personality не уходит в посторонние детские интересы, если запрос уже явно шахматный;
- Ollama-ответ и expected move пишутся в replay memory для операторского разбора.
- opening-practice пишет replay entry дебютной книги с ECO code и theoretical continuation.
- endgame-perfection пишет exact table-style summary без heavy model fan-out.
- study-classic-game пишет annotated historical moment.
- tournament-game играет bounded self-play mini-game и пишет engine comparison для white/black tracks.
- evaluation пишет не отдельный training move, а сводный accuracy snapshot с разбивкой по категориям и сложности.
- engine-evaluation пишет тот же evaluation snapshot плюс `engineComparison`, `referenceMove` и `engineBestMove`.
- progress-report пишет в `templateProgress.lastProgressReport` и persisted `magnus-progress-report` event.
- training-cycle выбирает 3 упражнения по самой слабой категории или по явно переданному focus category, затем запускает bounded evaluation и сохраняет сводный cycle report.
- request-vishva-analysis строит plateau-aware Magnus analysis из ledger/replay данных и сохраняет proposal summary.
- download-training-data забирает bounded fixture/manual games, пишет raw PGN/game artifacts, нормализует supervised `fen -> move` examples и переключает active evaluation dataset на свежесобранный pipeline snapshot.
- export-for-cloud упаковывает последний dataset в `fen-uci-supervised-v1` export bundle с manifest для внешнего neural-network training.
- lichess-game подтягивает live/fixture game state через `server/agents/magnus/lichess-bridge.mjs`, сохраняет replay и автоматически делает per-move engine review по всем ходам Magnus.
- analyze-last-game берёт последнюю записанную Lichess game summary и материализует конкретные engine-backed рекомендации.

Текущий вызов без новых route changes:

- `POST /api/atman/self-learn` с `personalityId: "magnus"` и `topic: "daily-tactics"`
- `POST /api/atman/self-learn` с `personalityId: "magnus"` и `topic: "endgame-drill"`
- `POST /api/atman/self-learn` с `personalityId: "magnus"` и `topic: "game-review"`
- `POST /api/atman/self-learn` с `personalityId: "magnus"` и `topic: "sacrifice-practice"`
- `POST /api/atman/self-learn` с `personalityId: "magnus"` и `topic: "pressure-practice"`
- `POST /api/atman/self-learn` с `personalityId: "magnus"` и `topic: "evaluation"`
- `POST /api/atman/self-learn` с `personalityId: "magnus"` и `topic: "evaluation:4"` для bounded local smoke/evaluation sample.
- `POST /api/atman/self-learn` с `personalityId: "magnus"` и `topic: "advanced-drill"`
- `POST /api/atman/self-learn` с `personalityId: "magnus"` и `topic: "opening-practice"`
- `POST /api/atman/self-learn` с `personalityId: "magnus"` и `topic: "endgame-perfection"`
- `POST /api/atman/self-learn` с `personalityId: "magnus"` и `topic: "study-classic-game"`
- `POST /api/atman/self-learn` с `personalityId: "magnus"` и `topic: "tournament-game"`
- `POST /api/atman/self-learn` с `personalityId: "magnus"` и `topic: "engine-evaluation:4"` для bounded engine-comparison sample.
- `POST /api/atman/self-learn` с `personalityId: "magnus"` и `topic: "progress-report"`
- `POST /api/atman/self-learn` с `personalityId: "magnus"` и `topic: "training-cycle:4"` для bounded cycle run.
- `POST /api/atman/self-learn` с `personalityId: "magnus"` и `topic: "training-cycle advanced:4"` для bounded advanced-focused cycle run.
- `POST /api/atman/self-learn` с `personalityId: "magnus"` и `topic: "request-vishva-analysis"`
- `POST /api/atman/self-learn` с `personalityId: "magnus"` и `topic: "download-training-data"`
- `POST /api/atman/self-learn` с `personalityId: "magnus"` и `topic: "export-for-cloud"`
- `POST /api/atman/self-learn` с `personalityId: "magnus"` и `topic: "lichess-game fixture:opera-miniature"` для bounded local replay/import smoke.
- `POST /api/atman/self-learn` с `personalityId: "magnus"` и `topic: "analyze-last-game"`

Тот же seam можно использовать из existing scheduler path, передавая ritual name как task topic/prompt.

## Data Sources

- `lichess.org`
- `chess.com`
- шахматные учебники
- bounded specialist summaries из `magnus.analyzePosition`

## Lichess Coach Integration

В текущей фазе `Lichess Coach` получает только metadata-level integration:

- `recommendedPersonalityIds: ["magnus", "game-solver"]`
- training focus по дебютам, тактике, эндшпилю и разбору партий
- указатель на этот curriculum document

Replay memory в Phase 2 работает в двух слоях:

- последний bounded session history хранится в `templateProgress.replayMemory`;
- operator-visible persistence идёт через `magnus-chess-training` events в `LearningLedger`, доступные через existing `/api/learning/atman-events` seam.

С Phase 3 evaluation harness добавляет ещё два слоя наблюдаемости:

- `templateProgress.evaluationHistory`, `lastEvaluationAt` и `lastEvaluationAccuracy`;
- persisted `magnus-evaluation` events в том же `/api/learning/atman-events` feed.

С Phase 4 добавляются ещё два слоя:

- `templateProgress.lastProgressReport`, `progressReportsRun`, `lastTrainingCycle` и `trainingCyclesRun`;
- persisted `magnus-progress-report` и `magnus-training-cycle` events в том же ledger-backed Atman event feed.

С Phase 5 добавляются ещё два слоя:

- `templateProgress.vishvaAnalysesRun`, `lastVishvaAnalysisAt` и `lastVishvaAnalysis`;
- persisted `magnus-vishva-analysis` events и engine-backed `magnus-evaluation` variants в том же ledger-backed Atman event feed.

С Phase 6 добавляются ещё два слоя:

- `templateProgress.lichessGamesPlayed`, `lastLichessGameAt`, `lastLichessGame`, `lichessAnalysesRun` и `lastLichessGameAnalysis`;
- persisted `magnus-lichess-game` и `magnus-lichess-analysis` events в том же ledger-backed Atman event feed.

С Phase 7-9 добавляются ещё два слоя:

- `templateProgress.openingBookSessions`, `lastOpeningPractice`, `endgamePerfectionRuns`, `lastEndgamePerfection`, `classicStudiesRun`, `lastClassicStudy`, `tournamentGamesRun` и `lastTournamentGame`;
- persisted `magnus-opening-practice`, `magnus-endgame-perfection`, `magnus-classic-study` и `magnus-tournament-game` events в том же ledger-backed Atman event feed.

## Фаза 11: Data Pipeline Для Шахматной Нейросети

Phase 11 добавляет bounded data-preparation loop поверх уже существующих Magnus rituals.

Файлы:

- `server/agents/magnus/data-pipeline.mjs`
- `server/agents/magnus/evaluation-runner.mjs`
- `server/dialog/atman-personality-manager.mjs`

Новые ritual hooks:

- `download-training-data`
- `export-for-cloud`

Что делает `download-training-data`:

- забирает bounded fixture или manual game set;
- сохраняет raw game artifacts в `data/raw/magnus-pgn/...`;
- превращает UCI move sequences в supervised `fen -> move` examples через `stockfish-bridge.mjs`;
- пишет curated/dataset JSONL artifacts в `data/curated/magnus/...` и `data/datasets/magnus/...`;
- генерирует companion evaluation dataset JSON и переключает `templateConfig.evaluationDatasetPath` на свежий dataset version.

Что делает `export-for-cloud`:

- читает последний dataset pipeline snapshot;
- копирует training examples в `data/exports/magnus/...`;
- пишет manifest с форматом `fen-uci-supervised-v1` для внешнего neural-network training.

Новые operator-visible поля:

- `templateProgress.trainingDataDownloads`
- `templateProgress.lastTrainingDataDownload`
- `templateProgress.cloudExportsRun`
- `templateProgress.lastCloudExport`

Persisted events:

- `magnus-training-data-downloaded`
- `magnus-cloud-export`

## Фаза 10: Автономный тренировочный цикл

Phase 10 добавляет bounded autonomous loop поверх уже существующих Magnus rituals.

Файлы:

- `server/agents/magnus/auto-trainer.mjs`
- `server/dialog/atman-personality-manager.mjs`

Новые ritual hooks:

- `start-auto-train`
- `stop-auto-train`
- `auto-train-status`

Логика одного цикла:

- `progress-report` определяет текущее состояние и weakest category;
- `training-cycle <weakest-category>:4` выполняет 3 упражнения и bounded evaluation;
- `engine-evaluation:4` записывает objective Stockfish comparison;
- `request-vishva-analysis` получает bounded proposals по улучшению curriculum;
- low-risk non-protected proposals передаются в `Vishva.safeApply`, а если bounded write plan отсутствует, результат остаётся только в журнале;
- сводка цикла пишется в `magnus-autonomous-cycle` events и в `templateProgress.lastAutonomousCycle`.

Как запускать:

- `POST /api/atman/self-learn` с `topic: "start-auto-train"`, `intervalMinutes`, `maxCycles`.

Как останавливать:

- `POST /api/atman/self-learn` с `topic: "stop-auto-train"`.

Как проверять статус:

- `POST /api/atman/self-learn` с `topic: "auto-train-status"`;
- текущее состояние также сохраняется в `templateProgress.lastAutonomousTrainingStatus`.

## Phase 3: Evaluation Harness

Evaluation harness нужен не для Elo claims, а для повторяемой сравнительной проверки того, движется ли `magnus` вперёд по bounded chess tasks.

Файлы:

- `server/agents/magnus/evaluation-dataset.json`
- `server/agents/magnus/evaluation-runner.mjs`

Структура evaluation dataset:

- `id`
- `category`
- `fen`
- `bestMove`
- `difficulty`

Категории evaluation dataset в текущей фазе:

- `tactics`
- `strategy`
- `sacrifices`
- `pressure`
- `endgame`
- `advanced`

`runEvaluation(personalityId, options)` загружает dataset, прогоняет позиции через Ollama-backed chess prompt и возвращает summary вида:

- `totalPositions`
- `correct`
- `accuracy`
- `byCategory`
- `byDifficulty`
- `timestamp`

Как читать результаты:

- `templateProgress.lastEvaluationAccuracy` — последняя сводная accuracy;
- `templateProgress.evaluationHistory` — bounded chronological snapshots;
- `templateProgress.replayMemory` — компактный evaluation replay entry;
- `/api/learning/atman-events?personalityId=...` — persisted `magnus-evaluation` event с summary и per-position scores.

Для bounded evaluation mode есть отдельная важная деталь: `evaluation:4` и другие small-sample запросы больше не берут первые позиции dataset подряд. Вместо этого `evaluation-runner` распределяет ограниченный sample по категориям round-robin, чтобы local smoke run не состоял только из `tactics`.

Phase 5 добавляет second opinion mode:

- `engine-evaluation` использует тот же evaluation-runner, но включает `useEngine: true`;
- локальный `stockfish-bridge.mjs` ищет bundled binary `server/agents/magnus/bin/stockfish` прежде чем использовать `stockfish` из PATH;
- replay memory и persisted `magnus-evaluation` events теперь могут содержать `engineComparison`, `referenceMove` и `engineBestMove`.

## Phase 4: Progress Tracker And Training Loop

Phase 4 добавляет два новых operator-facing ритуала поверх уже существующего evaluation harness.

Файлы:

- `server/agents/magnus/progress-tracker.mjs`
- `server/dialog/atman-personality-manager.mjs`

`getProgressReport(personalityId)` агрегирует:

- persisted `magnus-evaluation` events из `LearningLedger`;
- compact evaluation replay entries из `templateProgress.replayMemory`;
- count тренировочных событий `magnus-chess-training`.

Возвращаемый report включает:

- `overallAccuracy`
- `accuracyTrend`
- `byCategory`
- `byDifficulty`
- `weakestCategories`
- `totalTrainingSessions`
- `totalEvaluations`
- `lastEvaluation`

Ритуал `progress-report` использует тот же `/api/atman/self-learn` seam и записывает:

- `templateProgress.lastProgressReport`
- `templateProgress.progressReportsRun`
- compact replay entry типа `progress-report`
- persisted event `magnus-progress-report`

Ритуал `training-cycle` выполняет bounded loop:

- строит progress report;
- выбирает самую слабую категорию;
- подбирает 3 curriculum exercises для этой категории;
- запускает 3 training sessions;
- завершает цикл bounded `evaluation:N` прогоном;
- сохраняет delta между pre-cycle и post-cycle accuracy.

Результат цикла пишется в:

- `templateProgress.lastTrainingCycle`
- `templateProgress.trainingCyclesRun`
- compact replay entry типа `training-cycle`
- persisted event `magnus-training-cycle`

Если в topic указан category hint, например `training-cycle advanced:4`, цикл использует его как приоритетный `focusCategory` вместо weakest-category auto-selection.

## Phase 5: Engine Comparison And Vishva-Driven Optimization

Phase 5 добавляет два новых operator-facing механизма поверх already completed Phase 4 loop.

Файлы:

- `server/agents/magnus/stockfish-bridge.mjs`
- `server/agents/vishva/vishva-agent.mjs`
- `server/dialog/atman-personality-manager.mjs`

`engine-evaluation` выполняет тот же bounded evaluation pass, но для каждой позиции также получает reference move от локального Stockfish и считает summary вида:

- `engineComparison.total`
- `engineComparison.magnusMatchesEngine`
- `engineComparison.engineAccuracy`

`request-vishva-analysis` использует Vishva agent для анализа Magnus progress history:

- нормализует `magnus-evaluation` и `magnus-training-cycle` ledger events;
- строит category trends;
- выявляет plateau categories;
- генерирует improvement proposals через существующий proposal flow;
- сохраняет compact replay entry типа `vishva-analysis` и persisted event `magnus-vishva-analysis`.

## Phase 6: Lichess Bridge And Real-Play Replay Loop

Phase 6 добавляет bounded bridge к Lichess-подобному game flow без новых runtime routes.

Файлы:

- `server/agents/magnus/lichess-bridge.mjs`
- `server/dialog/atman-personality-manager.mjs`

`lichess-game` теперь умеет:

- принять fixture game для локального smoke и regression coverage;
- принять live Lichess bot game через token-based bridge, если задан `LICHESS_API_TOKEN`;
- сохранить итоговую game summary в `templateProgress` и replay memory;
- автоматически запустить per-move engine review для всех ходов Magnus на основе UCI move list.

`analyze-last-game` теперь умеет:

- взять последнюю сохранённую Lichess game summary;
- выделить engine mismatches;
- вернуть конкретные replay recommendations с FEN и preferred move.

Прямое app-bot to ledger wiring для `Lichess Coach` всё ещё остаётся отдельным follow-up, потому что `AppBotRegistry` по-прежнему не получает собственный ledger/event sink.

## Validation

Минимальная функциональная проверка должна подтверждать только следующее:

- `magnus` присутствует в personality registry;
- `POST /api/atman/personality-chat` для `magnus` возвращает `modelType: ollama`;
- `POST /api/atman/self-learn` с ritual topic записывает replay memory;
- persisted `magnus-chess-training` event доступен через existing ledger-backed Atman event API.
- `POST /api/atman/self-learn` с topic `sacrifice-practice` и `pressure-practice` выбирает Stage 6 и Stage 7;
- `POST /api/atman/self-learn` с topic `advanced-drill` выбирает Stage 8;
- `POST /api/atman/self-learn` с topic `evaluation` пишет `magnus-evaluation` summary в replay memory и ledger.
- `POST /api/atman/self-learn` с topic `evaluation:4` даёт bounded sample сразу по нескольким категориям;
- `POST /api/atman/self-learn` с topic `engine-evaluation:4` пишет engine comparison metadata в replay memory и ledger;
- `POST /api/atman/self-learn` с topic `progress-report` пишет progress snapshot в `templateProgress` и ledger;
- `POST /api/atman/self-learn` с topic `training-cycle advanced:4` пишет advanced-focused cycle summary и persisted `magnus-training-cycle` event.
- `POST /api/atman/self-learn` с topic `request-vishva-analysis` пишет proposal summary в `templateProgress`, replay memory и ledger.

Фактическая валидация текущего Phase 5 среза:

- `npm run beta:test` passed `47/47` after adding the combined Magnus A+B+C scenario coverage.
- Narrow local probes already confirmed bundled Stockfish execution, Stage 8 availability and Vishva proposal generation.

Фактическая валидация Phase 6 add-on:

- `lichess-game fixture:opera-miniature` materialized a replay entry and recorded `82.35%` engine alignment on the recorded Magnus moves in local smoke.
- `analyze-last-game` materialized three bounded recommendations from the latest stored replay.

Проверки на силу игры, Elo и абсолютное качество move selection intentionally не входят в эту фазу.
