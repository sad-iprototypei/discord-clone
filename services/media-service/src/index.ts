import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { createServer } from 'http';
import { Server } from 'socket.io';
import dotenv from 'dotenv';
import { createRedisClient } from './redis';
import { setupMediaServer } from './media/mediasoup';
import { setupSocketHandlers } from './socket/handlers';
import { fileRouter } from './routes/files';
import { rtcRouter } from './routes/rtc';
import { errorHandler } from './middleware/errorHandler';
import { logger } from './utils/logger';

dotenv.config();

const app = express();
const httpServer = createServer(app);
const PORT = process.env.PORT || 3003;

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.NODE_ENV === 'production' 
    ? ['https://yourdomain.com'] 
    : ['http://localhost:5173', 'http://localhost:3000'],
  credentials: true
}));

// Body parsing
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Logging
app.use(morgan('combined', {
  stream: {
    write: (message: string) => logger.info(message.trim())
  }
}));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'media-service', timestamp: new Date().toISOString() });
});

// API Routes
app.use('/api/v1/files', fileRouter);
app.use('/api/v1/rtc', rtcRouter);

// Error handling
app.use(errorHandler);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not Found' });
});

// Setup WebSocket for real-time media signaling
const io = new Server(httpServer, {
  cors: {
    origin: process.env.NODE_ENV === 'production' 
      ? ['https://yourdomain.com'] 
      : ['http://localhost:5173', 'http://localhost:3000'],
    credentials: true
  },
  path: '/media-socket'
});

async function startServer() {
  try {
    // Test Redis connection
    const redis = createRedisClient();
    await redis.ping();
    logger.info('Connected to Redis');
    await redis.quit();

    // Setup mediasoup
    const mediaServer = await setupMediaServer();
    logger.info('Mediasoup media server initialized');

    // Setup socket handlers for WebRTC signaling
    setupSocketHandlers(io, mediaServer);

    httpServer.listen(PORT, () => {
      logger.info(`Media Service running on port ${PORT}`);
    });

    // Graceful shutdown
    process.on('SIGTERM', async () => {
      logger.info('SIGTERM received, shutting down gracefully');
      await mediaServer.close();
      httpServer.close();
      process.exit(0);
    });

    process.on('SIGINT', async () => {
      logger.info('SIGINT received, shutting down gracefully');
      await mediaServer.close();
      httpServer.close();
      process.exit(0);
    });

  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();