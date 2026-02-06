import request from 'supertest';
import express from 'express';
import { messagesRouter } from '../routes/messages';
import { query, withTransaction } from '../db';
import { redis } from '../redis';

const app = express();
app.use(express.json());

// Mock authentication middleware
jest.mock('../middleware/auth', () => ({
  authenticate: (req: any, res: any, next: any) => {
    req.user = { userId: '1', username: 'testuser', email: 'test@example.com' };
    next();
  },
}));

app.use('/api/v1/messages', messagesRouter);

describe('Messages Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /api/v1/messages/:channelId', () => {
    it('should return messages from channel', async () => {
      const mockMessages = [
        {
          id: '1',
          content: 'Hello world',
          author_id: '1',
          author_username: 'testuser',
          timestamp: new Date(),
        },
        {
          id: '2',
          content: 'Second message',
          author_id: '2',
          author_username: 'otheruser',
          timestamp: new Date(),
        },
      ];

      (query as jest.Mock)
        .mockResolvedValueOnce({ rows: [{ 1: 1 }] }) // Access check
        .mockResolvedValueOnce({ rows: mockMessages }); // Messages

      const response = await request(app)
        .get('/api/v1/messages/channel1')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(2);
    });

    it('should support pagination with before parameter', async () => {
      const mockMessages = [{ id: '1', content: 'Old message' }];

      (query as jest.Mock)
        .mockResolvedValueOnce({ rows: [{ 1: 1 }] })
        .mockResolvedValueOnce({ rows: mockMessages });

      const response = await request(app)
        .get('/api/v1/messages/channel1?before=100&limit=10')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(200);
    });

    it('should return 403 without channel access', async () => {
      (query as jest.Mock).mockResolvedValueOnce({ rows: [] });

      const response = await request(app)
        .get('/api/v1/messages/channel1')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(403);
    });
  });

  describe('POST /api/v1/messages/:channelId', () => {
    it('should create a new message', async () => {
      const mockMessage = {
        id: '1',
        content: 'Test message',
        author_id: '1',
        channel_id: 'channel1',
        timestamp: new Date(),
      };

      (query as jest.Mock).mockResolvedValueOnce({ rows: [{ 1: 1 }] });
      (withTransaction as jest.Mock).mockImplementation(async (callback) => {
        const client = {
          query: jest.fn()
            .mockResolvedValueOnce({}) // Rate limit check
            .mockResolvedValueOnce({ rows: [mockMessage] }) // Insert message
            .mockResolvedValueOnce({}) // Update channel
            .mockResolvedValueOnce({}), // Update read state
        };
        return callback(client);
      });
      (redis.incr as jest.Mock).mockResolvedValue(1);

      const response = await request(app)
        .post('/api/v1/messages/channel1')
        .set('Authorization', 'Bearer valid-token')
        .send({ content: 'Test message' });

      expect(response.status).toBe(201);
      expect(response.body.content).toBe('Test message');
    });

    it('should return 400 for empty content', async () => {
      const response = await request(app)
        .post('/api/v1/messages/channel1')
        .set('Authorization', 'Bearer valid-token')
        .send({ content: '' });

      expect(response.status).toBe(400);
    });

    it('should return 400 for content too long', async () => {
      const response = await request(app)
        .post('/api/v1/messages/channel1')
        .set('Authorization', 'Bearer valid-token')
        .send({ content: 'a'.repeat(2001) });

      expect(response.status).toBe(400);
    });

    it('should return 429 when rate limited', async () => {
      (query as jest.Mock).mockResolvedValueOnce({ rows: [{ 1: 1 }] });
      (withTransaction as jest.Mock).mockImplementation(async (callback) => {
        const client = {
          query: jest.fn(),
        };
        return callback(client);
      });
      (redis.incr as jest.Mock).mockResolvedValue(6); // Exceeds limit

      const response = await request(app)
        .post('/api/v1/messages/channel1')
        .set('Authorization', 'Bearer valid-token')
        .send({ content: 'Test' });

      expect(response.status).toBe(429);
    });
  });

  describe('PATCH /api/v1/messages/:channelId/:messageId', () => {
    it('should edit own message', async () => {
      const originalMessage = {
        id: '1',
        content: 'Original',
        author_id: '1',
      };

      const updatedMessage = {
        id: '1',
        content: 'Updated',
        author_id: '1',
        edited_timestamp: new Date(),
      };

      (query as jest.Mock).mockResolvedValueOnce({ rows: [originalMessage] });
      (withTransaction as jest.Mock).mockImplementation(async (callback) => {
        const client = {
          query: jest.fn()
            .mockResolvedValueOnce({}) // Store edit history
            .mockResolvedValueOnce({ rows: [updatedMessage] }), // Update
        };
        return callback(client);
      });

      const response = await request(app)
        .patch('/api/v1/messages/channel1/1')
        .set('Authorization', 'Bearer valid-token')
        .send({ content: 'Updated' });

      expect(response.status).toBe(200);
    });

    it('should return 403 when editing other user message', async () => {
      const originalMessage = {
        id: '1',
        content: 'Original',
        author_id: '2', // Different user
      };

      (query as jest.Mock).mockResolvedValueOnce({ rows: [originalMessage] });

      const response = await request(app)
        .patch('/api/v1/messages/channel1/1')
        .set('Authorization', 'Bearer valid-token')
        .send({ content: 'Updated' });

      expect(response.status).toBe(403);
    });

    it('should return 404 for non-existent message', async () => {
      (query as jest.Mock).mockResolvedValueOnce({ rows: [] });

      const response = await request(app)
        .patch('/api/v1/messages/channel1/999')
        .set('Authorization', 'Bearer valid-token')
        .send({ content: 'Updated' });

      expect(response.status).toBe(404);
    });
  });

  describe('DELETE /api/v1/messages/:channelId/:messageId', () => {
    it('should delete own message', async () => {
      const mockMessage = {
        id: '1',
        author_id: '1',
      };

      (query as jest.Mock)
        .mockResolvedValueOnce({ rows: [mockMessage] })
        .mockResolvedValueOnce({ rows: [] });

      const response = await request(app)
        .delete('/api/v1/messages/channel1/1')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(200);
    });

    it('should return 404 for non-existent message', async () => {
      (query as jest.Mock).mockResolvedValueOnce({ rows: [] });

      const response = await request(app)
        .delete('/api/v1/messages/channel1/999')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(404);
    });
  });

  describe('POST /api/v1/messages/:channelId/:messageId/reactions', () => {
    it('should add reaction to message', async () => {
      const mockReaction = {
        id: '1',
        message_id: '1',
        user_id: '1',
        emoji_name: '👍',
      };

      (query as jest.Mock).mockResolvedValueOnce({ rows: [mockReaction] });

      const response = await request(app)
        .post('/api/v1/messages/channel1/1/reactions')
        .set('Authorization', 'Bearer valid-token')
        .send({ emoji: '👍' });

      expect(response.status).toBe(201);
    });

    it('should return 400 without emoji', async () => {
      const response = await request(app)
        .post('/api/v1/messages/channel1/1/reactions')
        .set('Authorization', 'Bearer valid-token')
        .send({});

      expect(response.status).toBe(400);
    });
  });

  describe('DELETE /api/v1/messages/:channelId/:messageId/reactions/:emoji', () => {
    it('should remove reaction from message', async () => {
      const mockReaction = {
        id: '1',
        message_id: '1',
        user_id: '1',
        emoji_name: '👍',
      };

      (query as jest.Mock).mockResolvedValueOnce({ rows: [mockReaction] });

      const response = await request(app)
        .delete('/api/v1/messages/channel1/1/reactions/%F0%9F%91%8D')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(200);
    });

    it('should return 404 for non-existent reaction', async () => {
      (query as jest.Mock).mockResolvedValueOnce({ rows: [] });

      const response = await request(app)
        .delete('/api/v1/messages/channel1/1/reactions/%F0%9F%91%8D')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(404);
    });
  });
});