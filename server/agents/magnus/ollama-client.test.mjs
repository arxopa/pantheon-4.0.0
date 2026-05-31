import assert from 'node:assert/strict';
import test from 'node:test';

import { queryOllama, queryOllamaWithMetadata } from './ollama-client.mjs';

test('queryOllama returns response text from the primary model', async () => {
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async (_url, options) => {
    const payload = JSON.parse(String(options?.body ?? '{}'));

    assert.equal(payload.model, 'primary-model');
    assert.equal(payload.stream, false);

    return {
      ok: true,
      async json() {
        return {
          response: '  {"bestMove":"e2e4"}  ',
        };
      },
    };
  };

  try {
    const result = await queryOllama('analyze', {
      model: 'primary-model',
      fallbackModel: 'fallback-model',
      url: 'http://127.0.0.1:11434/api/generate',
      timeoutMs: 100,
    });

    assert.equal(result, '{"bestMove":"e2e4"}');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('queryOllamaWithMetadata falls back when the primary model request fails', async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];

  globalThis.fetch = async (_url, options) => {
    const payload = JSON.parse(String(options?.body ?? '{}'));
    calls.push(payload.model);

    if (payload.model === 'primary-model') {
      return {
        ok: false,
        async text() {
          return 'primary unavailable';
        },
      };
    }

    return {
      ok: true,
      async json() {
        return {
          response: '{"bestMove":"g1f3"}',
        };
      },
    };
  };

  try {
    const result = await queryOllamaWithMetadata('analyze', {
      model: 'primary-model',
      fallbackModel: 'fallback-model',
      url: 'http://127.0.0.1:11434/api/generate',
      timeoutMs: 100,
    });

    assert.deepEqual(calls, ['primary-model', 'fallback-model']);
    assert.equal(result.text, '{"bestMove":"g1f3"}');
    assert.equal(result.modelUsed, 'fallback-model');
    assert.equal(result.usedFallback, true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
