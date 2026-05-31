# Magnus Carlsen Agent

## Purpose

`magnus` is an inference-first chess specialist agent for Pantheon.
It analyzes chess positions in FEN format through the local Ollama runtime and returns a bounded structured answer instead of claiming engine-level strength.

Current implementation goals:

- analyze a FEN position through local `qwen2.5:3b` with fallback to `qwen2.5:1.5b`;
- suggest one candidate move with a short explanation;
- return a numeric position evaluation and a simple strategic plan;
- stay lightweight on a MacBook Air M1 without any heavy chess-model training.

## Methods

- `analyzePosition(fen)`
  Returns `bestMove`, `evaluation`, `explanation`, `plan`, `modelType`, and `modelUsed`.
- `suggestMove(fen, options)`
  Returns the best move only, plus model metadata.
- `evaluatePosition(fen)`
  Returns the numeric evaluation only, plus model metadata.

API usage:

```json
POST /api/agent/magnus/analyzePosition
{
  "params": {
    "fen": "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
  }
}
```

Direct command path already works through the generic specialist-agent command:

```text
!agent magnus analyzePosition {"fen":"rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"}
```

Dedicated shorthand `!magnus <fen>` is intentionally not added in this slice because that would require edits in the protected runtime command parser.

## How To Test

Recommended FEN examples:

- initial position:
  `rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1`
- simple opening development:
  `r1bqkbnr/pppp1ppp/2n5/4p3/3PP3/5N2/PPP2PPP/RNBQKB1R b KQkq - 2 3`
- middlegame imbalance:
  `r2q1rk1/pp2bppp/2n1pn2/2bp4/2P5/2NP1NP1/PP2PPBP/R1BQ1RK1 w - - 0 9`

Useful checks:

- `curl http://127.0.0.1:8787/api/agent/catalog`
- `curl -X POST http://127.0.0.1:8787/api/agent/magnus/analyzePosition ...`
- `node --test server/agents/magnus/ollama-client.test.mjs`
- `npm run beta:test`

## Limitations

- This is inference-only chess analysis backed by Ollama.
- It is not Stockfish and not a trained chess engine.
- Move quality depends on the local LLM and prompt adherence.
- JSON structure is enforced by prompt plus bounded parsing, but chess legality is not engine-verified in this slice.
