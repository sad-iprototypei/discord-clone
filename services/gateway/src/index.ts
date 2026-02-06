import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { logger } from './utils/logger';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Service URLs
const USER_SERVICE_URL = process.env.USER_SERVICE_URL || 'http://localhost:3001';
const CHAT_SERVICE_URL = process.env.CHAT_SERVICE_URL || 'http://localhost:3002';
const MEDIA_SERVICE_URL = process.env.MEDIA_SERVICE_URL || 'http://localhost:3003';

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.NODE_ENV === 'production' 
    ? ['https://yourdomain.com'] 
    : ['http://localhost:5173'],
  credentials: true
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: 'Too many requests from this IP, please try again later.'
});
app.use(limiter);

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Logging
app.use(morgan('combined', {
  stream: {
    write: (message: string) => logger.info(message.trim())
  }
}));

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    service: 'gateway',
    timestamp: new Date().toISOString() 
  });
});

// Proxy routes
const createServiceProxy = (target: string, pathRewrite: { [key: string]: string } = {}) => {
  return createProxyMiddleware({
    target,
    changeOrigin: true,
    pathRewrite,
    onError: (err, req, res) => {
      logger.error('Proxy error:', err);
      res.status(503).json({ error: 'Service unavailable' });
    }
  });
};

// Auth routes -> User Service
app.use('/api/v1/auth', createServiceProxy(USER_SERVICE_URL));

// User routes -> User Service
app.use('/api/v1/users', createServiceProxy(USER_SERVICE_URL));

// Guild routes -> User Service
app.use('/api/v1/guilds', createServiceProxy(USER_SERVICE_URL));

// Relationship routes -> User Service
app.use('/api/v1/relationships', createServiceProxy(USER_SERVICE_URL));

// Channel routes -> Chat Service
app.use('/api/v1/channels', createServiceProxy(CHAT_SERVICE_URL));

// Message routes -> Chat Service
app.use('/api/v1/messages', createServiceProxy(CHAT_SERVICE_URL));

// Search routes -> Chat Service
app.use('/api/v1/search', createServiceProxy(CHAT_SERVICE_URL));

// File routes -> Media Service
app.use('/api/v1/files', createServiceProxy(MEDIA_SERVICE_URL));

// RTC routes -> Media Service
app.use('/api/v1/rtc', createServiceProxy(MEDIA_SERVICE_URL));

// Error handling
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logger.error('Gateway error:', err);
  res.status(500).json({ error: 'Internal Server Error' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not Found' });
});

app.listen(PORT, () => {
  logger.info(`API Gateway running on port ${PORT}`);
  logger.info(`Proxying to:`);
  logger.info(`  - User Service: ${USER_SERVICE_URL}`);
  logger.info(`  - Chat Service: ${CHAT_SERVICE_URL}`);
  logger.info(`  - Media Service: ${MEDIA_SERVICE_URL}`);
});

process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  process.exit(0);
});