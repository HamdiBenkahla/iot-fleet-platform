import { Router, Request, Response } from 'express';
import { db } from '../db/connection';
import { HealthCheckResponse } from '../types';

export function createHealthRouter(): Router {
  const router = Router();
  const startTime = Date.now();

  /**
   * @route   GET /health
   * @desc    Health check endpoint for Kubernetes probes
   * @access  Public
   */
  router.get('/health', async (req: Request, res: Response) => {
    const isDbConnected = await db.isConnected();
    const uptime = Math.floor((Date.now() - startTime) / 1000);

    const response: HealthCheckResponse = {
      status: isDbConnected ? 'healthy' : 'unhealthy',
      uptime,
      database: isDbConnected ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
    };

    const statusCode = isDbConnected ? 200 : 503;
    res.status(statusCode).json(response);
  });

  /**
   * @route   GET /
   * @desc    Root endpoint with API info
   * @access  Public
   */
  router.get('/', (req: Request, res: Response) => {
    res.json({
      name: 'IoT Fleet Management Platform',
      version: '1.0.0',
      status: 'running',
      endpoints: {
        health: '/health',
        docs: '/api-docs',
        telemetry: {
          ingest: 'POST /api/v1/devices/:deviceId/telemetry',
          latest: 'GET /api/v1/devices/:deviceId/latest',
          history: 'GET /api/v1/devices/:deviceId/history',
          stats: 'GET /api/v1/devices/:deviceId/stats',
        },
      },
      timestamp: new Date().toISOString(),
    });
  });

  return router;
}
