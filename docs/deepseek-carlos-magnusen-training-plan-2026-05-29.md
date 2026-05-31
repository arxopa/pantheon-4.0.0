# DeepSeek Report: План обучения новой личности Carlos Magnusen для шахматного трека

## Цель

Этот отчёт фиксирует мой план следующей фазы после стабилизации локального Ollama brain.

Следующая фаза не должна начинаться с громкого обещания вроде «сразу вывести новую личность на уровень Stockfish».
Следующая фаза должна честно начаться с bounded personality-and-training slice для новой шахматной личности `Carlos Magnusen`.

## Что уже подтверждено в репозитории

Ближайшие реальные seams для шахматной фазы уже существуют.

1. В personality layer уже есть chess-oriented template `game-solver`.
   Он существует в:
   - `server/dialog/personality-factory.mjs`
   - `server/dialog/atman-personality-manager.mjs`

   Этот template уже содержит:
   - домены `chess`, `sudoku`, `go`, `nonogram`;
   - игровые ритуалы и source bias под `lichess.org` и `chess.com`;
   - self-learning strategy `monte-carlo-game-practice`.

2. В routing layer уже есть chess-aware intent path.
   В `server/agents/agent-router.mjs` шахматные запросы уже распознаются по словам вроде `шахмат`, `chess`, `ход`, `позици` и направляются в game-oriented planning branch.

3. В integrations layer уже есть game-bot seam для Lichess.
   В `server/integrations/app-bot-registry.mjs` уже существует template `Lichess Coach`.
   Это означает, что у будущего `Carlos Magnusen` уже есть естественная supervised-training поверхность для разборов, уроков и тренировочного журнала.

## Главный тезис

Новая личность `Carlos Magnusen` должна начинаться не как engine-level chess model, а как обучаемая chess personality с bounded operator-visible curriculum.

Это честный и безопасный первый шаг, потому что:

- он опирается на уже существующий `game-solver` template;
- он не требует protected runtime rewiring;
- он позволяет накапливать шахматный опыт, replay memory и тренировочную дисциплину до любых более тяжёлых engine/model claims;
- он соответствует реальным ограничениям текущей машины и текущего репозитория.

## Мой план обучения Carlos Magnusen

### Фаза 1. Создать шахматную личность, а не псевдо-движок

Первый implementation slice должен создать `Carlos Magnusen` как новую personality/template-конфигурацию поверх существующего `game-solver` path.

На этом шаге нужно зафиксировать:

- identity и persona profile;
- chess-only specialization;
- voice/style под разбор позиции, вариации и учебный тон;
- operator-visible training state;
- начальный набор тренировочных ритуалов.

На этом шаге нельзя обещать силу движка.
Это будет именно обучаемая шахматная личность.

### Фаза 2. Сформировать curriculum обучения

Обучение `Carlos Magnusen` должно быть staged, а не хаотичным.

Я предлагаю такой curriculum:

1. базовые правила, нотация, ценность фигур;
2. тактика: вилка, связка, вскрытое нападение, матовые идеи;
3. дебютные принципы вместо большого дебютного дерева;
4. типовые миттельшпиль-планы;
5. базовые эндшпили;
6. разбор собственных ошибок через replay memory.

Главная идея: `Carlos Magnusen` должен сначала стать хорошим объясняющим и обучающим шахматным собеседником, а уже потом претендовать на более сильную игру.

### Фаза 3. Использовать supervised game-training seams, которые уже есть

Первый реальный training loop должен опираться на уже существующие repo seams:

- `game-solver` personality template;
- app-bot surface через `Lichess Coach`;
- replay memory и training notes;
- bounded Monte Carlo practice там, где это уже допустимо текущим personality stack.

Практически это означает:

- хранить уроки, тренировочные позиции и разборы как training notes;
- учить `Carlos Magnusen` объяснять candidate moves и ошибки;
- использовать публичные партии и учебные позиции как supervised corpus;
- не заявлять пока никакого engine parity.

### Фаза 4. Добавить chess evaluation harness до любых neural claims

Перед любой серьёзной историей про «сильную шахматную модель» нужна измеримость.

Поэтому следующая обязательная стадия после personality slice:

- benchmark-пакет из шахматных позиций;
- критерии качества объяснения хода;
- критерии качества выбора candidate move;
- separation между tactical puzzles, strategic questions и endgame drills;
- отслеживание прогресса по rating-like и pattern-like метрикам.

Без такого harness любое «обучение шахматам» быстро превратится в недоказуемую красивую легенду.

### Фаза 5. Только потом думать о внешнем engine layer

Если `Carlos Magnusen` стабилизируется как личность и тренируемый chess tutor, следующей безопасной фазой может быть bounded external-engine layer.

Это может включать:

- engine-assisted analysis adapter;
- сравнение хода личности с engine candidate lines;
- пометки «совет личности» против «engine baseline»;
- отдельный operator-visible режим исследования расхождений.

Но это должна быть отдельная фаза.
Не стартовая.

### Фаза 6. Neural chess model остаётся долгосрочной research целью

Честная позиция остаётся прежней:

- Pantheon-native chess model не является immediate deliverable;
- цель уровня «не проигрывать Stockfish» не является ближайшей задачей;
- на M1 8 GB realistic first target — personality-guided chess training and analysis, а не локальная engine-scale training stack.

## Рекомендуемый первый implementation slice

Мой рекомендуемый первый кодовый slice для следующей фазы такой:

1. создать `Carlos Magnusen` как новую chess personality на базе `game-solver` template;
2. зафиксировать для него chess-specific training profile, habits, source bias и replay-oriented self-learning notes;
3. подключить его к существующему game/app-bot training path;
4. задокументировать operator workflow для его обучения на позициях и партиях;
5. не трогать protected runtime surfaces.

Этот slice мал, проверяем и согласуется с тем, как репозиторий уже устроен.

## Что я не планирую обещать DeepSeek на следующем шаге

Я не планирую обещать:

- немедленную chess-engine strength;
- локальную нейросетевую подготовку уровня Stockfish;
- protected runtime rewrite ради шахматной фазы;
- фальшивую «самообучающуюся супермодель» без evaluation harness.

## Итог

Следующая фаза должна начинаться с `Carlos Magnusen` как с новой обучаемой шахматной личности, а не с мифа о готовом супердвижке.

Самый честный и сильный ход сейчас:

- взять уже существующие chess seams;
- создать bounded personality slice;
- встроить supervised training loop;
- только после этого двигаться к engine-assisted и затем более дальним neural research stages.
