function stableStringify(value) {
  if (Array.isArray(value)) {
    return `[${value.map((entry) => stableStringify(entry)).join(',')}]`;
  }

  if (value && typeof value === 'object') {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`)
      .join(',')}}`;
  }

  return JSON.stringify(value);
}

export class BaseAgent {
  constructor(options = {}) {
    this.name = options.name ?? 'agent';
    this.description = options.description ?? '';
    this.tags = options.tags ?? [];
    this.asyncMethods = new Set(options.asyncMethods ?? []);
    this.recommendedPersonalityClasses =
      options.recommendedPersonalityClasses ?? [];
    this.recommendedPersonalityIds = options.recommendedPersonalityIds ?? [];
    this.notes = options.notes ?? [];
    this.queue = options.queue ?? null;
    this.cache = new Map();
  }

  setQueue(queue) {
    this.queue = queue;
  }

  supportsAsyncMethod(method) {
    return this.asyncMethods.has(method);
  }

  getCatalogEntry() {
    const methodNames = Object.getOwnPropertyNames(
      Object.getPrototypeOf(this)
    ).filter(
      (name) =>
        ![
          'constructor',
          'execute',
          'executeAsync',
          'getCatalogEntry',
          'buildCacheKey',
          'setQueue',
          'supportsAsyncMethod',
          'runMethod',
        ].includes(name) && typeof this[name] === 'function'
    );

    return {
      name: this.name,
      description: this.description,
      tags: this.tags,
      methods: methodNames,
      asyncMethods: methodNames.filter((method) =>
        this.supportsAsyncMethod(method)
      ),
      recommendedPersonalityClasses: this.recommendedPersonalityClasses,
      recommendedPersonalityIds: this.recommendedPersonalityIds,
      notes: this.notes,
    };
  }

  buildCacheKey(method, params) {
    if (params && typeof params === 'object' && !Array.isArray(params)) {
      const { async, ...cacheableParams } = params;
      return `${method}:${stableStringify(cacheableParams)}`;
    }

    return `${method}:${stableStringify(params)}`;
  }

  async runMethod(method, params = {}, context = {}) {
    if (typeof this[method] !== 'function') {
      const error = new Error(
        `Agent ${this.name} does not support method ${method}.`
      );
      error.statusCode = 404;
      throw error;
    }

    const cacheKey = this.buildCacheKey(method, params);

    if (this.cache.has(cacheKey)) {
      return {
        ...(this.cache.get(cacheKey) ?? {}),
        cacheHit: true,
      };
    }

    const result = await this[method](params, context);
    const normalizedResult = {
      agent: this.name,
      method,
      executedAt: new Date().toISOString(),
      cacheHit: false,
      ...result,
    };

    this.cache.set(cacheKey, normalizedResult);
    return normalizedResult;
  }

  async execute(method, params = {}, context = {}) {
    return this.runMethod(method, params, context);
  }

  async executeAsync(method, params = {}, context = {}) {
    if (!this.supportsAsyncMethod(method)) {
      const error = new Error(
        `Agent ${this.name} does not support async execution for method ${method}.`
      );
      error.statusCode = 400;
      throw error;
    }

    if (!this.queue) {
      const error = new Error(
        `Agent ${this.name} has no async queue configured for method ${method}.`
      );
      error.statusCode = 500;
      throw error;
    }

    return this.queue.enqueue({
      agentName: this.name,
      method,
      params,
      context,
      handler: async ({ signal, jobId }) =>
        this.runMethod(
          method,
          { ...params, async: false },
          {
            ...context,
            signal,
            jobId,
            asyncJob: true,
          }
        ),
    });
  }
}
