import { Router, Request, Response, NextFunction } from 'express';
import bcrypt from 'bcrypt';
import { validationResult } from 'express-validator';
import { query } from '../db';
import { redis } from '../redis';
import { AppError } from '../middleware/errorHandler';
import { registerValidator, loginValidator } from '../utils/validators';
import { generateAccessToken, generateRefreshToken, storeRefreshToken, verifyRefreshToken, revokeRefreshToken } from '../utils/jwt';
import { User, AuthResponse } from '../types';
import { updatePresence } from '../redis';

const router = Router();
const BCRYPT_ROUNDS = parseInt(process.env.BCRYPT_ROUNDS || '12');

// Register
router.post('/register', registerValidator, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new AppError(400, errors.array()[0].msg);
    }

    const { username, email, password } = req.body;

    // Check if user exists
    const existingUser = await query(
      'SELECT id FROM users WHERE email = $1 OR username = $2',
      [email, username]
    );

    if (existingUser.rows.length > 0) {
      throw new AppError(409, 'User with this email or username already exists');
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    // Create user
    const result = await query(
      `INSERT INTO users (username, email, password_hash, status) 
       VALUES ($1, $2, $3, 'offline') 
       RETURNING id, username, email, display_name, avatar_url, banner_url, bio, 
                 status, custom_status, is_verified, is_2fa_enabled, 
                 last_seen_at, created_at, updated_at`,
      [username, email, passwordHash]
    );

    const user = result.rows[0] as User;

    // Generate tokens
    const accessToken = generateAccessToken({
      userId: user.id,
      username: user.username,
      email: user.email
    });
    const refreshToken = generateRefreshToken(user.id);
    await storeRefreshToken(user.id, refreshToken);

    // Set presence to online
    await updatePresence(user.id, 'online');

    const response: AuthResponse = {
      user,
      accessToken,
      refreshToken
    };

    res.status(201).json(response);
  } catch (error) {
    next(error);
  }
});

// Login
router.post('/login', loginValidator, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new AppError(400, errors.array()[0].msg);
    }

    const { email, password } = req.body;

    // Find user
    const result = await query(
      `SELECT id, username, email, password_hash, display_name, avatar_url, banner_url, bio,
              status, custom_status, is_verified, is_2fa_enabled, 
              last_seen_at, created_at, updated_at 
       FROM users WHERE email = $1`,
      [email]
    );

    if (result.rows.length === 0) {
      throw new AppError(401, 'Invalid email or password');
    }

    const user = result.rows[0] as User & { password_hash: string };

    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.password_hash);
    if (!isValidPassword) {
      throw new AppError(401, 'Invalid email or password');
    }

    // Check if 2FA is enabled
    if (user.is_2fa_enabled) {
      return res.status(200).json({
        requires2FA: true,
        tempToken: generateAccessToken({ userId: user.id, username: user.username, email: user.email })
      });
    }

    // Generate tokens
    const accessToken = generateAccessToken({
      userId: user.id,
      username: user.username,
      email: user.email
    });
    const refreshToken = generateRefreshToken(user.id);
    await storeRefreshToken(user.id, refreshToken);

    // Update presence and last seen
    await query('UPDATE users SET last_seen_at = NOW(), status = $1 WHERE id = $2', ['online', user.id]);
    await updatePresence(user.id, 'online');

    // Remove password_hash from response
    const { password_hash, ...userWithoutPassword } = user;

    const response: AuthResponse = {
      user: userWithoutPassword as User,
      accessToken,
      refreshToken
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

// Refresh token
router.post('/refresh', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      throw new AppError(401, 'Refresh token required');
    }

    const { userId } = await verifyRefreshToken(refreshToken);

    // Get user
    const result = await query(
      `SELECT id, username, email, display_name, avatar_url, banner_url, bio,
              status, custom_status, is_verified, is_2fa_enabled,
              last_seen_at, created_at, updated_at 
       FROM users WHERE id = $1`,
      [userId]
    );

    if (result.rows.length === 0) {
      throw new AppError(401, 'User not found');
    }

    const user = result.rows[0] as User;

    // Revoke old refresh token
    await revokeRefreshToken(userId, refreshToken);

    // Generate new tokens
    const newAccessToken = generateAccessToken({
      userId: user.id,
      username: user.username,
      email: user.email
    });
    const newRefreshToken = generateRefreshToken(user.id);
    await storeRefreshToken(user.id, newRefreshToken);

    res.json({
      accessToken: newAccessToken,
      refreshToken: newRefreshToken
    });
  } catch (error) {
    next(error);
  }
});

// Logout
router.post('/logout', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { refreshToken } = req.body;

    if (refreshToken) {
      try {
        const { userId } = await verifyRefreshToken(refreshToken);
        await revokeRefreshToken(userId, refreshToken);
        await updatePresence(userId, 'offline');
      } catch (err) {
        // Token might be expired, continue with logout
      }
    }

    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    next(error);
  }
});

// Get current user
router.get('/me', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'Access token required');
    }

    const token = authHeader.substring(7);
    const jwt = require('jsonwebtoken');
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production');

    const result = await query(
      `SELECT id, username, email, display_name, avatar_url, banner_url, bio,
              status, custom_status, is_verified, is_2fa_enabled,
              last_seen_at, created_at, updated_at 
       FROM users WHERE id = $1`,
      [decoded.userId]
    );

    if (result.rows.length === 0) {
      throw new AppError(404, 'User not found');
    }

    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

export { router as authRouter };