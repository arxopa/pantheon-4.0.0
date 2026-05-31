import { executeFeaSolveLocal } from './mathanalysis-worker.mjs';

function serializeError(error) {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      stack: error.stack ?? null,
    };
  }

  return {
    name: 'Error',
    message: String(error ?? 'Unknown error'),
    stack: null,
  };
}

process.on('message', async (message) => {
  if (!message || message.type !== 'request') {
    return;
  }

  try {
    if (message.action !== 'solve-fem') {
      throw new Error(`Unsupported FEM sandbox action: ${message.action}`);
    }

    const result = await executeFeaSolveLocal(message.payload ?? {}, {
      sandboxed: true,
    });
    process.send?.({
      type: 'response',
      requestId: message.requestId,
      ok: true,
      result,
    });
  } catch (error) {
    process.send?.({
      type: 'response',
      requestId: message.requestId,
      ok: false,
      error: serializeError(error),
    });
  }
});

process.on('disconnect', () => {
  process.exit(0);
});
