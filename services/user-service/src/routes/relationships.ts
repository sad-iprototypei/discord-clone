import { Router, Request, Response, NextFunction } from 'express';
import { query } from '../db';
import { AppError } from '../middleware/errorHandler';
import { authenticate } from '../middleware/auth';
import { Friendship } from '../types';

const router = Router();

// Apply authentication to all routes
router.use(authenticate);

// Get friends list
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;

    const result = await query(
      `SELECT f.*, 
              u.id as friend_id, u.username, u.display_name, u.avatar_url, 
              u.status, u.custom_status
       FROM friendships f
       JOIN users u ON f.friend_id = u.id
       WHERE f.user_id = $1 AND f.status = 'accepted'
       ORDER BY f.updated_at DESC`,
      [userId]
    );

    const friends = result.rows.map((row: any) => ({
      id: row.friend_id,
      username: row.username,
      display_name: row.display_name,
      avatar_url: row.avatar_url,
      status: row.status,
      custom_status: row.custom_status,
      friendship_id: row.id,
      friends_since: row.updated_at
    }));

    res.json(friends);
  } catch (error) {
    next(error);
  }
});

// Get pending friend requests
router.get('/pending', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;

    const result = await query(
      `SELECT f.*, 
              u.id as friend_id, u.username, u.display_name, u.avatar_url
       FROM friendships f
       JOIN users u ON f.user_id = u.id
       WHERE f.friend_id = $1 AND f.status = 'pending'
       ORDER BY f.created_at DESC`,
      [userId]
    );

    const requests = result.rows.map((row: any) => ({
      id: row.friend_id,
      username: row.username,
      display_name: row.display_name,
      avatar_url: row.avatar_url,
      request_id: row.id,
      sent_at: row.created_at
    }));

    res.json(requests);
  } catch (error) {
    next(error);
  }
});

// Send friend request
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;
    const { userId: targetUserId } = req.body;

    if (!targetUserId) {
      throw new AppError(400, 'User ID is required');
    }

    if (targetUserId === userId) {
      throw new AppError(400, 'Cannot send friend request to yourself');
    }

    // Check if user exists
    const userCheck = await query('SELECT 1 FROM users WHERE id = $1', [targetUserId]);
    if (userCheck.rows.length === 0) {
      throw new AppError(404, 'User not found');
    }

    // Check if friendship already exists
    const existingCheck = await query(
      `SELECT * FROM friendships 
       WHERE (user_id = $1 AND friend_id = $2) OR (user_id = $2 AND friend_id = $1)`,
      [userId, targetUserId]
    );

    if (existingCheck.rows.length > 0) {
      const existing = existingCheck.rows[0];
      if (existing.status === 'accepted') {
        throw new AppError(400, 'Already friends with this user');
      } else if (existing.status === 'blocked') {
        throw new AppError(400, 'Cannot send friend request to this user');
      } else if (existing.status === 'pending') {
        if (existing.user_id === userId) {
          throw new AppError(400, 'Friend request already sent');
        } else {
          // Auto-accept if the other user already sent a request
          await query(
            `UPDATE friendships SET status = 'accepted', updated_at = NOW() 
             WHERE id = $1`,
            [existing.id]
          );
          await query(
            `INSERT INTO friendships (user_id, friend_id, status) 
             VALUES ($1, $2, 'accepted')
             ON CONFLICT (user_id, friend_id) DO UPDATE SET status = 'accepted'`,
            [userId, targetUserId]
          );
          return res.json({ message: 'Friend request accepted', status: 'accepted' });
        }
      }
    }

    // Create friendship
    const result = await query(
      `INSERT INTO friendships (user_id, friend_id, status) 
       VALUES ($1, $2, 'pending') 
       RETURNING *`,
      [userId, targetUserId]
    );

    res.status(201).json({
      message: 'Friend request sent',
      request: result.rows[0]
    });
  } catch (error) {
    next(error);
  }
});

// Accept friend request
router.patch('/:friendshipId/accept', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;
    const { friendshipId } = req.params;

    const requestCheck = await query(
      `SELECT * FROM friendships 
       WHERE id = $1 AND friend_id = $2 AND status = 'pending'`,
      [friendshipId, userId]
    );

    if (requestCheck.rows.length === 0) {
      throw new AppError(404, 'Friend request not found');
    }

    const request = requestCheck.rows[0];

    await query(
      `UPDATE friendships SET status = 'accepted', updated_at = NOW() 
       WHERE id = $1`,
      [friendshipId]
    );

    // Create reciprocal friendship
    await query(
      `INSERT INTO friendships (user_id, friend_id, status) 
       VALUES ($1, $2, 'accepted')
       ON CONFLICT (user_id, friend_id) DO UPDATE SET status = 'accepted'`,
      [userId, request.user_id]
    );

    res.json({ message: 'Friend request accepted' });
  } catch (error) {
    next(error);
  }
});

// Reject/Deny friend request
router.patch('/:friendshipId/reject', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;
    const { friendshipId } = req.params;

    const result = await query(
      `DELETE FROM friendships 
       WHERE id = $1 AND friend_id = $2 AND status = 'pending'
       RETURNING *`,
      [friendshipId, userId]
    );

    if (result.rows.length === 0) {
      throw new AppError(404, 'Friend request not found');
    }

    res.json({ message: 'Friend request rejected' });
  } catch (error) {
    next(error);
  }
});

// Remove friend
router.delete('/:friendshipId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;
    const { friendshipId } = req.params;

    const friendshipCheck = await query(
      `SELECT * FROM friendships WHERE id = $1 AND status = 'accepted'`,
      [friendshipId]
    );

    if (friendshipCheck.rows.length === 0) {
      throw new AppError(404, 'Friendship not found');
    }

    const friendship = friendshipCheck.rows[0];

    // Delete both directions
    await query(
      `DELETE FROM friendships 
       WHERE (user_id = $1 AND friend_id = $2) OR (user_id = $2 AND friend_id = $1)`,
      [friendship.user_id, friendship.friend_id]
    );

    res.json({ message: 'Friend removed' });
  } catch (error) {
    next(error);
  }
});

// Block user
router.post('/block', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;
    const { userId: targetUserId } = req.body;

    if (!targetUserId) {
      throw new AppError(400, 'User ID is required');
    }

    if (targetUserId === userId) {
      throw new AppError(400, 'Cannot block yourself');
    }

    // Delete any existing friendships
    await query(
      `DELETE FROM friendships 
       WHERE (user_id = $1 AND friend_id = $2) OR (user_id = $2 AND friend_id = $1)`,
      [userId, targetUserId]
    );

    // Create block entry
    await query(
      `INSERT INTO friendships (user_id, friend_id, status) 
       VALUES ($1, $2, 'blocked')
       ON CONFLICT (user_id, friend_id) DO UPDATE SET status = 'blocked'`,
      [userId, targetUserId]
    );

    res.json({ message: 'User blocked' });
  } catch (error) {
    next(error);
  }
});

export { router as relationshipsRouter };