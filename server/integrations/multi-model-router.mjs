import { execFile } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_OLLAMA_GENERATE_URL = 'http://127.0.0.1:11434/api/generate';
const DEFAULT_OLLAMA_TAGS_URL = 'http://127.0.0.1:11434/api/tags';
const DEFAULT_CONFIG_PATH = path.join(
  MODULE_DIR,
  'data',
  'multi-model-router.json'
);

export const DEFAULT_MODEL_CONFIG = {
  chess: {
    primary: 'qwen2.5:3b',
    fallback: 'qwen2.5:1.5b',
    futureModel: 'magnus-chess-v1',
  },
  code: {
    primary: 'qwen2.5:3b',
    fallback: 'qwen2.5:1.5b',
    futureModel: 'codellama:7b',
  },
  dialogue: {
    primary: 'qwen2.5:3b',
    fallback: 'qwen2.5:1.5b',
  },
  research: {
    primary: 'qwen2.5:3b',
    fallback: 'qwen2.5:1.5b',
  },
  default: {
    primary: 'qwen2.5:3b',
    fallback: 'qwen2.5:1.5b',
  },
};

function normalizeText(value) {
  return String(value ?? '').trim();
}

function dedupeModels(values = []) {
  return values.filter(
    (value, index, items) => value && items.indexOf(value) === index
  );
}

function buildConfiguredModelEntries(modelConfig = {}) {
  return dedupeModels(
    Object.values(modelConfig).flatMap((entry) => [
      normalizeText(entry?.primary),
      normalizeText(entry?.fallback),
      normalizeText(entry?.futureModel),
    ])
  ).map((name) => ({
    name,
    size: null,
    modifiedAt: null,
    digest: null,
    available: true,
    source: 'configured-fallback',
  }));
}

function createModelEntry(name, metadata = {}) {
  return {
    name,
    size: metadata.size ?? null,
    modifiedAt: metadata.modifiedAt ?? null,
    digest: metadata.digest ?? null,
    available: metadata.available ?? true,
    source: normalizeText(metadata.source) || 'configured-fallback',
  };
}

function mergeModelConfig(config = {}) {
  return Object.fromEntries(
    Object.entries(DEFAULT_MODEL_CONFIG).map(([taskType, defaults]) => [
      taskType,
      {
        ...defaults,
        ...(config?.[taskType] ?? {}),
      },
    ])
  );
}

export class MultiModelRouter {
  constructor(options = {}) {
    this.ollamaGenerateUrl =
      normalizeText(options.ollamaGenerateUrl) ||
      normalizeText(process.env.ATMAN_OLLAMA_URL) ||
      DEFAULT_OLLAMA_GENERATE_URL;
    this.ollamaTagsUrl =
      normalizeText(options.ollamaTagsUrl) ||
      normalizeText(process.env.ATMAN_OLLAMA_TAGS_URL) ||
      DEFAULT_OLLAMA_TAGS_URL;
    this.configPath = options.configPath ?? DEFAULT_CONFIG_PATH;
    this.commandRunner = options.commandRunner ?? execFileAsync;
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch;
    this.modelConfig = mergeModelConfig(options.modelConfig);
    this.availableModels = new Map();
  }

  async init() {
    await mkdir(path.dirname(this.configPath), { recursive: true });

    try {
      const raw = await readFile(this.configPath, 'utf8');
      const parsed = JSON.parse(raw);
      this.modelConfig = mergeModelConfig(parsed?.modelConfig ?? parsed ?? {});
    } catch (error) {
      if (
        !(
          error &&
          typeof error === 'object' &&
          'code' in error &&
          error.code === 'ENOENT'
        )
      ) {
        throw error;
      }

      await this.flush();
    }

    return this;
  }

  async flush() {
    await writeFile(
      this.configPath,
      `${JSON.stringify({ modelConfig: this.modelConfig }, null, 2)}\n`,
      'utf8'
    );
  }

  getModelMapping() {
    return structuredClone(this.modelConfig);
  }

  async listAvailableModels(forceRefresh = false) {
    if (!forceRefresh && this.availableModels.size > 0) {
      return [...this.availableModels.values()];
    }

    if (typeof this.fetchImpl !== 'function') {
      return [...this.availableModels.values()];
    }

    try {
      const response = await this.fetchImpl(this.ollamaTagsUrl, {
        method: 'GET',
      });

      if (!response.ok) {
        throw new Error(`Ollama tags request failed: ${response.status}`);
      }

      const payload = await response.json();
      const models = Array.isArray(payload?.models)
        ? payload.models.map((entry) => ({
            name: normalizeText(entry?.name),
            size: Number(entry?.size ?? 0) || null,
            modifiedAt: entry?.modified_at ?? null,
            digest: entry?.digest ?? null,
            available: true,
          }))
        : [];

      this.availableModels = new Map(
        models.filter((entry) => entry.name).map((entry) => [entry.name, entry])
      );

      return [...this.availableModels.values()];
    } catch {
      if (this.availableModels.size === 0) {
        const configuredModels = buildConfiguredModelEntries(this.modelConfig);
        this.availableModels = new Map(
          configuredModels.map((entry) => [entry.name, entry])
        );
      }

      return [...this.availableModels.values()];
    }
  }

  async isModelAvailable(modelName) {
    const normalized = normalizeText(modelName);

    if (!normalized) {
      return false;
    }

    const models = await this.listAvailableModels(true);
    return models.some((entry) => entry.name === normalized && entry.available);
  }

  async resolveModel(taskType = 'default', preferredModel = null) {
    const normalizedTaskType =
      normalizeText(taskType).toLowerCase() || 'default';
    const taskConfig =
      this.modelConfig[normalizedTaskType] ?? this.modelConfig.default ?? {};
    const defaultConfig = this.modelConfig.default ?? {};
    const candidates = dedupeModels([
      normalizeText(preferredModel),
      normalizeText(taskConfig.primary),
      normalizeText(taskConfig.fallback),
      normalizeText(defaultConfig.primary),
      normalizeText(defaultConfig.fallback),
    ]);

    await this.listAvailableModels(true);

    for (const model of candidates) {
      if (await this.isModelAvailable(model)) {
        return {
          taskType: normalizedTaskType,
          model,
          fallbackModel:
            model === normalizeText(taskConfig.primary)
              ? normalizeText(taskConfig.fallback) || null
              : normalizeText(defaultConfig.fallback) || null,
          source:
            model === normalizeText(preferredModel)
              ? 'preferred'
              : model === normalizeText(taskConfig.primary)
                ? 'primary'
                : model === normalizeText(taskConfig.fallback)
                  ? 'fallback'
                  : 'default',
        };
      }
    }

    const model =
      normalizeText(defaultConfig.primary) ||
      normalizeText(taskConfig.primary) ||
      null;

    return {
      taskType: normalizedTaskType,
      model,
      fallbackModel:
        normalizeText(defaultConfig.fallback) ||
        normalizeText(taskConfig.fallback) ||
        null,
      source: 'configured-default',
    };
  }

  async getModelStatus() {
    const availableModels = await this.listAvailableModels(true);

    return {
      availableModels,
      mapping: this.getModelMapping(),
      ollamaTagsUrl: this.ollamaTagsUrl,
      ollamaGenerateUrl: this.ollamaGenerateUrl,
    };
  }

  registerAvailableModel(modelName, metadata = {}) {
    const normalizedModelName = normalizeText(modelName);

    if (!normalizedModelName) {
      throw new Error('modelName is required for model registration.');
    }

    const entry = createModelEntry(normalizedModelName, {
      ...metadata,
      source: metadata.source ?? 'imported-model',
    });
    this.availableModels.set(normalizedModelName, entry);

    return entry;
  }

  async registerModel(taskType, modelName, options = {}) {
    const normalizedTaskType = normalizeText(taskType).toLowerCase();
    const normalizedModelName = normalizeText(modelName);
    const role = normalizeText(options.role) || 'futureModel';

    if (!normalizedTaskType || !normalizedModelName) {
      throw new Error(
        'taskType and modelName are required for model registration.'
      );
    }

    this.modelConfig = mergeModelConfig({
      ...this.modelConfig,
      [normalizedTaskType]: {
        ...(this.modelConfig[normalizedTaskType] ?? {}),
        [role]: normalizedModelName,
      },
    });
    const registeredModel = this.registerAvailableModel(normalizedModelName, {
      digest: options.digest ?? null,
      modifiedAt: options.modifiedAt ?? new Date().toISOString(),
      source: options.source ?? 'imported-model',
    });
    await this.flush();

    return {
      taskType: normalizedTaskType,
      modelName: normalizedModelName,
      role,
      registeredModel,
      mapping: this.getModelMapping()[normalizedTaskType] ?? {},
    };
  }

  async switchModel(taskType, modelName) {
    const normalizedTaskType = normalizeText(taskType).toLowerCase();
    const normalizedModelName = normalizeText(modelName);

    if (!normalizedTaskType || !normalizedModelName) {
      throw new Error(
        'taskType and modelName are required for model switching.'
      );
    }

    if (!(await this.isModelAvailable(normalizedModelName))) {
      throw new Error(
        `Model ${normalizedModelName} is not currently available in Ollama.`
      );
    }

    this.modelConfig = mergeModelConfig({
      ...this.modelConfig,
      [normalizedTaskType]: {
        ...(this.modelConfig[normalizedTaskType] ?? {}),
        primary: normalizedModelName,
      },
    });
    await this.flush();

    return this.resolveModel(normalizedTaskType);
  }

  async pullModel(modelName) {
    const normalizedModelName = normalizeText(modelName);

    if (!normalizedModelName) {
      throw new Error('modelName is required for ollama pull.');
    }

    const { stdout = '', stderr = '' } = await this.commandRunner('ollama', [
      'pull',
      normalizedModelName,
    ]);
    await this.listAvailableModels(true);

    return {
      modelName: normalizedModelName,
      available: await this.isModelAvailable(normalizedModelName),
      stdout: normalizeText(stdout),
      stderr: normalizeText(stderr),
    };
  }
}

let defaultRouterPromise = null;

export function getDefaultMultiModelRouter(options = {}) {
  if (!defaultRouterPromise) {
    const router = new MultiModelRouter(options);
    defaultRouterPromise = router.init();
  }

  return defaultRouterPromise;
}
