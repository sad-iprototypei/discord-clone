import { create } from 'zustand';
import { io, Socket } from 'socket.io-client';

const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:3004';

interface SocketState {
  socket: Socket | null;
  isConnected: boolean;
  onlineUsers: Set<string>;
  typingUsers: Map<string, { username: string; timestamp: number }>;
  connect: (token: string) => void;
  disconnect: () => void;
  joinGuild: (guildId: string) => void;
  joinChannel: (channelId: string) => void;
  sendTyping: (channelId: string) => void;
  updatePresence: (status: string, customStatus?: string) => void;
}

export const useSocketStore = create<SocketState>((set, get) => ({
  socket: null,
  isConnected: false,
  onlineUsers: new Set(),
  typingUsers: new Map(),

  connect: (token: string) => {
    const socket = io(WS_URL, {
      auth: { token },
      transports: ['websocket', 'polling']
    });

    socket.on('connect', () => {
      console.log('Socket connected');
      set({ isConnected: true });
    });

    socket.on('disconnect', () => {
      console.log('Socket disconnected');
      set({ isConnected: false });
    });

    socket.on('PRESENCE_UPDATE', (data) => {
      const { onlineUsers } = get();
      if (data.status === 'online') {
        onlineUsers.add(data.userId);
      } else {
        onlineUsers.delete(data.userId);
      }
      set({ onlineUsers: new Set(onlineUsers) });
    });

    socket.on('TYPING_START', (data) => {
      const { typingUsers } = get();
      typingUsers.set(data.userId, { 
        username: data.username, 
        timestamp: data.timestamp 
      });
      set({ typingUsers: new Map(typingUsers) });

      // Auto-clear after 10 seconds
      setTimeout(() => {
        const current = get().typingUsers;
        if (current.get(data.userId)?.timestamp === data.timestamp) {
          current.delete(data.userId);
          set({ typingUsers: new Map(current) });
        }
      }, 10000);
    });

    socket.on('TYPING_STOP', (data) => {
      const { typingUsers } = get();
      typingUsers.delete(data.userId);
      set({ typingUsers: new Map(typingUsers) });
    });

    set({ socket });
  },

  disconnect: () => {
    const { socket } = get();
    if (socket) {
      socket.disconnect();
      set({ socket: null, isConnected: false });
    }
  },

  joinGuild: (guildId: string) => {
    const { socket } = get();
    if (socket) {
      socket.emit('JOIN_GUILD', guildId);
    }
  },

  joinChannel: (channelId: string) => {
    const { socket } = get();
    if (socket) {
      socket.emit('JOIN_CHANNEL', channelId);
    }
  },

  sendTyping: (channelId: string) => {
    const { socket } = get();
    if (socket) {
      socket.emit('TYPING_START', { channelId });
    }
  },

  updatePresence: (status: string, customStatus?: string) => {
    const { socket } = get();
    if (socket) {
      socket.emit('UPDATE_PRESENCE', { status, customStatus });
    }
  }
}));