const DEFAULT_LICHESS_API_BASE_URL = 'https://lichess.org/api';

const fixtureGames = {
  'opera-miniature': {
    gameId: 'fixture-opera-miniature',
    source: 'fixture',
    site: 'lichess.org',
    status: 'mate',
    magnusColor: 'white',
    opponent: 'fixture-duke',
    event: 'Fixture Opera Miniature',
    opening: 'Italian Game',
    result: '1-0',
    moves: [
      'e2e4',
      'e7e5',
      'g1f3',
      'd7d6',
      'd2d4',
      'c8g4',
      'd4e5',
      'g4f3',
      'd1f3',
      'd6e5',
      'f1c4',
      'g8f6',
      'f3b3',
      'd8e7',
      'b1c3',
      'c7c6',
      'c1g5',
      'b7b5',
      'c3b5',
      'c6b5',
      'c4b5',
      'b8d7',
      'e1c1',
      'a8d8',
      'd1d7',
      'd8d7',
      'h1d1',
      'e7e6',
      'b5d7',
      'f6d7',
      'b3b8',
      'd7b8',
      'd1d8',
    ],
  },
  'caro-structure': {
    gameId: 'fixture-caro-structure',
    source: 'fixture',
    site: 'lichess.org',
    status: 'resign',
    magnusColor: 'black',
    opponent: 'fixture-club-player',
    event: 'Fixture Caro Structure',
    opening: 'Caro-Kann Defence',
    result: '0-1',
    moves: [
      'e2e4',
      'c7c6',
      'd2d4',
      'd7d5',
      'b1c3',
      'd5e4',
      'c3e4',
      'c8f5',
      'e4g3',
      'f5g6',
      'g1f3',
      'b8d7',
      'h2h4',
      'h7h6',
      'h4h5',
      'g6h7',
      'f1d3',
      'h7d3',
      'd1d3',
      'e7e6',
      'c1d2',
      'g8f6',
      'e1c1',
      'f8e7',
    ],
  },
};

function normalizeText(value) {
  return String(value ?? '').trim();
}

function normalizeMoves(value) {
  return Array.isArray(value)
    ? value.map((entry) => normalizeText(entry)).filter(Boolean)
    : [];
}

function normalizeColor(value, fallback = 'white') {
  const normalized = normalizeText(value).toLowerCase();
  return normalized === 'black' ? 'black' : fallback;
}

function resolveApiBaseUrl(options = {}) {
  return (
    normalizeText(options.apiBaseUrl) ||
    normalizeText(process.env.LICHESS_API_BASE_URL) ||
    DEFAULT_LICHESS_API_BASE_URL
  );
}

function resolveToken(options = {}) {
  return (
    normalizeText(options.token) || normalizeText(process.env.LICHESS_API_TOKEN)
  );
}

function resolveUsername(options = {}) {
  return (
    normalizeText(options.username) ||
    normalizeText(process.env.LICHESS_USERNAME) ||
    null
  );
}

function buildHeaders(options = {}) {
  const headers = {
    Accept: 'application/x-ndjson',
    'User-Agent': 'pantheon-magnus-lichess-bridge',
  };
  const token = resolveToken(options);

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  if (options.contentType) {
    headers['Content-Type'] = options.contentType;
  }

  return headers;
}

function ensureToken(options = {}) {
  const token = resolveToken(options);

  if (!token) {
    throw new Error(
      'Lichess API token is required. Set LICHESS_API_TOKEN or pass token explicitly.'
    );
  }

  return token;
}

async function fetchNdjson(pathname, options = {}) {
  const response = await fetch(`${resolveApiBaseUrl(options)}${pathname}`, {
    method: options.method ?? 'GET',
    headers: buildHeaders(options),
    body: options.body,
    signal: options.signal,
  });

  if (!response.ok) {
    throw new Error(
      `Lichess request failed (${response.status} ${response.statusText}) for ${pathname}.`
    );
  }

  const text = await response.text();

  return text
    .split(/\r?\n/)
    .map((line) => normalizeText(line))
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

function cloneFixture(fixtureId) {
  const fixture = fixtureGames[fixtureId];

  if (!fixture) {
    throw new Error(`Unknown Lichess fixture: ${fixtureId}`);
  }

  return {
    ...fixture,
    moves: [...fixture.moves],
  };
}

function parseTopicOptions(topic = '') {
  const normalized = normalizeText(topic).toLowerCase();
  const fixtureId =
    normalized.match(/fixture\s*[:=]\s*([a-z0-9-]+)/)?.[1] ?? null;
  const gameId = normalized.match(/game\s*[:=]\s*([a-z0-9]+)/)?.[1] ?? null;
  const color = normalized.match(/color\s*[:=]\s*(white|black)/)?.[1] ?? null;

  return {
    fixtureId,
    gameId,
    magnusColor: color,
  };
}

function normalizeLiveGame(game, username = null) {
  const full = game?.type === 'gameFull' ? game : null;
  const state = game?.type === 'gameState' ? game : (full?.state ?? null);
  const whiteId = normalizeText(
    full?.white?.id ?? full?.white?.name
  ).toLowerCase();
  const blackId = normalizeText(
    full?.black?.id ?? full?.black?.name
  ).toLowerCase();
  const normalizedUsername = normalizeText(username).toLowerCase();
  const magnusColor =
    normalizedUsername && normalizedUsername === blackId
      ? 'black'
      : normalizedUsername && normalizedUsername === whiteId
        ? 'white'
        : 'white';

  return {
    gameId: normalizeText(full?.id ?? game?.id),
    source: 'lichess-live',
    site: 'lichess.org',
    status: normalizeText(state?.status ?? full?.status) || 'started',
    magnusColor,
    opponent:
      magnusColor === 'white'
        ? normalizeText(full?.black?.name ?? full?.black?.id) || 'unknown'
        : normalizeText(full?.white?.name ?? full?.white?.id) || 'unknown',
    event: normalizeText(full?.event) || 'Lichess Bot Game',
    opening: normalizeText(full?.opening?.name) || null,
    result: normalizeText(full?.winner)
      ? full.winner === 'white'
        ? '1-0'
        : '0-1'
      : '*',
    initialFen:
      normalizeText(full?.initialFen) &&
      normalizeText(full?.initialFen).toLowerCase() !== 'startpos'
        ? normalizeText(full.initialFen)
        : null,
    moves: normalizeText(state?.moves).split(/\s+/).filter(Boolean),
  };
}

export function isLichessConfigured(options = {}) {
  return Boolean(resolveToken(options));
}

export function listLichessFixtures() {
  return Object.keys(fixtureGames).map((fixtureId) => cloneFixture(fixtureId));
}

export async function getLichessAccount(options = {}) {
  ensureToken(options);
  const [account] = await fetchNdjson('/account', {
    ...options,
    headers: undefined,
  });

  return account ?? null;
}

export async function listLichessActiveGames(options = {}) {
  ensureToken(options);
  const entries = await fetchNdjson('/account/playing', options);
  const payload = entries[0] ?? {};
  return Array.isArray(payload.nowPlaying) ? payload.nowPlaying : [];
}

export async function getLichessLiveGame(gameId, options = {}) {
  ensureToken(options);
  const entries = await fetchNdjson(`/bot/game/stream/${gameId}`, options);
  const full = entries.find((entry) => entry?.type === 'gameFull') ?? null;
  const state =
    entries.find((entry) => entry?.type === 'gameState') ?? full?.state ?? null;

  if (!full && !state) {
    throw new Error(`Lichess did not return game state for ${gameId}.`);
  }

  return normalizeLiveGame(full ?? state, resolveUsername(options));
}

export async function submitLichessMove(gameId, move, options = {}) {
  ensureToken(options);
  const normalizedMove = normalizeText(move).toLowerCase();

  if (!normalizedMove) {
    throw new Error('submitLichessMove requires a non-empty move string.');
  }

  const response = await fetch(
    `${resolveApiBaseUrl(options)}/bot/game/${gameId}/move/${normalizedMove}`,
    {
      method: 'POST',
      headers: buildHeaders({
        ...options,
        contentType: 'application/x-www-form-urlencoded',
      }),
      signal: options.signal,
    }
  );

  if (!response.ok) {
    throw new Error(
      `Lichess move submission failed (${response.status} ${response.statusText}) for game ${gameId}.`
    );
  }

  return {
    ok: true,
    gameId,
    move: normalizedMove,
  };
}

export async function resolveLichessGame(params = {}) {
  const topicOptions = parseTopicOptions(params.topic);
  const fixtureId =
    normalizeText(params.fixtureId) || topicOptions.fixtureId || null;

  if (fixtureId) {
    return cloneFixture(fixtureId);
  }

  if (params.game && typeof params.game === 'object') {
    return {
      gameId: normalizeText(params.game.gameId) || 'manual-lichess-game',
      source: normalizeText(params.game.source) || 'manual',
      site: normalizeText(params.game.site) || 'lichess.org',
      status: normalizeText(params.game.status) || 'started',
      magnusColor: normalizeColor(
        params.game.magnusColor,
        normalizeColor(topicOptions.magnusColor)
      ),
      opponent: normalizeText(params.game.opponent) || 'unknown',
      event: normalizeText(params.game.event) || 'Manual Lichess Game',
      opening: normalizeText(params.game.opening) || null,
      result: normalizeText(params.game.result) || '*',
      initialFen: normalizeText(params.game.initialFen) || null,
      moves: normalizeMoves(params.game.moves),
    };
  }

  const explicitGameId =
    normalizeText(params.gameId) || topicOptions.gameId || null;
  const liveGameId =
    explicitGameId || normalizeText(process.env.LICHESS_ACTIVE_GAME_ID);

  if (liveGameId) {
    return getLichessLiveGame(liveGameId, params);
  }

  const activeGames = await listLichessActiveGames(params);
  const activeGame = activeGames[0] ?? null;

  if (!activeGame?.gameId && !activeGame?.id) {
    throw new Error(
      'No active Lichess game is available. Provide gameId, fixtureId, or set LICHESS_ACTIVE_GAME_ID.'
    );
  }

  return getLichessLiveGame(activeGame.gameId ?? activeGame.id, params);
}
