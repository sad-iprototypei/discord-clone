-- Discord-like Platform Database Schema
-- This script initializes all required tables for the communication platform

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Users table
CREATE TABLE users (
    id BIGSERIAL PRIMARY KEY,
    username VARCHAR(32) NOT NULL UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    display_name VARCHAR(32),
    avatar_url TEXT,
    banner_url TEXT,
    bio TEXT,
    status VARCHAR(20) DEFAULT 'offline' CHECK (status IN ('online', 'idle', 'dnd', 'offline', 'invisible')),
    custom_status TEXT,
    is_verified BOOLEAN DEFAULT FALSE,
    is_2fa_enabled BOOLEAN DEFAULT FALSE,
    two_factor_secret VARCHAR(255),
    last_seen_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for users
CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_status ON users(status);

-- Sessions table for JWT refresh tokens
CREATE TABLE sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    refresh_token VARCHAR(255) NOT NULL UNIQUE,
    ip_address INET,
    user_agent TEXT,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_sessions_user_id ON sessions(user_id);
CREATE INDEX idx_sessions_refresh_token ON sessions(refresh_token);

-- Guilds (Servers) table
CREATE TABLE guilds (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    icon_url TEXT,
    banner_url TEXT,
    owner_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    default_message_notifications VARCHAR(20) DEFAULT 'all' CHECK (default_message_notifications IN ('all', 'mentions')),
    verification_level INTEGER DEFAULT 0 CHECK (verification_level BETWEEN 0 AND 4),
    explicit_content_filter INTEGER DEFAULT 0 CHECK (explicit_content_filter BETWEEN 0 AND 2),
    afk_channel_id BIGINT,
    afk_timeout INTEGER DEFAULT 300,
    system_channel_id BIGINT,
    rules_channel_id BIGINT,
    public_updates_channel_id BIGINT,
    premium_tier INTEGER DEFAULT 0,
    premium_subscription_count INTEGER DEFAULT 0,
    preferred_locale VARCHAR(10) DEFAULT 'en-US',
    nsfw_level INTEGER DEFAULT 0 CHECK (nsfw_level BETWEEN 0 AND 3),
    max_members INTEGER DEFAULT 250000,
    max_presences INTEGER DEFAULT 25000,
    max_video_channel_users INTEGER DEFAULT 25,
    approximate_member_count INTEGER DEFAULT 0,
    approximate_presence_count INTEGER DEFAULT 0,
    vanity_url_code VARCHAR(10),
    widget_enabled BOOLEAN DEFAULT FALSE,
    widget_channel_id BIGINT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_guilds_owner_id ON guilds(owner_id);
CREATE INDEX idx_guilds_vanity_url_code ON guilds(vanity_url_code);

-- Guild Members table
CREATE TABLE guild_members (
    id BIGSERIAL PRIMARY KEY,
    guild_id BIGINT NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    nickname VARCHAR(32),
    avatar_url TEXT,
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    premium_since TIMESTAMP WITH TIME ZONE,
    deaf BOOLEAN DEFAULT FALSE,
    mute BOOLEAN DEFAULT FALSE,
    pending BOOLEAN DEFAULT FALSE,
    communication_disabled_until TIMESTAMP WITH TIME ZONE,
    flags INTEGER DEFAULT 0,
    UNIQUE(guild_id, user_id)
);

CREATE INDEX idx_guild_members_guild_id ON guild_members(guild_id);
CREATE INDEX idx_guild_members_user_id ON guild_members(user_id);

-- Roles table
CREATE TABLE roles (
    id BIGSERIAL PRIMARY KEY,
    guild_id BIGINT NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    color INTEGER DEFAULT 0,
    hoist BOOLEAN DEFAULT FALSE,
    icon TEXT,
    unicode_emoji VARCHAR(100),
    position INTEGER NOT NULL DEFAULT 0,
    permissions BIGINT DEFAULT 0,
    managed BOOLEAN DEFAULT FALSE,
    mentionable BOOLEAN DEFAULT FALSE,
    tags JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_roles_guild_id ON roles(guild_id);

-- Guild Member Roles (junction table)
CREATE TABLE guild_member_roles (
    guild_member_id BIGINT NOT NULL REFERENCES guild_members(id) ON DELETE CASCADE,
    role_id BIGINT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    PRIMARY KEY (guild_member_id, role_id)
);

-- Channels table
CREATE TABLE channels (
    id BIGSERIAL PRIMARY KEY,
    guild_id BIGINT REFERENCES guilds(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    type INTEGER NOT NULL CHECK (type BETWEEN 0 AND 15),
    -- 0: GUILD_TEXT, 1: DM, 2: GUILD_VOICE, 3: GROUP_DM, 4: GUILD_CATEGORY
    -- 5: GUILD_ANNOUNCEMENT, 10: ANNOUNCEMENT_THREAD, 11: PUBLIC_THREAD
    -- 12: PRIVATE_THREAD, 13: GUILD_STAGE_VOICE, 14: GUILD_DIRECTORY, 15: GUILD_FORUM
    position INTEGER DEFAULT 0,
    parent_id BIGINT REFERENCES channels(id) ON DELETE SET NULL,
    topic TEXT,
    nsfw BOOLEAN DEFAULT FALSE,
    last_message_id BIGINT,
    bitrate INTEGER,
    user_limit INTEGER,
    rate_limit_per_user INTEGER DEFAULT 0,
    recipients JSONB, -- For DM/Group DM channels
    icon TEXT, -- For group DM channels
    owner_id BIGINT, -- For group DM channels
    application_id BIGINT, -- For bot created channels
    managed BOOLEAN DEFAULT FALSE,
    permission_overwrites JSONB DEFAULT '[]',
    rtc_region VARCHAR(100),
    video_quality_mode INTEGER DEFAULT 1,
    message_count INTEGER DEFAULT 0,
    member_count INTEGER DEFAULT 0,
    thread_metadata JSONB,
    default_auto_archive_duration INTEGER DEFAULT 4320,
    permissions BIGINT,
    flags INTEGER DEFAULT 0,
    total_message_sent INTEGER DEFAULT 0,
    available_tags JSONB,
    applied_tags JSONB,
    default_reaction_emoji JSONB,
    default_thread_rate_limit_per_user INTEGER DEFAULT 0,
    default_sort_order INTEGER,
    default_forum_layout INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_channels_guild_id ON channels(guild_id);
CREATE INDEX idx_channels_parent_id ON channels(parent_id);
CREATE INDEX idx_channels_type ON channels(type);

-- Messages table
CREATE TABLE messages (
    id BIGSERIAL PRIMARY KEY,
    channel_id BIGINT NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
    author_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    content TEXT,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    edited_timestamp TIMESTAMP WITH TIME ZONE,
    tts BOOLEAN DEFAULT FALSE,
    mention_everyone BOOLEAN DEFAULT FALSE,
    mentions JSONB DEFAULT '[]',
    mention_roles JSONB DEFAULT '[]',
    mention_channels JSONB DEFAULT '[]',
    attachments JSONB DEFAULT '[]',
    embeds JSONB DEFAULT '[]',
    reactions JSONB DEFAULT '[]',
    nonce VARCHAR(25),
    pinned BOOLEAN DEFAULT FALSE,
    webhook_id BIGINT,
    type INTEGER DEFAULT 0,
    activity JSONB,
    application JSONB,
    application_id BIGINT,
    message_reference JSONB,
    flags INTEGER DEFAULT 0,
    referenced_message_id BIGINT REFERENCES messages(id) ON DELETE SET NULL,
    interaction JSONB,
    thread_id BIGINT REFERENCES channels(id) ON DELETE SET NULL,
    components JSONB DEFAULT '[]',
    sticker_items JSONB DEFAULT '[]',
    position INTEGER,
    role_subscription_data JSONB,
    resolved JSONB,
    deleted BOOLEAN DEFAULT FALSE,
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_messages_channel_id_timestamp ON messages(channel_id, timestamp DESC);
CREATE INDEX idx_messages_author_id ON messages(author_id);
CREATE INDEX idx_messages_pinned ON messages(channel_id, pinned) WHERE pinned = TRUE;
CREATE INDEX idx_messages_reference ON messages(referenced_message_id);

-- Full-text search index for messages
CREATE INDEX idx_messages_content_fts ON messages USING gin(to_tsvector('english', content));

-- Message edits history
CREATE TABLE message_edits (
    id BIGSERIAL PRIMARY KEY,
    message_id BIGINT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    edited_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_message_edits_message_id ON message_edits(message_id);

-- Reactions table
CREATE TABLE reactions (
    id BIGSERIAL PRIMARY KEY,
    message_id BIGINT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    emoji_id BIGINT,
    emoji_name VARCHAR(100) NOT NULL,
    emoji_animated BOOLEAN DEFAULT FALSE,
    count INTEGER DEFAULT 1,
    UNIQUE(message_id, user_id, emoji_id, emoji_name)
);

CREATE INDEX idx_reactions_message_id ON reactions(message_id);
CREATE INDEX idx_reactions_user_id ON reactions(user_id);

-- Guild Invites table
CREATE TABLE invites (
    code VARCHAR(10) PRIMARY KEY,
    guild_id BIGINT NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
    channel_id BIGINT NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
    inviter_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    target_type INTEGER,
    target_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    target_application_id BIGINT,
    approximate_presence_count INTEGER,
    approximate_member_count INTEGER,
    expires_at TIMESTAMP WITH TIME ZONE,
    uses INTEGER DEFAULT 0,
    max_uses INTEGER DEFAULT 0,
    max_age INTEGER DEFAULT 86400,
    temporary BOOLEAN DEFAULT FALSE,
    unique_uses BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_invites_guild_id ON invites(guild_id);
CREATE INDEX idx_invites_inviter_id ON invites(inviter_id);

-- Voice States table
CREATE TABLE voice_states (
    id BIGSERIAL PRIMARY KEY,
    guild_id BIGINT REFERENCES guilds(id) ON DELETE CASCADE,
    channel_id BIGINT REFERENCES channels(id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    session_id VARCHAR(100) NOT NULL,
    deaf BOOLEAN DEFAULT FALSE,
    mute BOOLEAN DEFAULT FALSE,
    self_deaf BOOLEAN DEFAULT FALSE,
    self_mute BOOLEAN DEFAULT FALSE,
    self_stream BOOLEAN DEFAULT FALSE,
    self_video BOOLEAN DEFAULT FALSE,
    suppress BOOLEAN DEFAULT FALSE,
    request_to_speak_timestamp TIMESTAMP WITH TIME ZONE,
    UNIQUE(guild_id, user_id)
);

CREATE INDEX idx_voice_states_guild_id ON voice_states(guild_id);
CREATE INDEX idx_voice_states_channel_id ON voice_states(channel_id);
CREATE INDEX idx_voice_states_user_id ON voice_states(user_id);

-- Guild Bans table
CREATE TABLE guild_bans (
    id BIGSERIAL PRIMARY KEY,
    guild_id BIGINT NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reason TEXT,
    banned_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(guild_id, user_id)
);

CREATE INDEX idx_guild_bans_guild_id ON guild_bans(guild_id);

-- Audit Log table
CREATE TABLE audit_logs (
    id BIGSERIAL PRIMARY KEY,
    guild_id BIGINT NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
    action_type INTEGER NOT NULL,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    target_id BIGINT,
    changes JSONB,
    options JSONB,
    reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_guild_id ON audit_logs(guild_id);
CREATE INDEX idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at);

-- Direct Messages (DM) - separate from channels for clarity
CREATE TABLE direct_message_channels (
    id BIGSERIAL PRIMARY KEY,
    type INTEGER DEFAULT 1 CHECK (type IN (1, 3)), -- 1: DM, 3: GROUP_DM
    name VARCHAR(100),
    icon TEXT,
    owner_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    application_id BIGINT,
    last_message_id BIGINT,
    recipients JSONB DEFAULT '[]',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- DM Recipients junction table
CREATE TABLE dm_recipients (
    channel_id BIGINT NOT NULL REFERENCES direct_message_channels(id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    PRIMARY KEY (channel_id, user_id)
);

-- Friendships table
CREATE TABLE friendships (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    friend_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'blocked')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, friend_id)
);

CREATE INDEX idx_friendships_user_id ON friendships(user_id);
CREATE INDEX idx_friendships_friend_id ON friendships(friend_id);
CREATE INDEX idx_friendships_status ON friendships(status);

-- Attachments table (for detailed file tracking)
CREATE TABLE attachments (
    id BIGSERIAL PRIMARY KEY,
    message_id BIGINT REFERENCES messages(id) ON DELETE CASCADE,
    filename VARCHAR(255) NOT NULL,
    description TEXT,
    content_type VARCHAR(100),
    size BIGINT NOT NULL,
    url TEXT NOT NULL,
    proxy_url TEXT,
    height INTEGER,
    width INTEGER,
    ephemeral BOOLEAN DEFAULT FALSE,
    duration_secs FLOAT,
    waveform TEXT,
    flags INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_attachments_message_id ON attachments(message_id);

-- Read States (for tracking which messages users have read)
CREATE TABLE read_states (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    channel_id BIGINT NOT NULL,
    last_message_id BIGINT,
    last_pin_timestamp TIMESTAMP WITH TIME ZONE,
    mention_count INTEGER DEFAULT 0,
    UNIQUE(user_id, channel_id)
);

CREATE INDEX idx_read_states_user_id ON read_states(user_id);
CREATE INDEX idx_read_states_channel_id ON read_states(channel_id);

-- Guild Settings for users
CREATE TABLE user_guild_settings (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    guild_id BIGINT NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
    suppress_everyone BOOLEAN DEFAULT FALSE,
    suppress_roles BOOLEAN DEFAULT FALSE,
    mute_scheduled_events BOOLEAN DEFAULT FALSE,
    mute_config JSONB,
    mobile_push BOOLEAN DEFAULT TRUE,
    message_notifications INTEGER DEFAULT 0,
    flags INTEGER DEFAULT 0,
    notify_highlights INTEGER DEFAULT 0,
    channel_overrides JSONB DEFAULT '[]',
    UNIQUE(user_id, guild_id)
);

-- Emojis table
CREATE TABLE emojis (
    id BIGSERIAL PRIMARY KEY,
    guild_id BIGINT REFERENCES guilds(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    roles JSONB DEFAULT '[]',
    user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    require_colons BOOLEAN DEFAULT TRUE,
    managed BOOLEAN DEFAULT FALSE,
    animated BOOLEAN DEFAULT FALSE,
    available BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_emojis_guild_id ON emojis(guild_id);

-- Stickers table
CREATE TABLE stickers (
    id BIGSERIAL PRIMARY KEY,
    guild_id BIGINT REFERENCES guilds(id) ON DELETE CASCADE,
    pack_id BIGINT,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    tags VARCHAR(100),
    asset TEXT,
    type INTEGER NOT NULL,
    format_type INTEGER NOT NULL,
    available BOOLEAN DEFAULT TRUE,
    user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    sort_value INTEGER,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Webhooks table
CREATE TABLE webhooks (
    id BIGSERIAL PRIMARY KEY,
    guild_id BIGINT REFERENCES guilds(id) ON DELETE CASCADE,
    channel_id BIGINT NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
    user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    name VARCHAR(80) NOT NULL,
    avatar TEXT,
    token VARCHAR(255) NOT NULL,
    application_id BIGINT,
    type INTEGER DEFAULT 1,
    source_guild_id BIGINT REFERENCES guilds(id) ON DELETE SET NULL,
    source_channel_id BIGINT REFERENCES channels(id) ON DELETE SET NULL,
    url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Functions and Triggers

-- Update timestamp function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers for updated_at
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_guilds_updated_at BEFORE UPDATE ON guilds
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to clean up old sessions
CREATE OR REPLACE FUNCTION cleanup_expired_sessions()
RETURNS void AS $$
BEGIN
    DELETE FROM sessions WHERE expires_at < NOW();
END;
$$ LANGUAGE plpgsql;

-- Insert default data (optional system user)
INSERT INTO users (username, email, password_hash, display_name, is_verified, status)
VALUES ('system', 'system@discord.local', '$2b$12$dummyhashfor systemuser', 'System', TRUE, 'offline')
ON CONFLICT (username) DO NOTHING;