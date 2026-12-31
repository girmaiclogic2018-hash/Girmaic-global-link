import {
  User,
  PublicUserSummary,
  Post,
  Comment,
  DirectMessage,
  Conversation,
  LiveStream,
  Community,
  GovernanceProposal,
  ModerationCase,
  NotificationItem,
  SystemHealthMetrics,
  AuditLogEntry,
  FounderInquiry,
  ContactRecord,
  CallHistoryEntry,
  StudioMeeting,
} from '../../src/types.js';
import crypto from 'crypto';
import { realtimeManager } from '../realtime.js';

export interface UserSession {
  userId: string;
  createdAt: number;
  expiresAt: number;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function toPublicUserSummary(user: User): PublicUserSummary {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    bio: user.bio,
    primaryLanguage: user.primaryLanguage,
    spokenLanguages: [...user.spokenLanguages],
    location: user.privacy?.showLocation ? user.location : undefined,
    isCreator: user.isCreator,
    isVerified: user.isVerified,
    verificationBadgeType: user.verificationBadgeType,
    followerCount: user.followerCount,
    followingCount: user.followingCount,
    role: user.role,
  };
}

export function toSelfUser(user: User): User {
  return {
    ...user,
    spokenLanguages: [...user.spokenLanguages],
    privacy: { ...user.privacy },
  };
}

export class WorldLinkStore {
  public users: Map<string, User> = new Map();
  public userCredentials: Map<string, string> = new Map(); // userId -> scrypt salt:hash
  public founderClaimedHash: string | null = null;
  public sessions: Map<string, UserSession> = new Map(); // sha256(token) -> session

  public posts: Map<string, Post> = new Map();
  public postLikes: Map<string, Set<string>> = new Map(); // postId -> Set<userId>
  public postBookmarks: Map<string, Set<string>> = new Map(); // postId -> Set<userId>
  public postReposts: Map<string, Set<string>> = new Map(); // postId -> Set<userId>
  public pollVotes: Map<string, Map<string, string>> = new Map(); // postId -> Map<userId, optionId>

  public comments: Map<string, Comment[]> = new Map(); // postId -> comments
  public conversations: Map<string, Conversation> = new Map();
  public messages: Map<string, DirectMessage[]> = new Map(); // conversationId -> messages
  public liveStreams: Map<string, LiveStream> = new Map();
  public communities: Map<string, Community> = new Map();
  public communityMembers: Map<string, Set<string>> = new Map(); // communityId -> Set<userId>
  public proposals: Map<string, GovernanceProposal> = new Map();
  public proposalVotes: Map<string, Map<string, 'yes' | 'no' | 'abstain'>> = new Map();
  public moderationCases: Map<string, ModerationCase> = new Map();
  public notifications: NotificationItem[] = [];
  public readNotificationIds: Map<string, Set<string>> = new Map(); // userId -> Set<notifId>
  public googleSubs: Map<string, string> = new Map(); // Google sub -> userId
  public auditLogs: AuditLogEntry[] = [];
  public founderInquiries: FounderInquiry[] = [];
  public contacts: Map<string, ContactRecord> = new Map();
  public callHistory: CallHistoryEntry[] = [];
  public studioMeetings: Map<string, StudioMeeting> = new Map();

  public transactions: Array<{
    id: string;
    senderId: string;
    recipientId: string;
    type: string;
    grossAmount: number;
    platformFee: number;
    creatorNetAmount: number;
    currency: string;
    status: string;
    ledgerHash: string;
    createdAt: string;
    memo?: string;
  }> = [];

  public translationCache: Map<string, string> = new Map();
  public startTime: number = Date.now();
  public translationsServedCount: number = 1420;

  constructor() {
    this.seedInitialData();
  }

  public createSession(userId: string): { token: string; expiresAt: number } {
    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashSessionToken(token);
    const now = Date.now();
    const expiresAt = now + 1000 * 60 * 60 * 24 * 7; // 7 days
    this.sessions.set(tokenHash, { userId, createdAt: now, expiresAt });
    return { token, expiresAt };
  }

  public verifySessionToken(token: string): User | null {
    if (!token || typeof token !== 'string') return null;
    const tokenHash = hashSessionToken(token);
    const session = this.sessions.get(tokenHash);
    if (!session) return null;
    if (Date.now() > session.expiresAt) {
      this.sessions.delete(tokenHash);
      return null;
    }
    return this.users.get(session.userId) || null;
  }

  public revokeSessionToken(token: string): void {
    if (!token) return;
    this.sessions.delete(hashSessionToken(token));
  }

  public findUserByEmailOrUsername(identifier: string): User | undefined {
    const norm = identifier.trim().toLowerCase();
    for (const user of this.users.values()) {
      if (user.email.toLowerCase() === norm || user.username.toLowerCase() === norm) {
        return user;
      }
    }
    return undefined;
  }

  public addAuditLog(entry: Omit<AuditLogEntry, 'id' | 'createdAt'>): AuditLogEntry {
    const fullEntry: AuditLogEntry = {
      ...entry,
      id: 'audit-' + crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    };
    this.auditLogs.unshift(fullEntry);
    if (this.auditLogs.length > 200) {
      this.auditLogs = this.auditLogs.slice(0, 200);
    }
    return fullEntry;
  }

  public addFounderInquiry(
    entry: Omit<FounderInquiry, 'id' | 'status' | 'createdAt'>
  ): FounderInquiry {
    const inquiry: FounderInquiry = {
      ...entry,
      id: 'inq-' + crypto.randomUUID().slice(0, 8),
      status: 'new',
      createdAt: new Date().toISOString(),
    };
    this.founderInquiries.unshift(inquiry);
    if (this.founderInquiries.length > 200) {
      this.founderInquiries.length = 200;
    }
    return inquiry;
  }

  public propagateUserProfileUpdate(user: User): void {
    // Keep embedded author summaries consistent across posts, comments, live streams, and conversations
    for (const post of this.posts.values()) {
      if (post.authorId === user.id) {
        post.author = {
          id: user.id,
          username: user.username,
          displayName: user.displayName,
          avatarUrl: user.avatarUrl,
          isVerified: user.isVerified,
          verificationBadgeType: user.verificationBadgeType,
        };
      }
    }
    for (const commList of this.comments.values()) {
      for (const comm of commList) {
        if (comm.authorId === user.id) {
          comm.author = {
            id: user.id,
            username: user.username,
            displayName: user.displayName,
            avatarUrl: user.avatarUrl,
          };
        }
      }
    }
    for (const stream of this.liveStreams.values()) {
      if (stream.creatorId === user.id) {
        stream.creator = toSelfUser(user);
      }
    }
    for (const convo of this.conversations.values()) {
      convo.participants = convo.participants.map((p) => (p.id === user.id ? toSelfUser(user) : p));
    }
  }

  public addNotification(item: Omit<NotificationItem, 'id' | 'read' | 'createdAt'>): NotificationItem {
    const notif: NotificationItem = {
      ...item,
      id: 'notif-' + crypto.randomUUID().slice(0, 8),
      read: false,
      createdAt: new Date().toISOString(),
    };
    this.notifications.unshift(notif);
    if (this.notifications.length > 200) {
      this.notifications.length = 200;
    }
    return notif;
  }

  public getNotificationsForUser(userId: string): NotificationItem[] {
    const readSet = this.readNotificationIds.get(userId) || new Set<string>();
    return this.notifications
      .filter((n) => n.recipientId === 'all' || n.recipientId === userId)
      .slice(0, 30)
      .map((n) => ({
        ...n,
        read: readSet.has(n.id),
      }));
  }

  public decoratePostForUser(post: Post, userId?: string): Post {
    const likes = this.postLikes.get(post.id);
    const bookmarks = this.postBookmarks.get(post.id);
    const reposts = this.postReposts.get(post.id);
    const pollVotesForPost = this.pollVotes.get(post.id);
    return {
      ...post,
      hasLiked: userId ? Boolean(likes?.has(userId)) : false,
      hasBookmarked: userId ? Boolean(bookmarks?.has(userId)) : false,
      hasReposted: userId ? Boolean(reposts?.has(userId)) : false,
      pollData: post.pollData
        ? {
            ...post.pollData,
            options: post.pollData.options.map((o) => ({ ...o })),
            userVotedOptionId: userId ? pollVotesForPost?.get(userId) : undefined,
          }
        : undefined,
    };
  }

  public seedInitialData() {
    // 1. Founder & Designer Mr. Girma Haile Bunaro
    const founderUser: User = {
      id: 'founder-girma-001',
      username: 'girma.bunaro',
      displayName: 'Mr. Girma Haile Bunaro',
      email: 'girmaiclogic2018@gmail.com',
      avatarUrl: '/founder-emblem.jpg',
      bio: 'Founder & Designer of GIRMAIC WORLDLINK. Building a unified, native-language communication ecosystem designed to connect 8 billion people worldwide in 2027.',
      primaryLanguage: 'am',
      spokenLanguages: ['am', 'en', 'om', 'fr'],
      location: 'Dire Dawa, Ethiopia · Global',
      isCreator: true,
      isVerified: true,
      verificationBadgeType: 'founder',
      followerCount: 24800,
      followingCount: 142,
      role: 'founder',
      createdAt: '2026-01-01T00:00:00.000Z',
      walletBalance: 4850.0,
      currency: 'USD',
      bandwidthMode: 'standard',
      privacy: {
        profileVisibility: 'public',
        allowDirectMessages: 'everyone',
        showLocation: true,
        dataSaverDefault: false,
      },
    };
    this.users.set(founderUser.id, founderUser);

    // 2. Global Pioneer Creators
    const creatorAmina: User = {
      id: 'creator-amina-002',
      username: 'amina.nairobi',
      displayName: 'Amina Kimani',
      email: 'amina@worldlink.global',
      avatarUrl: 'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=300&auto=format&fit=crop&q=80',
      bio: 'Documenting East African storytellers, linguistic roots, and modern soundscapes in Swahili and English.',
      primaryLanguage: 'sw',
      spokenLanguages: ['sw', 'en', 'so'],
      location: 'Nairobi, Kenya',
      isCreator: true,
      isVerified: true,
      verificationBadgeType: 'creator',
      followerCount: 18500,
      followingCount: 210,
      role: 'creator',
      createdAt: '2026-02-10T00:00:00.000Z',
      walletBalance: 1240.0,
      currency: 'USD',
      bandwidthMode: 'standard',
      privacy: {
        profileVisibility: 'public',
        allowDirectMessages: 'everyone',
        showLocation: true,
        dataSaverDefault: false,
      },
    };
    this.users.set(creatorAmina.id, creatorAmina);

    const creatorLuc: User = {
      id: 'creator-luc-003',
      username: 'luc.paris',
      displayName: 'Luc Moreau',
      email: 'luc@worldlink.global',
      avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300&auto=format&fit=crop&q=80',
      bio: 'Cinema director and global sound designer exploring cross-border human stories.',
      primaryLanguage: 'fr',
      spokenLanguages: ['fr', 'en', 'es'],
      location: 'Paris, France',
      isCreator: true,
      isVerified: true,
      verificationBadgeType: 'creator',
      followerCount: 9400,
      followingCount: 310,
      role: 'creator',
      createdAt: '2026-02-15T00:00:00.000Z',
      walletBalance: 680.0,
      currency: 'USD',
      bandwidthMode: 'standard',
      privacy: {
        profileVisibility: 'public',
        allowDirectMessages: 'everyone',
        showLocation: true,
        dataSaverDefault: false,
      },
    };
    this.users.set(creatorLuc.id, creatorLuc);

    const creatorMateo: User = {
      id: 'creator-mateo-004',
      username: 'mateo.medellin',
      displayName: 'Mateo Silva',
      email: 'mateo@worldlink.global',
      avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=300&auto=format&fit=crop&q=80',
      bio: 'Latin America tech culture & multilingual community builder.',
      primaryLanguage: 'es',
      spokenLanguages: ['es', 'pt', 'en'],
      location: 'Medellín, Colombia',
      isCreator: true,
      isVerified: true,
      verificationBadgeType: 'creator',
      followerCount: 8200,
      followingCount: 195,
      role: 'creator',
      createdAt: '2026-03-01T00:00:00.000Z',
      walletBalance: 420.0,
      currency: 'USD',
      bandwidthMode: 'standard',
      privacy: {
        profileVisibility: 'public',
        allowDirectMessages: 'everyone',
        showLocation: true,
        dataSaverDefault: false,
      },
    };
    this.users.set(creatorMateo.id, creatorMateo);

    // 3. Seed Posts
    const postFounder: Post = {
      id: 'post-founder-vision-01',
      authorId: founderUser.id,
      author: {
        id: founderUser.id,
        username: founderUser.username,
        displayName: founderUser.displayName,
        avatarUrl: founderUser.avatarUrl,
        isVerified: true,
        verificationBadgeType: 'founder',
      },
      originalLanguage: 'en',
      content:
        'Welcome to GIRMAIC WORLDLINK: “One World. Every Language. Every Voice.” Today we launch a borderless sanctuary for human communication. Whether you speak Amharic, Afaan Oromo, Tigrinya, Swahili, Arabic, French, Spanish, Hindi, or Chinese, your thoughts are instantly understood with dignity. Technology must empower creators, respect bandwidth constraints, and protect human truth.',
      translations: {
        am: 'እንኳን ወደ GIRMAIC WORLDLINK በደህና መጡ፡ "አንድ ዓለም። እያንዳንዱ ቋንቋ። እያንዳንዱ ድምፅ።" ዛሬ ለሰው ልጅ ግንኙነት ወሰን የለሽ መጠለያ ጀምረናል። አማርኛ፣ አፋን ኦሮሞ፣ ትግርኛ፣ ስዋሂሊ ወይም ሌላ ቋንቋ ብትናገሩ ሀሳባችሁ በክብር ይረዳል።',
        om: 'Baga nagaan gara GIRMAIC WORLDLINK dhuftan: "Addunyaa Tokko. Afaan Hunda. Sagalee Hunda." Har\'a walqunnamtii dhala namaatiif handhuura daangaa hin qabne eegalleerra.',
        ti: 'እንቋዕ ብደሓን መጻእኩም ናብ GIRMAIC WORLDLINK: "ሓደ ዓለም። ኩሉ ቋንቋ። ኩሉ ድምጺ።"',
        sw: 'Karibu GIRMAIC WORLDLINK: "Ulimwengu Mmoja. Kila Lugha. Kila Sauti." Leo tunazindua jukwaa lisilo na mipaka kwa mawasiliano ya kibinadamu.',
        ar: 'مرحبًا بكم في جيرمايك وورلد لينك: "عالم واحد. كل لغة. كل صوت." نطلق اليوم منصة عالمية للتواصل الإنساني العابر للحدود اللغوية.',
        fr: 'Bienvenue sur GIRMAIC WORLDLINK : « Un Monde. Chaque Langue. Chaque Voix. » Aujourd’hui, nous lançons un sanctuaire sans frontières pour la communication humaine.',
        es: 'Bienvenidos a GIRMAIC WORLDLINK: "Un Mundo. Cada Idioma. Cada Voz." Hoy lanzamos un ecosistema global para la comunicación humana.',
      },
      mediaType: 'image',
      mediaUrl: 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=1080&auto=format&fit=crop&q=80',
      mediaAlt: 'Diverse group of multilingual creators collaborating happily around laptops in a sunlit workspace.',
      thumbnailUrl: 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=400&auto=format&fit=crop&q=80',
      tags: ['WorldLink', 'GlobalVoice', 'MultilingualAI', 'FounderVision'],
      likesCount: 1482,
      commentsCount: 94,
      sharesCount: 388,
      repostsCount: 165,
      bookmarksCount: 240,
      safetyScore: 100,
      isAiFlagged: false,
      moderationStatus: 'approved',
      createdAt: new Date(Date.now() - 3600000 * 4).toISOString(),
    };
    this.posts.set(postFounder.id, postFounder);

    const postVideoReel: Post = {
      id: 'post-creator-video-02',
      authorId: creatorAmina.id,
      author: {
        id: creatorAmina.id,
        username: creatorAmina.username,
        displayName: creatorAmina.displayName,
        avatarUrl: creatorAmina.avatarUrl,
        isVerified: true,
        verificationBadgeType: 'creator',
      },
      originalLanguage: 'sw',
      content:
        'Kusikiliza mapigo ya asili ya Kenya na lugha zetu tajiri. AI ya tafsiri ya GIRMAIC WORLDLINK inafanya sauti yetu ifike duniani kote bila kupoteza hisia zake za asili.',
      translations: {
        en: 'Listening to the ancestral rhythms of Kenya and our rich languages. The translation AI of GIRMAIC WORLDLINK allows our voice to reach the entire world without losing its authentic essence.',
        am: 'የኬንያ ባህላዊ ዜማዎችን እና ውብ ቋንቋዎቻችንን ማዳመጥ። የGIRMAIC WORLDLINK የትርጉም AI ድምፃችን መነሻ ይዘቱን ሳይለቅ ለመላው ዓለም እንዲደርስ ያደርጋል።',
        fr: 'Écouter les rythmes ancestraux du Kenya. L\'IA de traduction de GIRMAIC WORLDLINK permet à notre voix de toucher le monde sans perdre son essence.',
      },
      mediaType: 'video',
      mediaUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
      mediaAlt: 'Short cultural video reel showcasing vibrant East African storytelling and musical rhythms.',
      thumbnailUrl: 'https://images.unsplash.com/photo-1516026672322-bc52d61a55d5?w=600&auto=format&fit=crop&q=80',
      videoDurationSec: 42,
      tags: ['Culture', 'EastAfrica', 'Music', 'LiveStory'],
      likesCount: 940,
      commentsCount: 63,
      sharesCount: 142,
      repostsCount: 88,
      bookmarksCount: 110,
      safetyScore: 98,
      moderationStatus: 'approved',
      createdAt: new Date(Date.now() - 3600000 * 8).toISOString(),
    };
    this.posts.set(postVideoReel.id, postVideoReel);

    const postPoll: Post = {
      id: 'post-governance-poll-03',
      authorId: founderUser.id,
      author: {
        id: founderUser.id,
        username: founderUser.username,
        displayName: founderUser.displayName,
        avatarUrl: founderUser.avatarUrl,
        isVerified: true,
        verificationBadgeType: 'founder',
      },
      originalLanguage: 'en',
      content:
        'Community Governance Poll: What should be the primary priority for our next low-bandwidth optimization sprint in regional rural zones?',
      translations: {
        am: 'የማህበረሰብ አስተዳደር የድምጽ መስጫ፡ በገጠር ቀጠናዎች በሚቀጥለው ዝቅተኛ ባንድዊድዝ ማሻሻያ ቅድሚያ ሊሰጠው የሚገባው የትኛው ነው?',
      },
      mediaType: 'poll',
      pollData: {
        question: 'Priority for Low-Bandwidth Optimizations:',
        options: [
          { id: 'opt-1', text: 'Audio-first instant voice messaging compression (<15kb/s)', votes: 1240 },
          { id: 'opt-2', text: 'Adaptive vector text cache & offline feed sync', votes: 890 },
          { id: 'opt-3', text: 'Sub-second real-time translated subtitle streaming', votes: 1420 },
        ],
        totalVotes: 3550,
      },
      tags: ['Governance', 'LowBandwidth', 'Democracy', 'TechForGood'],
      likesCount: 812,
      commentsCount: 148,
      sharesCount: 95,
      repostsCount: 64,
      bookmarksCount: 90,
      safetyScore: 100,
      moderationStatus: 'approved',
      createdAt: new Date(Date.now() - 3600000 * 18).toISOString(),
    };
    this.posts.set(postPoll.id, postPoll);

    // 4. Seed Comments for Post 1
    const commentsList: Comment[] = [
      {
        id: 'comm-01',
        postId: postFounder.id,
        authorId: creatorAmina.id,
        author: {
          id: creatorAmina.id,
          username: creatorAmina.username,
          displayName: creatorAmina.displayName,
          avatarUrl: creatorAmina.avatarUrl,
        },
        content:
          'Hongera sana Mr. Girma Haile Bunaro! Sauti zetu za Kiafrika hatimaye zinasikika na kueleweka duniani kote.',
        originalLanguage: 'sw',
        translations: {
          en: 'Congratulations Mr. Girma Haile Bunaro! Our African voices are finally heard and understood worldwide.',
          am: 'እንኳን ደስ አሎት ክቡር አቶ ግርማ ኃይሌ ቡናሮ! የአፍሪካ ድምፃችን በመላው ዓለም ተሰምቷል ተረድቷልም።',
        },
        likesCount: 184,
        hasLiked: true,
        createdAt: new Date(Date.now() - 3600000 * 3).toISOString(),
      },
      {
        id: 'comm-02',
        postId: postFounder.id,
        authorId: creatorLuc.id,
        author: {
          id: creatorLuc.id,
          username: creatorLuc.username,
          displayName: creatorLuc.displayName,
          avatarUrl: creatorLuc.avatarUrl,
        },
        content:
          'Une vision formidable pour l’humanité. L’IA doit servir à briser les barrières linguistiques, et non à les uniformiser.',
        originalLanguage: 'fr',
        translations: {
          en: 'A wonderful vision for humanity. AI must serve to break linguistic barriers, not standardize them.',
          am: 'ለሰው ልጅ አስደናቂ ራዕይ። AI የቋንቋ እንቅፋቶችን ለማፍረስ እንጂ ተመሳሳይ ለማድረግ ማገልገል የለበትም።',
        },
        likesCount: 92,
        createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
      },
    ];
    this.comments.set(postFounder.id, commentsList);

    // 5. Seed Live Streams
    const liveStream1: LiveStream = {
      id: 'live-stream-01',
      creatorId: founderUser.id,
      creator: toSelfUser(founderUser),
      title: 'Global Inauguration Keynote: The Vision of Multilingual Harmony',
      description:
        'Live keynote with Mr. Girma Haile Bunaro answering questions from community members across 15 languages in real-time.',
      category: 'Keynote & Governance',
      primaryLanguage: 'en',
      viewerCount: 14200,
      isLive: true,
      isSubscriberOnly: false,
      thumbnailUrl: 'https://images.unsplash.com/photo-1511578314322-379afb476865?w=800&auto=format&fit=crop&q=80',
      startedAt: new Date(Date.now() - 1800000).toISOString(),
      liveCaptionsEnabled: true,
      totalTipsEarned: 1850.0,
    };
    this.liveStreams.set(liveStream1.id, liveStream1);

    const liveStream2: LiveStream = {
      id: 'live-stream-02',
      creatorId: creatorAmina.id,
      creator: toSelfUser(creatorAmina),
      title: 'Live Acoustic Session & Swahili Language Workshop',
      description: 'Interactive session exploring musical storytelling with live multi-lingual translated lyrics.',
      category: 'Music & Culture',
      primaryLanguage: 'sw',
      viewerCount: 3820,
      isLive: true,
      isSubscriberOnly: false,
      thumbnailUrl: 'https://images.unsplash.com/photo-1465847899084-d164df4dedc6?w=800&auto=format&fit=crop&q=80',
      startedAt: new Date(Date.now() - 2400000).toISOString(),
      liveCaptionsEnabled: true,
      totalTipsEarned: 430.0,
    };
    this.liveStreams.set(liveStream2.id, liveStream2);

    // 6. Seed Communities
    const comm1: Community = {
      id: 'comm-world-creators',
      name: 'Global Multilingual Creators',
      slug: 'global-creators',
      description:
        'Independent creators connecting across English, Amharic, French, Spanish, Swahili, Arabic, and more.',
      primaryLanguage: 'en',
      coverImageUrl: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=900&auto=format&fit=crop&q=80',
      iconUrl: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=150&auto=format&fit=crop&q=80',
      memberCount: 34100,
      isJoined: false,
      isPrivate: false,
      rules: [
        'Respect every cultural voice and heritage.',
        'Use AI translation transparently.',
        'Zero tolerance for hate speech or harassment.',
      ],
      proposalsCount: 8,
    };
    this.communities.set(comm1.id, comm1);
    this.communityMembers.set(comm1.id, new Set([founderUser.id, creatorAmina.id]));

    const comm2: Community = {
      id: 'comm-east-africa',
      name: 'East African Tech & Heritage',
      slug: 'east-africa-tech',
      description:
        'Centering innovations from Ethiopia, Kenya, Rwanda, Tanzania, Uganda, and the Horn of Africa.',
      primaryLanguage: 'am',
      coverImageUrl: 'https://images.unsplash.com/photo-1489749798305-4fea3ae63d43?w=900&auto=format&fit=crop&q=80',
      iconUrl: 'https://images.unsplash.com/photo-1489749798305-4fea3ae63d43?w=150&auto=format&fit=crop&q=80',
      memberCount: 19800,
      isJoined: false,
      isPrivate: false,
      rules: ['Community first', 'Low-bandwidth awareness', 'Foster youth digital literacy'],
      proposalsCount: 5,
    };
    this.communities.set(comm2.id, comm2);
    this.communityMembers.set(comm2.id, new Set([founderUser.id, creatorAmina.id, creatorLuc.id]));

    // 7. Seed Governance Proposals
    const prop1: GovernanceProposal = {
      id: 'gov-prop-01',
      communityId: comm1.id,
      title: 'GWL-PIP 04: Community Creator Reward Pool Allocation Formula',
      description:
        'Proposal to allocate 35% of platform transaction surplus to regional creator micro-grants in emerging low-bandwidth markets.',
      proposer: 'Mr. Girma Haile Bunaro',
      status: 'active',
      yesVotes: 4820,
      noVotes: 215,
      abstainVotes: 140,
      deadline: '2026-10-01T00:00:00.000Z',
      category: 'creator_economics',
    };
    this.proposals.set(prop1.id, prop1);

    // 8. Seed Direct Conversation & Messages
    const convoId = 'convo-founder-amina';
    const convo: Conversation = {
      id: convoId,
      type: 'direct',
      participantIds: [founderUser.id, creatorAmina.id],
      participants: [toSelfUser(founderUser), toSelfUser(creatorAmina)],
      unreadCount: 0,
      updatedAt: new Date(Date.now() - 600000).toISOString(),
    };
    this.conversations.set(convoId, convo);

    const initialMsgs: DirectMessage[] = [
      {
        id: 'msg-01',
        conversationId: convoId,
        senderId: creatorAmina.id,
        senderName: creatorAmina.displayName,
        content:
          'Habari Mr. Girma! Sauti za kipindi cha leo zimepokelewa kwa furaha sana Nairobi. Mfumo wa kutafsiri kwa wakati halisi ni wa ajabu.',
        originalLanguage: 'sw',
        translations: {
          en: 'Hello Mr. Girma! Today’s session audio was received with great joy in Nairobi. The real-time translation engine is magnificent.',
          am: 'ሰላም ክቡር አቶ ግርማ! የዛሬው ክፍለ ጊዜ በናይሮቢ በታላቅ ደስታ ተቀባይነት አግኝቷል። የቀጥታ ስርጭት የትርጉም ሞተሩ አስደናቂ ነው።',
        },
        isAiTranslated: true,
        createdAt: new Date(Date.now() - 3600000).toISOString(),
        readBy: [founderUser.id, creatorAmina.id],
      },
      {
        id: 'msg-02',
        conversationId: convoId,
        senderId: founderUser.id,
        senderName: founderUser.displayName,
        content:
          'Thank you Amina. Our mission is to ensure that language never separates two human hearts. The low-bandwidth audio pipeline will be deployed next to support our sisters and brothers in rural regions.',
        originalLanguage: 'en',
        translations: {
          sw: 'Asante sana Amina. Dhamira yetu ni kuhakikisha kuwa lugha haitenganishi mioyo miwili ya kibinadamu. Mtandao wa sauti wa data ya chini utatolewa ili kusaidia ndugu zetu vijijini.',
          am: 'አመሰግናለሁ አሚና። ተልእኳችን ቋንቋ ሁለት የሰው ልብ እንዳይለያይ ማረጋገጥ ነው። ዝቅተኛ የባንድዊድዝ ድምጽ አገልግሎታችን በገጠር ላሉ ወገኖቻችን ይደርሳል።',
        },
        isAiTranslated: true,
        createdAt: new Date(Date.now() - 600000).toISOString(),
        readBy: [founderUser.id, creatorAmina.id],
      },
    ];
    this.messages.set(convoId, initialMsgs);
    convo.lastMessage = initialMsgs[1];

    // 9. Seed Financial Ledger Transactions
    this.transactions.push({
      id: 'tx-001',
      senderId: creatorLuc.id,
      recipientId: creatorAmina.id,
      type: 'tip',
      grossAmount: 25.0,
      platformFee: 2.5,
      creatorNetAmount: 22.5,
      currency: 'USD',
      status: 'completed',
      ledgerHash: crypto.createHash('sha256').update('tx-001-girmaic-vault-block-1').digest('hex'),
      createdAt: new Date(Date.now() - 7200000).toISOString(),
      memo: 'Tip for Kenyan cultural soundscape live stream',
    });
    this.transactions.push({
      id: 'tx-002',
      senderId: creatorMateo.id,
      recipientId: founderUser.id,
      type: 'subscription',
      grossAmount: 9.99,
      platformFee: 0.99,
      creatorNetAmount: 9.0,
      currency: 'USD',
      status: 'completed',
      ledgerHash: crypto.createHash('sha256').update('tx-002-girmaic-vault-block-2').digest('hex'),
      createdAt: new Date(Date.now() - 14400000).toISOString(),
      memo: 'Supporter subscription to WorldLink Foundation',
    });

    // 10. Seed Moderation Case
    const modCase: ModerationCase = {
      id: 'mod-case-01',
      targetType: 'comment',
      targetId: 'comm-flagged-temp',
      reportedBy: creatorLuc.id,
      reason: 'Potential coordinated spam link detected',
      reasonCode: 'SPAM_LINK_AUTOMATED',
      riskScore: 78,
      status: 'action_taken',
      actionTaken: 'Auto-hidden by Guardian AI; link quarantine applied.',
      guardianAiAnalysis:
        'Guardian AI detected unverified third-party redirect pattern matching known automated affiliate bot network. Quarantined safely.',
      createdAt: new Date(Date.now() - 86400000).toISOString(),
    };
    this.moderationCases.set(modCase.id, modCase);

    // 11. Seed Initial Notifications
    this.notifications = [
      {
        id: 'notif-seed-1',
        recipientId: 'all',
        type: 'proposal',
        title: 'New Community Governance Proposal',
        message: 'GWL-PIP 04: Creator Reward Pool Allocation Formula is open for global voting.',
        actorName: 'GIRMAIC Governance',
        targetTab: 'communities',
        targetId: prop1.id,
        read: false,
        createdAt: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
      },
      {
        id: 'notif-seed-2',
        recipientId: 'all',
        type: 'mention',
        title: 'Amina Kimani shared a cultural reel',
        message: 'New Swahili storytelling reel with live multi-language subtitles is trending.',
        actorName: creatorAmina.displayName,
        actorAvatarUrl: creatorAmina.avatarUrl,
        targetTab: 'reels',
        targetId: postVideoReel.id,
        read: false,
        createdAt: new Date(Date.now() - 1000 * 60 * 55).toISOString(),
      },
      {
        id: 'notif-seed-3',
        recipientId: founderUser.id,
        type: 'like',
        title: 'High engagement on your keynote post',
        message: 'Over 1,400 members reacted to the GIRMAIC WORLDLINK launch message.',
        actorName: creatorLuc.displayName,
        actorAvatarUrl: creatorLuc.avatarUrl,
        targetTab: 'feed',
        targetId: postFounder.id,
        read: false,
        createdAt: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
      },
      {
        id: 'notif-seed-4',
        recipientId: founderUser.id,
        type: 'tip',
        title: 'Supporter subscription received',
        message: 'Mateo Silva subscribed to the WorldLink Foundation ($9.00 net recorded on ledger).',
        actorName: creatorMateo.displayName,
        actorAvatarUrl: creatorMateo.avatarUrl,
        targetTab: 'creator',
        read: false,
        createdAt: new Date(Date.now() - 1000 * 60 * 240).toISOString(),
      },
    ];

    this.auditLogs = [
      {
        id: 'audit-seed-1',
        actorId: founderUser.id,
        actorName: founderUser.displayName,
        action: 'SYSTEM_BOOT',
        target: 'GIRMAIC WORLDLINK',
        details: 'Global multilingual nodes, Guardian AI safety checks, and double-entry ledger initialized.',
        createdAt: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
      },
      {
        id: 'audit-seed-2',
        actorId: 'guardian-ai',
        actorName: 'Guardian AI',
        action: 'AUTO_MODERATION',
        target: 'comm-flagged-temp',
        details: 'Quarantined automated spam link under platform safety policy.',
        createdAt: new Date(Date.now() - 1000 * 60 * 90).toISOString(),
      },
    ];

    // Seed global Studio Calls & Studio Meetings
    const seedMeetings: StudioMeeting[] = [
      {
        id: 'studio-addis-global-01',
        code: 'GWL-2027',
        title: 'Dire Dawa & Global Founders Studio',
        description: 'Open multilingual studio session uniting innovators, creators, and educators across Amharic, Afaan Oromo, English, Swahili, and Arabic.',
        hostId: founderUser.id,
        hostName: founderUser.displayName,
        hostAvatarUrl: founderUser.avatarUrl,
        meetingType: 'studio_call',
        primaryLanguage: 'am',
        participantsCount: 18,
        isLive: true,
        createdAt: new Date(Date.now() - 1000 * 60 * 25).toISOString(),
      },
      {
        id: 'studio-east-africa-02',
        code: 'EAL-8840',
        title: 'East Africa Creators Group Call',
        description: 'Live collaborative call on HD mobile storytelling, low-bandwidth audio clarity, and cross-border creator rewards.',
        hostId: creatorAmina.id,
        hostName: creatorAmina.displayName,
        hostAvatarUrl: creatorAmina.avatarUrl,
        meetingType: 'group_call',
        primaryLanguage: 'sw',
        participantsCount: 9,
        isLive: true,
        createdAt: new Date(Date.now() - 1000 * 60 * 48).toISOString(),
      },
      {
        id: 'studio-world-townhall-03',
        code: 'ONE-WORLD',
        title: 'WorldLink Community Town Hall',
        description: 'Public global forum respecting international standards, privacy rights, and open multilingual civic governance.',
        hostId: creatorLuc.id,
        hostName: creatorLuc.displayName,
        hostAvatarUrl: creatorLuc.avatarUrl,
        meetingType: 'town_hall',
        primaryLanguage: 'en',
        participantsCount: 34,
        isLive: true,
        createdAt: new Date(Date.now() - 1000 * 60 * 75).toISOString(),
      },
    ];
    for (const m of seedMeetings) {
      this.studioMeetings.set(m.id, m);
    }
  }

  public getSystemMetrics(): SystemHealthMetrics {
    return {
      serverStatus: 'healthy',
      uptimeSeconds: Math.floor((Date.now() - this.startTime) / 1000),
      activeWebSocketConnections: realtimeManager.getActiveConnectionsCount(),
      geminiApiLatencyMs: 240,
      avgNetworkBandwidthKbps: 480,
      moderationQueueLength: Array.from(this.moderationCases.values()).filter((c) => c.status === 'pending').length,
      totalUsersCount: this.users.size + 1420,
      totalPostsCount: this.posts.size + 3890,
      totalTranslationsServed: this.translationsServedCount,
      liveStreamsActive: Array.from(this.liveStreams.values()).filter((l) => l.isLive).length,
      totalPlatformRevenueUSD: this.transactions.reduce((acc, tx) => acc + tx.platformFee, 2840.5),
    };
  }
}

export const db = new WorldLinkStore();
