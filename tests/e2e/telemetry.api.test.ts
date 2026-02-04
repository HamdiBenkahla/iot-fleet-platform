import request from 'supertest';
import { Application } from 'express';
import { createApp } from '../../src/app';
import { db } from '../../src/db/connection';

/**
 * End-to-End Tests for Telemetry API
 * Tests complete request/response cycle with database
 */
describe('Telemetry API - E2E Tests', () => {
  let app: Application;
  const API_KEY = process.env.API_KEY || 'demo-api-key';

  beforeAll(async () => {
    // Setup test environment
    process.env.DB_NAME = process.env.TEST_DB_NAME || 'iot_fleet_test';
    app = await createApp();
  });

  afterAll(async () => {
    await db.disconnect();
  });

  describe('POST /api/v1/devices/:deviceId/telemetry', () => {
    it('should successfully ingest valid telemetry data', async () => {
      const telemetryData = {
        latitude: 38.7223,
        longitude: -9.1393,
        speed: 65.5,
        fuel_level: 75.2,
        temperature: 22.5,
        timestamp: new Date().toISOString(),
      };

      const response = await request(app)
        .post('/api/v1/devices/device-001/telemetry')
        .set('x-api-key', API_KEY)
        .send(telemetryData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('device_id', 'device-001');
      expect(response.body.data).toHaveProperty('location');
      expect(response.body.data.location).toHaveProperty('latitude', 38.7223);
      expect(response.body.data.location).toHaveProperty('longitude', -9.1393);
    });

    it('should reject request without API key', async () => {
      const telemetryData = {
        latitude: 38.7223,
        longitude: -9.1393,
      };

      const response = await request(app)
        .post('/api/v1/devices/device-001/telemetry')
        .send(telemetryData)
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('Unauthorized');
    });

    it('should reject invalid latitude', async () => {
      const telemetryData = {
        latitude: 95, // Invalid: > 90
        longitude: -9.1393,
      };

      const response = await request(app)
        .post('/api/v1/devices/device-001/telemetry')
        .set('x-api-key', API_KEY)
        .send(telemetryData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('Validation failed');
    });

    it('should reject invalid longitude', async () => {
      const telemetryData = {
        latitude: 38.7223,
        longitude: -185, // Invalid: < -180
      };

      const response = await request(app)
        .post('/api/v1/devices/device-001/telemetry')
        .set('x-api-key', API_KEY)
        .send(telemetryData)
        .expect(400);

      expect(response.body.success).toBe(false);
    });

    it('should reject missing required fields', async () => {
      const telemetryData = {
        speed: 65.5, // Missing latitude and longitude
      };

      const response = await request(app)
        .post('/api/v1/devices/device-001/telemetry')
        .set('x-api-key', API_KEY)
        .send(telemetryData)
        .expect(400);

      expect(response.body.success).toBe(false);
    });

    it('should accept telemetry with only required fields', async () => {
      const telemetryData = {
        latitude: 38.7223,
        longitude: -9.1393,
        // No optional fields
      };

      const response = await request(app)
        .post('/api/v1/devices/device-001/telemetry')
        .set('x-api-key', API_KEY)
        .send(telemetryData)
        .expect(201);

      expect(response.body.success).toBe(true);
    });
  });

  describe('GET /api/v1/devices/:deviceId/latest', () => {
    beforeAll(async () => {
      // Insert test data
      const telemetryData = {
        latitude: 38.7223,
        longitude: -9.1393,
        speed: 65.5,
      };

      await request(app)
        .post('/api/v1/devices/device-001/telemetry')
        .set('x-api-key', API_KEY)
        .send(telemetryData);
    });

    it('should return latest telemetry for existing device', async () => {
      const response = await request(app)
        .get('/api/v1/devices/device-001/latest')
        .set('x-api-key', API_KEY)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('device_id', 'device-001');
      expect(response.body.data).toHaveProperty('latitude');
      expect(response.body.data).toHaveProperty('longitude');
    });

    it('should return 404 for device with no telemetry', async () => {
      const response = await request(app)
        .get('/api/v1/devices/device-999-no-data/latest')
        .set('x-api-key', API_KEY)
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('No telemetry found');
    });

    it('should require authentication', async () => {
      await request(app)
        .get('/api/v1/devices/device-001/latest')
        .expect(401);
    });
  });

  describe('GET /api/v1/devices/:deviceId/history', () => {
    it('should return telemetry history with default limit', async () => {
      const response = await request(app)
        .get('/api/v1/devices/device-001/history')
        .set('x-api-key', API_KEY)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('device_id', 'device-001');
      expect(response.body.data).toHaveProperty('records');
      expect(Array.isArray(response.body.data.records)).toBe(true);
    });

    it('should apply limit parameter', async () => {
      const response = await request(app)
        .get('/api/v1/devices/device-001/history?limit=5')
        .set('x-api-key', API_KEY)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.records.length).toBeLessThanOrEqual(5);
    });

    it('should reject invalid limit', async () => {
      const response = await request(app)
        .get('/api/v1/devices/device-001/history?limit=invalid')
        .set('x-api-key', API_KEY)
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /health', () => {
    it('should return healthy status', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.body).toHaveProperty('status', 'healthy');
      expect(response.body).toHaveProperty('database', 'connected');
      expect(response.body).toHaveProperty('uptime');
    });
  });
});
