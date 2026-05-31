import { getProviderAdapter } from '../agentProviders';
import { getTaskProfile } from '../agentRuntime';
import type {
  AgentExecutionRequest,
  AgentExecutionResponse,
} from '../types/agent';

import { runDeepSelfLearningCycle } from './deepSelfLearning';

const defaultOllamaUrl =
  import.meta.env.VITE_OLLAMA_API_URL ?? 'http://127.0.0.1:11434/api/generate';
const defaultOllamaModel = import.meta.env.VITE_OLLAMA_MODEL ?? 'qwen2.5:3b';
const defaultOllamaFallbackModel =
  import.meta.env.VITE_OLLAMA_FALLBACK_MODEL ?? 'qwen2.5:1.5b';
const defaultOllamaTimeoutMs = Number(
  import.meta.env.VITE_OLLAMA_TIMEOUT_MS ?? 20000
);

function summarizeHistoryTurns(historyLength: number) {
  if (historyLength <= 1) {
    return 'single-turn focus';
  }

  if (historyLength <= 4) {
    return 'short-session context';
  }

  return 'long-session compression';
}

function buildOllamaPrompt(request: AgentExecutionRequest, taskName: string) {
  const historyBlock = request.history
    .slice(-6)
    .map((entry) => `${entry.role.toUpperCase()}: ${entry.content}`)
    .join('\n');

  return [
    'Ты локальный inference-слой Pantheon.',
    'Отвечай кратко, по делу и безопасно.',
    `Текущий профиль задачи: ${taskName}.`,
    historyBlock ? `История:\n${historyBlock}` : null,
    `Пользователь: ${request.message}`,
    'Ассистент:',
  ]
    .filter(Boolean)
    .join('\n\n');
}

async function requestOllama(prompt: string, model: string, timeoutMs: number) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(defaultOllamaUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        prompt,
        stream: false,
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama returned ${response.status}`);
    }

    const payload = (await response.json()) as {
      response?: string;
      message?: { content?: string };
    };

    return String(payload.response ?? payload.message?.content ?? '').trim();
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error(`Ollama request timed out after ${timeoutMs} ms.`);
    }

    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function runOllamaLocalRuntime(
  request: AgentExecutionRequest,
  providerLabel: string,
  learningReport: ReturnType<typeof runDeepSelfLearningCycle>
): Promise<AgentExecutionResponse> {
  const task = getTaskProfile(request.taskId);
  const prompt = buildOllamaPrompt(request, task.task);
  const candidateModels = [
    defaultOllamaModel,
    defaultOllamaFallbackModel,
  ].filter((model, index, models) => model && models.indexOf(model) === index);
  let lastError: Error | null = null;

  for (const model of candidateModels) {
    try {
      const replyText = await requestOllama(
        prompt,
        model,
        defaultOllamaTimeoutMs
      );

      return {
        reply: {
          id: `assistant-local-ollama-${Date.now()}`,
          role: 'assistant',
          content: replyText,
        },
        runtimeSource: 'local-fallback',
        providerLabel,
        trace: [
          `[router] provider selected: ${providerLabel}`,
          `[ollama] local browser runtime used model ${model}`,
          `[learning] ${learningReport.summary}`,
        ],
        learningReport,
        atmanReport: {
          modelType: 'ollama',
          userId: request.userId ?? 'local-user',
          historyLength: request.history.length,
          memoryKey: request.userId ?? 'local-user',
          weights: {
            warmth: 0.82,
            curiosity: 0.74,
            directness: 0.44,
            caution: 0.76,
          },
        },
      };
    } catch (error) {
      lastError =
        error instanceof Error ? error : new Error('Unknown Ollama error');
    }
  }

  throw lastError ?? new Error('No Ollama model configured.');
}

export async function runLocalAgentRuntime(
  request: AgentExecutionRequest
): Promise<AgentExecutionResponse> {
  const task = getTaskProfile(request.taskId);
  const provider = getProviderAdapter(request.providerId);
  const historyMode = summarizeHistoryTurns(request.history.length);
  const learningReport = runDeepSelfLearningCycle({
    message: request.message,
    taskId: request.taskId,
    history: request.history,
  });

  if (request.providerId === 'ollama-local') {
    try {
      return await runOllamaLocalRuntime(
        request,
        provider.integration.name,
        learningReport
      );
    } catch (error) {
      const fallback =
        error instanceof Error ? error.message : 'unknown ollama error';

      return {
        reply: {
          id: `assistant-local-${Date.now()}`,
          role: 'assistant',
          content: `Локальный Ollama сейчас недоступен. Перехожу на симулированный локальный ответ. ${request.message}`,
        },
        runtimeSource: 'local-fallback',
        providerLabel: provider.integration.name,
        trace: [
          `[router] provider selected: ${provider.integration.name}`,
          `[ollama] local browser runtime failed: ${fallback}`,
          `[trace] fallback runtime returned simulated answer`,
        ],
        learningReport,
      };
    }
  }

  const replyText = [
    `Лингвистический блок принял запрос: "${request.message}".`,
    `Semantic Router выбрал профиль задачи "${task.task}" и runtime "${provider.integration.name}".`,
    `Control Core удержал инварианты, Compute Core собрал кластеры ${task.clusterSet.join(', ')}, а Trace Sentinel включил режим ${task.traceFocus.toLowerCase()}.`,
    `Mandala report: ${learningReport.summary}`,
    `Shiva-gate: ${learningReport.policy.reason}`,
    `Текущий режим истории: ${historyMode}.`,
    `Следующий безопасный шаг: ${provider.blueprint.bootstrapSteps[0]}.`,
  ].join(' ');

  return {
    reply: {
      id: `assistant-local-${Date.now()}`,
      role: 'assistant',
      content: replyText,
    },
    runtimeSource: 'local-fallback',
    providerLabel: provider.integration.name,
    trace: [
      `[linguistic] intent graph built for ${task.task}`,
      `[router] provider selected: ${provider.integration.name}`,
      `[learning] ${learningReport.summary}`,
      `[policy] ${learningReport.policy.reason}`,
      `[memory] distilled shards: ${learningReport.memoryShards.length}`,
      `[compute] active cluster set: ${task.clusterSet.join(', ')}`,
      `[trace] fallback runtime returned simulated answer`,
    ],
    learningReport,
  };
}
