import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Add auth token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('auth-storage');
  if (token) {
    const parsed = JSON.parse(token);
    if (parsed.state?.token) {
      config.headers.Authorization = `Bearer ${parsed.state.token}`;
    }
  }
  return config;
});

// Handle token expiration
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Token expired, clear auth
      localStorage.removeItem('auth-storage');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authApi = {
  login: (email: string, password: string) =>
    api.post('/api/v1/auth/login', { email, password }),
  
  register: (username: string, email: string, password: string) =>
    api.post('/api/v1/auth/register', { username, email, password }),
  
  logout: () => api.post('/api/v1/auth/logout'),
  
  me: () => api.get('/api/v1/auth/me')
};

// Guilds API
export const guildsApi = {
  getGuilds: () => api.get('/api/v1/guilds'),
  
  createGuild: (data: { name: string; description?: string }) =>
    api.post('/api/v1/guilds', data),
  
  getGuild: (guildId: string) => api.get(`/api/v1/guilds/${guildId}`),
  
  getGuildChannels: (guildId: string) =>
    api.get(`/api/v1/channels/guild/${guildId}`),
  
  joinGuild: (code: string) =>
    api.post(`/api/v1/guilds/invites/${code}`),
  
  createInvite: (guildId: string, data: any) =>
    api.post(`/api/v1/guilds/${guildId}/invites`, data)
};

// Messages API
export const messagesApi = {
  getMessages: (channelId: string, params?: any) =>
    api.get(`/api/v1/messages/${channelId}`, { params }),
  
  sendMessage: (channelId: string, content: string, replyToId?: string) =>
    api.post(`/api/v1/messages/${channelId}`, { content, reply_to_id: replyToId }),
  
  editMessage: (channelId: string, messageId: string, content: string) =>
    api.patch(`/api/v1/messages/${channelId}/${messageId}`, { content }),
  
  deleteMessage: (channelId: string, messageId: string) =>
    api.delete(`/api/v1/messages/${channelId}/${messageId}`),
  
  addReaction: (channelId: string, messageId: string, emoji: string) =>
    api.post(`/api/v1/messages/${channelId}/${messageId}/reactions`, { emoji }),
  
  removeReaction: (channelId: string, messageId: string, emoji: string) =>
    api.delete(`/api/v1/messages/${channelId}/${messageId}/reactions/${encodeURIComponent(emoji)}`)
};

// Users API
export const usersApi = {
  getUser: (userId: string) => api.get(`/api/v1/users/${userId}`),
  
  updateProfile: (data: any) =>
    api.patch('/api/v1/users/me', data),
  
  searchUsers: (query: string) =>
    api.get('/api/v1/users', { params: { q: query } })
};

// Friends API
export const friendsApi = {
  getFriends: () => api.get('/api/v1/relationships'),
  
  getPendingRequests: () => api.get('/api/v1/relationships/pending'),
  
  sendRequest: (userId: string) =>
    api.post('/api/v1/relationships', { userId }),
  
  acceptRequest: (friendshipId: string) =>
    api.patch(`/api/v1/relationships/${friendshipId}/accept`),
  
  rejectRequest: (friendshipId: string) =>
    api.patch(`/api/v1/relationships/${friendshipId}/reject`),
  
  removeFriend: (friendshipId: string) =>
    api.delete(`/api/v1/relationships/${friendshipId}`)
};