export function buildPublicOpenApiSpec(options = {}) {
  const serverUrl = options.serverUrl ?? 'http://127.0.0.1:8822';

  return {
    openapi: '3.0.3',
    info: {
      title: 'Pantheon Public API',
      version: '1.5.0-prep',
      description:
        'Public API for Pantheon dialogue and specialist-agent access with API-key authentication and bounded rate limiting.',
    },
    servers: [{ url: serverUrl }],
    components: {
      securitySchemes: {
        ApiKeyAuth: {
          type: 'apiKey',
          in: 'header',
          name: 'X-API-Key',
        },
      },
      schemas: {
        PublicMeta: {
          type: 'object',
          properties: {
            modelUsed: { type: 'string', nullable: true },
            tokensUsed: { type: 'number', nullable: true },
            responseTimeMs: { type: 'number' },
          },
        },
        PublicEnvelope: {
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            data: {},
            error: {
              oneOf: [
                { type: 'string' },
                { type: 'object', additionalProperties: true },
              ],
              nullable: true,
            },
            meta: {
              $ref: '#/components/schemas/PublicMeta',
            },
          },
        },
        PublicChatRequest: {
          type: 'object',
          required: ['message'],
          properties: {
            message: { type: 'string' },
            userId: { type: 'string' },
            personalityId: { type: 'string' },
            history: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  role: { type: 'string' },
                  content: { type: 'string' },
                },
              },
            },
          },
        },
        PublicAgentRequest: {
          type: 'object',
          properties: {
            async: { type: 'boolean' },
            params: {
              type: 'object',
              additionalProperties: true,
            },
          },
        },
      },
    },
    security: [{ ApiKeyAuth: [] }],
    paths: {
      '/api/public/status': {
        get: {
          summary: 'Get public server and upstream runtime status',
          responses: {
            200: {
              description: 'Public status response',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/PublicEnvelope' },
                },
              },
            },
          },
        },
      },
      '/api/public/agent/catalog': {
        get: {
          summary: 'List Pantheon specialist agents',
          responses: {
            200: {
              description: 'Agent catalog',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/PublicEnvelope' },
                },
              },
            },
          },
        },
      },
      '/api/public/chat': {
        post: {
          summary: 'Proxy a chat request to Atman',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/PublicChatRequest' },
              },
            },
          },
          responses: {
            200: {
              description: 'Chat response',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/PublicEnvelope' },
                },
              },
            },
          },
        },
      },
      '/api/public/agent/{agentName}/{method}': {
        post: {
          summary: 'Call a Pantheon specialist agent method',
          parameters: [
            {
              name: 'agentName',
              in: 'path',
              required: true,
              schema: { type: 'string' },
            },
            {
              name: 'method',
              in: 'path',
              required: true,
              schema: { type: 'string' },
            },
          ],
          requestBody: {
            required: false,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/PublicAgentRequest' },
              },
            },
          },
          responses: {
            200: {
              description: 'Specialist agent result',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/PublicEnvelope' },
                },
              },
            },
          },
        },
      },
      '/api/public/docs': {
        get: {
          summary: 'Get the public API OpenAPI spec',
          responses: {
            200: {
              description: 'OpenAPI spec JSON',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    additionalProperties: true,
                  },
                },
              },
            },
          },
        },
      },
    },
  };
}
