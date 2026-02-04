import { Pool } from 'pg';

/**
 * Database migrations for IoT Fleet Platform
 * Creates TimescaleDB hypertables for time-series data
 */

export async function runMigrations(pool: Pool): Promise<void> {
  const client = await pool.connect();
  
  try {
    console.log('Running database migrations...');

    // Enable TimescaleDB extension
    await client.query(`
      CREATE EXTENSION IF NOT EXISTS timescaledb CASCADE;
    `);
    console.log('TimescaleDB extension enabled');

    // Create devices table (metadata)
    await client.query(`
      CREATE TABLE IF NOT EXISTS devices (
        device_id VARCHAR(100) PRIMARY KEY,
        fleet_id VARCHAR(100),
        device_name VARCHAR(255),
        device_type VARCHAR(50),
        status VARCHAR(20) DEFAULT 'active',
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);
    console.log('Devices table created');

    // Create telemetry table (time-series data)
    await client.query(`
      CREATE TABLE IF NOT EXISTS telemetry (
        device_id VARCHAR(100) NOT NULL,
        recorded_at TIMESTAMPTZ NOT NULL,
        server_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        latitude DOUBLE PRECISION NOT NULL,
        longitude DOUBLE PRECISION NOT NULL,
        speed DOUBLE PRECISION,
        fuel_level DOUBLE PRECISION,
        temperature DOUBLE PRECISION,
        humidity DOUBLE PRECISION,
        battery_voltage DOUBLE PRECISION,
        altitude DOUBLE PRECISION,
        heading DOUBLE PRECISION,
        CONSTRAINT telemetry_device_fk FOREIGN KEY (device_id) 
          REFERENCES devices(device_id) ON DELETE CASCADE
      );
    `);
    console.log('Telemetry table created');

    // Convert telemetry to hypertable (TimescaleDB-specific)
    await client.query(`
      SELECT create_hypertable(
        'telemetry', 
        'recorded_at',
        chunk_time_interval => INTERVAL '1 day',
        if_not_exists => TRUE
      );
    `);
    console.log('Telemetry hypertable configured');

    // Create unique constraint for idempotency (prevent duplicate data)
    await client.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_telemetry_device_time_unique
        ON telemetry (device_id, recorded_at);
    `);
    console.log('Unique constraint created (idempotency)');

    // Create additional indexes for efficient queries
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_telemetry_device_time_desc
        ON telemetry (device_id, recorded_at DESC);
    `);
    
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_telemetry_location 
        ON telemetry (latitude, longitude);
    `);
    console.log('Indexes created');

    // Insert sample device if not exists
    await client.query(`
      INSERT INTO devices (device_id, fleet_id, device_name, device_type)
      VALUES 
        ('device-001', 'fleet-alpha', 'Truck-A-GPS', 'gps_tracker'),
        ('device-002', 'fleet-alpha', 'Truck-B-GPS', 'gps_tracker'),
        ('device-003', 'fleet-beta', 'Van-C-GPS', 'gps_tracker')
      ON CONFLICT (device_id) DO NOTHING;
    `);
    console.log('Sample devices inserted');

    console.log('All migrations completed successfully');
  } catch (error) {
    console.error('Migration failed:', error);
    throw error;
  } finally {
    client.release();
  }
}

// Run migrations if executed directly
if (require.main === module) {
  const { Pool } = require('pg');
  require('dotenv').config();

  const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME || 'iot_fleet',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
  });

  runMigrations(pool)
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}
