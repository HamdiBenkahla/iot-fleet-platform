/**
 * OpenAPI/Swagger Documentation
 * Minimal inline documentation for API endpoints
 */

export const swaggerDocument = {
  openapi: '3.0.0',
  info: {
    title: 'IoT Fleet Management Platform API',
    version: '1.0.0',
    description: 'Data ingestion platform for fleet tracking and asset management',
    contact: {
      name: 'API Support',
      email: 'support@iotfleet.com',
    },
  },
  servers: [
    {
      url: 'http://localhost:3000',
      description: 'Development server',
    },
  ],
  components: {
    securitySchemes: {
      ApiKeyAuth: {
        type: 'apiKey',
        in: 'header',
        name: 'x-api-key',
        description: 'API key for authentication',
      },
    },
    schemas: {
      TelemetryInput: {
        type: 'object',
        required: ['latitude', 'longitude'],
        properties: {
          latitude: {
            type: 'number',
            minimum: -90,
            maximum: 90,
            example: 38.7223,
          },
          longitude: {
            type: 'number',
            minimum: -180,
            maximum: 180,
            example: -9.1393,
          },
          timestamp: {
            type: 'string',
            format: 'date-time',
            example: '2026-02-02T12:00:00Z',
          },
          speed: {
            type: 'number',
            minimum: 0,
            example: 65.5,
          },
          fuel_level: {
            type: 'number',
            minimum: 0,
            maximum: 100,
            example: 75.2,
          },
          temperature: {
            type: 'number',
            example: 22.5,
          },
          humidity: {
            type: 'number',
            minimum: 0,
            maximum: 100,
            example: 65,
          },
          battery_voltage: {
            type: 'number',
            example: 12.6,
          },
          altitude: {
            type: 'number',
            example: 150,
          },
          heading: {
            type: 'number',
            minimum: 0,
            maximum: 360,
            example: 270,
          },
        },
      },
      TelemetryResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          data: { type: 'object' },
          timestamp: { type: 'string', format: 'date-time' },
        },
      },
      Error: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          error: { type: 'string' },
          timestamp: { type: 'string', format: 'date-time' },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Health check endpoint',
        description: 'Returns service health status and database connectivity',
        responses: {
          '200': {
            description: 'Service is healthy',
          },
          '503': {
            description: 'Service is unhealthy',
          },
        },
      },
    },
    '/api/v1/devices/{deviceId}/telemetry': {
      post: {
        tags: ['Telemetry'],
        summary: 'Ingest telemetry data',
        description: 'Receives and stores telemetry data from IoT devices',
        security: [{ ApiKeyAuth: [] }],
        parameters: [
          {
            name: 'deviceId',
            in: 'path',
            required: true,
            schema: { type: 'string' },
            example: 'device-001',
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/TelemetryInput' },
            },
          },
        },
        responses: {
          '201': {
            description: 'Telemetry data ingested successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/TelemetryResponse' },
              },
            },
          },
          '400': {
            description: 'Validation error',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Error' },
              },
            },
          },
          '401': {
            description: 'Unauthorized - Invalid API key',
          },
          '404': {
            description: 'Device not found',
          },
        },
      },
    },
    '/api/v1/devices/{deviceId}/latest': {
      get: {
        tags: ['Telemetry'],
        summary: 'Get latest telemetry',
        description: 'Retrieves the most recent telemetry data for a device',
        security: [{ ApiKeyAuth: [] }],
        parameters: [
          {
            name: 'deviceId',
            in: 'path',
            required: true,
            schema: { type: 'string' },
            example: 'device-001',
          },
        ],
        responses: {
          '200': {
            description: 'Latest telemetry data',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/TelemetryResponse' },
              },
            },
          },
          '404': {
            description: 'No telemetry found for device',
          },
        },
      },
    },
    '/api/v1/devices/{deviceId}/history': {
      get: {
        tags: ['Telemetry'],
        summary: 'Get telemetry history',
        description: 'Retrieves historical telemetry data with optional time filtering',
        security: [{ ApiKeyAuth: [] }],
        parameters: [
          {
            name: 'deviceId',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
          {
            name: 'limit',
            in: 'query',
            schema: { type: 'integer', default: 100, maximum: 1000 },
          },
          {
            name: 'start_time',
            in: 'query',
            schema: { type: 'string', format: 'date-time' },
          },
          {
            name: 'end_time',
            in: 'query',
            schema: { type: 'string', format: 'date-time' },
          },
        ],
        responses: {
          '200': {
            description: 'Telemetry history',
          },
        },
      },
    },
    '/api/v1/devices/{deviceId}/stats': {
      get: {
        tags: ['Telemetry'],
        summary: 'Get telemetry statistics',
        description: 'Retrieves aggregated statistics over a time period',
        security: [{ ApiKeyAuth: [] }],
        parameters: [
          {
            name: 'deviceId',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
          {
            name: 'start_time',
            in: 'query',
            required: true,
            schema: { type: 'string', format: 'date-time' },
          },
          {
            name: 'end_time',
            in: 'query',
            required: true,
            schema: { type: 'string', format: 'date-time' },
          },
        ],
        responses: {
          '200': {
            description: 'Statistics calculated',
          },
        },
      },
    },
  },
};
