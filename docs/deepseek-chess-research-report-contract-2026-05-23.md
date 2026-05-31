# DeepSeek Report Contract: Creative Vishva Chess Research Stage

## Purpose

This document defines what the next research-stage report must contain before DeepSeek approves implementation work on the chess track.

The intent is to let the next research pass act as the requested “creative Vishva” phase while keeping the output structured enough for review and correction.

## Required Report Sections

The research report must contain all of the following sections.

### 1. Stockfish technical summary

The report must summarize:

- current Stockfish release line and relevant version context;
- the relationship between alpha-beta search, NNUE evaluation, and engine heuristics;
- what parts of Stockfish are classical search, what parts are learned evaluation, and why that matters.

### 2. Competitive landscape

The report must compare Stockfish with at least:

- `Leela Chess Zero`;
- `Komodo`;
- one additional relevant modern engine or framework.

The comparison should focus on:

- search style;
- network style;
- data/training implications;
- likely suitability for a Pantheon-native experiment.

### 3. `Magnus Carlsen` specialist design

The report must specify:

- how the chess specialist fits into the current specialist-agent architecture;
- the initial methods or skills it should expose;
- how it behaves before any strong custom chess model exists.

### 4. Neural-engine roadmap

The report must define a staged plan for a Pantheon-native chess model.

It must include:

- input representation candidates;
- policy/value or hybrid alternatives;
- training-path options such as supervised learning, self-play, or mixed strategies;
- evaluation methodology against known engine baselines;
- realistic compute and data risks.

### 5. Honesty constraints

The report must explicitly state what is realistic now and what is not.

Specifically, it must separate:

- immediate implementation work;
- medium-term architecture work;
- long-term research goals such as drawing full-strength Stockfish.

### 6. Implementation recommendation

The report must end with one recommended next implementation slice for the repository.

That recommendation should be narrow enough to implement safely after approval.

## Acceptance Criteria

The report is acceptable only if it:

- stays grounded in the current repository architecture;
- does not pretend that engine-level competitiveness is an immediate patch;
- produces a concrete first implementation slice for the `Magnus Carlsen` specialist;
- is written in Russian and structured for operator review.
