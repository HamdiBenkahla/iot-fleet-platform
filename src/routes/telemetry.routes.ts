import { Router, Request, Response } from 'express';
import { TelemetryService } from '../services/telemetry.service';
import { TelemetrySchema, DeviceQuerySchema, ApiResponse } from '../types';
import { authenticate, validateDeviceId } from '../middleware/auth';

export function createTelemetryRouter(telemetryService: TelemetryService): Router {
  const router = Router();

  /**
   * @route   POST /devices/:deviceId/telemetry
   * @desc    Ingest telemetry data from a device
   * @access  Private (API key required)
   */
  router.post(
    '/devices/:deviceId/telemetry',
    authenticate,
    validateDeviceId,
    async (req: Request, res: Response, next) => {
      try {
        const { deviceId } = req.params;

        // Validate request body with Zod
        const validatedData = TelemetrySchema.parse(req.body);

        // Ingest telemetry
        const record = await telemetryService.ingest(deviceId, validatedData);

        const response: ApiResponse = {
          success: true,
          data: {
            device_id: record.device_id,
            recorded_at: record.recorded_at,
            server_timestamp: record.server_timestamp,
            location: {
              latitude: record.latitude,
              longitude: record.longitude,
            },
            sensors: {
              speed: record.speed,
              fuel_level: record.fuel_level,
              temperature: record.temperature,
              humidity: record.humidity,
              battery_voltage: record.battery_voltage,
              altitude: record.altitude,
              heading: record.heading,
            },
          },
          timestamp: new Date().toISOString(),
        };

        res.status(201).json(response);
      } catch (error) {
        next(error);
      }
    }
  );

  /**
   * @route   GET /devices/:deviceId/latest
   * @desc    Get latest telemetry for a device
   * @access  Private (API key required)
   */
  router.get(
    '/devices/:deviceId/latest',
    authenticate,
    validateDeviceId,
    async (req: Request, res: Response, next) => {
      try {
        const { deviceId } = req.params;

        const latest = await telemetryService.getLatest(deviceId);

        if (!latest) {
          return res.status(404).json({
            success: false,
            error: `No telemetry found for device ${deviceId}`,
            timestamp: new Date().toISOString(),
          });
        }

        const response: ApiResponse = {
          success: true,
          data: latest,
          timestamp: new Date().toISOString(),
        };

        res.json(response);
      } catch (error) {
        next(error);
      }
    }
  );

  /**
   * @route   GET /devices/:deviceId/history
   * @desc    Get telemetry history for a device
   * @access  Private (API key required)
   */
  router.get(
    '/devices/:deviceId/history',
    authenticate,
    validateDeviceId,
    async (req: Request, res: Response, next) => {
      try {
        const { deviceId } = req.params;

        // Validate query parameters
        const query = DeviceQuerySchema.parse(req.query);

        const history = await telemetryService.getHistory(
          deviceId,
          query.limit,
          query.start_time ? new Date(query.start_time) : undefined,
          query.end_time ? new Date(query.end_time) : undefined
        );

        const response: ApiResponse = {
          success: true,
          data: {
            device_id: deviceId,
            records: history,
            count: history.length,
          },
          timestamp: new Date().toISOString(),
        };

        res.json(response);
      } catch (error) {
        next(error);
      }
    }
  );

  /**
   * @route   GET /devices/:deviceId/stats
   * @desc    Get telemetry statistics for a device
   * @access  Private (API key required)
   */
  router.get(
    '/devices/:deviceId/stats',
    authenticate,
    validateDeviceId,
    async (req: Request, res: Response, next) => {
      try {
        const { deviceId } = req.params;
        const { start_time, end_time } = req.query;

        if (!start_time || !end_time) {
          return res.status(400).json({
            success: false,
            error: 'start_time and end_time query parameters are required',
            timestamp: new Date().toISOString(),
          });
        }

        const stats = await telemetryService.getStats(
          deviceId,
          new Date(start_time as string),
          new Date(end_time as string)
        );

        if (!stats) {
          return res.status(404).json({
            success: false,
            error: `No telemetry found for device ${deviceId}`,
            timestamp: new Date().toISOString(),
          });
        }

        const response: ApiResponse = {
          success: true,
          data: {
            device_id: deviceId,
            period: {
              start: start_time,
              end: end_time,
            },
            statistics: stats,
          },
          timestamp: new Date().toISOString(),
        };

        res.json(response);
      } catch (error) {
        next(error);
      }
    }
  );

  return router;
}
