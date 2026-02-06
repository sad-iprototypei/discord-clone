import { Router, Request, Response, NextFunction } from 'express';
import { query, withTransaction } from '../db';
import { redis, cacheMessage, invalidateChannelCache } from '../redis';
import { AppError } from '../middleware/errorHandler';
import { authenticate } from '../middleware/auth';

const router = Router();

// Apply authentication
router.use(authenticate);

// Get messages from a channel
router.get('/:channelId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { channelId } = req.params;
    const { before, after, limit = '50' } = req.query;
    const userId = req.user!.userId;
    const limitNum = Math.min(parseInt(limit as string), 100);

    // Check if user has access to channel
    const accessCheck = await query(
      `SELECT 1 FROM channels c
       LEFT JOIN guild_members gm ON c.guild_id = gm.guild_id AND gm.user_id = $2
       WHERE c.id = $1 AND (c.guild_id IS NULL OR gm.user_id IS NOT NULL)`,
      [channelId, userId]
    );

    if (accessCheck.rows.length === 0) {
      throw new AppError(403, 'You do not have access to this channel');
    }

    // Build query
    let sql = `
      SELECT m.*, 
             u.username as author_username,
             u.display_name as author_display_name,
             u.avatar_url as author_avatar
      FROM messages m
      JOIN users u ON m.author_id = u.id
      WHERE m.channel_id = $1 AND m.deleted = FALSE
    `;
    const values: any[] = [channelId];

    if (before) {
      sql += ` AND m.id < $${values.length + 1}`;
      values.push(before);
    }

    if (after) {
      sql += ` AND m.id > $${values.length + 1}`;
      values.push(after);
    }

    sql += ` ORDER BY m.timestamp DESC LIMIT $${values.length + 1}`;
    values.push(limitNum);

    const result = await query(sql, values);

    // Update read state
    if (result.rows.length > 0) {
      const lastMessageId = result.rows[0].id;
      await query(
        `INSERT INTO read_states (user_id, channel_id, last_message_id)
         VALUES ($1, $2, $3)
         ON CONFLICT (user_id, channel_id)
         DO UPDATE SET last_message_id = $3`,
        [userId, channelId, lastMessageId]
      );
    }

    res.json(result.rows.reverse());
  } catch (error) {
    next(error);
  }
});

// Create a message
router.post('/:channelId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { channelId } = req.params;
    const { content, reply_to_id, attachments = [] } = req.body;
    const userId = req.user!.userId;

    if (!content || content.trim().length === 0) {
      throw new AppError(400, 'Message content is required');
    }

    if (content.length > 2000) {
      throw new AppError(400, 'Message content too long (max 2000 characters)');
    }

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

    const message = await withTransaction(async (client) => {
      // Check rate limit
      const rateKey = `ratelimit:${userId}:${channelId}`;
      const messageCount = await redis.incr(rateKey);
      if (messageCount === 1) {
        await redis.expire(rateKey, 5); // 5 second window
      }
      if (messageCount > 5) {
        throw new AppError(429, 'You are sending messages too quickly');
      }

      // Insert message
      const messageResult = await client.query(
        `INSERT INTO messages (channel_id, author_id, content, message_reference, attachments)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [channelId, userId, content.trim(), 
         reply_to_id ? JSON.stringify({ message_id: reply_to_id }) : null,
         JSON.stringify(attachments)]
      );

      // Update channel's last_message_id
      await client.query(
        'UPDATE channels SET last_message_id = $1 WHERE id = $2',
        [messageResult.rows[0].id, channelId]
      );

      // Update read state
      await client.query(
        `INSERT INTO read_states (user_id, channel_id, last_message_id)
         VALUES ($1, $2, $3)
         ON CONFLICT (user_id, channel_id)
         DO UPDATE SET last_message_id = $3`,
        [userId, channelId, messageResult.rows[0].id]
      );

      return messageResult.rows[0];
    });

    // Cache message for real-time service
    await cacheMessage(channelId, message);

    // Publish to Redis for real-time notifications
    await redis.publish(`channel:${channelId}:messages`, JSON.stringify({
      type: 'MESSAGE_CREATE',
      message
    }));

    res.status(201).json(message);
  } catch (error) {
    next(error);
  }
});

// Edit a message
router.patch('/:channelId/:messageId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { channelId, messageId } = req.params;
    const { content } = req.body;
    const userId = req.user!.userId;

    if (!content || content.trim().length === 0) {
      throw new AppError(400, 'Message content is required');
    }

    if (content.length > 2000) {
      throw new AppError(400, 'Message content too long');
    }

    // Get original message
    const originalResult = await query(
      'SELECT content, author_id FROM messages WHERE id = $1 AND channel_id = $2',
      [messageId, channelId]
    );

    if (originalResult.rows.length === 0) {
      throw new AppError(404, 'Message not found');
    }

    if (originalResult.rows[0].author_id !== userId) {
      throw new AppError(403, 'You can only edit your own messages');
    }

    const result = await withTransaction(async (client) => {
      // Store edit history
      await client.query(
        'INSERT INTO message_edits (message_id, content) VALUES ($1, $2)',
        [messageId, originalResult.rows[0].content]
      );

      // Update message
      const updateResult = await client.query(
        `UPDATE messages 
         SET content = $1, edited_timestamp = NOW() 
         WHERE id = $2 AND channel_id = $3
         RETURNING *`,
        [content.trim(), messageId, channelId]
      );

      return updateResult.rows[0];
    });

    // Publish update
    await redis.publish(`channel:${channelId}:messages`, JSON.stringify({
      type: 'MESSAGE_UPDATE',
      message: result
    }));

    res.json(result);
  } catch (error) {
    next(error);
  }
});

// Delete a message
router.delete('/:channelId/:messageId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { channelId, messageId } = req.params;
    const userId = req.user!.userId;

    // Get message
    const messageResult = await query(
      'SELECT author_id FROM messages WHERE id = $1 AND channel_id = $2',
      [messageId, channelId]
    );

    if (messageResult.rows.length === 0) {
      throw new AppError(404, 'Message not found');
    }

    // Check permissions (author or admin)
    const isAuthor = messageResult.rows[0].author_id === userId;
    
    if (!isAuthor) {
      // Check if user has manage messages permission
      const permCheck = await query(
        `SELECT 1 FROM guild_members gm
         JOIN channels c ON c.guild_id = gm.guild_id
         WHERE c.id = $1 AND gm.user_id = $2`,
        [channelId, userId]
      );
      // TODO: Check actual permissions
      if (permCheck.rows.length === 0) {
        throw new AppError(403, 'You do not have permission to delete this message');
      }
    }

    await query(
      `UPDATE messages 
       SET deleted = TRUE, deleted_at = NOW(), content = '[deleted]' 
       WHERE id = $1`,
      [messageId]
    );

    // Publish delete
    await redis.publish(`channel:${channelId}:messages`, JSON.stringify({
      type: 'MESSAGE_DELETE',
      messageId,
      channelId
    }));

    res.json({ message: 'Message deleted' });
  } catch (error) {
    next(error);
  }
});

// Add reaction
router.post('/:channelId/:messageId/reactions', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { channelId, messageId } = req.params;
    const { emoji } = req.body;
    const userId = req.user!.userId;

    if (!emoji) {
      throw new AppError(400, 'Emoji is required');
    }

    const result = await query(
      `INSERT INTO reactions (message_id, user_id, emoji_name) 
       VALUES ($1, $2, $3)
       ON CONFLICT (message_id, user_id, emoji_id, emoji_name) DO NOTHING
       RETURNING *`,
      [messageId, userId, emoji]
    );

    if (result.rows.length === 0) {
      throw new AppError(409, 'Reaction already exists');
    }

    await redis.publish(`channel:${channelId}:messages`, JSON.stringify({
      type: 'REACTION_ADD',
      reaction: result.rows[0]
    }));

    res.status(201).json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// Remove reaction
router.delete('/:channelId/:messageId/reactions/:emoji', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { channelId, messageId, emoji } = req.params;
    const userId = req.user!.userId;

    const result = await query(
      `DELETE FROM reactions 
       WHERE message_id = $1 AND user_id = $2 AND emoji_name = $3
       RETURNING *`,
      [messageId, userId, decodeURIComponent(emoji)]
    );

    if (result.rows.length === 0) {
      throw new AppError(404, 'Reaction not found');
    }

    await redis.publish(`channel:${channelId}:messages`, JSON.stringify({
      type: 'REACTION_REMOVE',
      reaction: result.rows[0]
    }));

    res.json({ message: 'Reaction removed' });
  } catch (error) {
    next(error);
  }
});

export { router as messagesRouter };