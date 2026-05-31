# Chess Neural Network Guide

This guide defines the bounded Pantheon workflow for training a Magnus chess model outside the local M1 machine and importing it back for Ollama-backed inference.

## Scope

The repository now supports four distinct steps:

1. export a supervised Magnus dataset from Pantheon;
2. train a ResNet-style policy-value model on an external GPU runtime such as Colab or Kaggle;
3. package the resulting artifact for Pantheon import;
4. import, compare, and optionally auto-upgrade the Magnus chess model through the existing self-learn seam.

This guide does not claim that the local M1 machine can perform real chess-model training.
It is only the preparation, import, and inference control layer.

## Dataset Inputs

Pantheon Magnus exports already produce manifest and JSONL artifacts under `data/exports/magnus/`.

The notebook at `docs/chess-model-training.ipynb` accepts:

- a Pantheon export manifest JSON with `files.datasetFilePath`;
- a plain JSON dataset file;
- a JSONL dataset file;
- a remote HTTP or HTTPS URL that resolves to one of the above.

The current Magnus export format is `fen-uci-supervised-v1`.
The core supervised fields are:

- `fen`;
- `move`;
- `category`;
- `difficulty`;
- `opening`.

## Training Workflow

Use Colab, Kaggle, or another external GPU host.

Recommended flow:

1. Upload the notebook `docs/chess-model-training.ipynb`.
2. Upload a Pantheon Magnus manifest or point `MAGNUS_DATASET_SOURCE` at a remote dataset URL.
3. Run the notebook end to end.
4. Save the produced `.pt` checkpoint.
5. If you have a project-specific converter for the policy-value architecture, generate a real `.gguf` artifact from that checkpoint.
6. If no converter is available yet, the notebook still emits a stub `.gguf` placeholder so the Pantheon import pipeline and tests remain executable.

The notebook uses an $8 \times 8 \times 18$ tensor representation:

- 12 piece planes;
- 1 side-to-move plane;
- 4 castling-rights planes;
- 1 en-passant plane.

The default network is a ResNet-style policy-value model with about `13M` to `15M` parameters, depending on the exact move vocabulary size.

## Import Workflow

Pantheon now provides `server/agents/magnus/model-importer.mjs`.

Primary entry point:

- `importModelToOllama(modelPath, modelName)`

What the importer does:

- copies the provided GGUF artifact into a bounded repository import directory under `data/exports/magnus/imported-models/`;
- writes a `Modelfile` for Ollama creation;
- runs `ollama create` unless dry-run mode is requested;
- registers the imported model in `MultiModelRouter` as the current chess `futureModel` candidate.

The importer also supports dry-run mode for tests and validation paths where a real trained model is intentionally unavailable.

## Magnus Rituals

The Magnus self-learn seam now supports two new rituals in addition to the existing model-router rituals.

### `import-chess-model`

Purpose:

- register a newly trained external chess model for Pantheon Magnus.

Expected inputs:

- `modelName`;
- `modelPath`;
- optional `dryRun: true` for tests or offline contract validation.

Effect:

- persists `lastImportedChessModel` in `templateProgress`;
- records a ledger-backed Atman event with kind `magnus-model-import`.

### `auto-upgrade-chess-model`

Purpose:

- compare the current Magnus primary model with a candidate imported chess model;
- automatically switch to the candidate when it exceeds the current model by at least `5%` accuracy.

Effect:

- persists `lastModelUpgrade` in `templateProgress`;
- records a ledger-backed Atman event with kind `magnus-model-upgrade`;
- switches the chess primary model through `MultiModelRouter` only when the candidate clears the threshold.

## Comparison And Upgrade Rule

`server/agents/magnus/evaluation-runner.mjs` now returns explicit upgrade metadata during model comparison:

- `upgradeThreshold`;
- `shouldUpgrade`;
- `recommendedModel`.

The current bounded rule is:

- if the candidate chess model beats the current primary model by at least `5` accuracy points, Pantheon treats it as upgrade-eligible.

The auto-upgrade ritual then performs the router switch and records the upgrade event.

## Example API Payloads

Import a candidate model in dry-run mode:

```json
{
  "personalityId": "beta-magnus-model",
  "topic": "import-chess-model",
  "modelName": "magnus-chess-v2",
  "modelPath": "/absolute/path/to/magnus-chess-v2.gguf",
  "dryRun": true
}
```

Auto-upgrade after a comparison:

```json
{
  "personalityId": "beta-magnus-model",
  "topic": "auto-upgrade-chess-model",
  "currentModel": "qwen2.5:3b",
  "candidateModel": "magnus-chess-v2",
  "upgradeThreshold": 5
}
```

For bounded beta coverage, tests may also provide `mockAccuracies` so the comparison seam can be validated without a real trained model.

## Constraints

- Do not try to train the chess model locally on the M1 8 GB machine.
- Do not require a real trained GGUF artifact for beta coverage.
- Do not widen the protected runtime surface.
- Keep model import, model comparison, and auto-upgrade inside the existing self-learn and router seams.
