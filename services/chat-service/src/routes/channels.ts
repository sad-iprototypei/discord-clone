import { Router, Request, Response, NextFunction } from 'express';
import { query, withTransaction } from '../db';
import { AppError } from '../middleware/errorHandler';
import { authenticate } from '../middleware/auth';

const router = Router();

router.use(authenticate);

// Get channel by ID
router.get('/:channelId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { channelId } = req.params;
    const userId = req.user!.userId;

    const result = await query(
      `SELECT c.*, 
              (SELECT COUNT(*) FROM voice_states WHERE channel_id = c.id) as voice_participants
       FROM channels c
       LEFT JOIN guild_members gm ON c.guild_id = gm.guild_id AND gm.user_id = $2
       WHERE c.id = $1 AND (c.guild_id IS NULL OR gm.user_id IS NOT NULL)`,
      [channelId, userId]
    );

    if (result.rows.length === 0) {
      throw new AppError(404, 'Channel not found');
    }

    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// Get guild channels
router.get('/guild/:guildId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { guildId } = req.params;
    const userId = req.user!.userId;

    // Check membership
    const memberCheck = await query(
      'SELECT 1 FROM guild_members WHERE guild_id = $1 AND user_id = $2',
      [guildId, userId]
    );

    if (memberCheck.rows.length === 0) {
      throw new AppError(403, 'You are not a member of this guild');
    }

    const result = await query(
      `SELECT c.*, 
              (SELECT COUNT(*) FROM voice_states WHERE channel_id = c.id) as voice_participants
       FROM channels c
       WHERE c.guild_id = $1
       ORDER BY c.parent_id NULLS FIRST, c.position`,
      [guildId]
    );

    res.json(result.rows);
  } catch (error) {
    next(error);
  }
});

// Create channel
router.post('/guild/:guildId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { guildId } = req.params;
    const { name, type = 0, parent_id, topic } = req.body;
    const userId = req.user!.userId;

    // Check ownership/permissions
    const guildCheck = await query(
      'SELECT owner_id FROM guilds WHERE id = $1',
      [guildId]
    );

    if (guildCheck.rows.length === 0) {
      throw new AppError(404, 'Guild not found');
    }

    if (guildCheck.rows[0].owner_id !== userId) {
      throw new AppError(403, 'Only guild owner can create channels');
    }

    // Get position
    const positionResult = await query(
      'SELECT COALESCE(MAX(position), -1) + 1 as next_position FROM channels WHERE guild_id = $1',
      [guildId]
    );

    const result = await query(
      `INSERT INTO channels (guild_id, name, type, parent_id, topic, position)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [guildId, name, type, parent_id || null, topic || null, positionResult.rows[0].next_position]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// Update channel
router.patch('/:channelId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { channelId } = req.params;
    const { name, topic, nsfw, rate_limit_per_user, bitrate, user_limit } = req.body;
    const userId = req.user!.userId;

    // Get channel info
    const channelCheck = await query(
      'SELECT guild_id FROM channels WHERE id = $1',
      [channelId]
    );

    if (channelCheck.rows.length === 0) {
      throw new AppError(404, 'Channel not found');
    }

    const { guild_id } = channelCheck.rows[0];

    // Check permissions
    if (guild_id) {
      const guildCheck = await query(
        'SELECT owner_id FROM guilds WHERE id = $1',
        [guild_id]
      );

      if (guildCheck.rows[0].owner_id !== userId) {
        throw new AppError(403, 'Insufficient permissions');
      }
    }

    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (name !== undefined) {
      updates.push(`name = $${paramIndex++}`);
      values.push(name);
    }
    if (topic !== undefined) {
      updates.push(`topic = $${paramIndex++}`);
      values.push(topic);
    }
    if (nsfw !== undefined) {
      updates.push(`nsfw = $${paramIndex++}`);
      values.push(nsfw);
    }
    if (rate_limit_per_user !== undefined) {
      updates.push(`rate_limit_per_user = $${paramIndex++}`);
      values.push(rate_limit_per_user);
    }
    if (bitrate !== undefined) {
      updates.push(`bitrate = $${paramIndex++}`);
      values.push(bitrate);
    }
    if (user_limit !== undefined) {
      updates.push(`user_limit = $${paramIndex++}`);
      values.push(user_limit);
    }

    if (updates.length === 0) {
      throw new AppError(400, 'No fields to update');
    }

    values.push(channelId);

    const result = await query(
      `UPDATE channels SET ${updates.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
      values
    );

    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// Delete channel
router.delete('/:channelId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { channelId } = req.params;
    const userId = req.user!.userId;

    const channelCheck = await query(
      'SELECT guild_id FROM channels WHERE id = $1',
      [channelId]
    );

    if (channelCheck.rows.length === 0) {
      throw new AppError(404, 'Channel not found');
    }

    const { guild_id } = channelCheck.rows[0];

    if (guild_id) {
      const guildCheck = await query(
        'SELECT owner_id FROM guilds WHERE id = $1',
        [guild_id]
      );

      if (guildCheck.rows[0].owner_id !== userId) {
        throw new AppError(403, 'Only guild owner can delete channels');
      }
    }

    await query('DELETE FROM channels WHERE id = $1', [channelId]);

    res.json({ message: 'Channel deleted' });
  } catch (error) {
    next(error);
  }
});

// Typing indicator
router.post('/:channelId/typing', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { channelId } = req.params;
    const userId = req.user!.userId;

    // Check access
    const accessCheck = await query(
      `SELECT 1 FROM channels c
       LEFT JOIN guild_members gm ON c.guild_id = gm.guild_id AND gm.user_id = $2
       WHERE c.id = $1 AND (c.guild_id IS NULL OR gm.user_id IS NOT NULL)`,
      [channelId, userId]
    );

    if (accessCheck.rows.length === 0) {
      throw new AppError(403, 'You do not have access to this channel');
    }

    // Publish typing event to Redis
    const { redis } = require('../redis');
    await redis.publish(`channel:${channelId}:typing`, JSON.stringify({
      userId,
      timestamp: Date.now()
    }));

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

export { router as channelsRouter };