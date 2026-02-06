import { Router, Request, Response, NextFunction } from 'express';
import { query } from '../db';
import { AppError } from '../middleware/errorHandler';
import { authenticate } from '../middleware/auth';

const router = Router();

router.use(authenticate);

// Search messages
router.get('/messages', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { q, channel_id, author_id, guild_id, before, after, limit = '25' } = req.query;
    const userId = req.user!.userId;
    const limitNum = Math.min(parseInt(limit as string), 100);

    if (!q || (q as string).trim().length === 0) {
      throw new AppError(400, 'Search query is required');
    }

    // Build query
    let sql = `
      SELECT m.*, 
             u.username as author_username,
             u.display_name as author_display_name,
             u.avatar_url as author_avatar,
             c.name as channel_name,
             c.guild_id
      FROM messages m
      JOIN users u ON m.author_id = u.id
      JOIN channels c ON m.channel_id = c.id
      LEFT JOIN guild_members gm ON c.guild_id = gm.guild_id AND gm.user_id = $2
      WHERE m.deleted = FALSE
        AND (c.guild_id IS NULL OR gm.user_id IS NOT NULL)
        AND to_tsvector('english', m.content) @@ plainto_tsquery('english', $1)
    `;
    const values: any[] = [q, userId];
    let paramIndex = 3;

    if (channel_id) {
      sql += ` AND m.channel_id = $${paramIndex++}`;
      values.push(channel_id);
    }

    if (author_id) {
      sql += ` AND m.author_id = $${paramIndex++}`;
      values.push(author_id);
    }

    if (guild_id) {
      sql += ` AND c.guild_id = $${paramIndex++}`;
      values.push(guild_id);
    }

    if (before) {
      sql += ` AND m.timestamp < $${paramIndex++}`;
      values.push(before);
    }

    if (after) {
      sql += ` AND m.timestamp > $${paramIndex++}`;
      values.push(after);
    }

    sql += ` ORDER BY m.timestamp DESC LIMIT $${paramIndex}`;
    values.push(limitNum);

    const result = await query(sql, values);

    res.json({
      query: q,
      total_results: result.rowCount,
      messages: result.rows
    });
  } catch (error) {
    next(error);
  }
});

// Get pinned messages
router.get('/pinned/:channelId', async (req: Request, res: Response, next: NextFunction) => {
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

    const result = await query(
      `SELECT m.*, 
              u.username as author_username,
              u.display_name as author_display_name,
              u.avatar_url as author_avatar
       FROM messages m
       JOIN users u ON m.author_id = u.id
       WHERE m.channel_id = $1 AND m.pinned = TRUE AND m.deleted = FALSE
       ORDER BY m.timestamp DESC`,
      [channelId]
    );

    res.json(result.rows);
  } catch (error) {
    next(error);
  }
});

// Pin message
router.post('/pin/:channelId/:messageId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { channelId, messageId } = req.params;
    const userId = req.user!.userId;

    // Check permissions (simplified - in production check manage_messages permission)
    const channelCheck = await query(
      'SELECT guild_id FROM channels WHERE id = $1',
      [channelId]
    );

    if (channelCheck.rows.length === 0) {
      throw new AppError(404, 'Channel not found');
    }

    if (channelCheck.rows[0].guild_id) {
      const guildCheck = await query(
        `SELECT g.owner_id FROM guilds g
         JOIN guild_members gm ON g.id = gm.guild_id
         WHERE g.id = $1 AND gm.user_id = $2`,
        [channelCheck.rows[0].guild_id, userId]
      );

      if (guildCheck.rows.length === 0 || guildCheck.rows[0].owner_id !== userId) {
        throw new AppError(403, 'Insufficient permissions');
      }
    }

    const result = await query(
      'UPDATE messages SET pinned = TRUE WHERE id = $1 AND channel_id = $2 RETURNING *',
      [messageId, channelId]
    );

    if (result.rows.length === 0) {
      throw new AppError(404, 'Message not found');
    }

    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// Unpin message
router.delete('/pin/:channelId/:messageId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { channelId, messageId } = req.params;
    const userId = req.user!.userId;

    // Check permissions
    const channelCheck = await query(
      'SELECT guild_id FROM channels WHERE id = $1',
      [channelId]
    );

    if (channelCheck.rows[0].guild_id) {
      const guildCheck = await query(
        `SELECT g.owner_id FROM guilds g
         JOIN guild_members gm ON g.id = gm.guild_id
         WHERE g.id = $1 AND gm.user_id = $2`,
        [channelCheck.rows[0].guild_id, userId]
      );

      if (guildCheck.rows.length === 0 || guildCheck.rows[0].owner_id !== userId) {
        throw new AppError(403, 'Insufficient permissions');
      }
    }

    await query(
      'UPDATE messages SET pinned = FALSE WHERE id = $1 AND channel_id = $2',
      [messageId, channelId]
    );

    res.json({ message: 'Message unpinned' });
  } catch (error) {
    next(error);
  }
});

export { router as searchRouter };