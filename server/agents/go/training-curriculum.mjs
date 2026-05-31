function normalizeText(value) {
  return String(value ?? '').trim();
}

const stages = [
  {
    id: 'go-stage-1-corners',
    title: 'Go Stage 1 - Corner priorities',
    exercises: [],
  },
  {
    id: 'go-stage-2-life-death',
    title: 'Go Stage 2 - Life and death',
    exercises: [],
  },
  {
    id: 'go-stage-3-endgame',
    title: 'Go Stage 3 - Endgame sente',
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
  createExercise('go-stage-1-corners', 'go-01', {
    title: 'Claim the 4-4 point',
    position: '9x9 board, empty position, Black to play.',
    correctAnswer: 'D4',
    plan: 'Take an efficient corner point before fighting starts.',
    explanation: 'The 4-4 point is the cleanest whole-board opening move.',
    difficulty: 1,
    category: 'opening',
  }),
  createExercise('go-stage-1-corners', 'go-02', {
    title: 'Approach from the opposite corner',
    position: '9x9 board, Black stone on D4, White to play.',
    correctAnswer: 'F6',
    plan: 'Balance the opening by taking another corner-facing point.',
    explanation:
      'F6 is a symmetric corner claim that keeps the whole board open.',
    difficulty: 1,
    category: 'opening',
  }),
  createExercise('go-stage-2-life-death', 'go-03', {
    title: 'Connect the cutting stones',
    position: 'Black chains at C3 and E3 with a cut at D3, Black to play.',
    correctAnswer: 'D3',
    plan: 'Fix the cut before attacking elsewhere.',
    explanation:
      'Connection is urgent because the split chain will collapse otherwise.',
    difficulty: 2,
    category: 'connection',
  }),
  createExercise('go-stage-2-life-death', 'go-04', {
    title: 'Take the vital point of the eye space',
    position: 'White group enclosed around E5 with one eye, Black to play.',
    correctAnswer: 'E5',
    plan: 'Occupy the vital point to reduce White eye shape.',
    explanation:
      'Playing the vital point is the standard life-and-death priority.',
    difficulty: 2,
    category: 'life-and-death',
  }),
  createExercise('go-stage-3-endgame', 'go-05', {
    title: 'Take the sente edge point',
    position: 'Late 9x9 endgame, open edge reduction at B1, Black to play.',
    correctAnswer: 'B1',
    plan: 'Secure the sente endgame before the opponent takes it.',
    explanation: 'B1 is the highest-value local endgame point in the position.',
    difficulty: 3,
    category: 'endgame',
  }),
  createExercise('go-stage-3-endgame', 'go-06', {
    title: 'Reduce the edge from sente',
    position: 'Late 9x9 endgame, White edge framework at H1-H3, White to play.',
    correctAnswer: 'H2',
    plan: 'Take the forcing point that preserves local sente.',
    explanation: 'H2 is the forcing reduction before yose gets smaller.',
    difficulty: 3,
    category: 'endgame',
  }),
];

for (const stage of stages) {
  stage.exercises = exercises.filter(
    (exercise) => exercise.stageId === stage.id
  );
}

export function getGoStage(stageId) {
  return stages.find((stage) => stage.id === stageId) ?? null;
}

export function selectGoExercise(options = {}) {
  const domainProgress = options.templateProgress?.domainProgress?.go ?? {};
  const sessionsRun = Number(domainProgress.sessionsRun ?? 0);
  const requestedStageId = normalizeText(options.stageId);
  const requestedExerciseId = normalizeText(options.exerciseId);
  const stageId =
    requestedStageId ||
    (sessionsRun < 2
      ? 'go-stage-1-corners'
      : sessionsRun < 4
        ? 'go-stage-2-life-death'
        : 'go-stage-3-endgame');
  const stage = getGoStage(stageId);
  const stageExercises = stage?.exercises ?? [];

  if (requestedExerciseId) {
    const exercise = stageExercises.find(
      (entry) => entry.id === requestedExerciseId
    );

    if (!exercise) {
      throw new Error(`Unknown Go exercise ${requestedExerciseId}.`);
    }

    return { stage, exercise };
  }

  const replayIds = new Set(
    (Array.isArray(options.replayMemory) ? options.replayMemory : [])
      .filter((entry) => entry.domain === 'go')
      .map((entry) => entry.exerciseId)
  );
  const exercise =
    stageExercises.find((entry) => !replayIds.has(entry.id)) ??
    stageExercises[0];

  return { stage, exercise };
}
