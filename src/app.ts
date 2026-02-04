import express, { Application } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { db } from './db/connection';
import { runMigrations } from './db/migrations';
import { TelemetryService } from './services/telemetry.service';
import { createTelemetryRouter } from './routes/telemetry.routes';
import { createHealthRouter } from './routes/health.routes';
import { errorHandler, notFoundHandler } from './middleware/error';
import { swaggerDocument } from './utils/swagger';

/**
 * Express Application Setup
 * IoT Fleet Management Platform - Data Ingestion Service
 */
export async function createApp(): Promise<Application> {
  const app = express();

  // Security middleware
  app.use(helmet());
  app.use(cors());

  // Body parsing
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Request logging
  app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
    next();
  });

  // Initialize database
  await db.connect();
  await runMigrations(db.getPool());

  // Initialize services
  const telemetryService = new TelemetryService(db.getPool());

  // API Documentation (Swagger UI would be added here with swagger-ui-express)
  app.get('/api-docs', (req, res) => {
    res.json(swaggerDocument);
  });

  // Mount routes
  app.use('/', createHealthRouter());
  app.use('/api/v1', createTelemetryRouter(telemetryService));

  // Error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

/**
 * Start server with graceful shutdown handling
 */
export async function startServer() {
  require('dotenv').config();

  const PORT = parseInt(process.env.PORT || '3000');
  const HOST = process.env.HOST || '0.0.0.0';

  try {
    const app = await createApp();

    const server = app.listen(PORT, HOST, () => {
     console.log(`Server running in Port: ${PORT}`)
    });

    const shutdown = async (signal: string) => {
      console.log(`\n${signal} received, shutting down gracefully...`);

      // Stop accepting new connections
      server.close(async () => {
        console.log('HTTP server closed');

        try {
          await db.disconnect();
          console.log('Database connections closed');
          process.exit(0);
        } catch (error) {
          console.error('Error during shutdown:', error);
          process.exit(1);
        }
      });

      // Force shutdown after 10 seconds
      setTimeout(() => {
        console.error('Forced shutdown after timeout');
        process.exit(1);
      }, 10000);
    };

    // Handle shutdown signals
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

    // Handle uncaught errors
    process.on('uncaughtException', (error) => {
      console.error('Uncaught Exception:', error);
      process.exit(1);
    });

    process.on('unhandledRejection', (reason, promise) => {
      console.error('Unhandled Rejection at:', promise, 'reason:', reason);
      process.exit(1);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}
