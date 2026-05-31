import { execFile } from 'node:child_process';
import { copyFile, mkdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import { getDefaultMultiModelRouter } from '../../integrations/multi-model-router.mjs';

const execFileAsync = promisify(execFile);
const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(MODULE_DIR, '..', '..', '..');
const DEFAULT_IMPORT_ROOT = path.join(
  REPO_ROOT,
  'data',
  'exports',
  'magnus',
  'imported-models'
);

function normalizeText(value) {
  return String(value ?? '').trim();
}

function sanitizeModelName(value) {
  return normalizeText(value)
    .toLowerCase()
    .replace(/[^a-z0-9._:-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function buildModelfileContent(ggufPath) {
  return [
    `FROM ${ggufPath}`,
    'TEMPLATE """{{ .Prompt }}"""',
    'PARAMETER temperature 0.2',
    'SYSTEM You are Carlos Magnusen, a bounded chess analysis model imported for Pantheon Magnus evaluation.',
  ].join('\n');
}

export async function importModelToOllama(modelPath, modelName, options = {}) {
  const normalizedModelPath = normalizeText(modelPath);
  const normalizedModelName = sanitizeModelName(modelName);

  if (!normalizedModelPath || !normalizedModelName) {
    throw new Error('modelPath and modelName are required for Ollama import.');
  }

  const sourceStat = await stat(normalizedModelPath);

  if (!sourceStat.isFile()) {
    throw new Error(`Model path must be a file: ${normalizedModelPath}`);
  }

  const importRoot = options.importRoot ?? DEFAULT_IMPORT_ROOT;
  const modelRoot = path.join(importRoot, normalizedModelName);
  const targetModelPath = path.join(modelRoot, `${normalizedModelName}.gguf`);
  const modelfilePath = path.join(modelRoot, 'Modelfile');
  await mkdir(modelRoot, { recursive: true });
  await copyFile(normalizedModelPath, targetModelPath);
  await writeFile(
    modelfilePath,
    `${buildModelfileContent(targetModelPath)}\n`,
    'utf8'
  );

  const commandRunner = options.commandRunner ?? execFileAsync;
  const dryRun = options.dryRun === true;
  const ollamaCreateResult = dryRun
    ? {
        stdout: 'ollama create skipped in dry-run mode',
        stderr: '',
        command: ['ollama', 'create', normalizedModelName, '-f', modelfilePath],
      }
    : await commandRunner('ollama', [
        'create',
        normalizedModelName,
        '-f',
        modelfilePath,
      ]);

  const router = options.router ?? (await getDefaultMultiModelRouter());
  const routerRegistration =
    typeof router.registerModel === 'function'
      ? await router.registerModel('chess', normalizedModelName, {
          role: options.role ?? 'futureModel',
          modifiedAt: new Date().toISOString(),
          source: dryRun ? 'imported-dry-run' : 'imported-model',
        })
      : null;

  return {
    modelName: normalizedModelName,
    sourceModelPath: normalizedModelPath,
    importedModelPath: targetModelPath,
    modelfilePath,
    dryRun,
    ollamaCreate: {
      stdout: normalizeText(ollamaCreateResult?.stdout),
      stderr: normalizeText(ollamaCreateResult?.stderr),
      skipped: dryRun,
    },
    routerRegistration,
  };
}
