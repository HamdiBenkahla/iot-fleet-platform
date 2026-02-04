import { z } from 'zod';

/**
 * Telemetry data schema with comprehensive validation
 * Validates GPS coordinates, sensor readings, and timestamps
 */
export const TelemetrySchema = z.object({
  latitude: z.number()
    .min(-90, 'Latitude must be >= -90')
    .max(90, 'Latitude must be <= 90'),
  longitude: z.number()
    .min(-180, 'Longitude must be >= -180')
    .max(180, 'Longitude must be <= 180'),
  timestamp: z.string()
    .datetime({ message: 'Invalid ISO 8601 timestamp' })
    .optional(),
  speed: z.number()
    .min(0, 'Speed must be >= 0')
    .max(500, 'Speed exceeds maximum (500 km/h)')
    .optional(),
  fuel_level: z.number()
    .min(0, 'Fuel level must be >= 0')
    .max(100, 'Fuel level must be <= 100')
    .optional(),
  temperature: z.number()
    .min(-50, 'Temperature too low')
    .max(150, 'Temperature too high')
    .optional(),
  humidity: z.number()
    .min(0, 'Humidity must be >= 0')
    .max(100, 'Humidity must be <= 100')
    .optional(),
  battery_voltage: z.number()
    .min(0, 'Battery voltage must be >= 0')
    .max(24, 'Battery voltage exceeds maximum')
    .optional(),
  altitude: z.number().optional(),
  heading: z.number()
    .min(0)
    .max(360)
    .optional(),
});

export type TelemetryData = z.infer<typeof TelemetrySchema>;

/**
 * Normalized telemetry stored in database
 */
export interface TelemetryRecord extends TelemetryData {
  device_id: string;
  recorded_at: Date;
  server_timestamp: Date;
}

/**
 * Device query parameters
 */
export const DeviceQuerySchema = z.object({
  limit: z.string().transform(Number).pipe(z.number().min(1).max(1000)).optional(),
  start_time: z.string().datetime().optional(),
  end_time: z.string().datetime().optional(),
});

export type DeviceQuery = z.infer<typeof DeviceQuerySchema>;

/**
 * API Response wrapper
 */
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  timestamp: string;
}

/**
 * Health check response
 */
export interface HealthCheckResponse {
  status: 'healthy' | 'unhealthy';
  uptime: number;
  database: 'connected' | 'disconnected';
  timestamp: string;
}
