export interface User {
  id: string;
  username: string;
  email: string;
  display_name: string | null;
  avatar_url: string | null;
  banner_url: string | null;
  bio: string | null;
  status: 'online' | 'idle' | 'dnd' | 'offline' | 'invisible';
  custom_status: string | null;
  is_verified: boolean;
  is_2fa_enabled: boolean;
  last_seen_at: Date;
  created_at: Date;
  updated_at: Date;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface TokenPayload {
  userId: string;
  username: string;
  email: string;
}

export interface AuthResponse {
  user: Omit<User, 'password_hash'>;
  accessToken: string;
  refreshToken: string;
}

export interface Guild {
  id: string;
  name: string;
  description: string | null;
  icon_url: string | null;
  banner_url: string | null;
  owner_id: string;
  member_count: number;
  created_at: Date;
}

export interface GuildMember {
  id: string;
  guild_id: string;
  user_id: string;
  nickname: string | null;
  avatar_url: string | null;
  roles: string[];
  joined_at: Date;
}

export interface Friendship {
  id: string;
  user_id: string;
  friend_id: string;
  status: 'pending' | 'accepted' | 'blocked';
  created_at: Date;
  updated_at: Date;
  friend?: User;
}