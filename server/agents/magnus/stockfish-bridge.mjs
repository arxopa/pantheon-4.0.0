import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_BUNDLED_COMMAND = path.join(MODULE_DIR, 'bin', 'stockfish');

function normalizeText(value) {
  return String(value ?? '').trim();
}

function toErrorMessage(error) {
  return error instanceof Error
    ? error.message
    : String(error ?? 'Unknown error');
}

function resolveCommand(options = {}) {
  return (
    normalizeText(options.command) ||
    normalizeText(process.env.STOCKFISH_PATH) ||
    (existsSync(DEFAULT_BUNDLED_COMMAND) ? DEFAULT_BUNDLED_COMMAND : '') ||
    'stockfish'
  );
}

function resolveTimeoutMs(options = {}) {
  return Math.max(
    1000,
    Math.min(60000, Number(options.timeoutMs ?? 15000) || 15000)
  );
}

function resolveDepth(options = {}) {
  return Math.max(1, Math.min(30, Number(options.depth ?? 15) || 15));
}

function parseEvaluationScore(output = '') {
  const matches = [...String(output).matchAll(/score\s+(cp|mate)\s+(-?\d+)/g)];
  const last = matches.at(-1);

  if (!last) {
    return null;
  }

  const scoreType = last[1];
  const scoreValue = Number(last[2]);

  if (!Number.isFinite(scoreValue)) {
    return null;
  }

  return {
    scoreType,
    scoreValue,
    verdict:
      scoreType === 'mate'
        ? scoreValue > 0
          ? `white mates in ${Math.abs(scoreValue)}`
          : `black mates in ${Math.abs(scoreValue)}`
        : scoreValue > 120
          ? 'white wins'
          : scoreValue < -120
            ? 'black wins'
            : 'draw',
  };
}

function buildPositionCommand(position = {}) {
  const initialFen = normalizeText(position.initialFen);
  const moves = Array.isArray(position.moves)
    ? position.moves.map((entry) => normalizeText(entry)).filter(Boolean)
    : [];
  const base = initialFen ? `position fen ${initialFen}` : 'position startpos';

  return moves.length > 0 ? `${base} moves ${moves.join(' ')}` : base;
}

function createStockfishSession(options = {}) {
  const command = resolveCommand(options);
  const timeoutMs = resolveTimeoutMs(options);
  const child = spawn(command, [], {
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  let stdout = '';
  let stderr = '';

  const send = (line) => {
    child.stdin.write(`${line}\n`);
  };

  const waitForLine = (matcher, label) =>
    new Promise((resolve, reject) => {
      let resolved = false;
      let localBuffer = stdout;

      const cleanup = () => {
        child.stdout.off('data', onData);
        child.off('error', onError);
        child.off('exit', onExit);
        clearTimeout(timerId);
      };

      const settle = (callback, value) => {
        if (resolved) {
          return;
        }

        resolved = true;
        cleanup();
        callback(value);
      };

      const checkBuffer = () => {
        const lines = localBuffer.split(/\r?\n/);

        for (const line of lines) {
          const normalized = normalizeText(line);

          if (!normalized) {
            continue;
          }

          const match = matcher(normalized, lines);

          if (match) {
            settle(resolve, {
              line: normalized,
              match,
              stdout: localBuffer,
              stderr,
            });
            return true;
          }
        }

        return false;
      };

      const timerId = setTimeout(() => {
        settle(
          reject,
          new Error(`Stockfish timed out while waiting for ${label}.`)
        );
      }, timeoutMs);

      const onData = (chunk) => {
        const text = chunk.toString();
        stdout += text;
        localBuffer += text;
        checkBuffer();
      };

      const onError = (error) => {
        settle(
          reject,
          new Error(
            `Failed to communicate with Stockfish using command "${command}": ${toErrorMessage(error)}`
          )
        );
      };

      const onExit = (code) => {
        settle(
          reject,
          new Error(
            `Stockfish exited while waiting for ${label} (code ${code ?? 'unknown'}). ${normalizeText(stderr)}`
          )
        );
      };

      child.stdout.on('data', onData);
      child.on('error', onError);
      child.on('exit', onExit);
      checkBuffer();
    });

  const close = () => {
    try {
      child.kill('SIGTERM');
    } catch {
      // Best-effort shutdown only.
    }
  };

  child.stderr.on('data', (chunk) => {
    stderr += chunk.toString();
  });

  return {
    command,
    timeoutMs,
    child,
    send,
    waitForLine,
    close,
    getStdout() {
      return stdout;
    },
    getStderr() {
      return stderr;
    },
  };
}

async function initializeSession(session) {
  session.send('uci');
  await session.waitForLine((line) => line === 'uciok', 'uciok');
  session.send('isready');
  await session.waitForLine((line) => line === 'readyok', 'readyok');
}

export async function getBestMove(fen, options = {}) {
  const depth = resolveDepth(options);
  const session = createStockfishSession(options);

  try {
    await initializeSession(session);
    session.send(`position fen ${normalizeText(fen)}`);
    session.send(`go depth ${depth}`);
    const result = await session.waitForLine(
      (line) => line.startsWith('bestmove '),
      'bestmove'
    );
    const bestMove = result.line.split(/\s+/)[1] ?? null;

    if (!bestMove || bestMove === '(none)') {
      throw new Error('Stockfish did not return a usable bestmove.');
    }

    return {
      bestMove,
      depth,
      command: session.command,
      stdout: result.stdout,
      stderr: result.stderr,
    };
  } finally {
    session.close();
  }
}

export async function evaluatePosition(fen, options = {}) {
  const depth = Math.max(18, resolveDepth(options));
  const session = createStockfishSession(options);

  try {
    await initializeSession(session);
    session.send(`position fen ${normalizeText(fen)}`);
    session.send(`go depth ${depth}`);
    const result = await session.waitForLine(
      (line) => line.startsWith('bestmove '),
      'bestmove'
    );
    const bestMove = result.line.split(/\s+/)[1] ?? null;
    const evaluation = parseEvaluationScore(result.stdout);

    return {
      bestMove: bestMove && bestMove !== '(none)' ? bestMove : null,
      depth,
      scoreType: evaluation?.scoreType ?? null,
      scoreValue: evaluation?.scoreValue ?? null,
      verdict: evaluation?.verdict ?? 'unknown',
      command: session.command,
      stdout: result.stdout,
      stderr: result.stderr,
    };
  } finally {
    session.close();
  }
}

export async function getFenAfterMoves(position = {}, options = {}) {
  const session = createStockfishSession(options);

  try {
    await initializeSession(session);
    session.send(buildPositionCommand(position));
    session.send('d');
    const result = await session.waitForLine(
      (line) => line.startsWith('Fen: '),
      'Fen line'
    );

    return {
      fen: normalizeText(result.line.slice(5)),
      command: session.command,
      stdout: result.stdout,
      stderr: result.stderr,
    };
  } finally {
    session.close();
  }
}

export async function analyzeMoveSequence(position = {}, options = {}) {
  const moves = Array.isArray(position.moves)
    ? position.moves.map((entry) => normalizeText(entry)).filter(Boolean)
    : [];
  const magnusColor = normalizeText(
    position.magnusColor || 'white'
  ).toLowerCase();
  const depth = resolveDepth(options);
  const analyses = [];

  for (let index = 0; index < moves.length; index += 1) {
    const plyColor = index % 2 === 0 ? 'white' : 'black';

    if (plyColor !== magnusColor) {
      continue;
    }

    const prefixMoves = moves.slice(0, index);
    const currentPosition = await getFenAfterMoves(
      {
        initialFen: position.initialFen,
        moves: prefixMoves,
      },
      options
    );
    const bestMove = await getBestMove(currentPosition.fen, {
      ...options,
      depth,
    });

    analyses.push({
      ply: index + 1,
      color: plyColor,
      fen: currentPosition.fen,
      playedMove: moves[index],
      engineBestMove: bestMove.bestMove,
      matchesEngine: moves[index] === bestMove.bestMove,
    });
  }

  return {
    initialFen: normalizeText(position.initialFen) || 'startpos',
    magnusColor,
    totalMagnusMoves: analyses.length,
    matchedMoves: analyses.filter((entry) => entry.matchesEngine).length,
    accuracy:
      analyses.length > 0
        ? Number(
            (
              (analyses.filter((entry) => entry.matchesEngine).length /
                analyses.length) *
              100
            ).toFixed(2)
          )
        : 0,
    analyses,
  };
}
