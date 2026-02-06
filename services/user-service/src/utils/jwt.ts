import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { TokenPayload } from '../types';
import { redis } from '../redis';

const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production';
const ACCESS_TOKEN_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRES_IN || '15m';
const REFRESH_TOKEN_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';

export function generateAccessToken(payload: TokenPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: ACCESS_TOKEN_EXPIRES_IN } as any);
}

export function generateRefreshToken(userId: string): string {
  const tokenId = uuidv4();
  return jwt.sign(
    { userId, tokenId, type: 'refresh' },
    JWT_SECRET,
    { expiresIn: REFRESH_TOKEN_EXPIRES_IN } as any
  );
}

export async function storeRefreshToken(userId: string, token: string): Promise<void> {
  const ttl = 7 * 24 * 60 * 60; // 7 days in seconds
  await redis.setex(`refresh:${userId}:${token}`, ttl, 'valid');
}

export async function verifyRefreshToken(token: string): Promise<{ userId: string; tokenId: string }> {
  const decoded = jwt.verify(token, JWT_SECRET) as { userId: string; tokenId: string; type: string };
  
  if (decoded.type !== 'refresh') {
    throw new Error('Invalid token type');
  }

  // Check if token exists in Redis (not revoked)
  const exists = await redis.get(`refresh:${decoded.userId}:${token}`);
  if (!exists) {
    throw new Error('Token revoked or expired');
  }

  return { userId: decoded.userId, tokenId: decoded.tokenId };
}

export async function revokeRefreshToken(userId: string, token: string): Promise<void> {
  await redis.del(`refresh:${userId}:${token}`);
}

export async function revokeAllUserTokens(userId: string): Promise<void> {
  const keys = await redis.keys(`refresh:${userId}:*`);
  if (keys.length > 0) {
    await redis.del(...keys);
  }
}