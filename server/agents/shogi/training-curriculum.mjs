function normalizeText(value) {
  return String(value ?? '').trim();
}

const stages = [
  {
    id: 'shogi-stage-1-development',
    title: 'Shogi Stage 1 - Development',
    exercises: [],
  },
  {
    id: 'shogi-stage-2-tactics',
    title: 'Shogi Stage 2 - Tactical pressure',
    exercises: [],
  },
  {
    id: 'shogi-stage-3-castles',
    title: 'Shogi Stage 3 - Castle transitions',
    exercises: [],
  },
];

function createExercise(stageId, id, fields) {
  return {
    ...fields,
    id,
    stageId,
  };
}

const exercises = [
  createExercise('shogi-stage-1-development', 'shg-01', {
    title: 'Open the rook file',
    position: 'Start position, sente to play.',
    correctAnswer: '7g7f',
    plan: 'Advance the pawn in front of the rook to claim space.',
    explanation: '7g7f is the most standard first developing move for sente.',
    difficulty: 1,
    category: 'development',
  }),
  createExercise('shogi-stage-1-development', 'shg-02', {
    title: 'Mirror the file opening',
    position: 'After 7g7f, gote to play.',
    correctAnswer: '3c3d',
    plan: 'Answer by opening the bishop file and keeping flexibility.',
    explanation: '3c3d is a common balancing move for gote.',
    difficulty: 1,
    category: 'development',
  }),
  createExercise('shogi-stage-2-tactics', 'shg-03', {
    title: 'Push the silver into attack range',
    position: 'Mid-opening structure with silver ready on 6h, sente to play.',
    correctAnswer: '6h6g',
    plan: 'Improve the silver before starting exchanges.',
    explanation: '6h6g develops the silver toward both defense and attack.',
    difficulty: 2,
    category: 'tactics',
  }),
  createExercise('shogi-stage-2-tactics', 'shg-04', {
    title: 'Prepare a pawn exchange',
    position: 'Open rook file with pressure on 2f, gote to play.',
    correctAnswer: '2c2d',
    plan: 'Contest the file before the opponent gains initiative.',
    explanation: '2c2d is the standard reply to stabilize the file.',
    difficulty: 2,
    category: 'file-pressure',
  }),
  createExercise('shogi-stage-3-castles', 'shg-05', {
    title: 'Start Mino castle transition',
    position: 'Ranging-rook setup with king on 5i, sente to play.',
    correctAnswer: '6i7h',
    plan: 'Move the king toward the Mino structure before fighting.',
    explanation: '6i7h is the natural first step into a Mino castle shell.',
    difficulty: 3,
    category: 'castle',
  }),
  createExercise('shogi-stage-3-castles', 'shg-06', {
    title: 'Reinforce the castle with gold',
    position: 'King already on 7h, sente to play.',
    correctAnswer: '5i6h',
    plan: 'Bring the gold closer to the king before exchanging pieces.',
    explanation: '5i6h supports the king and completes a safer shell.',
    difficulty: 3,
    category: 'castle',
  }),
];

for (const stage of stages) {
  stage.exercises = exercises.filter(
    (exercise) => exercise.stageId === stage.id
  );
}

export function getShogiStage(stageId) {
  return stages.find((stage) => stage.id === stageId) ?? null;
}

export function selectShogiExercise(options = {}) {
  const domainProgress = options.templateProgress?.domainProgress?.shogi ?? {};
  const sessionsRun = Number(domainProgress.sessionsRun ?? 0);
  const requestedStageId = normalizeText(options.stageId);
  const requestedExerciseId = normalizeText(options.exerciseId);
  const stageId =
    requestedStageId ||
    (sessionsRun < 2
      ? 'shogi-stage-1-development'
      : sessionsRun < 4
        ? 'shogi-stage-2-tactics'
        : 'shogi-stage-3-castles');
  const stage = getShogiStage(stageId);
  const stageExercises = stage?.exercises ?? [];

  if (requestedExerciseId) {
    const exercise = stageExercises.find(
      (entry) => entry.id === requestedExerciseId
    );

    if (!exercise) {
      throw new Error(`Unknown Shogi exercise ${requestedExerciseId}.`);
    }

    return { stage, exercise };
  }

  const replayIds = new Set(
    (Array.isArray(options.replayMemory) ? options.replayMemory : [])
      .filter((entry) => entry.domain === 'shogi')
      .map((entry) => entry.exerciseId)
  );
  const exercise =
    stageExercises.find((entry) => !replayIds.has(entry.id)) ??
    stageExercises[0];

  return { stage, exercise };
}
