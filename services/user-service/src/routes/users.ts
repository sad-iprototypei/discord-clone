import { Router, Request, Response, NextFunction } from 'express';
import { validationResult } from 'express-validator';
import { query, withTransaction } from '../db';
import { AppError } from '../middleware/errorHandler';
import { authenticate } from '../middleware/auth';
import { updateProfileValidator } from '../utils/validators';
import { updatePresence } from '../redis';
import { User } from '../types';

const router = Router();

// Apply authentication to all routes
router.use(authenticate);

// Get current user profile
router.get('/me', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await query(
      `SELECT id, username, email, display_name, avatar_url, banner_url, bio,
              status, custom_status, is_verified, is_2fa_enabled,
              last_seen_at, created_at, updated_at 
       FROM users WHERE id = $1`,
      [req.user!.userId]
    );

    if (result.rows.length === 0) {
      throw new AppError(404, 'User not found');
    }

    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// Update user profile
router.patch('/me', updateProfileValidator, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new AppError(400, errors.array()[0].msg);
    }

    const { display_name, bio, avatar_url, banner_url, status, custom_status } = req.body;
    const userId = req.user!.userId;

    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (display_name !== undefined) {
      updates.push(`display_name = $${paramIndex++}`);
      values.push(display_name);
    }
    if (bio !== undefined) {
      updates.push(`bio = $${paramIndex++}`);
      values.push(bio);
    }
    if (avatar_url !== undefined) {
      updates.push(`avatar_url = $${paramIndex++}`);
      values.push(avatar_url);
    }
    if (banner_url !== undefined) {
      updates.push(`banner_url = $${paramIndex++}`);
      values.push(banner_url);
    }
    if (status !== undefined) {
      updates.push(`status = $${paramIndex++}`);
      values.push(status);
      // Update Redis presence
      await updatePresence(userId, status, custom_status);
    }
    if (custom_status !== undefined) {
      updates.push(`custom_status = $${paramIndex++}`);
      values.push(custom_status);
    }

    if (updates.length === 0) {
      throw new AppError(400, 'No fields to update');
    }

    updates.push(`updated_at = NOW()`);
    values.push(userId);

    const result = await query(
      `UPDATE users SET ${updates.join(', ')} 
       WHERE id = $${paramIndex} 
       RETURNING id, username, email, display_name, avatar_url, banner_url, bio,
                 status, custom_status, is_verified, is_2fa_enabled,
                 last_seen_at, created_at, updated_at`,
      values
    );

    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// Get user by ID
router.get('/:userId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { userId } = req.params;

    const result = await query(
      `SELECT id, username, display_name, avatar_url, banner_url, bio,
              status, custom_status, is_verified,
              last_seen_at, created_at 
       FROM users WHERE id = $1`,
      [userId]
    );

    if (result.rows.length === 0) {
      throw new AppError(404, 'User not found');
    }

    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// Search users
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { q, limit = '20', offset = '0' } = req.query;
    const currentUserId = req.user!.userId;

    let sql = `
      SELECT id, username, display_name, avatar_url, bio, status, custom_status, is_verified
      FROM users 
      WHERE id != $1
    `;
    const values: any[] = [currentUserId];
    let paramIndex = 2;

    if (q) {
      sql += ` AND (username ILIKE $${paramIndex} OR display_name ILIKE $${paramIndex})`;
      values.push(`%${q}%`);
      paramIndex++;
    }

    sql += ` ORDER BY username LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    values.push(parseInt(limit as string), parseInt(offset as string));

    const result = await query(sql, values);
    res.json(result.rows);
  } catch (error) {
    next(error);
  }
});

// Delete user account
router.delete('/me', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;

    await withTransaction(async (client) => {
      // Delete related data first
      await client.query('DELETE FROM friendships WHERE user_id = $1 OR friend_id = $1', [userId]);
      await client.query('DELETE FROM guild_members WHERE user_id = $1', [userId]);
      await client.query('DELETE FROM sessions WHERE user_id = $1', [userId]);
      
      // Delete user
      await client.query('DELETE FROM users WHERE id = $1', [userId]);
    });

    // Clean up Redis
    const keys = await require('../redis').redis.keys(`*:${userId}:*`);
    if (keys.length > 0) {
      await require('../redis').redis.del(...keys);
    }

    res.json({ message: 'Account deleted successfully' });
  } catch (error) {
    next(error);
  }
});

export { router as usersRouter };