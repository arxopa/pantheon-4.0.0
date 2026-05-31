function normalizeText(value) {
  return String(value ?? '').trim();
}

function hashSeed(value) {
  const text = String(value ?? 'seed');
  let hash = 2166136261;

  for (const char of text) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }

  return Math.abs(hash >>> 0);
}

const stageCatalog = [
  {
    id: 'stage-1-board-literacy',
    title: 'Stage 1 - Basic rules and notation',
    description:
      'Learn notation, simple development moves, and piece-value intuition before deeper calculation.',
    ritualNames: ['daily-tactics'],
  },
  {
    id: 'stage-2-tactics',
    title: 'Stage 2 - Tactics',
    description:
      'Recognize forks, pins, discovered attacks, and short mating patterns.',
    ritualNames: ['daily-tactics'],
  },
  {
    id: 'stage-3-opening-principles',
    title: 'Stage 3 - Opening principles',
    description:
      'Judge whether the opening followed center control, development, and king safety.',
    ritualNames: ['daily-tactics', 'game-review'],
  },
  {
    id: 'stage-4-middlegame',
    title: 'Stage 4 - Middlegame planning',
    description:
      'Evaluate plans, pawn structure, and attack direction in typical middlegame positions.',
    ritualNames: ['daily-tactics', 'game-review'],
  },
  {
    id: 'stage-5-endgames',
    title: 'Stage 5 - Endgames',
    description:
      'Practice pawn endings, rook endings, and basic mating technique.',
    ritualNames: ['endgame-drill', 'game-review'],
  },
  {
    id: 'stage-6-sacrifices',
    title: 'Stage 6 - Sacrifices',
    description:
      'Study positional and tactical sacrifices where compensation matters more than immediate material count.',
    ritualNames: ['sacrifice-practice', 'game-review'],
  },
  {
    id: 'stage-7-positional-pressure',
    title: 'Stage 7 - Positional pressure',
    description:
      'Build outposts, open-file pressure, and pawn wedges that restrict the opponent over several moves.',
    ritualNames: ['pressure-practice', 'game-review'],
  },
  {
    id: 'stage-8-advanced-concepts',
    title: 'Stage 8 - Advanced concepts',
    description:
      'Practice prophylaxis, zugzwang, minority attacks, bishop-pair advantages, and complex sacrifices that require long-range judgment.',
    ritualNames: ['advanced-drill', 'game-review'],
  },
];

function createExercise(stageId, id, fields) {
  return {
    ...fields,
    stageId,
    id,
    title: fields.title,
    fen: fields.fen,
    correctMove: fields.correctMove,
    plan: fields.plan,
    explanation: fields.explanation,
    difficulty: fields.difficulty,
    category: fields.category,
  };
}

const exercises = [
  createExercise('stage-1-board-literacy', 'notation-01', {
    title: 'Initial position: claim the center',
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    correctMove: 'e2e4',
    plan: 'Occupy the center and free the bishop and queen.',
    explanation:
      'From the starting position, a central pawn move is the cleanest demonstration of notation and development.',
    difficulty: 1,
    category: 'strategy',
  }),
  createExercise('stage-1-board-literacy', 'notation-02', {
    title: 'Symmetrical answer for Black',
    fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
    correctMove: 'e7e5',
    plan: 'Mirror the center occupation and open lines for the king bishop.',
    explanation:
      'A direct reply in the center shows how Black uses the same opening notation logic.',
    difficulty: 1,
    category: 'strategy',
  }),
  createExercise('stage-1-board-literacy', 'notation-03', {
    title: 'Develop the knight to a natural square',
    fen: 'r1bqkbnr/pppppppp/2n5/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 2 2',
    correctMove: 'g1f3',
    plan: 'Develop a knight toward the center instead of moving a flank pawn.',
    explanation:
      'Nf3 is a standard notation example and a natural developing move that supports e5 and d4.',
    difficulty: 1,
    category: 'strategy',
  }),
  createExercise('stage-1-board-literacy', 'notation-04', {
    title: 'Develop the bishop with tempo',
    fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
    correctMove: 'f1c4',
    plan: 'Place the bishop on an active diagonal and prepare castling.',
    explanation:
      'Bc4 is a clean developing move that teaches diagonal notation and attacks f7.',
    difficulty: 1,
    category: 'strategy',
  }),
  createExercise('stage-1-board-literacy', 'notation-05', {
    title: 'Complete kingside castling',
    fen: 'r1bqk2r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 6 5',
    correctMove: 'f1g1',
    plan: 'Castle to secure the king and connect the rooks.',
    explanation:
      'Castling is one of the first notation patterns every chess student should recognize.',
    difficulty: 1,
    category: 'strategy',
  }),
  createExercise('stage-1-board-literacy', 'value-01', {
    title: 'Take the rook with the bishop',
    fen: '4k3/8/8/4r3/8/3B4/4K3/8 w - - 0 1',
    correctMove: 'd3e4',
    plan: 'Exchange the minor piece for the higher-value rook.',
    explanation:
      'A bishop is usually worth less than a rook, so winning the exchange is the right value-based choice.',
    difficulty: 1,
    category: 'strategy',
  }),
  createExercise('stage-1-board-literacy', 'value-02', {
    title: 'Win the queen with the knight',
    fen: '4k3/8/8/8/4N3/8/4K1q1/8 w - - 0 1',
    correctMove: 'e4f2',
    plan: 'Use the knight to capture the queen immediately.',
    explanation:
      'Piece value training starts with the simplest rule: a queen is worth more than any minor piece.',
    difficulty: 1,
    category: 'strategy',
  }),
  createExercise('stage-1-board-literacy', 'value-03', {
    title: 'Choose the bishop over a pawn',
    fen: '4k3/8/8/2b5/8/8/3P4/4K2R w K - 0 1',
    correctMove: 'h1c1',
    plan: 'Attack the bishop rather than chasing a pawn move.',
    explanation:
      'A minor piece is more valuable than a pawn, so pressure against the bishop matters more than pawn grabbing.',
    difficulty: 2,
    category: 'strategy',
  }),
  createExercise('stage-1-board-literacy', 'value-04', {
    title: 'Trade queen for queen when ahead in material safety',
    fen: '4k3/8/8/8/8/8/4Q3/4K2q w - - 0 1',
    correctMove: 'e2h5',
    plan: 'Exchange queens to remove the biggest tactical threat.',
    explanation:
      'Value also includes danger. Exchanging queens is correct when the enemy queen is the main source of counterplay.',
    difficulty: 2,
    category: 'strategy',
  }),
  createExercise('stage-1-board-literacy', 'value-05', {
    title: 'Prefer the rook lift over a pawn push',
    fen: '4k3/8/8/8/8/8/4K3/R6r w - - 0 1',
    correctMove: 'a1h1',
    plan: 'Meet rook activity with rook activity instead of wasting time on pawns.',
    explanation:
      'The rook is the main force in this ending shell, so activating it is more valuable than any pawn gesture.',
    difficulty: 2,
    category: 'strategy',
  }),
  createExercise('stage-2-tactics', 'fork-01', {
    title: 'Knight fork on king and rook',
    fen: 'r3k3/8/8/3N4/8/8/4K3/8 w - - 0 1',
    correctMove: 'd5c7',
    plan: 'Jump to c7 to attack the king and rook at once.',
    explanation:
      'Nc7+ is the standard fork pattern: one knight move creates two threats immediately.',
    difficulty: 2,
    category: 'tactics',
  }),
  createExercise('stage-2-tactics', 'fork-02', {
    title: 'Knight fork in the center',
    fen: '4k3/3q4/8/8/3N4/8/4K3/8 w - - 0 1',
    correctMove: 'd4f5',
    plan: 'Use the knight to hit king and queen from a central outpost.',
    explanation:
      'A centralized knight can fork high-value targets quickly when it jumps with tempo.',
    difficulty: 2,
    category: 'tactics',
  }),
  createExercise('stage-2-tactics', 'fork-03', {
    title: 'Queen fork on king and rook',
    fen: 'r3k3/8/8/8/8/8/4Q3/4K3 w - - 0 1',
    correctMove: 'e2b5',
    plan: 'Use the queen to check and attack the rook in one move.',
    explanation:
      'Qb5+ is a textbook queen fork because it combines check with an attack on the rook.',
    difficulty: 2,
    category: 'tactics',
  }),
  createExercise('stage-2-tactics', 'fork-04', {
    title: 'Pawn fork against two pieces',
    fen: '4k3/8/8/2n1b3/3P4/8/4K3/8 w - - 0 1',
    correctMove: 'd4d5',
    plan: 'Advance the pawn to attack both minor pieces.',
    explanation:
      'Pawn forks are slow but powerful because one cheap unit attacks two more valuable ones.',
    difficulty: 2,
    category: 'tactics',
  }),
  createExercise('stage-2-tactics', 'fork-05', {
    title: 'King fork in a simplified ending',
    fen: '4k3/8/8/8/4K3/8/4r3/7r w - - 0 1',
    correctMove: 'e4d3',
    plan: 'Step the king toward both rooks and win material by active king play.',
    explanation:
      'Even the king can create a fork in reduced material, which is a useful endgame tactic pattern.',
    difficulty: 3,
    category: 'tactics',
  }),
  createExercise('stage-2-tactics', 'pin-01', {
    title: 'Pin the knight to the king',
    fen: '4k3/8/8/8/2n5/8/4B3/4K2R w K - 0 1',
    correctMove: 'e2b5',
    plan: 'Pin the knight so it cannot move without exposing the king.',
    explanation:
      'Bb5 is the classic pin pattern: the knight is frozen because the king stands behind it.',
    difficulty: 2,
    category: 'tactics',
  }),
  createExercise('stage-2-tactics', 'pin-02', {
    title: 'Rook pin on the file',
    fen: '4k3/8/8/8/8/8/4q3/R3K3 w Q - 0 1',
    correctMove: 'a1e1',
    plan: 'Put the rook on the open file and pin the queen to the king.',
    explanation:
      'Re1 fixes the queen because moving it would expose the king behind it.',
    difficulty: 2,
    category: 'tactics',
  }),
  createExercise('stage-2-tactics', 'pin-03', {
    title: 'Bishop pin on the diagonal',
    fen: '4k3/8/8/8/8/6n1/4B3/4K3 w - - 0 1',
    correctMove: 'e2b5',
    plan: 'Exploit the long diagonal to pin the knight.',
    explanation:
      'A diagonal pin matters when the pinned piece was a key defender or attacker.',
    difficulty: 2,
    category: 'tactics',
  }),
  createExercise('stage-2-tactics', 'pin-04', {
    title: 'Absolute pin before winning material',
    fen: '4k3/8/8/8/8/2r5/4Q3/4K3 w - - 0 1',
    correctMove: 'e2b5',
    plan: 'Check and pin the rook to make the next capture safe.',
    explanation:
      'The point of the pin is not style. It is to remove the defender before collecting material.',
    difficulty: 3,
    category: 'tactics',
  }),
  createExercise('stage-2-tactics', 'pin-05', {
    title: 'Queen pin against the back rank',
    fen: '4k3/8/8/8/8/8/4Q3/4K2r w - - 0 1',
    correctMove: 'e2b5',
    plan: 'Use the queen to pin the rook and keep the king boxed in.',
    explanation:
      'Pinned back-rank defenders often become tactical targets in one move.',
    difficulty: 3,
    category: 'tactics',
  }),
  createExercise('stage-2-tactics', 'discovered-01', {
    title: 'Discovered attack with the bishop line',
    fen: '4k3/8/8/8/3N4/8/4B3/4K1q1 w - - 0 1',
    correctMove: 'd4f3',
    plan: 'Move the knight and open the bishop attack on the queen.',
    explanation:
      'The discovered attack works because the bishop was already lined up behind the moving piece.',
    difficulty: 2,
    category: 'tactics',
  }),
  createExercise('stage-2-tactics', 'discovered-02', {
    title: 'Discovered rook attack on the queen',
    fen: '4k3/8/8/8/4N3/8/4R3/4K1q1 w - - 0 1',
    correctMove: 'e4f6',
    plan: 'Move the knight and uncover the rook attack on the queen.',
    explanation:
      'A discovered attack is strongest when the uncovered line hits the highest-value piece.',
    difficulty: 2,
    category: 'tactics',
  }),
  createExercise('stage-2-tactics', 'discovered-03', {
    title: 'Discovered bishop attack with check ideas',
    fen: '4k3/8/8/8/2N5/8/3B4/4K1q1 w - - 0 1',
    correctMove: 'c4e3',
    plan: 'Relocate the knight while opening the bishop toward the queen.',
    explanation:
      'Training discovered attacks teaches how lines and piece coordination work together.',
    difficulty: 3,
    category: 'tactics',
  }),
  createExercise('stage-2-tactics', 'discovered-04', {
    title: 'Discovered rook pressure down the file',
    fen: '4k3/8/8/8/8/4N3/4R3/4K1q1 w - - 0 1',
    correctMove: 'e3g4',
    plan: 'Move the knight with tempo and uncover the rook.',
    explanation:
      'The moving piece does not need to attack directly if it reveals a more powerful attack behind it.',
    difficulty: 3,
    category: 'tactics',
  }),
  createExercise('stage-2-tactics', 'discovered-05', {
    title: 'Discovered attack on a loose rook',
    fen: '4k3/8/8/8/8/3N4/3B4/4K1r1 w - - 0 1',
    correctMove: 'd3f4',
    plan: 'Move the knight and let the bishop attack the rook behind it.',
    explanation:
      'A discovered attack is often easiest against a loose piece that has no tactical protection.',
    difficulty: 3,
    category: 'tactics',
  }),
  createExercise('stage-2-tactics', 'mate-01', {
    title: 'Mate in one with the queen',
    fen: '6k1/5ppp/8/8/8/8/5PPP/6KQ w - - 0 1',
    correctMove: 'h1h8',
    plan: 'Deliver mate on the back rank immediately.',
    explanation:
      'Simple mating patterns train conversion and finish discipline.',
    difficulty: 1,
    category: 'tactics',
  }),
  createExercise('stage-2-tactics', 'mate-02', {
    title: 'Rook mate in one',
    fen: '6k1/5ppp/8/8/8/8/5PPP/5RK1 w - - 0 1',
    correctMove: 'f1f8',
    plan: 'Use the rook to seal the eighth rank.',
    explanation:
      'Back-rank mates are essential tactical hygiene for any chess student.',
    difficulty: 1,
    category: 'tactics',
  }),
  createExercise('stage-2-tactics', 'mate-03', {
    title: 'Diagonal mate in one',
    fen: '6k1/5ppp/8/8/8/8/5PPQ/6K1 w - - 0 1',
    correctMove: 'h2d8',
    plan: 'Place the queen on the mating diagonal.',
    explanation: 'Diagonal mates teach line geometry and king confinement.',
    difficulty: 2,
    category: 'tactics',
  }),
  createExercise('stage-3-opening-principles', 'opening-01', {
    title: 'Punish an early queen move',
    fen: 'rnb1kbnr/pppp1ppp/8/4p1q1/3PP3/8/PPP2PPP/RNBQKBNR w KQkq - 1 3',
    correctMove: 'g1f3',
    plan: 'Develop with tempo and keep gaining time against the queen.',
    explanation:
      'Opening principles say development beats unnecessary queen adventures.',
    difficulty: 2,
    category: 'strategy',
  }),
  createExercise('stage-3-opening-principles', 'opening-02', {
    title: 'Fight for the center before flank play',
    fen: 'rnbqkbnr/pppp1ppp/8/4p3/8/5P2/PPPPP1PP/RNBQKBNR w KQkq - 0 2',
    correctMove: 'd2d4',
    plan: 'Challenge the center instead of copying a flank pawn idea.',
    explanation:
      'Opening discipline begins with center control, not side play for its own sake.',
    difficulty: 2,
    category: 'strategy',
  }),
  createExercise('stage-3-opening-principles', 'opening-03', {
    title: 'Develop before hunting pawns',
    fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/3P4/PPP2PPP/RNBQKBNR w KQkq - 0 3',
    correctMove: 'g1f3',
    plan: 'Develop naturally and prepare castling.',
    explanation:
      'A calm developing move is better than premature pawn grabbing when the king is still in the center.',
    difficulty: 2,
    category: 'strategy',
  }),
  createExercise('stage-3-opening-principles', 'opening-04', {
    title: 'Castle before starting a wing attack',
    fen: 'r1bqk1nr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
    correctMove: 'e1g1',
    plan: 'Put the king in safety before starting active operations.',
    explanation:
      'King safety is not optional. Castling is the cleanest way to respect that principle.',
    difficulty: 2,
    category: 'strategy',
  }),
  createExercise('stage-3-opening-principles', 'opening-05', {
    title: 'Finish development with the queenside knight',
    fen: 'r1bqk2r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 6 5',
    correctMove: 'b1c3',
    plan: 'Complete development and reinforce the center.',
    explanation:
      'Opening advantage grows when every move improves development and central control together.',
    difficulty: 2,
    category: 'strategy',
  }),
  createExercise('stage-4-middlegame', 'plan-01', {
    title: 'Attack the king with a rook lift',
    fen: 'r4rk1/pp3ppp/2n1pn2/2bp4/3P4/2P1PN2/PP3PPP/R1B1R1K1 w - - 0 1',
    correctMove: 'e1e3',
    plan: 'Lift the rook and swing it to the kingside attack.',
    explanation:
      'The middlegame question is not only what wins material, but what improves the attack plan fastest.',
    difficulty: 3,
    category: 'strategy',
  }),
  createExercise('stage-4-middlegame', 'plan-02', {
    title: 'Play on the queenside with pawn expansion',
    fen: '2r2rk1/pp2bppp/2n1pn2/3p4/3P4/2P1PN2/PP1NBPPP/2RQ1RK1 w - - 0 1',
    correctMove: 'b2b4',
    plan: 'Gain space on the queenside before doubling rooks there.',
    explanation:
      'When the center is stable, space on the active wing becomes the main strategic asset.',
    difficulty: 3,
    category: 'strategy',
  }),
  createExercise('stage-4-middlegame', 'plan-03', {
    title: 'Improve the worst-placed piece first',
    fen: '2r2rk1/1p1bbppp/p1n1pn2/3p4/3P4/2P1PN2/PPBN1PPP/2R2RK1 w - - 0 1',
    correctMove: 'c2e1',
    plan: 'Redeploy the bishop to improve coordination.',
    explanation:
      'A plan often starts by fixing the least active piece rather than forcing tactics.',
    difficulty: 3,
    category: 'strategy',
  }),
  createExercise('stage-4-middlegame', 'plan-04', {
    title: 'Break in the center before a flank attack',
    fen: 'r2q1rk1/pp2bppp/2n1pn2/2bp4/3P4/2P1PN2/PP1NBPPP/R2Q1RK1 w - - 0 1',
    correctMove: 'd4c5',
    plan: 'Clarify the center so the rest of the plan has a stable base.',
    explanation:
      'Many middlegame attacks fail because the center was left unresolved.',
    difficulty: 3,
    category: 'strategy',
  }),
  createExercise('stage-4-middlegame', 'plan-05', {
    title: 'Create pressure on an isolated pawn',
    fen: 'r2q1rk1/pp3ppp/2n1pn2/2bp4/3P4/2P1PN2/PP1N1PPP/R1BQ1RK1 w - - 0 1',
    correctMove: 'd1e2',
    plan: 'Centralize the queen and increase pressure against the weak pawn.',
    explanation:
      'Strategic play means building force against a weakness step by step.',
    difficulty: 3,
    category: 'strategy',
  }),
  createExercise('stage-4-middlegame', 'structure-01', {
    title: 'Attack the backward pawn',
    fen: '2r2rk1/pp2bppp/2n1p3/3p4/3P4/2P1PN2/PP1NBPPP/2RR2K1 w - - 0 1',
    correctMove: 'c1c2',
    plan: 'Double rooks and pressure the backward pawn on c-file or d-file targets.',
    explanation:
      'Pawn-structure tasks teach that the right plan often comes directly from the weakest pawn.',
    difficulty: 3,
    category: 'strategy',
  }),
  createExercise('stage-4-middlegame', 'structure-02', {
    title: 'Fix a hanging pawn pair',
    fen: '2rq1rk1/pp3ppp/2n1pn2/3p4/2PP4/2N1PN2/PP3PPP/R1BQ1RK1 w - - 0 1',
    correctMove: 'c4c5',
    plan: 'Advance to fix the pawn structure and define targets.',
    explanation:
      'When the structure is undefined, the first good plan is often to force a clear pawn picture.',
    difficulty: 3,
    category: 'strategy',
  }),
  createExercise('stage-4-middlegame', 'structure-03', {
    title: 'Play around a queenside majority',
    fen: '2r2rk1/1p2bppp/p1n1pn2/3p4/3P4/1PN1PN2/PB3PPP/2RR2K1 w - - 0 1',
    correctMove: 'a2a4',
    plan: 'Start the queenside majority before the opponent activates counterplay.',
    explanation:
      'A pawn majority becomes meaningful only when you start creating a passed-pawn route.',
    difficulty: 3,
    category: 'strategy',
  }),
  createExercise('stage-5-endgames', 'pawn-01', {
    title: 'Take the opposition',
    fen: '8/8/8/3k4/8/3K4/4P3/8 w - - 0 1',
    correctMove: 'd3e3',
    plan: 'Step into opposition before pushing the pawn.',
    explanation:
      'Opposition is the first king-and-pawn ending pattern every student must feel, not memorize only verbally.',
    difficulty: 2,
    category: 'endgame',
  }),
  createExercise('stage-5-endgames', 'pawn-02', {
    title: 'Create a passed pawn with a break',
    fen: '8/8/8/2k5/2p5/2P5/2P5/2K5 w - - 0 1',
    correctMove: 'c3c4',
    plan: 'Use the pawn break to create an outside passer.',
    explanation:
      'Endgame breaks are often the only way to convert a static pawn structure into a real winning plan.',
    difficulty: 3,
    category: 'endgame',
  }),
  createExercise('stage-5-endgames', 'pawn-03', {
    title: 'Escort the passer with the king',
    fen: '8/8/8/8/3k4/3P4/4K3/8 w - - 0 1',
    correctMove: 'e2d2',
    plan: 'Centralize the king before overpushing the pawn.',
    explanation:
      'In pawn endings the king is the main piece, and the pawn only converts the king activity.',
    difficulty: 2,
    category: 'endgame',
  }),
  createExercise('stage-5-endgames', 'pawn-04', {
    title: 'Break through with the king first',
    fen: '8/8/8/3k4/3p4/3P4/3K4/8 w - - 0 1',
    correctMove: 'd2e2',
    plan: 'Outflank the enemy king before committing the pawn.',
    explanation:
      'The right pawn move often comes only after the king wins the key square.',
    difficulty: 3,
    category: 'endgame',
  }),
  createExercise('stage-5-endgames', 'pawn-05', {
    title: 'Push the outside passer',
    fen: '8/8/8/8/1k6/1P6/2K5/8 w - - 0 1',
    correctMove: 'b3b4',
    plan: 'Start the outside passed pawn and stretch the enemy king.',
    explanation:
      'Outside passers win because they drag the king away from the main theater.',
    difficulty: 2,
    category: 'endgame',
  }),
  createExercise('stage-5-endgames', 'rook-01', {
    title: 'Active rook behind the passer',
    fen: '8/8/8/3k4/3P4/8/3R4/3K4 w - - 0 1',
    correctMove: 'd2d3',
    plan: 'Place the rook behind the pawn to support its advance.',
    explanation:
      'Rook endings reward active placement more than passive defense.',
    difficulty: 3,
    category: 'endgame',
  }),
  createExercise('stage-5-endgames', 'rook-02', {
    title: 'Check from the side',
    fen: '8/8/8/3k4/8/8/3R4/3K3r w - - 0 1',
    correctMove: 'd2d5',
    plan: 'Use side checks to gain tempo and drive the king away.',
    explanation:
      'Side checks are one of the basic technical methods in rook endings.',
    difficulty: 3,
    category: 'endgame',
  }),
  createExercise('stage-5-endgames', 'rook-03', {
    title: 'Cut the king off by one file',
    fen: '8/8/8/3k4/8/8/4R3/3K4 w - - 0 1',
    correctMove: 'e2e5',
    plan: 'Cut the enemy king off before pushing pawns.',
    explanation:
      'King cut-off is a technical cornerstone of many rook endings.',
    difficulty: 3,
    category: 'endgame',
  }),
  createExercise('stage-5-endgames', 'mate-king-01', {
    title: 'Box the king with king and rook',
    fen: '7k/8/8/8/8/8/5RK1/8 w - - 0 1',
    correctMove: 'f2f8',
    plan: 'Use the rook to seal the last rank and finish the mating net.',
    explanation:
      'Basic mating technique against a lone king starts with shrinking the box.',
    difficulty: 2,
    category: 'endgame',
  }),
  createExercise('stage-5-endgames', 'mate-king-02', {
    title: 'Deliver the final rook mate',
    fen: '7k/6R1/6K1/8/8/8/8/8 w - - 0 1',
    correctMove: 'g7g8',
    plan: 'Finish the lone king with the rook supported by the king.',
    explanation:
      'The final mating move is simple once the king and rook are coordinated correctly.',
    difficulty: 2,
    category: 'endgame',
  }),
  createExercise('stage-6-sacrifices', 'sac-pos-01', {
    title: 'Exchange sacrifice for a central bind',
    fen: 'r2q1rk1/pp2bppp/2n1pn2/2pp4/3P4/2P1PN2/PP1NBPPP/R1BQ1RK1 w - - 0 1',
    correctMove: 'f1e1',
    followUp: ['...c5', 'd4c5', 'e6e5'],
    explanation:
      'The exchange idea is positional: White prepares to meet ...cxd4 with a rook-for-minor-piece imbalance that leaves Black with weak dark squares and a fixed center.',
    sacrificeType: 'positional',
    sacrificedPiece: 'exchange',
    plan: 'Prepare an exchange sacrifice to keep the pawn center and long-term pressure.',
    difficulty: 3,
    category: 'strategy',
  }),
  createExercise('stage-6-sacrifices', 'sac-pos-02', {
    title: 'Pawn sacrifice for the open c-file',
    fen: 'r1bq1rk1/pp3ppp/2n1pn2/2bp4/2PP4/2N1PN2/PP3PPP/R1BQ1RK1 w - - 0 1',
    correctMove: 'c4d5',
    followUp: ['...e6d5', 'c3d5', 'c6b4'],
    explanation:
      'White gives up the c-pawn structure to open files, gain active pieces, and leave Black with an isolated pawn shell.',
    sacrificeType: 'positional',
    sacrificedPiece: 'exchange',
    plan: 'Open the c-file and transform the structure into long-term piece activity.',
    difficulty: 3,
    category: 'strategy',
  }),
  createExercise('stage-6-sacrifices', 'sac-pos-03', {
    title: 'Quality sacrifice for a dark-square blockade',
    fen: '2r2rk1/pp1bbppp/2n1pn2/3p4/3P4/2P1PN2/PPBN1PPP/2RR2K1 w - - 0 1',
    correctMove: 'c1c2',
    followUp: ['...c6b4', 'c2c8', 'f8c8'],
    explanation:
      'The rook activity leads to a quality-sacrifice motif where White accepts material deficit for control over c- and d-squares and a safer king.',
    sacrificeType: 'positional',
    sacrificedPiece: 'exchange',
    plan: 'Occupy the c-file and accept reduced material if it secures the blockade.',
    difficulty: 4,
    category: 'strategy',
  }),
  createExercise('stage-6-sacrifices', 'sac-pos-04', {
    title: 'Greek-gift shell with long compensation',
    fen: 'r1bq1rk1/ppp2ppp/2np1n2/4p3/2BPP3/2P2N2/PP3PPP/RNBQ1RK1 w - - 0 1',
    correctMove: 'c4h7',
    followUp: ['...g8h7', 'f3g5', 'h7g8'],
    explanation:
      'Bxh7+ is correct only because White has sustained attacking compensation, quick king exposure, and active minor pieces ready to join.',
    sacrificeType: 'positional',
    sacrificedPiece: 'bishop',
    plan: 'Expose the king and prove compensation through piece activity rather than immediate material recovery.',
    difficulty: 4,
    category: 'tactics',
  }),
  createExercise('stage-6-sacrifices', 'sac-pos-05', {
    title: 'Pawn wedge for lasting kingside initiative',
    fen: 'r2q1rk1/ppp2ppp/2n2n2/3pp3/3PP1b1/2P2N2/PP1N1PPP/R1BQ1RK1 w - - 0 1',
    correctMove: 'd4e5',
    followUp: ['...c6e5', 'f3e5', 'g4d1'],
    explanation:
      'White yields a central pawn but gains the wedge on e5, opening lines and fixing Black pieces on defensive squares.',
    sacrificeType: 'positional',
    sacrificedPiece: 'exchange',
    plan: 'Trade a pawn for a lasting kingside initiative and piece restriction.',
    difficulty: 3,
    category: 'strategy',
  }),
  createExercise('stage-6-sacrifices', 'sac-tac-01', {
    title: 'Classic bishop sacrifice on h7',
    fen: 'r1bq1rk1/ppp2ppp/2np1n2/4p3/2BPP3/2P2N2/PP3PPP/RNBQ1RK1 w - - 0 1',
    correctMove: 'c4h7',
    followUp: ['...g8h7', 'f3g5', 'h7g8'],
    explanation:
      'The Greek gift works because the king is dragged out and White has Ng5, Qh5, and mate threats ready.',
    sacrificeType: 'tactical',
    sacrificedPiece: 'bishop',
    plan: 'Force the enemy king forward and continue the mating attack.',
    difficulty: 4,
    category: 'tactics',
  }),
  createExercise('stage-6-sacrifices', 'sac-tac-02', {
    title: 'Knight sacrifice on f7 for development lead',
    fen: 'r1bqkbnr/pppp1Npp/2n5/4p3/2B1P3/8/PPPP1PPP/RNBQK2R b KQkq - 0 4',
    correctMove: 'e8f7',
    followUp: ['d1f3', 'f7e8', 'f3f7'],
    explanation:
      'The Fried Liver pattern punishes slow defense because the king loses coordination and the attack lands with tempo.',
    sacrificeType: 'tactical',
    sacrificedPiece: 'knight',
    plan: 'Accept the knight only if you can survive the initiative, otherwise understand why the sacrifice is dangerous.',
    difficulty: 4,
    category: 'tactics',
  }),
  createExercise('stage-6-sacrifices', 'sac-tac-03', {
    title: 'Rook lift sacrifice to clear the mating file',
    fen: '6k1/5ppp/8/8/8/5Q2/5PPP/5RK1 w - - 0 1',
    correctMove: 'f1f8',
    followUp: ['...g8f8', 'f3a8', 'f8e7'],
    explanation:
      'Rf8+ is a forcing rook sacrifice: the rook is expendable because queen entry gives a decisive mating net.',
    sacrificeType: 'tactical',
    sacrificedPiece: 'rook',
    plan: 'Force the king onto a bad square and finish with queen invasion.',
    difficulty: 4,
    category: 'tactics',
  }),
  createExercise('stage-6-sacrifices', 'sac-tac-04', {
    title: 'Queen sacrifice for a forced mate shell',
    fen: '6k1/5ppp/8/8/8/6Q1/5PPP/6K1 w - - 0 1',
    correctMove: 'g3b8',
    followUp: ['...g8f7', 'b8h8', 'f7g6'],
    explanation:
      'The queen is not the goal. The goal is a forced mating geometry where every defensive move loses.',
    sacrificeType: 'tactical',
    sacrificedPiece: 'queen',
    plan: 'Trade the queen for a forced king chase and mating net.',
    difficulty: 5,
    category: 'tactics',
  }),
  createExercise('stage-6-sacrifices', 'sac-tac-05', {
    title: 'Exchange sacrifice on c3 to rip the king open',
    fen: 'r2q1rk1/pp1n1ppp/2pbpn2/3p4/2PP4/2N1PN2/PPQ1BPPP/R1B2RK1 b - - 0 1',
    correctMove: 'd6h2',
    followUp: ['...c6h2', 'g1h2', 'f6g4'],
    explanation:
      'The sacrifice removes the pawn cover and creates a direct attack route to the king. Material matters less than open lines here.',
    sacrificeType: 'tactical',
    sacrificedPiece: 'bishop',
    plan: 'Open the king and turn every tempo into a direct attacking move.',
    difficulty: 4,
    category: 'tactics',
  }),
  createExercise('stage-7-positional-pressure', 'press-01', {
    title: 'Establish a knight outpost on d5',
    fen: 'r2q1rk1/pp2bppp/2n1pn2/3p4/2PP4/2N1PN2/PP3PPP/R1BQ1RK1 w - - 0 1',
    correctMove: 'c4c5',
    explanation:
      'The pawn advance fixes the central structure and creates a durable d4-d5 square for a knight outpost.',
    pressureType: 'knight-outpost',
    plan: 'Fix the structure so the knight can occupy d5 without being chased by pawns.',
    difficulty: 2,
    category: 'strategy',
  }),
  createExercise('stage-7-positional-pressure', 'press-02', {
    title: 'Prepare Nd5 with queenside restraint',
    fen: 'r1bq1rk1/pp1n1ppp/2p1pn2/3p4/3P4/2N1PN2/PPQ2PPP/R1B2RK1 w - - 0 1',
    correctMove: 'b2b3',
    explanation:
      'b3 supports c4 and restrains queenside counterplay, making Nd5 and Bb2 pressure more stable.',
    pressureType: 'knight-outpost',
    plan: 'Reinforce the dark squares before committing the knight forward.',
    difficulty: 2,
    category: 'strategy',
  }),
  createExercise('stage-7-positional-pressure', 'press-03', {
    title: 'Knight reroute to e5 outpost',
    fen: 'r1bq1rk1/pp3ppp/2n1pn2/2bp4/3P4/2N1PN2/PPQ2PPP/R1B2RK1 w - - 0 1',
    correctMove: 'c3e2',
    explanation:
      'Ne2 prepares Nf4 and e5 pressure, improving the knight before any direct action.',
    pressureType: 'knight-outpost',
    plan: 'Reroute the knight to the critical e5 square and increase kingside control.',
    difficulty: 3,
    category: 'strategy',
  }),
  createExercise('stage-7-positional-pressure', 'press-04', {
    title: 'Clamp c6 and create d5 domination',
    fen: '2rq1rk1/pp2bppp/2n1pn2/3p4/2PP4/2N1PN2/PPQ2PPP/R1B2RK1 w - - 0 1',
    correctMove: 'a2a3',
    explanation:
      'a3 limits ...Nb4 and gives White time to occupy d5 without queenside harassment.',
    pressureType: 'knight-outpost',
    plan: 'Deny counterplay first, then fix the knight outpost.',
    difficulty: 2,
    category: 'strategy',
  }),
  createExercise('stage-7-positional-pressure', 'press-05', {
    title: 'Bishop support for a knight clamp',
    fen: 'r2q1rk1/pp2bppp/2n1pn2/3p4/3P4/2PBPN2/PP3PPP/R1BQ1RK1 w - - 0 1',
    correctMove: 'c3d2',
    explanation:
      'Bd2 supports the knight jump to e5 or d4 while keeping the rook and queen connected.',
    pressureType: 'knight-outpost',
    plan: 'Reinforce the outpost complex with patient piece improvement.',
    difficulty: 2,
    category: 'strategy',
  }),
  createExercise('stage-7-positional-pressure', 'press-06', {
    title: 'Occupy the open c-file with a rook',
    fen: '2r2rk1/pp2bppp/2n1pn2/3p4/3P4/2P1PN2/PP1NBPPP/2RR2K1 w - - 0 1',
    correctMove: 'c1c2',
    explanation:
      'Rc2 doubles pressure on c-file targets and prepares rook doubling without tactical loosening.',
    pressureType: 'open-file',
    plan: 'Claim the open file before switching to pawn targets.',
    difficulty: 3,
    category: 'strategy',
  }),
  createExercise('stage-7-positional-pressure', 'press-07', {
    title: 'Double rooks on the d-file',
    fen: '3r1rk1/pp2bppp/2n1pn2/3p4/3P4/2P1PN2/PP1NBPPP/3R1RK1 w - - 0 1',
    correctMove: 'f1d1',
    explanation:
      'The second rook belongs on the same open file. Pressure grows by coordination, not by premature tactics.',
    pressureType: 'open-file',
    plan: 'Coordinate both rooks on the open file and squeeze the backward pawn.',
    difficulty: 2,
    category: 'strategy',
  }),
  createExercise('stage-7-positional-pressure', 'press-08', {
    title: 'Use the queen behind the rooks',
    fen: '2r2rk1/pp2bppp/2n1pn2/3p4/3P4/2P1PN2/PP1N1PPP/2RQ1RK1 w - - 0 1',
    correctMove: 'd1e2',
    explanation:
      'Qe2 supports rook entry on c- or d-files and increases latent tactical pressure on e6 and c6.',
    pressureType: 'open-file',
    plan: 'Support the rooks from behind and keep central breaks in reserve.',
    difficulty: 3,
    category: 'strategy',
  }),
  createExercise('stage-7-positional-pressure', 'press-09', {
    title: 'Lift the rook to the third rank',
    fen: 'r4rk1/pp3ppp/2n1pn2/2bp4/3P4/2P1PN2/PP3PPP/R1B1R1K1 w - - 0 1',
    correctMove: 'e1e3',
    explanation:
      'The rook lift intensifies pressure along the third rank and supports kingside transfer without sacrificing coordination.',
    pressureType: 'open-file',
    plan: 'Use the rook lift to convert central stability into flank pressure.',
    difficulty: 3,
    category: 'strategy',
  }),
  createExercise('stage-7-positional-pressure', 'press-10', {
    title: 'Fix the queenside then invade the file',
    fen: '2r2rk1/1p2bppp/p1n1pn2/3p4/3P4/1PN1PN2/PB3PPP/2RR2K1 w - - 0 1',
    correctMove: 'a2a4',
    explanation:
      'The pawn move fixes the queenside targets so the rooks have meaningful invasion squares later.',
    pressureType: 'open-file',
    plan: 'Create fixed targets before doubling on the file.',
    difficulty: 3,
    category: 'strategy',
  }),
  createExercise('stage-7-positional-pressure', 'press-11', {
    title: 'Build a kingside pawn wedge',
    fen: 'r2q1rk1/ppp2ppp/2n2n2/3pp3/3PP3/2P2N2/PP1N1PPP/R1BQ1RK1 w - - 0 1',
    correctMove: 'd4e5',
    explanation:
      'e5 creates a wedge that limits minor pieces and gives White future attacking hooks on the kingside.',
    pressureType: 'pawn-chain',
    plan: 'Advance the pawn chain to gain space and restrict defensive pieces.',
    difficulty: 3,
    category: 'strategy',
  }),
  createExercise('stage-7-positional-pressure', 'press-12', {
    title: 'Clamp the queenside with a pawn chain',
    fen: '2rq1rk1/pp3ppp/2n1pn2/3p4/2PP4/2N1PN2/PP3PPP/R1BQ1RK1 w - - 0 1',
    correctMove: 'c4c5',
    explanation:
      'c5 locks the queenside and turns the pawn chain into a static source of space and piece restriction.',
    pressureType: 'pawn-chain',
    plan: 'Fix the pawn structure and make Black live with cramped pieces.',
    difficulty: 2,
    category: 'strategy',
  }),
  createExercise('stage-7-positional-pressure', 'press-13', {
    title: 'Dominate the bishop with a central wedge',
    fen: 'r1bq1rk1/pp3ppp/2n1pn2/2bp4/3PP3/2N2N2/PP3PPP/R1BQ1RK1 w - - 0 1',
    correctMove: 'e4e5',
    explanation:
      'The wedge gains space, attacks the bishop’s scope, and prepares a long squeeze rather than a direct tactic.',
    pressureType: 'piece-domination',
    plan: 'Reduce the bishop to a passive defender and increase spatial pressure.',
    difficulty: 4,
    category: 'strategy',
  }),
  createExercise('stage-8-advanced-concepts', 'adv-pro-01', {
    title: 'Prophylaxis against ...Nb4 before expansion',
    fen: 'r2q1rk1/pp2bppp/2n1pn2/3p4/2PP4/2N1PN2/PPQ2PPP/R1B2RK1 w - - 0 1',
    correctMove: 'a2a3',
    explanation:
      'a3 is not flashy, but it removes ...Nb4 and gives White a stable base for c5 and b4 later.',
    plan: 'Prevent the opponent’s most active counterplay before claiming space.',
    difficulty: 3,
    category: 'advanced',
    conceptType: 'prophylaxis',
  }),
  createExercise('stage-8-advanced-concepts', 'adv-pro-02', {
    title: 'Restrain queenside counterplay first',
    fen: 'r1bq1rk1/pp1n1ppp/2p1pn2/3p4/3P4/2N1PN2/PPQ2PPP/R1B2RK1 w - - 0 1',
    correctMove: 'b2b3',
    explanation:
      'b3 supports c4 and keeps Black from generating easy queenside pressure with ...Nb4 or ...c5.',
    plan: 'Take away the opponent’s freeing breaks before improving your own pieces.',
    difficulty: 3,
    category: 'advanced',
    conceptType: 'prophylaxis',
  }),
  createExercise('stage-8-advanced-concepts', 'adv-pro-03', {
    title: 'Air for the king before rook centralization',
    fen: '2r2rk1/pp2bppp/2n1pn2/3p4/3P4/2P1PN2/PP1NBPPP/2RR2K1 w - - 0 1',
    correctMove: 'h2h3',
    explanation:
      'h3 is a pure prophylactic move. It stops back-rank motifs and gives the king luft before the heavy pieces become active.',
    plan: 'Remove latent tactical counterplay before improving the rooks.',
    difficulty: 3,
    category: 'advanced',
    conceptType: 'prophylaxis',
  }),
  createExercise('stage-8-advanced-concepts', 'adv-pro-04', {
    title: 'Deny bishop pin before central play',
    fen: 'r1bq1rk1/ppp2ppp/2np1n2/4p3/3PP3/2P2N2/PP1N1PPP/R1BQ1RK1 w - - 0 1',
    correctMove: 'h2h3',
    explanation:
      'h3 keeps ...Bg4 out of the position, which makes e5 breaks and piece coordination much cleaner.',
    plan: 'Take away the pin resource before expanding in the center.',
    difficulty: 3,
    category: 'advanced',
    conceptType: 'prophylaxis',
  }),
  createExercise('stage-8-advanced-concepts', 'adv-pro-05', {
    title: 'Prevent the rook invasion first',
    fen: '2r2rk1/1p2bppp/p1n1pn2/3p4/3P4/1PN1PN2/PB3PPP/2RR2K1 w - - 0 1',
    correctMove: 'g2g3',
    explanation:
      'g3 controls f4 and h4 squares and makes it much harder for Black to switch to kingside pressure.',
    plan: 'Limit the opponent’s rook and bishop activity before taking space elsewhere.',
    difficulty: 4,
    category: 'advanced',
    conceptType: 'prophylaxis',
  }),
  createExercise('stage-8-advanced-concepts', 'adv-zug-01', {
    title: 'Classic triangulation to hand over the move',
    fen: '8/8/8/3k4/3P4/4K3/8/8 w - - 0 1',
    correctMove: 'e3d3',
    explanation:
      'Kd3 keeps the king opposition framework flexible and prepares triangulation. The key idea is to return the move to Black in a worse setup.',
    plan: 'Use king triangulation to create a zugzwang where the opponent must yield key squares.',
    difficulty: 4,
    category: 'advanced',
    conceptType: 'zugzwang',
  }),
  createExercise('stage-8-advanced-concepts', 'adv-zug-02', {
    title: 'Rook endgame waiting move',
    fen: '8/8/8/3k4/3P4/8/3R4/3K4 w - - 0 1',
    correctMove: 'd2d3',
    explanation:
      'Rd3 is a waiting move that preserves everything and asks Black to concede the key file first.',
    plan: 'Keep the structure frozen until the opponent runs out of useful rook and king moves.',
    difficulty: 4,
    category: 'advanced',
    conceptType: 'zugzwang',
  }),
  createExercise('stage-8-advanced-concepts', 'adv-zug-03', {
    title: 'Pawn ending: force the king backward',
    fen: '8/8/8/8/2k5/2P5/3K4/8 w - - 0 1',
    correctMove: 'd2e3',
    explanation:
      'Ke3 shoulders the black king and turns the pawn ending into a pure zugzwang fight over entry squares.',
    plan: 'Take the opposition and force the opponent into the first concession.',
    difficulty: 3,
    category: 'advanced',
    conceptType: 'zugzwang',
  }),
  createExercise('stage-8-advanced-concepts', 'adv-zug-04', {
    title: 'Mate net built with a waiting rook move',
    fen: '7k/8/6K1/6R1/8/8/8/8 w - - 0 1',
    correctMove: 'g5h5',
    explanation:
      'Rh5 is not just a checking move. It leaves Black with no constructive move and turns the position into a mating zugzwang.',
    plan: 'Use a waiting rook move to deprive the king of its last safe square.',
    difficulty: 3,
    category: 'advanced',
    conceptType: 'zugzwang',
  }),
  createExercise('stage-8-advanced-concepts', 'adv-zug-05', {
    title: 'Tight king opposition before the pawn break',
    fen: '8/8/8/3k4/3p4/3P4/4K3/8 w - - 0 1',
    correctMove: 'e2d2',
    explanation:
      'Kd2 keeps the black king boxed in. Once Black is out of waiting moves, White will win the pawn tension.',
    plan: 'Maintain the opposition until the opponent must worsen the pawn structure.',
    difficulty: 4,
    category: 'advanced',
    conceptType: 'zugzwang',
  }),
  createExercise('stage-8-advanced-concepts', 'adv-min-01', {
    title: 'Start the minority attack with b4',
    fen: 'r2q1rk1/pp2bppp/2n1pn2/2pp4/3P4/2P1PN2/PP1NBPPP/R1BQ1RK1 w - - 0 1',
    correctMove: 'b2b4',
    explanation:
      'b4 is the thematic minority-attack lever. White wants b5 to create a backward pawn or open files against c6.',
    plan: 'Use fewer pawns on the wing to provoke a structural weakness in the larger enemy pawn mass.',
    difficulty: 4,
    category: 'advanced',
    conceptType: 'minority-attack',
  }),
  createExercise('stage-8-advanced-concepts', 'adv-min-02', {
    title: 'Prepare b5 by improving the rook first',
    fen: '2r2rk1/pp2bppp/2n1pn2/2pp4/3P4/2P1PN2/PP1NBPPP/2RR2K1 w - - 0 1',
    correctMove: 'a1b1',
    explanation:
      'Rb1 lines up behind the b-pawn so the minority attack can be carried out with tactical support.',
    plan: 'Improve the heavy pieces before opening files with the minority attack.',
    difficulty: 4,
    category: 'advanced',
    conceptType: 'minority-attack',
  }),
  createExercise('stage-8-advanced-concepts', 'adv-min-03', {
    title: 'Fix the queenside before the pawn break',
    fen: '2rq1rk1/pp3ppp/2n1pn2/2pp4/2PP4/2N1PN2/PP3PPP/R1BQ1RK1 w - - 0 1',
    correctMove: 'a2a3',
    explanation:
      'a3 prevents ...Nb4 and supports b4. White should make the pawn break impossible to challenge tactically before pushing.',
    plan: 'Complete the restraints first, then launch the minority attack under favorable conditions.',
    difficulty: 3,
    category: 'advanced',
    conceptType: 'minority-attack',
  }),
  createExercise('stage-8-advanced-concepts', 'adv-min-04', {
    title: 'Push b5 to create a c-file target',
    fen: 'r2q1rk1/pp2bppp/2n1pn2/2pp4/1P1P4/2P1PN2/P2NBPPP/R1BQ1RK1 w - - 0 1',
    correctMove: 'b4b5',
    explanation:
      'b5 challenges the c6 pawn chain directly and aims to leave Black with a long-term weakness on c6 or c5.',
    plan: 'Trade wing pawns for structural damage, not for a direct tactical blow.',
    difficulty: 4,
    category: 'advanced',
    conceptType: 'minority-attack',
  }),
  createExercise('stage-8-advanced-concepts', 'adv-min-05', {
    title: 'Double rooks before opening the b-file',
    fen: '2r2rk1/pp2bppp/2n1pn2/2pp4/3P4/2P1PN2/PP1NBPPP/R4RK1 w - - 0 1',
    correctMove: 'f1b1',
    explanation:
      'Rb1 adds another attacker to the b-file and makes every future pawn break more forceful.',
    plan: 'Maximize file pressure before opening the queenside structure.',
    difficulty: 4,
    category: 'advanced',
    conceptType: 'minority-attack',
  }),
  createExercise('stage-8-advanced-concepts', 'adv-bpn-01', {
    title: 'Open the board for the bishop pair',
    fen: 'r1bq1rk1/pp3ppp/2n1pn2/2bp4/3PP3/2N2N2/PP3PPP/R1BQ1RK1 w - - 0 1',
    correctMove: 'e4e5',
    explanation:
      'The bishop pair becomes stronger as lines open. e5 gains space and prepares a more dynamic board where bishops outrange knights.',
    plan: 'Transform the position toward open diagonals where the bishops dominate.',
    difficulty: 4,
    category: 'advanced',
    conceptType: 'bishop-pair',
  }),
  createExercise('stage-8-advanced-concepts', 'adv-bpn-02', {
    title: 'Improve the dark-squared bishop before exchanges',
    fen: 'r2q1rk1/pp2bppp/2n1pn2/3p4/3P4/2PBPN2/PP3PPP/R1BQ1RK1 w - - 0 1',
    correctMove: 'c3d2',
    explanation:
      'Bd2 coordinates the bishops and prepares e4 or c4. The bishop pair thrives on harmony before the structure opens.',
    plan: 'Centralize both bishops so open lines will favor them instead of the knights.',
    difficulty: 3,
    category: 'advanced',
    conceptType: 'bishop-pair',
  }),
  createExercise('stage-8-advanced-concepts', 'adv-bpn-03', {
    title: 'Seize the long diagonal for the bishop pair',
    fen: 'r1bq1rk1/pp1n1ppp/2p1pn2/3p4/3P4/2N1PN2/PPQ1BPPP/R1B2RK1 w - - 0 1',
    correctMove: 'b2b3',
    explanation:
      'b3 and Bb2 give the bishop pair real scope. Knights cannot match that reach once the long diagonal opens.',
    plan: 'Give the bishops long diagonals before fixing the center.',
    difficulty: 3,
    category: 'advanced',
    conceptType: 'bishop-pair',
  }),
  createExercise('stage-8-advanced-concepts', 'adv-bpn-04', {
    title: 'Trade the knight defender and keep both bishops',
    fen: 'r2q1rk1/pp1n1ppp/2pbpn2/3p4/3P4/2N1PN2/PPQ1BPPP/R1B2RK1 w - - 0 1',
    correctMove: 'c3b5',
    explanation:
      'Nb5 pressures d6 and c7, but the deeper point is to drag a knight exchange that leaves the bishops with freer diagonals.',
    plan: 'Trade into a structure where the bishop pair becomes the dominant long-range force.',
    difficulty: 4,
    category: 'advanced',
    conceptType: 'bishop-pair',
  }),
  createExercise('stage-8-advanced-concepts', 'adv-bpn-05', {
    title: 'Centralize the bishops before the break',
    fen: '2r2rk1/pp2bppp/2n1pn2/3p4/3P4/2P1PN2/PP1NBPPP/2RQ1RK1 w - - 0 1',
    correctMove: 'd2e1',
    explanation:
      'Be1 keeps both bishops flexible and ready for e4 or c4. That coordination matters more than an immediate knight hop.',
    plan: 'Improve the bishop pair first so the next structural break benefits them immediately.',
    difficulty: 4,
    category: 'advanced',
    conceptType: 'bishop-pair',
  }),
  createExercise('stage-8-advanced-concepts', 'adv-sac-01', {
    title: 'Queen for two rooks conversion',
    fen: '6k1/5ppp/8/8/8/6Q1/5PPP/6RK w - - 0 1',
    correctMove: 'g3b8',
    explanation:
      'The queen move starts a forcing line where material balance is secondary to the quality and coordination of the resulting pieces.',
    plan: 'Accept an unusual material balance when it leads to a technically winning coordination.',
    difficulty: 5,
    category: 'advanced',
    conceptType: 'complex-sacrifice',
  }),
  createExercise('stage-8-advanced-concepts', 'adv-sac-02', {
    title: 'Piece for the central pawn mass',
    fen: 'r2q1rk1/ppp2ppp/2n2n2/3pp3/3PP3/2P2N2/PP1N1PPP/R1BQ1RK1 w - - 0 1',
    correctMove: 'd4e5',
    explanation:
      'dxe5 is justified because opening the center and mobilizing the pawn mass creates long-term compensation beyond a single piece count.',
    plan: 'Trade material for a dominant center and active pieces.',
    difficulty: 4,
    category: 'advanced',
    conceptType: 'complex-sacrifice',
  }),
  createExercise('stage-8-advanced-concepts', 'adv-sac-03', {
    title: 'Exchange sacrifice to dominate dark squares',
    fen: '2r2rk1/pp2bppp/2n1pn2/3p4/3P4/2P1PN2/PP1NBPPP/2RR2K1 w - - 0 1',
    correctMove: 'c1c2',
    explanation:
      'Rc2 is the prelude to a thematic exchange sacrifice on c8 or c6. The positional return lies in square domination, not immediate tactics.',
    plan: 'Prepare an exchange sacrifice that leaves the opponent with a passive structure and weak dark squares.',
    difficulty: 5,
    category: 'advanced',
    conceptType: 'complex-sacrifice',
  }),
];

const stages = stageCatalog.map((stage) => ({
  ...stage,
  exercises: exercises.filter((exercise) => exercise.stageId === stage.id),
}));

export const magnusTrainingCurriculum = {
  version: 'phase-5-2026-05-29',
  title: 'Carlos Magnusen Training Curriculum',
  stages,
};

export function getCurriculumStage(stageId) {
  return stages.find((stage) => stage.id === stageId) ?? null;
}

export function listCurriculumExercises(stageId = null) {
  if (!stageId) {
    return [...exercises];
  }

  return exercises.filter((exercise) => exercise.stageId === stageId);
}

export function normalizeRitualName(value, fallback = 'daily-tactics') {
  const normalized = normalizeText(value).toLowerCase();

  if (!normalized) {
    return fallback;
  }

  if (
    normalized.includes('start-auto-train') ||
    normalized.includes('auto-train-start')
  ) {
    return 'start-auto-train';
  }

  if (
    normalized.includes('stop-auto-train') ||
    normalized.includes('auto-train-stop')
  ) {
    return 'stop-auto-train';
  }

  if (
    normalized.includes('auto-train-status') ||
    normalized.includes('autonomous-training-status')
  ) {
    return 'auto-train-status';
  }

  if (
    normalized.includes('download-training-data') ||
    normalized.includes('download-pgn') ||
    normalized.includes('training-data-download')
  ) {
    return 'download-training-data';
  }

  if (
    normalized.includes('export-for-cloud') ||
    normalized.includes('cloud-export') ||
    normalized.includes('export-training-data')
  ) {
    return 'export-for-cloud';
  }

  if (
    normalized.includes('sacrifice') ||
    normalized.includes('sacrif') ||
    normalized.includes('жертв')
  ) {
    return 'sacrifice-practice';
  }

  if (
    normalized.includes('engine-evaluation') ||
    normalized.includes('движок') ||
    normalized.includes('stockfish')
  ) {
    return 'engine-evaluation';
  }

  if (
    normalized.includes('analyze-last-game') ||
    normalized.includes('last-game-analysis')
  ) {
    return 'analyze-last-game';
  }

  if (
    normalized.includes('opening-practice') ||
    normalized.includes('opening book') ||
    normalized.includes('дебют')
  ) {
    return 'opening-practice';
  }

  if (
    normalized.includes('endgame-perfection') ||
    normalized.includes('tablebase') ||
    normalized.includes('syzygy')
  ) {
    return 'endgame-perfection';
  }

  if (normalized.includes('endgame') || normalized.includes('эндшп')) {
    return 'endgame-drill';
  }

  if (
    normalized.includes('study-classic-game') ||
    normalized.includes('classic game') ||
    normalized.includes('классическ')
  ) {
    return 'study-classic-game';
  }

  if (
    normalized.includes('tournament-game') ||
    normalized.includes('self-play') ||
    normalized.includes('турнир')
  ) {
    return 'tournament-game';
  }

  if (normalized.includes('lichess-game') || normalized.includes('lichess')) {
    return 'lichess-game';
  }

  if (
    normalized.includes('pressure') ||
    normalized.includes('давлен') ||
    normalized.includes('outpost')
  ) {
    return 'pressure-practice';
  }

  if (normalized.includes('evaluation') || normalized.includes('оценк')) {
    return 'evaluation';
  }

  if (normalized.includes('training-cycle') || normalized.includes('цикл')) {
    return 'training-cycle';
  }

  if (
    normalized.includes('request-vishva-analysis') ||
    normalized.includes('vishva-analysis') ||
    normalized.includes('вишва')
  ) {
    return 'request-vishva-analysis';
  }

  if (
    normalized.includes('progress-report') ||
    normalized.includes('прогресс')
  ) {
    return 'progress-report';
  }

  if (
    normalized.includes('advanced-drill') ||
    normalized.includes('prophyl') ||
    normalized.includes('zugzwang') ||
    normalized.includes('minority') ||
    normalized.includes('bishop pair') ||
    normalized.includes('advanced') ||
    normalized.includes('продвин')
  ) {
    return 'advanced-drill';
  }

  if (
    normalized.includes('review') ||
    normalized.includes('разбор') ||
    normalized.includes('replay')
  ) {
    return 'game-review';
  }

  if (
    normalized.includes('daily') ||
    normalized.includes('tactic') ||
    normalized.includes('тактик')
  ) {
    return 'daily-tactics';
  }

  return fallback;
}

export function inferCurriculumStage(ritualName, templateProgress = {}) {
  const ritual = normalizeRitualName(ritualName);

  if (ritual === 'endgame-drill') {
    return 'stage-5-endgames';
  }

  if (ritual === 'sacrifice-practice') {
    return 'stage-6-sacrifices';
  }

  if (ritual === 'pressure-practice') {
    return 'stage-7-positional-pressure';
  }

  if (ritual === 'advanced-drill') {
    return 'stage-8-advanced-concepts';
  }

  if (ritual === 'game-review') {
    return Number(templateProgress.trainingGames ?? 0) >= 6
      ? 'stage-4-middlegame'
      : 'stage-3-opening-principles';
  }

  if (Number(templateProgress.trainingGames ?? 0) < 2) {
    return 'stage-1-board-literacy';
  }

  if (Number(templateProgress.tacticsSolved ?? 0) < 5) {
    return 'stage-2-tactics';
  }

  if (Number(templateProgress.trainingGames ?? 0) < 8) {
    return 'stage-3-opening-principles';
  }

  return 'stage-4-middlegame';
}

export function selectCurriculumExercise(options = {}) {
  const ritualName = normalizeRitualName(options.ritualName ?? options.topic);
  const stageId =
    options.stageId ??
    inferCurriculumStage(ritualName, options.templateProgress);
  const stage = getCurriculumStage(stageId);
  const stageExercises = stage?.exercises ?? [];

  if (stageExercises.length === 0) {
    throw new Error(`No curriculum exercises available for stage ${stageId}.`);
  }

  const replayMemory = Array.isArray(options.replayMemory)
    ? options.replayMemory
    : [];
  const requestedExerciseId = normalizeText(options.exerciseId);

  if (requestedExerciseId) {
    const explicitExercise = stageExercises.find(
      (exercise) => exercise.id === requestedExerciseId
    );

    if (!explicitExercise) {
      throw new Error(
        `Unknown curriculum exercise ${options.exerciseId} for stage ${stageId}.`
      );
    }

    return {
      ritualName,
      stage,
      exercise: explicitExercise,
    };
  }

  const recentExerciseIds = new Set(
    replayMemory
      .slice(-6)
      .map((entry) => normalizeText(entry.exerciseId))
      .filter(Boolean)
  );
  const preferred = stageExercises.filter(
    (exercise) => !recentExerciseIds.has(exercise.id)
  );
  const pool = preferred.length > 0 ? preferred : stageExercises;
  const dayKey = new Date().toISOString().slice(0, 10);
  const startIndex =
    hashSeed(
      `${options.personalityId ?? 'magnus'}:${ritualName}:${stageId}:${dayKey}:${replayMemory.length}`
    ) % pool.length;

  return {
    ritualName,
    stage,
    exercise: pool[startIndex] ?? pool[0],
  };
}
