function normalizeText(value) {
  return String(value ?? '').trim();
}

export function normalizeGameSolverRitualName(
  value,
  fallback = 'sudoku-drill'
) {
  const normalized = normalizeText(value).toLowerCase();

  if (!normalized) {
    return fallback;
  }

  if (
    normalized.includes('game-progress') ||
    normalized.includes('multi-game')
  ) {
    return 'game-progress';
  }

  if (normalized.includes('shogi')) {
    return 'shogi-drill';
  }

  if (normalized.includes('sudoku')) {
    return 'sudoku-drill';
  }

  if (
    normalized.includes('go') ||
    normalized.includes('weiqi') ||
    normalized.includes('baduk')
  ) {
    return 'go-drill';
  }

  return fallback;
}

export function getGameSolverDomainForRitual(ritualName) {
  const normalized = normalizeGameSolverRitualName(ritualName);

  if (normalized === 'sudoku-drill') {
    return 'sudoku';
  }

  if (normalized === 'go-drill') {
    return 'go';
  }

  if (normalized === 'shogi-drill') {
    return 'shogi';
  }

  return 'games';
}
