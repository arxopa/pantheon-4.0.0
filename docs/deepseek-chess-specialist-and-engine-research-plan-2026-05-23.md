# DeepSeek Plan: Chess Specialist, Stockfish Research, And Engine-Neural Roadmap

## Purpose

This document records the next planning stage after the Redis restoration halt.

The new requested direction is not another restoration slice.
It is a new product and research track with three connected goals:

1. add a new chess-specialist personality named `Magnus Carlsen`;
2. collect and structure technical information about `Stockfish` and adjacent strong engines;
3. design a realistic roadmap for a Pantheon-native chess model that can eventually compete with engine-level play.

## Current Baseline

The repository baseline remains unchanged before this new track starts:

- the self-learning and soak stability fix stays protected;
- the Redis replay remains intentionally halted;
- the specialist-agent architecture is already available as the nearest insertion point for a chess specialist.

That means the new chess track should begin from the current specialist-agent runtime rather than from the halted Redis branch.

## Planning Decision

The next correct step is a docs-first and research-first package, not direct implementation.

This is required for two reasons:

1. the requested outcome “draw against Stockfish” is not a short repo-local patch; it is a long-horizon research objective with major data, training, evaluation, and compute implications;
2. the repository already has a natural low-risk first implementation seam for a chess specialist, but it does not yet have a validated chess dataset pipeline, engine-evaluation harness, or model-training stack.

## Recommended Execution Order

### Slice 1. Specialist insertion-point audit

Use the existing specialist-agent architecture as the first implementation anchor.

The chess specialist should be planned around the current registry and routing layer:

- `server/agents/specialist-agent-registry.mjs`
- `server/agents/base-agent.mjs`
- admin and `!agent` surfaces that already expose specialist agents

The initial goal is not a full engine.
The initial goal is a stable chess-analysis specialist contract.

### Slice 2. External research package

Prepare a bounded research report on:

- current Stockfish architecture and current release line;
- the role of alpha-beta search, NNUE evaluation, and search heuristics;
- comparison with `Leela Chess Zero`, `Komodo`, and other relevant engines;
- implications for a Pantheon-native chess module.

This slice should produce a sendable operator report before any model or engine code is written.

### Slice 3. `Magnus Carlsen` specialist specification

Define the chess specialist as a concrete operator-facing agent/personality with:

- name: `Magnus Carlsen`;
- domain: chess strategy, position explanation, candidate moves, training drills, opening guidance, endgame reasoning;
- initial operating mode: analytical assistant, not yet a full neural engine;
- initial runtime seam: specialist-agent registry, optional external-engine adapter later, and operator-visible documentation.

The first implementation target should therefore be a chess expert interface, not a claim of engine parity.

### Slice 4. Engine-neural roadmap

Define a staged roadmap instead of a single unrealistic promise.

Recommended stages:

1. engine-adjacent baseline
   - create the chess specialist and an external analysis contract;
   - add reproducible position-evaluation and move-comparison workflows;
2. data and evaluation layer
   - define chess data sources, representation, game corpus handling, and benchmark suites;
   - define how Pantheon measures progress against known engines;
3. first model track
   - specify a policy-value or hybrid search model path;
   - specify whether the early baseline is supervised, self-play, or mixed;
4. research-scale competitiveness
   - only after evidence from bounded benchmarks, consider deeper self-play, search integration, and stronger compute.

### Slice 5. DeepSeek and Copilot execution contract

Before code changes begin, prepare:

- a DeepSeek-facing research plan;
- a DeepSeek-facing report contract for the external research stage;
- a Russian Copilot brief that can act as the “creative Vishva” research instruction package.

## Important Constraint

The phrase “build a neural network that can draw Stockfish” must be treated as a long-horizon research target.

It must not be represented in the reports as an immediate or near-term guaranteed outcome.

A technically honest report should state:

- immediate target: create the chess specialist and research package;
- medium target: define an engine-evaluation and model-training architecture;
- long target: pursue bounded competitiveness against reduced or controlled Stockfish settings first, before claiming parity with full-strength modern Stockfish.

## Recommended Immediate Deliverables

The next deliverables should be:

1. a DeepSeek report that locks the new chess-specialist and engine-research direction;
2. a DeepSeek report contract describing what the “creative Vishva” stage must return;
3. a Russian Copilot brief that instructs the next research pass without changing code yet.

## Outcome Of This Planning Stage

This planning stage does not implement the chess specialist yet.

It establishes the safe next path:

- preserve the current stable repository baseline;
- pivot from halted Redis restoration to a new chess-specialist initiative;
- begin with research and architecture definition before implementation.
