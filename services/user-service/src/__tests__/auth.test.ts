import request from 'supertest';
import express from 'express';
import bcrypt from 'bcrypt';
import { authRouter } from '../routes/auth';
import { query } from '../db';
import * as jwtUtils from '../utils/jwt';

const app = express();
app.use(express.json());
app.use('/api/v1/auth', authRouter);

// Mock JWT utils
jest.mock('../utils/jwt', () => ({
  generateAccessToken: jest.fn().mockReturnValue('mock-access-token'),
  generateRefreshToken: jest.fn().mockReturnValue('mock-refresh-token'),
  storeRefreshToken: jest.fn().mockResolvedValue(undefined),
  verifyRefreshToken: jest.fn(),
  revokeRefreshToken: jest.fn().mockResolvedValue(undefined),
}));

// Mock updatePresence
jest.mock('../redis', () => ({
  updatePresence: jest.fn().mockResolvedValue(undefined),
  redis: {
    get: jest.fn(),
    setex: jest.fn(),
    del: jest.fn(),
  },
}));

describe('Auth Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /api/v1/auth/register', () => {
    it('should register a new user successfully', async () => {
      const mockUser = {
        id: '1',
        username: 'testuser',
        email: 'test@example.com',
        display_name: null,
        avatar_url: null,
        banner_url: null,
        bio: null,
        status: 'offline',
        custom_status: null,
        is_verified: false,
        is_2fa_enabled: false,
        last_seen_at: new Date(),
        created_at: new Date(),
        updated_at: new Date(),
      };

      (query as jest.Mock)
        .mockResolvedValueOnce({ rows: [] }) // Check existing user
        .mockResolvedValueOnce({ rows: [mockUser] }); // Insert user

      const response = await request(app)
        .post('/api/v1/auth/register')
        .send({
          username: 'testuser',
          email: 'test@example.com',
          password: 'Password123',
        });

      expect(response.status).toBe(201);
      expect(response.body.user).toBeDefined();
      expect(response.body.accessToken).toBe('mock-access-token');
      expect(response.body.refreshToken).toBe('mock-refresh-token');
    });

    it('should return 409 if user already exists', async () => {
      (query as jest.Mock).mockResolvedValueOnce({
        rows: [{ id: '1' }],
      });

      const response = await request(app)
        .post('/api/v1/auth/register')
        .send({
          username: 'existinguser',
          email: 'existing@example.com',
          password: 'Password123',
        });

      expect(response.status).toBe(409);
      expect(response.body.error).toContain('already exists');
    });

    it('should return 400 for invalid email', async () => {
      const response = await request(app)
        .post('/api/v1/auth/register')
        .send({
          username: 'testuser',
          email: 'invalid-email',
          password: 'Password123',
        });

      expect(response.status).toBe(400);
    });

    it('should return 400 for weak password', async () => {
      const response = await request(app)
        .post('/api/v1/auth/register')
        .send({
          username: 'testuser',
          email: 'test@example.com',
          password: 'weak',
        });

      expect(response.status).toBe(400);
    });

    it('should return 400 for short username', async () => {
      const response = await request(app)
        .post('/api/v1/auth/register')
        .send({
          username: 'ab',
          email: 'test@example.com',
          password: 'Password123',
        });

      expect(response.status).toBe(400);
    });
  });

  describe('POST /api/v1/auth/login', () => {
    it('should login successfully with valid credentials', async () => {
      const passwordHash = await bcrypt.hash('Password123', 12);
      const mockUser = {
        id: '1',
        username: 'testuser',
        email: 'test@example.com',
        password_hash: passwordHash,
        display_name: null,
        avatar_url: null,
        banner_url: null,
        bio: null,
        status: 'offline',
        custom_status: null,
        is_verified: false,
        is_2fa_enabled: false,
        last_seen_at: new Date(),
        created_at: new Date(),
        updated_at: new Date(),
      };

      (query as jest.Mock).mockResolvedValueOnce({
        rows: [mockUser],
      });

      const response = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'test@example.com',
          password: 'Password123',
        });

      expect(response.status).toBe(200);
      expect(response.body.user).toBeDefined();
      expect(response.body.accessToken).toBe('mock-access-token');
      expect(response.body.refreshToken).toBe('mock-refresh-token');
    });

    it('should return 401 for invalid email', async () => {
      (query as jest.Mock).mockResolvedValueOnce({ rows: [] });

      const response = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'nonexistent@example.com',
          password: 'Password123',
        });

      expect(response.status).toBe(401);
      expect(response.body.error).toContain('Invalid');
    });

    it('should return 401 for invalid password', async () => {
      const mockUser = {
        id: '1',
        email: 'test@example.com',
        password_hash: await bcrypt.hash('DifferentPassword', 12),
      };

      (query as jest.Mock).mockResolvedValueOnce({
        rows: [mockUser],
      });

      const response = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'test@example.com',
          password: 'WrongPassword',
        });

      expect(response.status).toBe(401);
    });

    it('should return 200 with requires2FA for 2FA enabled user', async () => {
      const passwordHash = await bcrypt.hash('Password123', 12);
      const mockUser = {
        id: '1',
        username: 'testuser',
        email: 'test@example.com',
        password_hash: passwordHash,
        display_name: null,
        avatar_url: null,
        banner_url: null,
        bio: null,
        status: 'offline',
        custom_status: null,
        is_verified: false,
        is_2fa_enabled: true,
        last_seen_at: new Date(),
        created_at: new Date(),
        updated_at: new Date(),
      };

      (query as jest.Mock).mockResolvedValueOnce({
        rows: [mockUser],
      });

      const response = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'test@example.com',
          password: 'Password123',
        });

      expect(response.status).toBe(200);
      expect(response.body.requires2FA).toBe(true);
      expect(response.body.tempToken).toBeDefined();
    });
  });

  describe('POST /api/v1/auth/refresh', () => {
    it('should refresh tokens successfully', async () => {
      const mockUser = {
        id: '1',
        username: 'testuser',
        email: 'test@example.com',
      };

      (jwtUtils.verifyRefreshToken as jest.Mock).mockResolvedValueOnce({ userId: '1' });
      (query as jest.Mock).mockResolvedValueOnce({ rows: [mockUser] });

      const response = await request(app)
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: 'valid-refresh-token' });

      expect(response.status).toBe(200);
      expect(response.body.accessToken).toBe('mock-access-token');
      expect(response.body.refreshToken).toBe('mock-refresh-token');
    });

    it('should return 401 without refresh token', async () => {
      const response = await request(app)
        .post('/api/v1/auth/refresh')
        .send({});

      expect(response.status).toBe(401);
    });

    it('should return 401 for invalid refresh token', async () => {
      (jwtUtils.verifyRefreshToken as jest.Mock).mockRejectedValueOnce(new Error('Invalid token'));

      const response = await request(app)
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: 'invalid-token' });

      expect(response.status).toBe(401);
    });
  });

  describe('POST /api/v1/auth/logout', () => {
    it('should logout successfully', async () => {
      const response = await request(app)
        .post('/api/v1/auth/logout')
        .send({ refreshToken: 'valid-token' });

      expect(response.status).toBe(200);
      expect(response.body.message).toContain('Logged out');
    });

    it('should handle logout without token', async () => {
      const response = await request(app)
        .post('/api/v1/auth/logout')
        .send({});

      expect(response.status).toBe(200);
    });
  });

  describe('GET /api/v1/auth/me', () => {
    it('should return current user with valid token', async () => {
      const mockUser = {
        id: '1',
        username: 'testuser',
        email: 'test@example.com',
      };

      (query as jest.Mock).mockResolvedValueOnce({ rows: [mockUser] });

      const response = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(200);
      expect(response.body.username).toBe('testuser');
    });

    it('should return 401 without authorization header', async () => {
      const response = await request(app)
        .get('/api/v1/auth/me');

      expect(response.status).toBe(401);
    });
  });
});