-- GIRMAIC WORLDLINK - Production Normalized Relational Schema
-- Architected for PostgreSQL 14+ with strict foreign keys, indexing, and auditability

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Languages Dimension
CREATE TABLE IF NOT EXISTS languages (
  code VARCHAR(10) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  native_name VARCHAR(100) NOT NULL,
  flag VARCHAR(10) NOT NULL,
  script_direction VARCHAR(5) DEFAULT 'ltr',
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Users Table
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username VARCHAR(50) UNIQUE NOT NULL,
  display_name VARCHAR(100) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  avatar_url TEXT,
  bio TEXT,
  primary_language VARCHAR(10) REFERENCES languages(code),
  location VARCHAR(150),
  role VARCHAR(30) DEFAULT 'user' CHECK (role IN ('founder', 'admin', 'moderator', 'creator', 'user')),
  is_creator BOOLEAN DEFAULT FALSE,
  is_verified BOOLEAN DEFAULT FALSE,
  verification_badge_type VARCHAR(30),
  bandwidth_mode VARCHAR(20) DEFAULT 'standard',
  wallet_balance NUMERIC(12, 2) DEFAULT 0.00,
  currency VARCHAR(10) DEFAULT 'USD',
  mfa_enabled BOOLEAN DEFAULT FALSE,
  mfa_secret VARCHAR(100),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- User Spoken Languages
CREATE TABLE IF NOT EXISTS user_languages (
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  language_code VARCHAR(10) REFERENCES languages(code) ON DELETE CASCADE,
  proficiency VARCHAR(20) DEFAULT 'fluent',
  PRIMARY KEY (user_id, language_code)
);

-- Profiles & Privacy Settings
CREATE TABLE IF NOT EXISTS profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  profile_visibility VARCHAR(20) DEFAULT 'public',
  allow_direct_messages VARCHAR(20) DEFAULT 'everyone',
  show_location BOOLEAN DEFAULT FALSE,
  data_saver_default BOOLEAN DEFAULT FALSE,
  two_factor_auth BOOLEAN DEFAULT FALSE,
  auto_translate_feed BOOLEAN DEFAULT TRUE,
  preferred_audio_voice VARCHAR(50) DEFAULT 'Kore',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Sessions & Devices
CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  token_hash VARCHAR(255) NOT NULL,
  ip_address INET,
  user_agent TEXT,
  device_type VARCHAR(50),
  device_id VARCHAR(100),
  is_active BOOLEAN DEFAULT TRUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Follows
CREATE TABLE IF NOT EXISTS follows (
  follower_id UUID REFERENCES users(id) ON DELETE CASCADE,
  following_id UUID REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (follower_id, following_id)
);

-- Posts
CREATE TABLE IF NOT EXISTS posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id UUID REFERENCES users(id) ON DELETE CASCADE,
  original_language VARCHAR(10) REFERENCES languages(code),
  content TEXT NOT NULL,
  media_type VARCHAR(20) DEFAULT 'none' CHECK (media_type IN ('none', 'image', 'video', 'audio', 'poll')),
  media_url TEXT,
  thumbnail_url TEXT,
  video_duration_sec INT,
  audio_duration_sec INT,
  poll_question TEXT,
  poll_options JSONB,
  tags TEXT[],
  safety_score INT DEFAULT 100,
  moderation_status VARCHAR(30) DEFAULT 'approved' CHECK (moderation_status IN ('approved', 'review_pending', 'flagged', 'removed')),
  moderation_reason TEXT,
  likes_count INT DEFAULT 0,
  comments_count INT DEFAULT 0,
  shares_count INT DEFAULT 0,
  reposts_count INT DEFAULT 0,
  bookmarks_count INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Translations Cache
CREATE TABLE IF NOT EXISTS translations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content_type VARCHAR(30) NOT NULL, -- 'post', 'comment', 'message', 'caption'
  content_id UUID NOT NULL,
  source_language VARCHAR(10) NOT NULL,
  target_language VARCHAR(10) NOT NULL,
  translated_text TEXT NOT NULL,
  model_used VARCHAR(50) DEFAULT 'gemini-3.8-flash',
  confidence_score NUMERIC(4,3) DEFAULT 0.98,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (content_type, content_id, target_language)
);

-- Comments
CREATE TABLE IF NOT EXISTS comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID REFERENCES posts(id) ON DELETE CASCADE,
  author_id UUID REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  original_language VARCHAR(10) REFERENCES languages(code),
  likes_count INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Reactions (Likes, Claps, Empathy, Inspires)
CREATE TABLE IF NOT EXISTS reactions (
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  target_type VARCHAR(20) NOT NULL, -- 'post', 'comment'
  target_id UUID NOT NULL,
  reaction_type VARCHAR(20) DEFAULT 'like',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (user_id, target_type, target_id)
);

-- Bookmarks
CREATE TABLE IF NOT EXISTS bookmarks (
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  post_id UUID REFERENCES posts(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (user_id, post_id)
);

-- Direct Conversations
CREATE TABLE IF NOT EXISTS conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type VARCHAR(20) DEFAULT 'direct' CHECK (type IN ('direct', 'group')),
  title VARCHAR(150),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Conversation Participants
CREATE TABLE IF NOT EXISTS conversation_participants (
  conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  role VARCHAR(20) DEFAULT 'member',
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (conversation_id, user_id)
);

-- Direct Messages
CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id UUID REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  original_language VARCHAR(10) REFERENCES languages(code),
  media_type VARCHAR(20) DEFAULT 'text',
  media_url TEXT,
  voice_duration_sec INT,
  is_ai_translated BOOLEAN DEFAULT FALSE,
  is_disappearing BOOLEAN DEFAULT FALSE,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Audio/Video Calls
CREATE TABLE IF NOT EXISTS calls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  initiator_id UUID REFERENCES users(id) ON DELETE CASCADE,
  call_type VARCHAR(20) DEFAULT 'video' CHECK (call_type IN ('audio', 'video', 'group_video')),
  status VARCHAR(20) DEFAULT 'completed',
  duration_sec INT DEFAULT 0,
  network_quality_score INT DEFAULT 95,
  live_captions_used BOOLEAN DEFAULT TRUE,
  live_translation_used BOOLEAN DEFAULT TRUE,
  started_at TIMESTAMPTZ DEFAULT NOW(),
  ended_at TIMESTAMPTZ
);

-- Live Streams
CREATE TABLE IF NOT EXISTS live_streams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id UUID REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  category VARCHAR(50),
  primary_language VARCHAR(10) REFERENCES languages(code),
  is_live BOOLEAN DEFAULT FALSE,
  is_subscriber_only BOOLEAN DEFAULT FALSE,
  thumbnail_url TEXT,
  viewer_count INT DEFAULT 0,
  total_tips_earned NUMERIC(12,2) DEFAULT 0.00,
  started_at TIMESTAMPTZ DEFAULT NOW(),
  ended_at TIMESTAMPTZ
);

-- Communities
CREATE TABLE IF NOT EXISTS communities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(150) NOT NULL,
  slug VARCHAR(150) UNIQUE NOT NULL,
  description TEXT,
  primary_language VARCHAR(10) REFERENCES languages(code),
  cover_image_url TEXT,
  icon_url TEXT,
  is_private BOOLEAN DEFAULT FALSE,
  rules TEXT[],
  member_count INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Governance Proposals
CREATE TABLE IF NOT EXISTS governance_proposals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id UUID REFERENCES communities(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  proposer_id UUID REFERENCES users(id) ON DELETE CASCADE,
  status VARCHAR(30) DEFAULT 'active' CHECK (status IN ('active', 'passed', 'rejected', 'under_review')),
  yes_votes INT DEFAULT 0,
  no_votes INT DEFAULT 0,
  abstain_votes INT DEFAULT 0,
  deadline TIMESTAMPTZ NOT NULL,
  category VARCHAR(50) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Creator Accounts & Monetization Wallets
CREATE TABLE IF NOT EXISTS creator_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  monthly_subscription_price NUMERIC(10,2) DEFAULT 4.99,
  currency VARCHAR(10) DEFAULT 'USD',
  subscriber_count INT DEFAULT 0,
  gross_earnings NUMERIC(14,2) DEFAULT 0.00,
  platform_fee_percentage NUMERIC(5,2) DEFAULT 10.00,
  payout_method VARCHAR(50) DEFAULT 'direct_bank_transfer',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Immutable Financial Ledger Transactions
CREATE TABLE IF NOT EXISTS transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id UUID REFERENCES users(id) ON DELETE SET NULL,
  recipient_id UUID REFERENCES users(id) ON DELETE SET NULL,
  type VARCHAR(30) NOT NULL CHECK (type IN ('subscription', 'tip', 'digital_product', 'live_ticket', 'payout', 'platform_fee')),
  gross_amount NUMERIC(12,2) NOT NULL,
  platform_fee NUMERIC(12,2) NOT NULL,
  creator_net_amount NUMERIC(12,2) NOT NULL,
  currency VARCHAR(10) DEFAULT 'USD',
  status VARCHAR(20) DEFAULT 'completed' CHECK (status IN ('pending', 'completed', 'reversed', 'failed')),
  ledger_hash VARCHAR(64) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Moderation Cases & Safety
CREATE TABLE IF NOT EXISTS moderation_cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type VARCHAR(30) NOT NULL,
  target_id UUID NOT NULL,
  reported_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reason VARCHAR(100) NOT NULL,
  reason_code VARCHAR(50) NOT NULL,
  risk_score INT DEFAULT 0,
  status VARCHAR(30) DEFAULT 'pending' CHECK (status IN ('pending', 'action_taken', 'dismissed', 'appealed')),
  action_taken TEXT,
  guardian_ai_analysis TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

-- Indexes for Speed & Scalability
CREATE INDEX IF NOT EXISTS idx_posts_author ON posts(author_id);
CREATE INDEX IF NOT EXISTS idx_posts_created ON posts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_translations_lookup ON translations(content_type, content_id, target_language);
CREATE INDEX IF NOT EXISTS idx_messages_convo ON messages(conversation_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_transactions_created ON transactions(created_at DESC);
