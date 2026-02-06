import request from 'supertest';
import express from 'express';
import { guildsRouter } from '../routes/guilds';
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

app.use('/api/v1/guilds', guildsRouter);

describe('Guilds Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /api/v1/guilds', () => {
    it('should create a new guild', async () => {
      const mockGuild = {
        id: '1',
        name: 'Test Guild',
        description: null,
        owner_id: '1',
        created_at: new Date(),
      };

      (withTransaction as jest.Mock).mockImplementation(async (callback) => {
        const client = {
          query: jest.fn()
            .mockResolvedValueOnce({ rows: [mockGuild] }) // Create guild
            .mockResolvedValueOnce({ rows: [] }) // Create role
            .mockResolvedValueOnce({ rows: [] }) // Add member
            .mockResolvedValueOnce({ rows: [] }), // Create channels
        };
        return callback(client);
      });

      const response = await request(app)
        .post('/api/v1/guilds')
        .set('Authorization', 'Bearer valid-token')
        .send({ name: 'Test Guild' });

      expect(response.status).toBe(201);
      expect(response.body.name).toBe('Test Guild');
    });

    it('should return 400 for invalid guild name', async () => {
      const response = await request(app)
        .post('/api/v1/guilds')
        .set('Authorization', 'Bearer valid-token')
        .send({ name: 'A' }); // Too short

      expect(response.status).toBe(400);
    });
  });

  describe('GET /api/v1/guilds', () => {
    it('should return user guilds', async () => {
      const mockGuilds = [
        { id: '1', name: 'Guild 1', member_since: new Date() },
        { id: '2', name: 'Guild 2', member_since: new Date() },
      ];

      (query as jest.Mock).mockResolvedValueOnce({ rows: mockGuilds });

      const response = await request(app)
        .get('/api/v1/guilds')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(2);
    });
  });

  describe('GET /api/v1/guilds/:guildId', () => {
    it('should return guild by ID', async () => {
      const mockGuild = {
        id: '1',
        name: 'Test Guild',
        description: 'A test guild',
        member_count: '10',
      };

      (query as jest.Mock)
        .mockResolvedValueOnce({ rows: [{ 1: 1 }] }) // Member check
        .mockResolvedValueOnce({ rows: [mockGuild] }); // Guild data

      const response = await request(app)
        .get('/api/v1/guilds/1')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(200);
      expect(response.body.name).toBe('Test Guild');
    });

    it('should return 403 if not a member', async () => {
      (query as jest.Mock).mockResolvedValueOnce({ rows: [] });

      const response = await request(app)
        .get('/api/v1/guilds/1')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(403);
    });

    it('should return 404 for non-existent guild', async () => {
      (query as jest.Mock)
        .mockResolvedValueOnce({ rows: [{ 1: 1 }] })
        .mockResolvedValueOnce({ rows: [] });

      const response = await request(app)
        .get('/api/v1/guilds/999')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(404);
    });
  });

  describe('PATCH /api/v1/guilds/:guildId', () => {
    it('should update guild as owner', async () => {
      (query as jest.Mock)
        .mockResolvedValueOnce({ rows: [{ owner_id: '1' }] })
        .mockResolvedValueOnce({
          rows: [{
            id: '1',
            name: 'Updated Guild',
            description: 'Updated description',
          }],
        });

      const response = await request(app)
        .patch('/api/v1/guilds/1')
        .set('Authorization', 'Bearer valid-token')
        .send({
          name: 'Updated Guild',
          description: 'Updated description',
        });

      expect(response.status).toBe(200);
      expect(response.body.name).toBe('Updated Guild');
    });

    it('should return 403 if not owner', async () => {
      (query as jest.Mock).mockResolvedValueOnce({
        rows: [{ owner_id: '2' }],
      });

      const response = await request(app)
        .patch('/api/v1/guilds/1')
        .set('Authorization', 'Bearer valid-token')
        .send({ name: 'Updated Guild' });

      expect(response.status).toBe(403);
    });
  });

  describe('DELETE /api/v1/guilds/:guildId', () => {
    it('should delete guild as owner', async () => {
      (query as jest.Mock)
        .mockResolvedValueOnce({ rows: [{ owner_id: '1' }] })
        .mockResolvedValueOnce({ rows: [] });

      const response = await request(app)
        .delete('/api/v1/guilds/1')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(200);
    });
  });

  describe('GET /api/v1/guilds/:guildId/members', () => {
    it('should return guild members', async () => {
      const mockMembers = [
        { id: '1', username: 'user1', nickname: null },
        { id: '2', username: 'user2', nickname: 'Nick' },
      ];

      (query as jest.Mock)
        .mockResolvedValueOnce({ rows: [{ 1: 1 }] }) // Member check
        .mockResolvedValueOnce({ rows: mockMembers });

      const response = await request(app)
        .get('/api/v1/guilds/1/members')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(2);
    });
  });

  describe('POST /api/v1/guilds/:guildId/invites', () => {
    it('should create invite', async () => {
      const mockInvite = {
        code: 'ABC123',
        guild_id: '1',
        uses: 0,
        max_uses: 0,
      };

      (query as jest.Mock)
        .mockResolvedValueOnce({ rows: [{ 1: 1 }] }) // Member check
        .mockResolvedValueOnce({ rows: [{ id: 'channel1' }] }) // Default channel
        .mockResolvedValueOnce({ rows: [mockInvite] });

      const response = await request(app)
        .post('/api/v1/guilds/1/invites')
        .set('Authorization', 'Bearer valid-token')
        .send({ max_age: 86400 });

      expect(response.status).toBe(201);
      expect(response.body.code).toBe('ABC123');
    });
  });

  describe('POST /api/v1/guilds/invites/:code', () => {
    it('should join guild with valid invite', async () => {
      const mockInvite = {
        code: 'ABC123',
        guild_id: '1',
        expires_at: null,
        max_uses: 0,
        uses: 0,
      };

      (query as jest.Mock)
        .mockResolvedValueOnce({ rows: [mockInvite] }) // Get invite
        .mockResolvedValueOnce({ rows: [] }) // Check not member
        .mockImplementationOnce(async (sql) => {
          if (sql.includes('INSERT')) return { rows: [] };
          return { rows: [] };
        });

      (withTransaction as jest.Mock).mockImplementation(async (callback) => {
        const client = {
          query: jest.fn().mockResolvedValue({ rows: [] }),
        };
        return callback(client);
      });

      const response = await request(app)
        .post('/api/v1/guilds/invites/ABC123')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(200);
      expect(response.body.message).toContain('Joined');
    });

    it('should return 404 for invalid invite', async () => {
      (query as jest.Mock).mockResolvedValueOnce({ rows: [] });

      const response = await request(app)
        .post('/api/v1/guilds/invites/INVALID')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(404);
    });
  });
});