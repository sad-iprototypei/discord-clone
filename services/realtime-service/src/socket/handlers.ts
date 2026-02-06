import { Server, Socket } from 'socket.io';
import { verifyToken, TokenPayload } from '../utils/jwt';
import { 
  createRedisClient, 
  setUserOnline, 
  setUserOffline, 
  addUserToRoom, 
  removeUserFromRoom,
  getOnlineUsers 
} from '../redis';
import { logger } from '../utils/logger';

interface AuthenticatedSocket extends Socket {
  user?: TokenPayload;
}

const redis = createRedisClient();

export function setupSocketHandlers(io: Server) {
  // Middleware for authentication
  io.use(async (socket: AuthenticatedSocket, next) => {
    try {
      const token = socket.handshake.auth.token;
      
      if (!token) {
        return next(new Error('Authentication required'));
      }

      const decoded = verifyToken(token);
      socket.user = decoded;
      next();
    } catch (error) {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', async (socket: AuthenticatedSocket) => {
    const userId = socket.user!.userId;
    const username = socket.user!.username;

    logger.info(`User connected: ${username} (${userId}) - Socket: ${socket.id}`);

    // Mark user as online
    await setUserOnline(redis, userId, socket.id);

    // Join user-specific room for direct messages
    socket.join(`user:${userId}`);

    // Broadcast user online status to friends
    socket.broadcast.emit('PRESENCE_UPDATE', {
      userId,
      status: 'online'
    });

    // Handle joining guild/channel rooms
    socket.on('JOIN_GUILD', async (guildId: string) => {
      const roomId = `guild:${guildId}`;
      socket.join(roomId);
      await addUserToRoom(redis, userId, roomId);
      logger.debug(`User ${userId} joined guild ${guildId}`);
    });

    socket.on('LEAVE_GUILD', async (guildId: string) => {
      const roomId = `guild:${guildId}`;
      socket.leave(roomId);
      await removeUserFromRoom(redis, userId, roomId);
      logger.debug(`User ${userId} left guild ${guildId}`);
    });

    socket.on('JOIN_CHANNEL', async (channelId: string) => {
      const roomId = `channel:${channelId}`;
      socket.join(roomId);
      await addUserToRoom(redis, userId, roomId);
      
      // Subscribe to Redis channel for cross-server messages
      redis.subscribe(`channel:${channelId}:messages`);
      logger.debug(`User ${userId} joined channel ${channelId}`);
    });

    socket.on('LEAVE_CHANNEL', async (channelId: string) => {
      const roomId = `channel:${channelId}`;
      socket.leave(roomId);
      await removeUserFromRoom(redis, userId, roomId);
      logger.debug(`User ${userId} left channel ${channelId}`);
    });

    // Handle typing indicators
    socket.on('TYPING_START', (data: { channelId: string }) => {
      socket.to(`channel:${data.channelId}`).emit('TYPING_START', {
        userId,
        username,
        channelId: data.channelId,
        timestamp: Date.now()
      });
    });

    socket.on('TYPING_STOP', (data: { channelId: string }) => {
      socket.to(`channel:${data.channelId}`).emit('TYPING_STOP', {
        userId,
        channelId: data.channelId
      });
    });

    // Handle voice/video signaling
    socket.on('VOICE_STATE_UPDATE', (data: { 
      guildId: string; 
      channelId: string | null; 
      selfMute?: boolean;
      selfDeaf?: boolean;
      selfVideo?: boolean;
    }) => {
      io.to(`guild:${data.guildId}`).emit('VOICE_STATE_UPDATE', {
        userId,
        ...data,
        timestamp: Date.now()
      });
    });

    // Screen sharing events
    socket.on('SCREEN_SHARE_START', (data: { channelId: string }) => {
      socket.to(`channel:${data.channelId}`).emit('SCREEN_SHARE_START', {
        userId,
        username,
        channelId: data.channelId
      });
    });

    socket.on('SCREEN_SHARE_STOP', (data: { channelId: string }) => {
      socket.to(`channel:${data.channelId}`).emit('SCREEN_SHARE_STOP', {
        userId,
        channelId: data.channelId
      });
    });

    // WebRTC signaling
    socket.on('RTC_OFFER', (data: { to: string; offer: any }) => {
      io.to(`user:${data.to}`).emit('RTC_OFFER', {
        from: userId,
        offer: data.offer
      });
    });

    socket.on('RTC_ANSWER', (data: { to: string; answer: any }) => {
      io.to(`user:${data.to}`).emit('RTC_ANSWER', {
        from: userId,
        answer: data.answer
      });
    });

    socket.on('RTC_ICE_CANDIDATE', (data: { to: string; candidate: any }) => {
      io.to(`user:${data.to}`).emit('RTC_ICE_CANDIDATE', {
        from: userId,
        candidate: data.candidate
      });
    });

    // Handle direct messages
    socket.on('DM_TYPING', (data: { recipientId: string }) => {
      io.to(`user:${data.recipientId}`).emit('DM_TYPING', {
        userId,
        username
      });
    });

    // Get online friends
    socket.on('GET_ONLINE_FRIENDS', async (callback: (friends: string[]) => void) => {
      const onlineUsers = await getOnlineUsers(redis);
      callback(onlineUsers);
    });

    // Update presence status
    socket.on('UPDATE_PRESENCE', async (data: { status: string; customStatus?: string }) => {
      // Update in Redis
      await redis.setex(`presence:${userId}`, 300, JSON.stringify({
        status: data.status,
        customStatus: data.customStatus,
        timestamp: Date.now()
      }));

      // Broadcast to all relevant rooms
      socket.broadcast.emit('PRESENCE_UPDATE', {
        userId,
        username,
        status: data.status,
        customStatus: data.customStatus
      });
    });

    // Handle disconnection
    socket.on('disconnect', async (reason) => {
      logger.info(`User disconnected: ${username} (${userId}) - Reason: ${reason}`);
      
      await setUserOffline(redis, userId);

      // Broadcast offline status
      socket.broadcast.emit('PRESENCE_UPDATE', {
        userId,
        status: 'offline'
      });
    });
  });

  // Handle Redis messages for cross-server communication
  redis.on('message', (channel, message) => {
    try {
      const data = JSON.parse(message);
      
      if (channel.includes(':messages')) {
        const channelId = channel.split(':')[1];
        io.to(`channel:${channelId}`).emit(data.type, data);
      }
    } catch (error) {
      logger.error('Error handling Redis message:', error);
    }
  });
}