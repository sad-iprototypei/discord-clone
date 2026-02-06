import Redis from 'ioredis';
import { logger } from './utils/logger';

const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';

export function createRedisClient(): Redis {
  const client = new Redis(redisUrl, {
    retryStrategy: (times) => {
      const delay = Math.min(times * 50, 2000);
      return delay;
    },
    maxRetriesPerRequest: 3
  });

  client.on('error', (err) => {
    logger.error('Redis error:', err);
  });

  client.on('connect', () => {
    logger.info('Connected to Redis');
  });

  return client;
}

export const redis = createRedisClient();

// Session management helpers
export async function storeSession(userId: string, sessionId: string, data: any, ttl: number = 604800): Promise<void> {
  const key = `session:${userId}:${sessionId}`;
  await redis.setex(key, ttl, JSON.stringify(data));
}

export async function getSession(userId: string, sessionId: string): Promise<any | null> {
  const key = `session:${userId}:${sessionId}`;
  const data = await redis.get(key);
  return data ? JSON.parse(data) : null;
}

export async function deleteSession(userId: string, sessionId: string): Promise<void> {
  const key = `session:${userId}:${sessionId}`;
  await redis.del(key);
}

// Presence management
export async function updatePresence(userId: string, status: string, customStatus?: string): Promise<void> {
  const key = `presence:${userId}`;
  await redis.setex(key, 300, JSON.stringify({ status, customStatus, timestamp: Date.now() }));
}

export async function getPresence(userId: string): Promise<any | null> {
  const key = `presence:${userId}`;
  const data = await redis.get(key);
  return data ? JSON.parse(data) : null;
}

// Rate limiting helpers
export async function checkRateLimit(key: string, maxRequests: number, windowSeconds: number): Promise<boolean> {
  const current = await redis.incr(key);
  if (current === 1) {
    await redis.expire(key, windowSeconds);
  }
  return current <= maxRequests;
}