# Public API Guide

Pantheon now provides a bounded standalone public API server that proxies into the existing runtime without modifying the protected runtime surface.

## Scope

The public API layer is intended for external consumers who need:

- an API-key protected dialogue endpoint for Atman;
- specialist-agent invocation through a stable public envelope;
- a public catalog of available specialist agents;
- a health and status endpoint;
- a simple web UI and OpenAPI reference.

The current design keeps the existing admin and protected operator endpoints unchanged.

## Server Entry Point

Start the public API server with:

```sh
npm run dev:public-api
```

Default behavior:

- public server port: `8822`;
- upstream runtime base URL: `http://127.0.0.1:${AGENT_SERVER_PORT}` when available, otherwise `http://127.0.0.1:8787`.

## Authentication

The public API uses `X-API-Key`.

Environment variable:

- `PANTHON_API_KEYS`

Compatibility alias:

- `PANTHEON_API_KEYS`

Supported key formats inside the comma-separated list:

- `basic-key-1`
- `premium:premium-key-1`
- `premium-key-2:premium`
- `premium-key-3|premium`

Any key without an explicit premium marker is treated as a basic key.

## Rate Limiting

Default limits:

- basic keys: `60` requests per minute;
- premium keys: `300` requests per minute.

When the limit is exceeded, the public API returns:

- HTTP `429`;
- `Retry-After` header;
- unified error envelope.

Optional tuning env vars for test or deployment environments:

- `PUBLIC_API_RATE_LIMIT_WINDOW_MS`
- `PUBLIC_API_BASIC_LIMIT`
- `PUBLIC_API_PREMIUM_LIMIT`

## Endpoints

### `POST /api/public/chat`

Proxy to the existing Atman dialogue surface.

Request body:

```json
{
  "message": "Привет, Атман",
  "userId": "public-user",
  "personalityId": "default",
  "history": []
}
```

### `POST /api/public/agent/{agentName}/{method}`

Proxy to the specialist-agent execution seam.

Request body:

```json
{
  "params": {
    "fen": "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
  }
}
```

### `GET /api/public/agent/catalog`

Lists the currently registered specialist agents.

### `GET /api/public/status`

Returns the public API status plus upstream runtime health.

### `GET /api/public/docs`

Returns the OpenAPI spec JSON for the public API.

## Unified Response Envelope

Every public JSON response uses the same shape:

```json
{
  "success": true,
  "data": {},
  "error": null,
  "meta": {
    "modelUsed": null,
    "tokensUsed": null,
    "responseTimeMs": 42
  }
}
```

## Web UI

Two static pages are served by the standalone public server:

- `GET /app.html` for the minimal public client;
- `GET /api-docs.html` for the Swagger UI wrapper.

Both pages require the operator to provide an API key in the browser before invoking the public API.

## Boundaries

- The standalone public server does not replace the existing Pantheon runtime.
- The protected admin and operator routes remain unchanged.
- The public layer is a bounded proxy over already existing runtime capabilities.
- No protected file was modified to add this surface.
