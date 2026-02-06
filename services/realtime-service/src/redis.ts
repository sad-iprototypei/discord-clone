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

  return client;
}

// Redis adapter setup - simplified version without external adapter
export async function setupRedisAdapter(io: any, pubClient: Redis, subClient: Redis) {
  logger.info('Redis adapter setup skipped (running in single-instance mode)');
}

// Room management helpers
export async function joinUserRooms(redis: Redis, userId: string, socketId: string): Promise<string[]> {
  const rooms = await redis.smembers(`user:${userId}:rooms`);
  return rooms;
}

export async function addUserToRoom(redis: Redis, userId: string, roomId: string): Promise<void> {
  await redis.sadd(`user:${userId}:rooms`, roomId);
  await redis.sadd(`room:${roomId}:users`, userId);
}

export async function removeUserFromRoom(redis: Redis, userId: string, roomId: string): Promise<void> {
  await redis.srem(`user:${userId}:rooms`, roomId);
  await redis.srem(`room:${roomId}:users`, userId);
}

export async function getOnlineUsers(redis: Redis): Promise<string[]> {
  return await redis.smembers('online:users');
}

export async function setUserOnline(redis: Redis, userId: string, socketId: string): Promise<void> {
  await redis.sadd('online:users', userId);
  await redis.set(`socket:${userId}`, socketId, 'EX', 3600);
}

export async function setUserOffline(redis: Redis, userId: string): Promise<void> {
  await redis.srem('online:users', userId);
  await redis.del(`socket:${userId}`);
}

export async function getUserSocketId(redis: Redis, userId: string): Promise<string | null> {
  return await redis.get(`socket:${userId}`);
}