# Changelog

## 1.4.0

- Magnus now supports an autonomous training loop with start, stop, status, evaluation, and Vishva-assisted improvement tracking through the existing self-learn seam.
- Magnus training data can now be downloaded into bounded raw and curated datasets and exported into cloud-ready manifests under `data/datasets/magnus` and `data/exports/magnus`.
- The specialist catalog now includes `webresearcher` and `codereviewer`, with persistence through `selfLearning.specialistRituals` and Vishva-aware analysis/proposal targeting.
- The generic self-learn seam now supports topic-embedded specialist payloads for `web-research <query-or-url>` and `code-review <code-snippet>`, which keeps the feature inside the current runtime contract and avoids protected-surface route changes.
- The 1.4.0 release package synchronizes versioning, release notes, operator docs, and the current validation baseline for the Magnus and specialist-agent extensions.

## 1.2.0

- Specialist Agents Phase 2 delivered async job execution, heuristic auto-routing, admin queue visibility, and persistent agent audit events.
- Specialist Agents Phase 3 follow-up hardened `mathanalysis.feaSolve` into an isolated FEM sandbox, added planner-based routing with on/off controls and clarification behavior, and introduced `ethics-validator` plus `scheduler-optimizer`.
- Sandbox observability now includes browser, video, and FEM workers, while `beta:load` adds the `agent-burst` mode for parallel async math jobs.
- Monte Carlo self-learning now uses a fast bounded scout-oriented beta path instead of a browser-heavy research loop for the default short validation flow, which restores predictable `beta:scenarios` and `beta:soak` timing.
- The soak harness now enforces request-level timeouts, records failed operations explicitly, and the current post-fix baseline is green across `beta:test`, `beta:scenarios`, `beta:admin`, `beta:load`, `beta:chaos`, `beta:soak`, `verify:quality`, and `coverage:runtime`.
