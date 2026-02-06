import request from 'supertest';
import express from 'express';
import { usersRouter } from '../routes/users';
import { authenticate } from '../middleware/auth';
import { query, withTransaction } from '../db';

const app = express();
app.use(express.json());

// Mock authentication middleware
jest.mock('../middleware/auth', () => ({
  authenticate: (req: any, res: any, next: any) => {
    req.user = { userId: '1', username: 'testuser', email: 'test@example.com' };
    next();
  },
}));

// Mock Redis
jest.mock('../redis', () => ({
  updatePresence: jest.fn().mockResolvedValue(undefined),
  redis: {
    get: jest.fn(),
    setex: jest.fn(),
    del: jest.fn(),
    keys: jest.fn().mockResolvedValue([]),
  },
}));

app.use('/api/v1/users', usersRouter);

describe('Users Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /api/v1/users/me', () => {
    it('should return current user profile', async () => {
      const mockUser = {
        id: '1',
        username: 'testuser',
        email: 'test@example.com',
        display_name: 'Test User',
        avatar_url: null,
        status: 'online',
      };

      (query as jest.Mock).mockResolvedValueOnce({ rows: [mockUser] });

      const response = await request(app)
        .get('/api/v1/users/me')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(200);
      expect(response.body.username).toBe('testuser');
      expect(response.body.display_name).toBe('Test User');
    });

    it('should return 404 if user not found', async () => {
      (query as jest.Mock).mockResolvedValueOnce({ rows: [] });

      const response = await request(app)
        .get('/api/v1/users/me')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(404);
    });
  });

  describe('PATCH /api/v1/users/me', () => {
    it('should update user profile', async () => {
      const updatedUser = {
        id: '1',
        username: 'testuser',
        email: 'test@example.com',
        display_name: 'New Display Name',
        bio: 'New bio',
        status: 'online',
      };

      (query as jest.Mock).mockResolvedValueOnce({ rows: [updatedUser] });

      const response = await request(app)
        .patch('/api/v1/users/me')
        .set('Authorization', 'Bearer valid-token')
        .send({
          display_name: 'New Display Name',
          bio: 'New bio',
        });

      expect(response.status).toBe(200);
      expect(response.body.display_name).toBe('New Display Name');
    });

    it('should update user status', async () => {
      const updatedUser = {
        id: '1',
        username: 'testuser',
        status: 'dnd',
        custom_status: 'Busy working',
      };

      (query as jest.Mock).mockResolvedValueOnce({ rows: [updatedUser] });

      const response = await request(app)
        .patch('/api/v1/users/me')
        .set('Authorization', 'Bearer valid-token')
        .send({
          status: 'dnd',
          custom_status: 'Busy working',
        });

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('dnd');
    });

    it('should return 400 for no fields to update', async () => {
      const response = await request(app)
        .patch('/api/v1/users/me')
        .set('Authorization', 'Bearer valid-token')
        .send({});

      expect(response.status).toBe(400);
    });

    it('should return 400 for invalid status', async () => {
      const response = await request(app)
        .patch('/api/v1/users/me')
        .set('Authorization', 'Bearer valid-token')
        .send({
          status: 'invalid-status',
        });

      expect(response.status).toBe(400);
    });
  });

  describe('GET /api/v1/users/:userId', () => {
    it('should return user by ID', async () => {
      const mockUser = {
        id: '2',
        username: 'otheruser',
        display_name: 'Other User',
        avatar_url: null,
        status: 'online',
      };

      (query as jest.Mock).mockResolvedValueOnce({ rows: [mockUser] });

      const response = await request(app)
        .get('/api/v1/users/2')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(200);
      expect(response.body.username).toBe('otheruser');
    });

    it('should return 404 for non-existent user', async () => {
      (query as jest.Mock).mockResolvedValueOnce({ rows: [] });

      const response = await request(app)
        .get('/api/v1/users/999')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(404);
    });
  });

  describe('GET /api/v1/users', () => {
    it('should search users', async () => {
      const mockUsers = [
        { id: '2', username: 'john', display_name: 'John Doe' },
        { id: '3', username: 'jane', display_name: 'Jane Doe' },
      ];

      (query as jest.Mock).mockResolvedValueOnce({ rows: mockUsers });

      const response = await request(app)
        .get('/api/v1/users?q=jo')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(2);
    });

    it('should return all users except current when no query', async () => {
      const mockUsers = [
        { id: '2', username: 'user2' },
        { id: '3', username: 'user3' },
      ];

      (query as jest.Mock).mockResolvedValueOnce({ rows: mockUsers });

      const response = await request(app)
        .get('/api/v1/users')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(2);
    });

    it('should support pagination', async () => {
      const mockUsers = [{ id: '2', username: 'user2' }];

      (query as jest.Mock).mockResolvedValueOnce({ rows: mockUsers });

      const response = await request(app)
        .get('/api/v1/users?limit=1&offset=0')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(1);
    });
  });

  describe('DELETE /api/v1/users/me', () => {
    it('should delete user account', async () => {
      (withTransaction as jest.Mock).mockImplementation(async (callback) => {
        const client = {
          query: jest.fn().mockResolvedValue({ rows: [] }),
        };
        return callback(client);
      });

      const response = await request(app)
        .delete('/api/v1/users/me')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(200);
      expect(response.body.message).toContain('deleted');
    });
  });
});