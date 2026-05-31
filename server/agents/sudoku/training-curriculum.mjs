function normalizeText(value) {
  return String(value ?? '').trim();
}

const stages = [
  {
    id: 'sudoku-stage-1-basics',
    title: 'Sudoku Stage 1 - Singles',
    exercises: [],
  },
  {
    id: 'sudoku-stage-2-patterns',
    title: 'Sudoku Stage 2 - Candidate patterns',
    exercises: [],
  },
  {
    id: 'sudoku-stage-3-advanced',
    title: 'Sudoku Stage 3 - Advanced eliminations',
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
  createExercise('sudoku-stage-1-basics', 'sdk-01', {
    title: 'Open single in row one',
    position:
      '53.678912/672195348/198342567/859761423/426853791/713924856/961537284/287419635/345286179',
    correctAnswer: 'r1c3=4',
    plan: 'Fill the only missing digit in the first row.',
    explanation: 'Only digit 4 is missing from row 1.',
    difficulty: 1,
    category: 'singles',
  }),
  createExercise('sudoku-stage-1-basics', 'sdk-02', {
    title: 'Column single in the center',
    position:
      '534678912/672195348/198342567/859761423/4268.3791/713924856/961537284/287419635/345286179',
    correctAnswer: 'r5c5=5',
    plan: 'Resolve the single missing digit in the middle box.',
    explanation: 'Row 5 and column 5 leave only digit 5.',
    difficulty: 1,
    category: 'singles',
  }),
  createExercise('sudoku-stage-2-patterns', 'sdk-03', {
    title: 'Hidden single after row scan',
    position:
      '.34678912/672195348/198342567/859761423/426853791/713924856/961537284/287419635/345286179',
    correctAnswer: 'r1c1=5',
    plan: 'Scan row and box candidates before placing a digit.',
    explanation: 'The top-left box leaves only digit 5 for r1c1.',
    difficulty: 2,
    category: 'hidden-single',
  }),
  createExercise('sudoku-stage-2-patterns', 'sdk-04', {
    title: 'Box-line interaction',
    position:
      '534678912/672195348/198342567/859761423/426853791/713924856/961537284/2874196.5/345286179',
    correctAnswer: 'r8c8=3',
    plan: 'Use box-line interaction to resolve the last empty cell.',
    explanation: 'Only digit 3 fits in row 8 column 8.',
    difficulty: 2,
    category: 'box-line',
  }),
  createExercise('sudoku-stage-3-advanced', 'sdk-05', {
    title: 'Advanced cleanup from sparse grid',
    position:
      '53.67.912/672195348/198342567/859761423/426853791/713924856/961537284/287419635/3452861.9',
    correctAnswer: 'r1c6=8',
    plan: 'Combine row and column elimination on a sparse row.',
    explanation: 'Column 6 admits only digit 8 for row 1.',
    difficulty: 3,
    category: 'elimination',
  }),
  createExercise('sudoku-stage-3-advanced', 'sdk-06', {
    title: 'Final candidate squeeze',
    position:
      '534678912/672195348/198342567/859761423/426853791/713924856/961537284/287419635/34528.179',
    correctAnswer: 'r9c6=6',
    plan: 'Use the remaining candidates in the final row.',
    explanation: 'Only digit 6 completes row 9.',
    difficulty: 3,
    category: 'candidate-priority',
  }),
];

for (const stage of stages) {
  stage.exercises = exercises.filter(
    (exercise) => exercise.stageId === stage.id
  );
}

export function listSudokuExercises(stageId = null) {
  return stageId
    ? exercises.filter((exercise) => exercise.stageId === stageId)
    : [...exercises];
}

export function getSudokuStage(stageId) {
  return stages.find((stage) => stage.id === stageId) ?? null;
}

export function selectSudokuExercise(options = {}) {
  const domainProgress = options.templateProgress?.domainProgress?.sudoku ?? {};
  const sessionsRun = Number(domainProgress.sessionsRun ?? 0);
  const requestedStageId = normalizeText(options.stageId);
  const requestedExerciseId = normalizeText(options.exerciseId);
  const stageId =
    requestedStageId ||
    (sessionsRun < 2
      ? 'sudoku-stage-1-basics'
      : sessionsRun < 4
        ? 'sudoku-stage-2-patterns'
        : 'sudoku-stage-3-advanced');
  const stage = getSudokuStage(stageId);
  const stageExercises = stage?.exercises ?? [];

  if (requestedExerciseId) {
    const exercise = stageExercises.find(
      (entry) => entry.id === requestedExerciseId
    );

    if (!exercise) {
      throw new Error(`Unknown Sudoku exercise ${requestedExerciseId}.`);
    }

    return { stage, exercise };
  }

  const replayIds = new Set(
    (Array.isArray(options.replayMemory) ? options.replayMemory : [])
      .filter((entry) => entry.domain === 'sudoku')
      .map((entry) => entry.exerciseId)
  );
  const exercise =
    stageExercises.find((entry) => !replayIds.has(entry.id)) ??
    stageExercises[0];

  return { stage, exercise };
}
