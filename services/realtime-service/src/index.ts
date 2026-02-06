import { createServer } from 'http';
import { Server } from 'socket.io';
import dotenv from 'dotenv';
import { createRedisClient, setupRedisAdapter } from './redis';
import { setupSocketHandlers } from './socket/handlers';
import { logger } from './utils/logger';

dotenv.config();

const PORT = process.env.PORT || 3004;

async function startServer() {
  try {
    const httpServer = createServer();
    
    // Setup Redis for pub/sub
    const pubClient = createRedisClient();
    const subClient = pubClient.duplicate();
    
    await pubClient.ping();
    logger.info('Connected to Redis');

    // Setup Socket.IO with Redis adapter
    const io = new Server(httpServer, {
      cors: {
        origin: process.env.NODE_ENV === 'production' 
          ? ['https://yourdomain.com'] 
          : ['http://localhost:5173', 'http://localhost:3000'],
        credentials: true
      },
      pingTimeout: 60000,
      pingInterval: 25000,
      transports: ['websocket', 'polling']
    });

    await setupRedisAdapter(io, pubClient, subClient);

    // Setup socket handlers
    setupSocketHandlers(io);

    // Health check endpoint
    httpServer.on('request', (req, res) => {
      if (req.url === '/health') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ 
          status: 'ok', 
          service: 'realtime-service',
          connections: io.engine.clientsCount,
          timestamp: new Date().toISOString() 
        }));
      }
    });

    httpServer.listen(PORT, () => {
      logger.info(`Real-time Service running on port ${PORT}`);
    });

    // Graceful shutdown
    process.on('SIGTERM', async () => {
      logger.info('SIGTERM received, shutting down gracefully');
      io.close();
      await pubClient.quit();
      await subClient.quit();
      process.exit(0);
    });

    process.on('SIGINT', async () => {
      logger.info('SIGINT received, shutting down gracefully');
      io.close();
      await pubClient.quit();
      await subClient.quit();
      process.exit(0);
    });

  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();