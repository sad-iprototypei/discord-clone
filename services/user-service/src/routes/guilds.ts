import { Router, Request, Response, NextFunction } from 'express';
import { validationResult } from 'express-validator';
import { query, withTransaction } from '../db';
import { AppError } from '../middleware/errorHandler';
import { authenticate } from '../middleware/auth';
import { createGuildValidator } from '../utils/validators';
import { Guild, GuildMember } from '../types';

const router = Router();

// Apply authentication to all routes
router.use(authenticate);

// Create a guild
router.post('/', createGuildValidator, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new AppError(400, errors.array()[0].msg);
    }

    const { name, description, icon_url } = req.body;
    const userId = req.user!.userId;

    const guild = await withTransaction(async (client) => {
      // Create guild
      const guildResult = await client.query(
        `INSERT INTO guilds (name, description, icon_url, owner_id) 
         VALUES ($1, $2, $3, $4) 
         RETURNING *`,
        [name, description || null, icon_url || null, userId]
      );
      const guild = guildResult.rows[0];

      // Create default @everyone role
      await client.query(
        `INSERT INTO roles (guild_id, name, position, permissions) 
         VALUES ($1, '@everyone', 0, 104324161)`,
        [guild.id]
      );

      // Add creator as member
      await client.query(
        `INSERT INTO guild_members (guild_id, user_id) 
         VALUES ($1, $2)`,
        [guild.id, userId]
      );

      // Create default channels
      await client.query(
        `INSERT INTO channels (guild_id, name, type, position) 
         VALUES 
           ($1, 'general', 0, 0),
           ($1, 'General', 2, 1)`,
        [guild.id]
      );

      return guild;
    });

    res.status(201).json(guild);
  } catch (error) {
    next(error);
  }
});

// Get user's guilds
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;

    const result = await query(
      `SELECT g.*, gm.nickname, gm.joined_at as member_since
       FROM guilds g
       JOIN guild_members gm ON g.id = gm.guild_id
       WHERE gm.user_id = $1
       ORDER BY gm.joined_at DESC`,
      [userId]
    );

    res.json(result.rows);
  } catch (error) {
    next(error);
  }
});

// Get guild by ID
router.get('/:guildId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { guildId } = req.params;
    const userId = req.user!.userId;

    // Check if user is member
    const memberCheck = await query(
      'SELECT 1 FROM guild_members WHERE guild_id = $1 AND user_id = $2',
      [guildId, userId]
    );

    if (memberCheck.rows.length === 0) {
      throw new AppError(403, 'You are not a member of this guild');
    }

    const result = await query(
      `SELECT g.*, 
              (SELECT COUNT(*) FROM guild_members WHERE guild_id = g.id) as member_count
       FROM guilds g WHERE g.id = $1`,
      [guildId]
    );

    if (result.rows.length === 0) {
      throw new AppError(404, 'Guild not found');
    }

    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// Update guild
router.patch('/:guildId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { guildId } = req.params;
    const userId = req.user!.userId;
    const { name, description, icon_url, banner_url } = req.body;

    // Check ownership
    const ownerCheck = await query(
      'SELECT owner_id FROM guilds WHERE id = $1',
      [guildId]
    );

    if (ownerCheck.rows.length === 0) {
      throw new AppError(404, 'Guild not found');
    }

    if (ownerCheck.rows[0].owner_id !== userId) {
      throw new AppError(403, 'Only the guild owner can update guild settings');
    }

    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (name !== undefined) {
      updates.push(`name = $${paramIndex++}`);
      values.push(name);
    }
    if (description !== undefined) {
      updates.push(`description = $${paramIndex++}`);
      values.push(description);
    }
    if (icon_url !== undefined) {
      updates.push(`icon_url = $${paramIndex++}`);
      values.push(icon_url);
    }
    if (banner_url !== undefined) {
      updates.push(`banner_url = $${paramIndex++}`);
      values.push(banner_url);
    }

    if (updates.length === 0) {
      throw new AppError(400, 'No fields to update');
    }

    updates.push('updated_at = NOW()');
    values.push(guildId);

    const result = await query(
      `UPDATE guilds SET ${updates.join(', ')} 
       WHERE id = $${paramIndex} 
       RETURNING *`,
      values
    );

    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// Delete guild
router.delete('/:guildId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { guildId } = req.params;
    const userId = req.user!.userId;

    // Check ownership
    const ownerCheck = await query(
      'SELECT owner_id FROM guilds WHERE id = $1',
      [guildId]
    );

    if (ownerCheck.rows.length === 0) {
      throw new AppError(404, 'Guild not found');
    }

    if (ownerCheck.rows[0].owner_id !== userId) {
      throw new AppError(403, 'Only the guild owner can delete the guild');
    }

    await query('DELETE FROM guilds WHERE id = $1', [guildId]);

    res.json({ message: 'Guild deleted successfully' });
  } catch (error) {
    next(error);
  }
});

// Get guild members
router.get('/:guildId/members', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { guildId } = req.params;
    const { limit = '50', after } = req.query;
    const userId = req.user!.userId;

    // Check membership
    const memberCheck = await query(
      'SELECT 1 FROM guild_members WHERE guild_id = $1 AND user_id = $2',
      [guildId, userId]
    );

    if (memberCheck.rows.length === 0) {
      throw new AppError(403, 'You are not a member of this guild');
    }

    let sql = `
      SELECT gm.*, u.username, u.display_name, u.avatar_url, u.status, u.custom_status
      FROM guild_members gm
      JOIN users u ON gm.user_id = u.id
      WHERE gm.guild_id = $1
    `;
    const values: any[] = [guildId];

    if (after) {
      sql += ` AND gm.id > $2`;
      values.push(after);
    }

    sql += ` ORDER BY gm.joined_at LIMIT $${values.length + 1}`;
    values.push(parseInt(limit as string));

    const result = await query(sql, values);
    res.json(result.rows);
  } catch (error) {
    next(error);
  }
});

// Create invite
router.post('/:guildId/invites', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { guildId } = req.params;
    const userId = req.user!.userId;
    const { max_age = 86400, max_uses = 0, temporary = false } = req.body;

    // Check membership
    const memberCheck = await query(
      'SELECT 1 FROM guild_members WHERE guild_id = $1 AND user_id = $2',
      [guildId, userId]
    );

    if (memberCheck.rows.length === 0) {
      throw new AppError(403, 'You are not a member of this guild');
    }

    // Generate invite code
    const code = Math.random().toString(36).substring(2, 8).toUpperCase();

    // Get default channel
    const channelResult = await query(
      'SELECT id FROM channels WHERE guild_id = $1 AND type = 0 LIMIT 1',
      [guildId]
    );

    if (channelResult.rows.length === 0) {
      throw new AppError(400, 'No text channels available');
    }

    const result = await query(
      `INSERT INTO invites (code, guild_id, channel_id, inviter_id, max_age, max_uses, temporary, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, CASE WHEN $5 > 0 THEN NOW() + INTERVAL '1 second' * $5 ELSE NULL END)
       RETURNING *`,
      [code, guildId, channelResult.rows[0].id, userId, max_age, max_uses, temporary]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// Join guild via invite
router.post('/invites/:code', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { code } = req.params;
    const userId = req.user!.userId;

    const inviteResult = await query(
      `SELECT i.*, g.name as guild_name 
       FROM invites i 
       JOIN guilds g ON i.guild_id = g.id 
       WHERE i.code = $1`,
      [code]
    );

    if (inviteResult.rows.length === 0) {
      throw new AppError(404, 'Invalid invite code');
    }

    const invite = inviteResult.rows[0];

    // Check expiration
    if (invite.expires_at && new Date(invite.expires_at) < new Date()) {
      throw new AppError(400, 'Invite has expired');
    }

    // Check uses
    if (invite.max_uses > 0 && invite.uses >= invite.max_uses) {
      throw new AppError(400, 'Invite has been used maximum times');
    }

    // Check if already member
    const memberCheck = await query(
      'SELECT 1 FROM guild_members WHERE guild_id = $1 AND user_id = $2',
      [invite.guild_id, userId]
    );

    if (memberCheck.rows.length > 0) {
      throw new AppError(400, 'You are already a member of this guild');
    }

    await withTransaction(async (client) => {
      // Add member
      await client.query(
        'INSERT INTO guild_members (guild_id, user_id) VALUES ($1, $2)',
        [invite.guild_id, userId]
      );

      // Update invite uses
      await client.query(
        'UPDATE invites SET uses = uses + 1 WHERE code = $1',
        [code]
      );
    });

    res.json({ message: 'Joined guild successfully', guild_id: invite.guild_id });
  } catch (error) {
    next(error);
  }
});

export { router as guildsRouter };