import { readFile } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildPublicOpenApiSpec } from '../openapi/public-openapi.mjs';

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(MODULE_DIR, '..', '..');
const STATIC_ROOT = path.join(REPO_ROOT, 'static');
const DEFAULT_PUBLIC_PORT = 8822;
const DEFAULT_RATE_LIMIT_WINDOW_MS = 60_000;
const DEFAULT_BASIC_LIMIT = 60;
const DEFAULT_PREMIUM_LIMIT = 300;

function normalizeText(value) {
  return String(value ?? '').trim();
}

function parseApiKeyConfig(rawValue) {
  return normalizeText(rawValue)
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      if (entry.startsWith('premium:')) {
        return {
          key: normalizeText(entry.slice('premium:'.length)),
          tier: 'premium',
        };
      }

      if (entry.endsWith(':premium')) {
        return {
          key: normalizeText(entry.slice(0, -':premium'.length)),
          tier: 'premium',
        };
      }

      if (entry.includes('|')) {
        const [key, tier] = entry.split('|');
        return {
          key: normalizeText(key),
          tier:
            normalizeText(tier).toLowerCase() === 'premium'
              ? 'premium'
              : 'basic',
        };
      }

      return {
        key: entry,
        tier: 'basic',
      };
    })
    .filter((entry) => entry.key);
}

function createRateLimiter(options = {}) {
  const windowMs = Number(options.windowMs ?? DEFAULT_RATE_LIMIT_WINDOW_MS);
  const basicLimit = Number(options.basicLimit ?? DEFAULT_BASIC_LIMIT);
  const premiumLimit = Number(options.premiumLimit ?? DEFAULT_PREMIUM_LIMIT);
  const buckets = new Map();

  function getLimit(tier) {
    return tier === 'premium' ? premiumLimit : basicLimit;
  }

  return {
    check(apiKeyRecord) {
      const now = Date.now();
      const bucket = buckets.get(apiKeyRecord.key) ?? [];
      const recent = bucket.filter((timestamp) => now - timestamp < windowMs);
      const limit = getLimit(apiKeyRecord.tier);

      if (recent.length >= limit) {
        const retryAfterMs = Math.max(windowMs - (now - recent[0]), 0);
        buckets.set(apiKeyRecord.key, recent);
        return {
          allowed: false,
          limit,
          retryAfterSeconds: Math.max(1, Math.ceil(retryAfterMs / 1000)),
        };
      }

      recent.push(now);
      buckets.set(apiKeyRecord.key, recent);
      return {
        allowed: true,
        limit,
        retryAfterSeconds: 0,
      };
    },
  };
}

function json(res, statusCode, payload, headers = {}) {
  const body = `${JSON.stringify(payload)}\n`;
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    ...headers,
  });
  res.end(body);
}

function text(res, statusCode, payload, headers = {}) {
  res.writeHead(statusCode, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    ...headers,
  });
  res.end(payload);
}

function getMimeType(filePath) {
  if (filePath.endsWith('.html')) {
    return 'text/html; charset=utf-8';
  }

  if (filePath.endsWith('.js')) {
    return 'text/javascript; charset=utf-8';
  }

  if (filePath.endsWith('.css')) {
    return 'text/css; charset=utf-8';
  }

  return 'application/octet-stream';
}

async function readJsonBody(req) {
  const chunks = [];

  for await (const chunk of req) {
    chunks.push(chunk);
  }

  const rawBody = Buffer.concat(chunks).toString('utf8').trim();

  if (!rawBody) {
    return {};
  }

  return JSON.parse(rawBody);
}

async function proxyJson(runtimeBaseUrl, pathname, options = {}) {
  const startedAt = Date.now();
  const headers = { ...(options.headers ?? {}) };
  let body = options.body;

  if (
    body &&
    typeof body === 'object' &&
    !(body instanceof Uint8Array) &&
    !headers['Content-Type']
  ) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  }

  const response = await fetch(`${runtimeBaseUrl}${pathname}`, {
    method: options.method ?? 'GET',
    headers,
    body,
  });
  const textPayload = await response.text();
  let jsonPayload = null;

  if (textPayload) {
    try {
      jsonPayload = JSON.parse(textPayload);
    } catch {
      jsonPayload = null;
    }
  }

  return {
    ok: response.ok,
    status: response.status,
    payload: jsonPayload,
    text: textPayload,
    responseTimeMs: Date.now() - startedAt,
  };
}

function extractModelUsed(payload) {
  return (
    payload?.report?.modelUsed ??
    payload?.report?.preferredModel ??
    payload?.result?.modelUsed ??
    payload?.result?.report?.modelUsed ??
    payload?.result?.modelRouterSource ??
    null
  );
}

function extractTokensUsed(payload) {
  return (
    payload?.report?.tokensUsed ??
    payload?.report?.tokenUsage?.totalTokens ??
    payload?.result?.tokensUsed ??
    null
  );
}

function buildSuccessEnvelope(data, meta = {}) {
  return {
    success: true,
    data,
    error: null,
    meta: {
      modelUsed: meta.modelUsed ?? null,
      tokensUsed: meta.tokensUsed ?? null,
      responseTimeMs: Number(meta.responseTimeMs ?? 0),
    },
  };
}

function buildErrorEnvelope(error, meta = {}) {
  return {
    success: false,
    data: null,
    error,
    meta: {
      modelUsed: meta.modelUsed ?? null,
      tokensUsed: meta.tokensUsed ?? null,
      responseTimeMs: Number(meta.responseTimeMs ?? 0),
    },
  };
}

async function serveStaticFile(res, relativePath) {
  const filePath = path.join(STATIC_ROOT, relativePath);
  const payload = await readFile(filePath, 'utf8');
  text(res, 200, payload, {
    'Content-Type': getMimeType(filePath),
  });
}

export function createPublicApiServer(options = {}) {
  const publicPort = Number(
    options.port ?? process.env.PUBLIC_API_PORT ?? DEFAULT_PUBLIC_PORT
  );
  const runtimeBaseUrl =
    normalizeText(options.runtimeBaseUrl) ||
    normalizeText(process.env.PANTHEON_PUBLIC_RUNTIME_URL) ||
    normalizeText(process.env.PANTHEON_RUNTIME_URL) ||
    `http://127.0.0.1:${normalizeText(process.env.AGENT_SERVER_PORT) || '8787'}`;
  const apiKeyRecords = parseApiKeyConfig(
    options.apiKeys ??
      process.env.PANTHON_API_KEYS ??
      process.env.PANTHEON_API_KEYS
  );
  const keyMap = new Map(apiKeyRecords.map((entry) => [entry.key, entry]));
  const rateLimiter = createRateLimiter({
    windowMs:
      Number(
        options.rateLimitWindowMs ?? process.env.PUBLIC_API_RATE_LIMIT_WINDOW_MS
      ) || DEFAULT_RATE_LIMIT_WINDOW_MS,
    basicLimit:
      Number(options.basicLimit ?? process.env.PUBLIC_API_BASIC_LIMIT) ||
      DEFAULT_BASIC_LIMIT,
    premiumLimit:
      Number(options.premiumLimit ?? process.env.PUBLIC_API_PREMIUM_LIMIT) ||
      DEFAULT_PREMIUM_LIMIT,
  });

  const server = http.createServer(async (req, res) => {
    try {
      const requestUrl = new URL(
        req.url ?? '/',
        `http://127.0.0.1:${publicPort}`
      );

      if (req.method === 'GET' && requestUrl.pathname === '/') {
        res.writeHead(302, { Location: '/app.html' });
        res.end();
        return;
      }

      if (req.method === 'GET' && requestUrl.pathname === '/app.html') {
        await serveStaticFile(res, 'app.html');
        return;
      }

      if (req.method === 'GET' && requestUrl.pathname === '/api-docs.html') {
        await serveStaticFile(res, 'api-docs.html');
        return;
      }

      const apiKey = normalizeText(req.headers['x-api-key']);
      const apiKeyRecord = keyMap.get(apiKey) ?? null;

      if (!apiKeyRecord) {
        json(
          res,
          401,
          buildErrorEnvelope('Missing or invalid X-API-Key.', {
            responseTimeMs: 0,
          })
        );
        return;
      }

      const rateLimit = rateLimiter.check(apiKeyRecord);

      if (!rateLimit.allowed) {
        json(
          res,
          429,
          buildErrorEnvelope('Public API rate limit exceeded.', {
            responseTimeMs: 0,
          }),
          {
            'Retry-After': String(rateLimit.retryAfterSeconds),
          }
        );
        return;
      }

      if (req.method === 'GET' && requestUrl.pathname === '/api/public/docs') {
        const spec = buildPublicOpenApiSpec({
          serverUrl: `${requestUrl.protocol}//${requestUrl.host}`,
        });
        json(res, 200, spec);
        return;
      }

      if (
        req.method === 'GET' &&
        requestUrl.pathname === '/api/public/status'
      ) {
        const upstream = await proxyJson(runtimeBaseUrl, '/api/health');

        if (!upstream.ok) {
          json(
            res,
            upstream.status,
            buildErrorEnvelope(upstream.payload?.error ?? upstream.text, {
              responseTimeMs: upstream.responseTimeMs,
            })
          );
          return;
        }

        json(
          res,
          200,
          buildSuccessEnvelope(
            {
              publicApi: {
                status: 'healthy',
                runtimeBaseUrl,
                tier: apiKeyRecord.tier,
              },
              runtime: upstream.payload,
            },
            {
              responseTimeMs: upstream.responseTimeMs,
            }
          )
        );
        return;
      }

      if (
        req.method === 'GET' &&
        requestUrl.pathname === '/api/public/agent/catalog'
      ) {
        const upstream = await proxyJson(runtimeBaseUrl, '/api/agent/catalog');

        if (!upstream.ok) {
          json(
            res,
            upstream.status,
            buildErrorEnvelope(upstream.payload?.error ?? upstream.text, {
              responseTimeMs: upstream.responseTimeMs,
            })
          );
          return;
        }

        json(
          res,
          200,
          buildSuccessEnvelope(upstream.payload, {
            responseTimeMs: upstream.responseTimeMs,
          })
        );
        return;
      }

      if (req.method === 'POST' && requestUrl.pathname === '/api/public/chat') {
        const payload = await readJsonBody(req);
        const upstream = await proxyJson(runtimeBaseUrl, '/api/atman/chat', {
          method: 'POST',
          body: payload,
        });

        if (!upstream.ok) {
          json(
            res,
            upstream.status,
            buildErrorEnvelope(upstream.payload?.error ?? upstream.text, {
              responseTimeMs: upstream.responseTimeMs,
            })
          );
          return;
        }

        json(
          res,
          200,
          buildSuccessEnvelope(upstream.payload, {
            modelUsed: extractModelUsed(upstream.payload),
            tokensUsed: extractTokensUsed(upstream.payload),
            responseTimeMs: upstream.responseTimeMs,
          })
        );
        return;
      }

      if (
        req.method === 'POST' &&
        requestUrl.pathname.startsWith('/api/public/agent/')
      ) {
        const match = requestUrl.pathname.match(
          /^\/api\/public\/agent\/([a-z0-9_-]+)\/([a-zA-Z0-9_]+)$/u
        );

        if (!match) {
          json(
            res,
            404,
            buildErrorEnvelope('Unknown public specialist route.', {
              responseTimeMs: 0,
            })
          );
          return;
        }

        const [, agentName, method] = match;
        const payload = await readJsonBody(req);
        const upstream = await proxyJson(
          runtimeBaseUrl,
          `/api/agent/${agentName}/${method}`,
          {
            method: 'POST',
            body: payload,
          }
        );

        if (!upstream.ok) {
          json(
            res,
            upstream.status,
            buildErrorEnvelope(upstream.payload?.error ?? upstream.text, {
              responseTimeMs: upstream.responseTimeMs,
            })
          );
          return;
        }

        json(
          res,
          200,
          buildSuccessEnvelope(upstream.payload, {
            modelUsed: extractModelUsed(upstream.payload),
            tokensUsed: extractTokensUsed(upstream.payload),
            responseTimeMs: upstream.responseTimeMs,
          })
        );
        return;
      }

      json(
        res,
        404,
        buildErrorEnvelope('Unknown public API route.', {
          responseTimeMs: 0,
        })
      );
    } catch (error) {
      json(
        res,
        500,
        buildErrorEnvelope(
          error instanceof Error ? error.message : 'Unknown public API error',
          {
            responseTimeMs: 0,
          }
        )
      );
    }
  });

  return {
    port: publicPort,
    runtimeBaseUrl,
    server,
    listen() {
      return new Promise((resolve) => {
        server.listen(publicPort, () => resolve(publicPort));
      });
    },
    close() {
      return new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
            return;
          }

          resolve();
        });
      });
    },
  };
}
