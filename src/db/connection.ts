import { Pool, PoolConfig } from 'pg';

/**
 * Database configuration and connection pool management
 * Uses pg Pool for efficient connection reuse
 */
class Database {
  private pool: Pool | null = null;
  private config: PoolConfig;

  constructor() {
    this.config = {
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432'),
      database: process.env.DB_NAME || 'iot_fleet',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
      min: parseInt(process.env.DB_POOL_MIN || '2'),
      max: parseInt(process.env.DB_POOL_MAX || '10'),
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    };
  }

  /**
   * Initialize connection pool
   */
  async connect(): Promise<void> {
    try {
      this.pool = new Pool(this.config);
      
      // Test connection
      const client = await this.pool.connect();
      await client.query('SELECT NOW()');
      client.release();
      
      console.log('Database connected successfully');
    } catch (error) {
      console.error('Database connection failed:', error);
      throw error;
    }
  }

  /**
   * Get pool instance
   */
  getPool(): Pool {
    if (!this.pool) {
      throw new Error('Database not initialized. Call connect() first.');
    }
    return this.pool;
  }

  /**
   * Check if database is connected
   */
  async isConnected(): Promise<boolean> {
    if (!this.pool) return false;
    
    try {
      const client = await this.pool.connect();
      await client.query('SELECT 1');
      client.release();
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Gracefully close all connections
   */
  async disconnect(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
      console.log('Database disconnected');
      this.pool = null;
    }
  }
}

export const db = new Database();
