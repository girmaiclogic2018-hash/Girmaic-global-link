export type NetworkQuality = 'ultra-low' | 'low' | 'standard' | 'high';

export interface SupportedLanguage {
  code: string;
  name: string;
  nativeName: string;
  flag: string;
  scriptDirection?: 'ltr' | 'rtl';
}

export const INITIAL_LANGUAGES: SupportedLanguage[] = [
  { code: 'en', name: 'English', nativeName: 'English', flag: '🌐' },
  { code: 'am', name: 'Amharic', nativeName: 'አማርኛ', flag: '🇪🇹' },
  { code: 'om', name: 'Afaan Oromo', nativeName: 'Afaan Oromoo', flag: '🇪🇹' },
  { code: 'ti', name: 'Tigrinya', nativeName: 'ትግርኛ', flag: '🇪🇷' },
  { code: 'so', name: 'Somali', nativeName: 'Soomaali', flag: '🇸🇴' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', flag: '🇸🇦', scriptDirection: 'rtl' },
  { code: 'fr', name: 'French', nativeName: 'Français', flag: '🇫🇷' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', flag: '🇪🇸' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', flag: '🇧🇷' },
  { code: 'sw', name: 'Swahili', nativeName: 'Kiswahili', flag: '🇰🇪' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', flag: '🇮🇳' },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', flag: '🇵🇰', scriptDirection: 'rtl' },
  { code: 'zh', name: 'Chinese', nativeName: '中文 (简体)', flag: '🇨🇳' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語', flag: '🇯🇵' },
  { code: 'ko', name: 'Korean', nativeName: '한국어', flag: '🇰🇷' },
];

export interface User {
  id: string;
  username: string;
  displayName: string;
  email: string;
  avatarUrl: string;
  bio: string;
  primaryLanguage: string;
  spokenLanguages: string[];
  location?: string;
  isCreator: boolean;
  isVerified: boolean;
  verificationBadgeType?: 'founder' | 'human' | 'creator' | 'organization';
  followerCount: number;
  followingCount: number;
  role: 'founder' | 'admin' | 'moderator' | 'creator' | 'user';
  createdAt: string;
  walletBalance: number;
  currency: string;
  bandwidthMode: NetworkQuality;
  privacy: {
    profileVisibility: 'public' | 'followers' | 'private';
    allowDirectMessages: 'everyone' | 'followers' | 'none';
    showLocation: boolean;
    dataSaverDefault: boolean;
  };
}

export interface Post {
  id: string;
  authorId: string;
  author: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string;
    isVerified: boolean;
    verificationBadgeType?: string;
  };
  originalLanguage: string;
  content: string;
  translations?: Record<string, string>; // langCode -> translatedText
  mediaType: 'none' | 'image' | 'video' | 'audio' | 'poll';
  mediaUrl?: string;
  thumbnailUrl?: string;
  videoDurationSec?: number;
  audioDurationSec?: number;
  pollData?: {
    question: string;
    options: { id: string; text: string; votes: number }[];
    totalVotes: number;
    userVotedOptionId?: string;
  };
  tags: string[];
  likesCount: number;
  hasLiked?: boolean;
  commentsCount: number;
  sharesCount: number;
  repostsCount: number;
  bookmarksCount: number;
  hasBookmarked?: boolean;
  safetyScore?: number; // 0-100 (100 is cleanest)
  isAiFlagged?: boolean;
  moderationStatus: 'approved' | 'review_pending' | 'flagged';
  isOfflineDraft?: boolean;
  syncStatus?: 'synced' | 'pending' | 'syncing';
  createdAt: string;
}

export interface Comment {
  id: string;
  postId: string;
  authorId: string;
  author: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string;
  };
  content: string;
  originalLanguage: string;
  translations?: Record<string, string>;
  likesCount: number;
  hasLiked?: boolean;
  createdAt: string;
}

export interface DirectMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  content: string;
  originalLanguage: string;
  translations?: Record<string, string>;
  mediaType?: 'text' | 'image' | 'voice' | 'file';
  mediaUrl?: string;
  voiceDurationSec?: number;
  isAiTranslated?: boolean;
  isDisappearing?: boolean;
  expiresAt?: string;
  createdAt: string;
  readBy: string[];
}

export interface Conversation {
  id: string;
  type: 'direct' | 'group';
  name?: string;
  participantIds: string[];
  participants: User[];
  lastMessage?: DirectMessage;
  unreadCount: number;
  updatedAt: string;
}

export interface LiveStream {
  id: string;
  creatorId: string;
  creator: User;
  title: string;
  description: string;
  category: string;
  primaryLanguage: string;
  viewerCount: number;
  isLive: boolean;
  isSubscriberOnly: boolean;
  thumbnailUrl: string;
  streamUrl?: string;
  startedAt: string;
  liveCaptionsEnabled: boolean;
  totalTipsEarned: number;
}

export interface Community {
  id: string;
  name: string;
  slug: string;
  description: string;
  primaryLanguage: string;
  coverImageUrl: string;
  iconUrl: string;
  memberCount: number;
  isJoined?: boolean;
  isPrivate: boolean;
  rules: string[];
  proposalsCount: number;
}

export interface GovernanceProposal {
  id: string;
  communityId?: string;
  title: string;
  description: string;
  proposer: string;
  status: 'active' | 'passed' | 'rejected' | 'under_review';
  yesVotes: number;
  noVotes: number;
  abstainVotes: number;
  userVote?: 'yes' | 'no' | 'abstain';
  deadline: string;
  category: 'platform_policy' | 'language_support' | 'creator_economics' | 'safety_standards';
}

export interface CreatorStats {
  totalFollowers: number;
  monthlyRevenue: number;
  grossRevenueToDate: number;
  subscriberCount: number;
  tipsReceivedCount: number;
  impressionsCount: number;
  topAudienceLanguages: { lang: string; percentage: number }[];
  payoutHistory: {
    id: string;
    amount: number;
    currency: string;
    status: 'completed' | 'processing';
    date: string;
    method: string;
  }[];
}

export interface ModerationCase {
  id: string;
  targetType: 'post' | 'comment' | 'user' | 'message';
  targetId: string;
  reportedBy: string;
  reason: string;
  reasonCode: string;
  riskScore: number;
  status: 'pending' | 'action_taken' | 'dismissed' | 'appealed';
  actionTaken?: string;
  guardianAiAnalysis?: string;
  createdAt: string;
}

export interface SystemHealthMetrics {
  serverStatus: 'healthy' | 'degraded' | 'critical';
  uptimeSeconds: number;
  activeWebSocketConnections: number;
  geminiApiLatencyMs: number;
  avgNetworkBandwidthKbps: number;
  moderationQueueLength: number;
  totalUsersCount: number;
  totalPostsCount: number;
  totalTranslationsServed: number;
  liveStreamsActive: number;
  totalPlatformRevenueUSD: number;
}
