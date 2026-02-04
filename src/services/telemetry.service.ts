import { Pool } from 'pg';
import { TelemetryData, TelemetryRecord } from '../types';

/**
 * Telemetry Service
 * Handles telemetry data ingestion, normalization, and persistence
 * Designed for high-throughput time-series writes
 */
export class TelemetryService {
  constructor(private pool: Pool) {}

  /**
   * Ingest telemetry data from a device
   * Normalizes data and persists to TimescaleDB
   */
  async ingest(deviceId: string, data: TelemetryData): Promise<TelemetryRecord> {
    // Normalize timestamp
    const recordedAt = data.timestamp ? new Date(data.timestamp) : new Date();
    const serverTimestamp = new Date();

    // Normalize precision
    const normalizedData = {
      ...data,
      latitude: this.roundPrecision(data.latitude, 6),
      longitude: this.roundPrecision(data.longitude, 6),
      speed: data.speed ? this.roundPrecision(data.speed, 2) : null,
      fuel_level: data.fuel_level !== undefined ? this.roundPrecision(data.fuel_level, 2) : null,
      temperature: data.temperature !== undefined ? this.roundPrecision(data.temperature, 2) : null,
      humidity: data.humidity !== undefined ? this.roundPrecision(data.humidity, 2) : null,
      battery_voltage: data.battery_voltage !== undefined ? this.roundPrecision(data.battery_voltage, 2) : null,
      altitude: data.altitude !== undefined ? this.roundPrecision(data.altitude, 1) : null,
      heading: data.heading !== undefined ? this.roundPrecision(data.heading, 1) : null,
    };

    // Insert into TimescaleDB with idempotency (ON CONFLICT DO UPDATE)
    // If same device_id + recorded_at exists, update with latest data
    const query = `
      INSERT INTO telemetry (
        device_id, recorded_at, server_timestamp,
        latitude, longitude, speed, fuel_level, 
        temperature, humidity, battery_voltage, altitude, heading
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      ON CONFLICT (device_id, recorded_at) 
      DO UPDATE SET
        server_timestamp = EXCLUDED.server_timestamp,
        latitude = EXCLUDED.latitude,
        longitude = EXCLUDED.longitude,
        speed = EXCLUDED.speed,
        fuel_level = EXCLUDED.fuel_level,
        temperature = EXCLUDED.temperature,
        humidity = EXCLUDED.humidity,
        battery_voltage = EXCLUDED.battery_voltage,
        altitude = EXCLUDED.altitude,
        heading = EXCLUDED.heading
      RETURNING *;
    `;

    const values = [
      deviceId,
      recordedAt,
      serverTimestamp,
      normalizedData.latitude,
      normalizedData.longitude,
      normalizedData.speed,
      normalizedData.fuel_level,
      normalizedData.temperature,
      normalizedData.humidity,
      normalizedData.battery_voltage,
      normalizedData.altitude,
      normalizedData.heading,
    ];

    try {
      const result = await this.pool.query(query, values);
      
      // In production, this is where we'd publish an event:
      // await this.publishEvent('telemetry.ingested', result.rows[0]);
      console.log(`Telemetry ingested for device ${deviceId}`);
      
      return result.rows[0];
    } catch (error: any) {
      if (error.code === '23503') { 
        throw new Error(`Device ${deviceId} not found`);
      }
      throw error;
    }
  }

  /**
   * Get latest telemetry for a device
   */
  async getLatest(deviceId: string): Promise<TelemetryRecord | null> {
    const query = `
      SELECT * FROM telemetry
      WHERE device_id = $1
      ORDER BY recorded_at DESC
      LIMIT 1;
    `;

    const result = await this.pool.query(query, [deviceId]);
    return result.rows[0] || null;
  }

  /**
   * Get telemetry history for a device
   */
  async getHistory(
    deviceId: string,
    limit: number = 100,
    startTime?: Date,
    endTime?: Date
  ): Promise<TelemetryRecord[]> {
    let query = `
      SELECT * FROM telemetry
      WHERE device_id = $1
    `;
    
    const values: any[] = [deviceId];
    let paramIndex = 2;

    if (startTime) {
      query += ` AND recorded_at >= $${paramIndex}`;
      values.push(startTime);
      paramIndex++;
    }

    if (endTime) {
      query += ` AND recorded_at <= $${paramIndex}`;
      values.push(endTime);
      paramIndex++;
    }

    query += ` ORDER BY recorded_at DESC LIMIT $${paramIndex}`;
    values.push(limit);

    const result = await this.pool.query(query, values);
    return result.rows;
  }

  /**
   * Get statistics for a device over a time window
   */
  async getStats(
    deviceId: string,
    startTime: Date,
    endTime: Date
  ): Promise<any> {
    const query = `
      SELECT 
        COUNT(*) as total_records,
        AVG(speed) as avg_speed,
        MAX(speed) as max_speed,
        AVG(fuel_level) as avg_fuel_level,
        MIN(fuel_level) as min_fuel_level,
        AVG(temperature) as avg_temperature
      FROM telemetry
      WHERE device_id = $1
        AND recorded_at BETWEEN $2 AND $3;
    `;

    const result = await this.pool.query(query, [deviceId, startTime, endTime]);
    return result.rows[0];
  }

  /**
   * Helper: Round number to specified decimal places
   */
  private roundPrecision(value: number, decimals: number): number {
    return Math.round(value * Math.pow(10, decimals)) / Math.pow(10, decimals);
  }

  /**
   * Placeholder for event publishing
   * In production, this would publish to Kafka/SQS/PubSub
   */
  private async publishEvent(eventType: string, data: any): Promise<void> {
    // Stubbed for future async processing
    // console.log(`[EVENT] ${eventType}:`, data);
  }
}
