# Local Ollama Brain For Pantheon

## Scope

This document describes the first practical local-brain baseline for Pantheon on a MacBook Air M1 with 8 GB unified memory.

The target is local inference, not local training.

Primary model:

- `qwen2.5:3b`

Fallback model:

- `qwen2.5:1.5b`

## Current repo state

Pantheon already contains a local Ollama dialogue seam in `server/dialog/atman.mjs`.

The first bounded implementation layer now supports:

- `ATMAN_OLLAMA_URL`
- `ATMAN_OLLAMA_MODEL`
- `ATMAN_OLLAMA_FALLBACK_MODEL`
- `ATMAN_OLLAMA_TIMEOUT_MS`

The local dialogue path now:

- prefers the primary model when available;
- retries through the fallback model when the primary request fails;
- falls back to stub dialogue only after both Ollama models fail;
- reports whether the primary or fallback model handled the request.

The repo also now contains a bounded UI/provider-level slice for the same local brain.

- `ollama-local` is available in the provider registry shown by the frontend integration panel;
- the provider metadata now documents the local Ollama env keys, runtime shape, and bootstrap path;
- the browser-side local runtime can now execute `ollama-local` through the local Ollama API and still degrades safely if the local model is unavailable;
- this provider-level slice does not change protected server routing and does not promise full specialist-agent migration yet.

## Installation on macOS

If `ollama` is not installed locally, use one of the official installation paths.

Terminal installer:

```sh
curl -fsSL https://ollama.com/install.sh | sh
```

Direct macOS download:

- `https://ollama.com/download/Ollama.dmg`

Note:

- on this machine, the installation has already completed successfully;
- `Ollama.app` is present in `/Applications/Ollama.app`;
- the CLI is available at `/usr/local/bin/ollama`;
- the local API responds on `http://127.0.0.1:11434`.

## Model setup

After Ollama is installed and the daemon is available, pull the models:

```sh
ollama pull qwen2.5:3b
ollama pull qwen2.5:1.5b
```

Current local state on this machine:

- `qwen2.5:3b` is installed;
- `qwen2.5:1.5b` is installed.

Quick direct checks:

```sh
ollama list
ollama run qwen2.5:3b "Say hello from Pantheon"
curl http://127.0.0.1:11434/api/generate \
  -H 'Content-Type: application/json' \
  -d '{"model":"qwen2.5:3b","prompt":"Say hello from Pantheon","stream":false}'
```

## Environment variables

Set the local-brain environment before running the Pantheon server:

```sh
export ATMAN_OLLAMA_URL=http://127.0.0.1:11434/api/generate
export ATMAN_OLLAMA_MODEL=qwen2.5:3b
export ATMAN_OLLAMA_FALLBACK_MODEL=qwen2.5:1.5b
export ATMAN_OLLAMA_TIMEOUT_MS=20000
```

## Persistent startup commands

The repository now includes fixed npm commands so the local brain can be started without manually retyping the environment each time.

```sh
npm run dev:agent-server:ollama
npm run preflight:agent-server:ollama
npm run smoke:agent-server:ollama
```

These commands lock the current first-stage local-brain baseline to:

- `ATMAN_OLLAMA_URL=http://127.0.0.1:11434/api/generate`
- `ATMAN_OLLAMA_MODEL=qwen2.5:3b`
- `ATMAN_OLLAMA_FALLBACK_MODEL=qwen2.5:1.5b`
- `ATMAN_OLLAMA_TIMEOUT_MS=20000`

## Validation

Recommended validation order:

```sh
node --input-type=module -e "import { Atman } from './server/dialog/atman.mjs'; const atman = new Atman({ ollamaModel: 'qwen2.5:3b', ollamaFallbackModel: 'qwen2.5:1.5b', ollamaTimeoutMs: 1234 }); console.log(atman.getStatus())"
npm run check
```

Optional server-side validation after Ollama installation:

```sh
ATMAN_OLLAMA_URL=http://127.0.0.1:11434/api/generate \
ATMAN_OLLAMA_MODEL=qwen2.5:3b \
ATMAN_OLLAMA_FALLBACK_MODEL=qwen2.5:1.5b \
ATMAN_OLLAMA_TIMEOUT_MS=20000 \
node server/self_learning/preflight.mjs
npm run beta:test
```

Run `npm run beta:soak` only if the rollout later intersects with self-learning or soak-sensitive behavior.

## Verified runtime result

The current machine has already passed the first practical local-brain checks.

- direct Ollama HTTP generation via `qwen2.5:3b` returned a valid response;
- Pantheon runtime was launched with:
  - `ATMAN_OLLAMA_URL=http://127.0.0.1:11434/api/generate`
  - `ATMAN_OLLAMA_MODEL=qwen2.5:3b`
  - `ATMAN_OLLAMA_FALLBACK_MODEL=qwen2.5:1.5b`
  - `ATMAN_OLLAMA_TIMEOUT_MS=20000`
- `POST /api/atman/chat` returned `report.modelType: "ollama"`;
- the same response reported:
  - `preferredModel: "qwen2.5:3b"`
  - `fallbackModel: "qwen2.5:1.5b"`
- the trace confirmed the active path:
  - `[atman] local ollama dialogue path executed via primary model qwen2.5:3b`

## UI and provider layer

The second bounded step is also now present in working bounded form.

- the frontend provider registry contains `ollama-local` as an explicit selectable provider;
- the frontend local runtime can now execute the `ollama-local` provider against the local Ollama API instead of returning only the earlier simulated reply path;
- this makes the local brain usable from the UI integration layer without touching `server/agent-runtime.mjs`;
- the current scope is still bounded: it is a local Atman/browser-side path, not a full rewrite of specialist-agent server routing.

## Current second-stage caveat

The remaining caution is no longer installation.

The GUI-side Ollama wrapper showed repeated `ollama exited: exit status 1` messages while the backend service was stabilizing, but the actual local backend still came up, served `/api/version`, accepted model pulls, and completed real generation requests.

That means the first local-brain rollout is operational, while deeper hardening of the local Ollama startup path remains a later machine-level improvement rather than a blocker for the current Pantheon integration.

## Current validation state

The repository-wide validation state for this rollout is now green again.

- `npm run check` passes;
- `npm run beta:test` passes `43/43`;
- `npm run preflight:agent-server:ollama` passes;
- `POST /api/atman/chat` confirms `modelType: "ollama"` on the live Pantheon runtime.

No protected Pantheon files were required for this first bounded local-brain slice.
