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

// Message caching helpers
export async function cacheMessage(channelId: string, message: any): Promise<void> {
  const key = `channel:${channelId}:messages`;
  await redis.lpush(key, JSON.stringify(message));
  await redis.ltrim(key, 0, 99); // Keep last 100 messages
  await redis.expire(key, 3600); // 1 hour TTL
}

export async function getCachedMessages(channelId: string, limit: number = 50): Promise<any[]> {
  const key = `channel:${channelId}:messages`;
  const messages = await redis.lrange(key, 0, limit - 1);
  return messages.map(m => JSON.parse(m));
}

export async function invalidateChannelCache(channelId: string): Promise<void> {
  const key = `channel:${channelId}:messages`;
  await redis.del(key);
}