# DeepSeek Local Brain Ollama Rollout Report

## Scope

This report covers the first practical local-brain rollout for Pantheon on a MacBook Air M1 with 8 GB unified memory.

The task was bounded deliberately.
It was not to invent a new runtime surface, and it was not to move the whole specialist-agent server path onto Ollama.

The approved target was narrower:

- operationalize the already existing Atman Ollama seam;
- add a safe primary/fallback local-model path;
- verify real local inference on the machine;
- expose a bounded UI/provider-level slice only after the server-side path worked;
- avoid protected runtime files.

## Thesis Outcome

The main thesis was confirmed.

Pantheon already had enough of a local Ollama seam in `server/dialog/atman.mjs` that the first practical local brain did not require a new server-side route surface.

The first working baseline was therefore achieved by operationalizing the existing Atman path rather than by editing `server/agent-runtime.mjs` or introducing new protected routes.

## Implemented

### Step 1: server-side local brain baseline

The Atman local Ollama path was completed into a real bounded baseline.

Implemented capabilities:

- explicit `ATMAN_OLLAMA_FALLBACK_MODEL` support;
- explicit `ATMAN_OLLAMA_TIMEOUT_MS` support;
- primary/fallback model selection logic;
- timeout-aware Ollama request handling;
- clearer trace reporting for primary-vs-fallback model execution;
- `preferredModel` and `fallbackModel` in the returned Atman report;
- matching env visibility in `server/self_learning/preflight.mjs`.

Persistent npm commands were also added so the machine can run the local brain without retyping env vars each time:

- `npm run dev:agent-server:ollama`
- `npm run preflight:agent-server:ollama`
- `npm run smoke:agent-server:ollama`

One adjacent runtime defect was also fixed because it blocked startup of the new local-brain path:

- `server/dialog/atman-personality-manager.mjs` now recovers from an empty or malformed `atman-personalities.json` registry instead of crashing at startup.

### Step 2: bounded UI/provider-level slice

After the server-side path was verified, the second bounded step was also completed.

Implemented capabilities:

- added `ollama-local` to the frontend provider registry;
- added provider metadata describing the local Ollama runtime shape and env keys;
- fixed the provider install command so it points to the Ollama installer instead of an `npm install` placeholder;
- upgraded `src/lib/localAgentRuntime.ts` so `ollama-local` performs a real browser-side local Ollama call with primary/fallback behavior;
- preserved safe degradation into the old simulated local reply path when Ollama is unavailable.

This means the second step is no longer only metadata visibility.
It is a working bounded local-provider path.

## Machine Validation

The local machine validation was completed against real local infrastructure.

Confirmed machine state:

- `Ollama` is installed;
- the local API responds on `http://127.0.0.1:11434`;
- `qwen2.5:3b` is installed;
- `qwen2.5:1.5b` is installed.

Direct runtime checks that passed:

- `ollama list`
- `curl http://127.0.0.1:11434/api/version`
- direct Ollama HTTP generation through `qwen2.5:3b`
- `POST /api/atman/chat` returning `report.modelType: "ollama"`

The live Atman response also confirmed:

- `preferredModel: "qwen2.5:3b"`
- `fallbackModel: "qwen2.5:1.5b"`
- trace: `[atman] local ollama dialogue path executed via primary model qwen2.5:3b`

## Repository Validation

Repository validation is green for this rollout.

Validated commands:

- `npm run check`
- `npm run beta:test`
- `npm run preflight:agent-server:ollama`
- `npx prettier --check docs/local-brain-ollama.md src/lib/localAgentRuntime.ts src/agentProviders.ts`

Latest beta result at report time:

- `43/43` passed.

## Files Changed For This Rollout

The rollout-relevant files are:

- `package.json`
- `server/dialog/atman.mjs`
- `server/dialog/atman-personality-manager.mjs`
- `server/self_learning/preflight.mjs`
- `src/data/agentModel.ts`
- `src/agentProviders.ts`
- `src/lib/localAgentRuntime.ts`
- `docs/local-brain-ollama.md`
- `server/dialog/personalities/ember-jester/atman-examples.json`
- `server/dialog/personalities/lumen-spark/atman-examples.json`

The two personality example JSON files were formatting-only cleanup needed to restore `npm run check`.

## Protected-Surface Status

This rollout did not require protected-file edits.

However, the current worktree is not globally clean on protected surfaces.
At report time there are already unrelated modifications present in:

- `server/agent-runtime.mjs`
- `server/testing/beta-utils.mjs`
- `server/testing/soak-test.mjs`
- `server/research/pantheon-web-scout.mjs`

Those changes were not required for the local-brain rollout and were not used as the implementation path for this stage.

## Remaining Caveats

The remaining caveats are operational rather than architectural blockers.

- The Ollama GUI wrapper emitted repeated `ollama exited: exit status 1` messages while stabilizing, but the local backend still served requests successfully.
- Starting a second `npm run dev:agent-server:ollama` instance can fail with `EADDRINUSE` when port `8787` is already occupied by an existing Pantheon process.

Neither caveat blocked the validated local-brain baseline.

## Safe Next Step

There is still a safe later path to deepen Ollama usage without editing protected runtime surfaces immediately.

The next bounded move would be to improve the local provider/operator experience around `ollama-local` and around process lifecycle management.

The unsafe move would be to promise a full specialist-agent server migration to Ollama if that requires `server/agent-runtime.mjs` changes.
That remains a separate later stage and should still stop at the protected-surface boundary unless explicitly approved.
