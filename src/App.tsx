import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Header } from './components/Header';
import { Navigation, TabType } from './components/Navigation';
import { FeedView } from './components/FeedView';
import { VideoReelsView } from './components/VideoReelsView';
import { MessagesView } from './components/MessagesView';
import { CallModal, CallMode } from './components/CallModal';
import { LiveStreamView } from './components/LiveStreamView';
import { CommunitiesView } from './components/CommunitiesView';
import { CreatorStudioView } from './components/CreatorStudioView';
import { FounderDashboardView } from './components/FounderDashboardView';
import { WorldTranslateModal } from './components/WorldTranslateModal';
import { CreatePostModal } from './components/CreatePostModal';
import { PrivacyCenterModal } from './components/PrivacyCenterModal';
import { AuthModal, AuthModalTab } from './components/AuthModal';
import { EditProfileModal } from './components/EditProfileModal';
import { AccessibilityModal } from './components/AccessibilityModal';
import { PWAInstallBanner } from './components/PWAInstallBanner';
import { WorldLinkAssistant } from './components/WorldLinkAssistant';
import { AboutFounderView } from './components/AboutFounderView';
import { Wifi, WifiOff, RefreshCw, CheckCircle2, Mail } from 'lucide-react';
import {
  onDraftsSynced,
  triggerManualSync,
  updateServiceWorkerBandwidthMode,
  requestBackgroundSync,
} from './registerServiceWorker';
import {
  getAllDraftsFromIndexedDB,
  saveDraftToIndexedDB,
  setSyncAuthTokenGetter,
  PostDraft,
} from './utils/offlineStorage';

import {
  User,
  Post,
  Comment,
  Conversation,
  DirectMessage,
  LiveStream,
  Community,
  GovernanceProposal,
  NetworkQuality,
  SystemHealthMetrics,
  NotificationItem,
  AccessibilitySettings,
} from './types';

const ACCESSIBILITY_STORAGE_KEY = 'worldlink_accessibility_prefs_v1';

const DEFAULT_ACCESSIBILITY: AccessibilitySettings = {
  highContrast: false,
  descriptiveMediaText: false,
  largeText: false,
  reducedMotion: false,
};

function loadSavedAccessibility(): AccessibilitySettings {
  try {
    const raw = localStorage.getItem(ACCESSIBILITY_STORAGE_KEY);
    if (!raw) return DEFAULT_ACCESSIBILITY;
    const parsed = JSON.parse(raw);
    return {
      highContrast: Boolean(parsed.highContrast),
      descriptiveMediaText: Boolean(parsed.descriptiveMediaText),
      largeText: Boolean(parsed.largeText),
      reducedMotion: Boolean(parsed.reducedMotion),
    };
  } catch {
    return DEFAULT_ACCESSIBILITY;
  }
}

export default function App() {
  // Authentication (session token kept strictly in JS memory, never localStorage/sessionStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const authTokenRef = useRef<string | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  // Global UI Preferences
  const [selectedLanguage, setSelectedLanguage] = useState<string>('en');
  const [bandwidthMode, setBandwidthMode] = useState<NetworkQuality>('standard');
  const [accessibility, setAccessibility] = useState<AccessibilitySettings>(loadSavedAccessibility);
  const [activeTab, setActiveTab] = useState<TabType>(() => {
    if (typeof window === 'undefined') return 'feed';
    const param = new URLSearchParams(window.location.search).get('tab');
    const valid: TabType[] = ['feed', 'reels', 'messages', 'live', 'communities', 'creator', 'about', 'founder'];
    return param && valid.includes(param as TabType) ? (param as TabType) : 'feed';
  });
  const [searchFilterQuery, setSearchFilterQuery] = useState<string>('');

  // Domain Data States
  const [posts, setPosts] = useState<Post[]>([]);
  const [commentsByPost, setCommentsByPost] = useState<Record<string, Comment[]>>({});
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [liveStreams, setLiveStreams] = useState<LiveStream[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [proposals, setProposals] = useState<GovernanceProposal[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState<number>(0);
  const [metrics, setMetrics] = useState<SystemHealthMetrics>({
    serverStatus: 'healthy',
    uptimeSeconds: 0,
    activeWebSocketConnections: 0,
    geminiApiLatencyMs: 0,
    avgNetworkBandwidthKbps: 480,
    moderationQueueLength: 0,
    totalUsersCount: 0,
    totalPostsCount: 0,
    totalTranslationsServed: 0,
    liveStreamsActive: 0,
    totalPlatformRevenueUSD: 0,
  });

  // Modals & Realtime Call States
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<AuthModalTab>('login');
  const [showEditProfileModal, setShowEditProfileModal] = useState(false);
  const [showAccessibilityModal, setShowAccessibilityModal] = useState(false);
  const [showTranslateModal, setShowTranslateModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showAssistant, setShowAssistant] = useState(false);
  const [activeCall, setActiveCall] = useState<{
    participant: User;
    isVideo: boolean;
    callMode?: CallMode;
    meetingTitle?: string;
    roomCode?: string;
  } | null>(null);

  // Offline & Sync / Feedback Banner
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [pendingDraftsCount, setPendingDraftsCount] = useState(0);
  const [isSyncingDrafts, setIsSyncingDrafts] = useState(false);
  const [bannerMessage, setBannerMessage] = useState<{
    text: string;
    type: 'info' | 'success' | 'warning';
  } | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showBanner = useCallback((text: string, type: 'info' | 'success' | 'warning' = 'info', durationMs = 5000) => {
    setBannerMessage({ text, type });
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = setTimeout(() => setBannerMessage(null), durationMs);
  }, []);

  // Keep authTokenRef synchronized with state & register token getter for offline draft sync
  useEffect(() => {
    authTokenRef.current = authToken;
  }, [authToken]);

  useEffect(() => {
    setSyncAuthTokenGetter(() => authTokenRef.current);
    return () => {
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    };
  }, []);

  // Persist accessibility preferences (non-sensitive UI preferences only)
  const handleAccessibilityChange = (next: AccessibilitySettings) => {
    setAccessibility(next);
    try {
      localStorage.setItem(ACCESSIBILITY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  };

  // Authenticated fetch helper
  const authFetch = useCallback((url: string, options: RequestInit = {}) => {
    const token = authTokenRef.current;
    const headers: Record<string, string> = {
      ...((options.headers as Record<string, string>) || {}),
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    return fetch(url, { ...options, headers });
  }, []);

  const openAuthPrompt = useCallback((tab: AuthModalTab = 'login', message?: string) => {
    setAuthModalTab(tab);
    setShowAuthModal(true);
    if (message) showBanner(message, 'warning', 4500);
  }, [showBanner]);

  // API Loaders
  const loadFeed = useCallback(async () => {
    try {
      const res = await authFetch('/api/feed');
      const data = await res.json();
      if (data.posts) setPosts(data.posts);
    } catch (e) {
      console.error(e);
    }
  }, [authFetch]);

  const loadConversations = useCallback(async () => {
    if (!authTokenRef.current) {
      setConversations([]);
      setActiveConversationId(null);
      setMessages([]);
      return;
    }
    try {
      const res = await authFetch('/api/conversations');
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.conversations)) {
        setConversations(data.conversations);
        setActiveConversationId((prev) =>
          prev && data.conversations.some((c: Conversation) => c.id === prev)
            ? prev
            : data.conversations[0]?.id || null
        );
      }
    } catch (e) {
      console.error(e);
    }
  }, [authFetch]);

  const loadLiveStreams = useCallback(async () => {
    try {
      const res = await fetch('/api/live');
      const data = await res.json();
      if (data.liveStreams) setLiveStreams(data.liveStreams);
    } catch (e) {
      console.error(e);
    }
  }, []);

  const loadCommunities = useCallback(async () => {
    try {
      const res = await authFetch('/api/communities');
      const data = await res.json();
      if (data.communities) setCommunities(data.communities);
    } catch (e) {
      console.error(e);
    }
  }, [authFetch]);

  const loadProposals = useCallback(async () => {
    try {
      const res = await authFetch('/api/governance/proposals');
      const data = await res.json();
      if (data.proposals) setProposals(data.proposals);
    } catch (e) {
      console.error(e);
    }
  }, [authFetch]);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await authFetch('/api/notifications');
      const data = await res.json();
      if (Array.isArray(data.notifications)) {
        setNotifications(data.notifications);
        setUnreadNotificationsCount(Number(data.unreadCount) || 0);
      }
    } catch (e) {
      console.error(e);
    }
  }, [authFetch]);

  const loadMetrics = useCallback(async () => {
    try {
      const res = await fetch('/api/health');
      const data = await res.json();
      if (data.metrics) setMetrics(data.metrics);
    } catch (e) {
      console.error(e);
    }
  }, []);

  const handleManualSync = useCallback(async () => {
    setIsSyncingDrafts(true);
    try {
      const result = await triggerManualSync();
      if (result.syncedCount > 0) {
        showBanner(
          `Synchronized ${result.syncedCount} offline draft${result.syncedCount > 1 ? 's' : ''} to GIRMAIC WORLDLINK.`,
          'success'
        );
        if (result.syncedPosts && result.syncedPosts.length > 0) {
          setPosts((prev) => {
            const newIds = new Set(result.syncedPosts.map((p: any) => p.id));
            const filtered = prev.filter((p) => !newIds.has(p.id) && !p.isOfflineDraft);
            return [...result.syncedPosts, ...filtered];
          });
        } else {
          loadFeed();
        }
      }
      const remaining = await getAllDraftsFromIndexedDB();
      setPendingDraftsCount(remaining.length);
    } catch (err) {
      console.warn('Manual sync error:', err);
    } finally {
      setIsSyncingDrafts(false);
    }
  }, [loadFeed, showBanner]);

  // Initial Public Data & Offline Sync Listeners
  useEffect(() => {
    loadFeed();
    loadLiveStreams();
    loadCommunities();
    loadProposals();
    loadNotifications();
    loadMetrics();
    updateServiceWorkerBandwidthMode(bandwidthMode);

    getAllDraftsFromIndexedDB()
      .then((drafts) => setPendingDraftsCount(drafts.length))
      .catch(() => {});

    const unsubscribeSync = onDraftsSynced((data) => {
      if (data.syncedCount > 0) {
        showBanner(
          `Connectivity restored: ${data.syncedCount} offline draft${data.syncedCount > 1 ? 's' : ''} synchronized.`,
          'success',
          6000
        );
        if (data.syncedPosts && data.syncedPosts.length > 0) {
          setPosts((prev) => {
            const syncedIds = new Set(data.syncedPosts.map((p: any) => p.id));
            const remaining = prev.filter((p) => !syncedIds.has(p.id) && !p.isOfflineDraft);
            return [...data.syncedPosts, ...remaining];
          });
        } else {
          loadFeed();
        }
        getAllDraftsFromIndexedDB()
          .then((drafts) => setPendingDraftsCount(drafts.length))
          .catch(() => {});
      }
    });

    const handleOnline = () => {
      setIsOnline(true);
      showBanner('Network connectivity restored. Syncing offline drafts...', 'info');
      handleManualSync();
    };

    const handleOffline = () => {
      setIsOnline(false);
      showBanner('Offline mode active. Drafts will sync automatically when reconnected.', 'warning');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      unsubscribeSync();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Reload user-scoped data when authentication state changes
  useEffect(() => {
    loadFeed();
    loadCommunities();
    loadProposals();
    loadNotifications();
    loadConversations();
  }, [authToken, loadFeed, loadCommunities, loadProposals, loadNotifications, loadConversations]);

  // WebSocket setup with verified session token authentication & message deduplication
  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;

    let ws: WebSocket;
    try {
      ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (authToken) {
          ws.send(
            JSON.stringify({
              type: 'AUTH',
              payload: { token: authToken, bandwidthMode },
            })
          );
          if (activeConversationId) {
            ws.send(
              JSON.stringify({
                type: 'JOIN_ROOM',
                payload: { roomId: activeConversationId },
              })
            );
          }
        }
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'NEW_DIRECT_MESSAGE' && data.payload?.id) {
            const newMsg: DirectMessage = data.payload;
            setMessages((prev) => (prev.some((m) => m.id === newMsg.id) ? prev : [...prev, newMsg]));
          }
        } catch (e) {
          console.error('Error handling WS event:', e);
        }
      };

      ws.onerror = () => {
        // Ignore transient WS disconnects in preview
      };
    } catch {
      // Ignore WS initialization failures offline
    }

    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [authToken, bandwidthMode]);

  // Join conversation room & load messages when activeConversationId changes
  useEffect(() => {
    if (!activeConversationId || !authToken) {
      setMessages([]);
      return;
    }

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'JOIN_ROOM',
          payload: { roomId: activeConversationId },
        })
      );
    }

    authFetch(`/api/conversations/${activeConversationId}/messages`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.messages) setMessages(data.messages);
      })
      .catch((e) => console.error(e));
  }, [activeConversationId, authToken, authFetch]);

  // Auth Handlers
  const handleAuthenticated = (token: string, user: User) => {
    authTokenRef.current = token;
    setAuthToken(token);
    setCurrentUser(user);
    setSelectedLanguage(user.primaryLanguage || 'en');
    if (user.bandwidthMode) {
      setBandwidthMode(user.bandwidthMode);
      updateServiceWorkerBandwidthMode(user.bandwidthMode);
    }
    showBanner(`Signed in as ${user.displayName}.`, 'success', 3500);
  };

  const handleLogout = async () => {
    try {
      await authFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network errors on logout
    }
    authTokenRef.current = null;
    setAuthToken(null);
    setCurrentUser(null);
    setConversations([]);
    setActiveConversationId(null);
    setMessages([]);
    if (activeTab === 'founder') setActiveTab('feed');
    showBanner('Signed out cleanly.', 'info', 3000);
  };

  const handleSaveProfile = async (updates: {
    displayName: string;
    username: string;
    bio: string;
    location: string;
    avatarUrl: string;
    primaryLanguage: string;
    spokenLanguages: string[];
  }) => {
    try {
      const res = await authFetch('/api/auth/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.error || 'Profile update failed.' };
      }
      setCurrentUser(data.user);
      setSelectedLanguage(data.user.primaryLanguage || 'en');
      await loadFeed();
      await loadLiveStreams();
      showBanner('Your profile and photo have been updated.', 'success', 3500);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error while updating profile.' };
    }
  };

  // Notifications
  const handleMarkAllNotificationsRead = async () => {
    if (!authToken) {
      openAuthPrompt('login', 'Sign in to manage notification status.');
      return;
    }
    await authFetch('/api/notifications/read-all', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadNotificationsCount(0);
  };

  const handleNotificationClick = async (notif: NotificationItem) => {
    if (authToken && !notif.read) {
      authFetch(`/api/notifications/${notif.id}/read`, { method: 'POST' }).catch(() => {});
      setNotifications((prev) => prev.map((n) => (n.id === notif.id ? { ...n, read: true } : n)));
      setUnreadNotificationsCount((prev) => Math.max(0, prev - 1));
    }
    if (notif.targetTab) {
      setActiveTab(notif.targetTab as TabType);
    }
  };

  // Bandwidth Mode
  const handleBandwidthModeChange = async (mode: NetworkQuality) => {
    setBandwidthMode(mode);
    updateServiceWorkerBandwidthMode(mode);
    try {
      await authFetch('/api/auth/update-bandwidth-mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode }),
      });
    } catch (e) {
      console.error(e);
    }
  };

  // Feed Actions
  const handleLikePost = async (postId: string) => {
    if (!authToken) {
      openAuthPrompt('login', 'Sign in to like posts.');
      return;
    }
    try {
      const res = await authFetch(`/api/feed/${postId}/like`, { method: 'POST' });
      if (res.status === 401) {
        openAuthPrompt('login', 'Please sign in again to like posts.');
        return;
      }
      const data = await res.json();
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, likesCount: data.likesCount, hasLiked: data.hasLiked } : p))
      );
    } catch (e) {
      console.error(e);
    }
  };

  const handleBookmarkPost = async (postId: string) => {
    if (!authToken) {
      openAuthPrompt('login', 'Sign in to bookmark posts.');
      return;
    }
    try {
      const res = await authFetch(`/api/feed/${postId}/bookmark`, { method: 'POST' });
      if (res.status === 401) {
        openAuthPrompt('login');
        return;
      }
      const data = await res.json();
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId ? { ...p, bookmarksCount: data.bookmarksCount, hasBookmarked: data.hasBookmarked } : p
        )
      );
    } catch (e) {
      console.error(e);
    }
  };

  const handleRepostPost = async (postId: string) => {
    if (!authToken) {
      openAuthPrompt('login', 'Sign in to repost updates.');
      return;
    }
    try {
      const res = await authFetch(`/api/feed/${postId}/repost`, { method: 'POST' });
      if (!res.ok) return;
      const data = await res.json();
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, repostsCount: data.repostsCount, hasReposted: data.hasReposted } : p))
      );
    } catch (e) {
      console.error(e);
    }
  };

  const handleReportPost = async (post: Post) => {
    if (!authToken) {
      openAuthPrompt('login', 'Sign in to report content for review.');
      return;
    }
    try {
      const res = await authFetch('/api/moderation/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetType: 'post',
          targetId: post.id,
          reason: 'Community member flagged for review',
          content: post.content,
        }),
      });
      if (res.ok) {
        showBanner('Post reported to Guardian AI moderation queue.', 'info', 4000);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleVotePoll = async (postId: string, optionId: string) => {
    if (!authToken) {
      openAuthPrompt('login', 'Sign in to vote in community polls.');
      return;
    }
    try {
      const res = await authFetch(`/api/feed/${postId}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ optionId }),
      });
      if (!res.ok) return;
      const data = await res.json();
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, pollData: data.pollData } : p)));
    } catch (e) {
      console.error(e);
    }
  };

  const handleTranslatePost = async (postId: string, targetLanguage: string): Promise<string> => {
    const post = posts.find((p) => p.id === postId);
    if (!post) return '';
    const res = await fetch('/api/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: post.content,
        targetLanguage,
        sourceLanguage: post.originalLanguage,
        contentType: 'post',
        contentId: postId,
      }),
    });
    const data = await res.json();
    const translated = data.translatedText || post.content;
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId ? { ...p, translations: { ...p.translations, [targetLanguage]: translated } } : p
      )
    );
    return translated;
  };

  const handleTranslateStandalone = async (
    text: string,
    targetLang: string,
    sourceLang?: string
  ): Promise<string> => {
    const res = await fetch('/api/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, targetLanguage: targetLang, sourceLanguage: sourceLang }),
    });
    const data = await res.json();
    return data.translatedText || text;
  };

  const handleLoadComments = async (postId: string) => {
    try {
      const res = await fetch(`/api/feed/${postId}/comments`);
      const data = await res.json();
      setCommentsByPost((prev) => ({ ...prev, [postId]: data.comments || [] }));
    } catch (e) {
      console.error(e);
    }
  };

  const handleAddComment = async (postId: string, content: string) => {
    if (!authToken) {
      openAuthPrompt('login', 'Sign in to post a comment.');
      return;
    }
    try {
      const res = await authFetch(`/api/feed/${postId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, originalLanguage: selectedLanguage }),
      });
      const data = await res.json();
      if (data.comment) {
        setCommentsByPost((prev) => ({
          ...prev,
          [postId]: [...(prev[postId] || []), data.comment],
        }));
        setPosts((prev) =>
          prev.map((p) => (p.id === postId ? { ...p, commentsCount: p.commentsCount + 1 } : p))
        );
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleEditPost = async (postId: string, content: string, tags: string[], mediaAlt?: string) => {
    if (!authToken) {
      openAuthPrompt('login', 'Sign in to edit your post.');
      return;
    }
    try {
      const res = await authFetch(`/api/feed/${postId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, tags, mediaAlt }),
      });
      const data = await res.json();
      if (!res.ok) {
        showBanner(data.error || 'Could not update post.', 'warning');
        return;
      }
      if (data.post) {
        setPosts((prev) => prev.map((p) => (p.id === postId ? data.post : p)));
        showBanner('Post updated successfully.', 'success', 3000);
      }
    } catch {
      showBanner('Network error while saving edit.', 'warning');
    }
  };

  const handleDeletePost = async (postId: string) => {
    if (!authToken) {
      openAuthPrompt('login', 'Sign in to delete your post.');
      return;
    }
    try {
      const res = await authFetch(`/api/feed/${postId}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        showBanner(data.error || 'Could not delete post.', 'warning');
        return;
      }
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      showBanner('Post deleted.', 'success', 3000);
    } catch {
      showBanner('Network error while deleting post.', 'warning');
    }
  };

  const handleSharePost = async (postId: string) => {
    try {
      const res = await fetch(`/api/feed/${postId}/share`, { method: 'POST' });
      const data = await res.json();
      if (res.ok && typeof data.sharesCount === 'number') {
        setPosts((prev) =>
          prev.map((p) => (p.id === postId ? { ...p, sharesCount: data.sharesCount } : p))
        );
      }
    } catch {
      // Ignore offline share count sync
    }
  };

  const handleStartConversationWithUser = async (targetUserId: string) => {
    if (!authToken) {
      openAuthPrompt('login', 'Sign in to message contacts.');
      return;
    }
    try {
      const res = await authFetch('/api/conversations/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipientId: targetUserId }),
      });
      const data = await res.json();
      if (res.ok && data.conversation) {
        await loadConversations();
        setActiveConversationId(data.conversation.id);
      }
    } catch {
      showBanner('Could not open conversation right now.', 'warning');
    }
  };

  const handleEndCall = async (durationSec: number) => {
    const finished = activeCall;
    setActiveCall(null);
    if (finished && authToken) {
      try {
        await authFetch('/api/calls/log', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            callType: finished.callMode || (finished.isVideo ? 'video' : 'voice'),
            targetName: finished.meetingTitle || finished.participant.displayName,
            participants: [finished.participant.displayName],
            durationSec,
            language: selectedLanguage,
            status: 'completed',
          }),
        });
      } catch {
        // Ignore offline call log errors
      }
    }
  };

  const handleSendMessage = async (
    content: string,
    autoTranslateTo?: string,
    attachment?: { mediaType: 'image' | 'video'; mediaUrl: string }
  ) => {
    if (!activeConversationId || !authToken) return;
    try {
      const res = await authFetch(`/api/conversations/${activeConversationId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content,
          autoTranslateTo,
          mediaType: attachment?.mediaType,
          mediaUrl: attachment?.mediaUrl,
        }),
      });
      const data = await res.json();
      if (data.message) {
        setMessages((prev) => (prev.some((m) => m.id === data.message.id) ? prev : [...prev, data.message]));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleSendLiveTip = async (streamId: string, amount: number) => {
    if (!authToken) {
      openAuthPrompt('login', 'Sign in to send creator tips.');
      return { error: 'Please sign in first to send a tip.' };
    }
    const res = await authFetch(`/api/live/${streamId}/tip`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount, currency: 'USD' }),
    });
    const data = await res.json();
    if (!res.ok) return { error: data.error || 'Tip failed.' };
    loadLiveStreams();
    loadNotifications();
    return data;
  };

  const handleTipCreator = async (creatorId: string, amount: number) => {
    if (!authToken) {
      openAuthPrompt('login', 'Sign in to send creator tips.');
      return { error: 'Please sign in first to send a tip.' };
    }
    const res = await authFetch(`/api/creators/${creatorId}/tip`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount, currency: 'USD' }),
    });
    const data = await res.json();
    if (!res.ok) return { error: data.error || 'Tip failed.' };
    loadNotifications();
    return data;
  };

  const handleJoinCommunity = async (communityId: string) => {
    if (!authToken) {
      openAuthPrompt('login', 'Sign in to join global communities.');
      return;
    }
    const res = await authFetch(`/api/communities/${communityId}/join`, { method: 'POST' });
    const data = await res.json();
    if (res.ok && data.community) {
      setCommunities((prev) => prev.map((c) => (c.id === communityId ? data.community : c)));
    }
  };

  const handleVoteProposal = async (proposalId: string, vote: 'yes' | 'no' | 'abstain') => {
    if (!authToken) {
      openAuthPrompt('login', 'Sign in to cast your governance vote.');
      return;
    }
    try {
      const res = await authFetch(`/api/governance/proposals/${proposalId}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vote }),
      });
      const data = await res.json();
      if (data.proposal) {
        setProposals((prev) => prev.map((p) => (p.id === proposalId ? data.proposal : p)));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleCreatePost = async (postData: any) => {
    if (!authToken && isOnline) {
      openAuthPrompt('login', 'Sign in to publish posts to the global feed.');
      return;
    }
    try {
      const res = await authFetch('/api/feed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(postData),
      });
      const data = await res.json();
      if (!res.ok) {
        showBanner(data.error || 'Could not publish post.', 'warning');
        return;
      }
      if (data.post) {
        setPosts((prev) => [data.post, ...prev]);
        showBanner('Post published to GIRMAIC WORLDLINK.', 'success', 3500);
      }
      if (data.offlineQueued) {
        const drafts = await getAllDraftsFromIndexedDB();
        setPendingDraftsCount(drafts.length);
        showBanner('Post queued as offline draft. It will sync when online.', 'info');
      }
    } catch {
      const draft: PostDraft = {
        id: 'draft-' + Date.now(),
        content: postData.content,
        mediaType: postData.mediaType || 'none',
        mediaUrl: postData.mediaUrl,
        mediaAlt: postData.mediaAlt,
        tags: postData.tags || ['WorldLink'],
        originalLanguage: postData.originalLanguage || selectedLanguage,
        pollData: postData.pollData,
        createdAt: new Date().toISOString(),
      };
      await saveDraftToIndexedDB(draft);
      const drafts = await getAllDraftsFromIndexedDB();
      setPendingDraftsCount(drafts.length);
      await requestBackgroundSync('sync-drafts');

      const optimisticPost: Post = {
        id: draft.id,
        authorId: currentUser?.id || 'you',
        author: {
          id: currentUser?.id || 'you',
          username: currentUser?.username || 'you',
          displayName: currentUser?.displayName || 'You',
          avatarUrl:
            currentUser?.avatarUrl ||
            'https://ui-avatars.com/api/?name=You&background=0f172a&color=fbbf24&size=128',
          isVerified: Boolean(currentUser?.isVerified),
        },
        originalLanguage: draft.originalLanguage,
        content: draft.content,
        mediaType: draft.mediaType,
        mediaUrl: draft.mediaUrl,
        mediaAlt: postData.mediaAlt,
        tags: draft.tags,
        pollData: draft.pollData,
        likesCount: 0,
        commentsCount: 0,
        sharesCount: 0,
        repostsCount: 0,
        bookmarksCount: 0,
        isOfflineDraft: true,
        syncStatus: 'pending',
        moderationStatus: 'approved',
        createdAt: draft.createdAt,
      };
      setPosts((prev) => [optimisticPost, ...prev]);
      showBanner('Saved as offline draft. Will sync automatically when reconnected.', 'info');
    }
  };

  const handleGenerateAiAssist = async (description: string, targetLanguage: string) => {
    if (!authToken) {
      openAuthPrompt('login', 'Sign in to use Creator AI tools.');
      return { error: 'Please sign in first to use Creator AI.' };
    }
    const res = await authFetch('/api/creator/assist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ description, targetLanguage }),
    });
    return await res.json();
  };

  const rootClasses = [
    'min-h-screen bg-[#070b13] text-slate-100 flex flex-col font-sans selection:bg-amber-500/30 selection:text-amber-200',
    accessibility.highContrast ? 'high-contrast-active' : '',
    accessibility.largeText ? 'large-text-active' : '',
    accessibility.reducedMotion ? 'reduced-motion-active' : '',
    bandwidthMode === 'low' || bandwidthMode === 'ultra-low' ? 'low-bandwidth-active' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={rootClasses}>
      <div className="habesha-tibeb-bar h-[3px] w-full shrink-0" aria-hidden="true" />
      <PWAInstallBanner />

      <Header
        currentUser={currentUser}
        selectedLanguage={selectedLanguage}
        onLanguageChange={setSelectedLanguage}
        bandwidthMode={bandwidthMode}
        onBandwidthModeChange={handleBandwidthModeChange}
        onOpenTranslateModal={() => setShowTranslateModal(true)}
        onOpenPrivacyCenter={() => setShowPrivacyModal(true)}
        onOpenAccessibilityModal={() => setShowAccessibilityModal(true)}
        onOpenEditProfile={() => setShowEditProfileModal(true)}
        onOpenAuthModal={(tab = 'login') => openAuthPrompt(tab)}
        onLogout={handleLogout}
        onOpenFounderDashboard={() => setActiveTab('founder')}
        notifications={notifications}
        unreadNotificationsCount={unreadNotificationsCount}
        onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
        onNotificationClick={handleNotificationClick}
        onNavigateTab={setActiveTab}
        onSearchFilterFeed={setSearchFilterQuery}
        onOpenAssistant={() => setShowAssistant(true)}
      />

      <Navigation
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onOpenCreateModal={() => {
          if (!authToken && isOnline) {
            openAuthPrompt('login', 'Sign in to create a post.');
            return;
          }
          setShowCreateModal(true);
        }}
        currentUser={currentUser}
        activeLiveCount={liveStreams.length}
      />

      {/* Offline / Drafts Sync / Feedback Status Bar */}
      {(!isOnline || pendingDraftsCount > 0 || bannerMessage) && (
        <div
          role="status"
          aria-live="polite"
          className={`border-b px-4 py-2 transition flex flex-wrap items-center justify-between gap-3 text-xs ${
            !isOnline
              ? 'bg-rose-950/40 border-rose-800/40 text-rose-200'
              : bannerMessage?.type === 'success'
              ? 'bg-emerald-950/40 border-emerald-800/40 text-emerald-200'
              : 'bg-amber-950/40 border-amber-800/40 text-amber-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {!isOnline ? (
              <WifiOff className="w-4 h-4 text-rose-400" />
            ) : bannerMessage?.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <Wifi className="w-4 h-4 text-emerald-400" />
            )}

            <span>
              {bannerMessage ? (
                bannerMessage.text
              ) : !isOnline ? (
                <>
                  <strong>Offline Mode:</strong> Viewing cached feed & assets. Created drafts are safely queued.
                </>
              ) : pendingDraftsCount > 0 ? (
                <>
                  <strong>
                    {pendingDraftsCount} offline draft{pendingDraftsCount > 1 ? 's' : ''}
                  </strong>{' '}
                  ready to sync.
                </>
              ) : null}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {pendingDraftsCount > 0 && (
              <button
                onClick={handleManualSync}
                disabled={isSyncingDrafts || !isOnline}
                className="flex items-center gap-1.5 px-3 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 rounded-full font-semibold transition disabled:opacity-40"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncingDrafts ? 'animate-spin' : ''}`} />
                <span>{isSyncingDrafts ? 'Syncing...' : `Sync Drafts (${pendingDraftsCount})`}</span>
              </button>
            )}

            {bannerMessage && (
              <button
                onClick={() => setBannerMessage(null)}
                aria-label="Dismiss notification"
                className="text-slate-400 hover:text-white px-1"
              >
                ✕
              </button>
            )}
          </div>
        </div>
      )}

      {/* Primary Main Content View */}
      <main className="flex-1 pb-16">
        {activeTab === 'feed' && (
          <FeedView
            posts={posts}
            currentUser={currentUser}
            selectedLanguage={selectedLanguage}
            bandwidthMode={bandwidthMode}
            searchQuery={searchFilterQuery}
            onClearSearch={() => setSearchFilterQuery('')}
            descriptiveMediaText={accessibility.descriptiveMediaText}
            onLikePost={handleLikePost}
            onBookmarkPost={handleBookmarkPost}
            onRepostPost={handleRepostPost}
            onEditPost={handleEditPost}
            onDeletePost={handleDeletePost}
            onSharePost={handleSharePost}
            onReportPost={handleReportPost}
            onVotePoll={handleVotePoll}
            onTranslatePost={handleTranslatePost}
            onAddComment={handleAddComment}
            commentsByPost={commentsByPost}
            onLoadComments={handleLoadComments}
            onOpenCreateModal={() => {
              if (!authToken && isOnline) {
                openAuthPrompt('login', 'Sign in to create a post.');
                return;
              }
              setShowCreateModal(true);
            }}
          />
        )}

        {activeTab === 'reels' && (
          <VideoReelsView
            videos={posts}
            currentUser={currentUser}
            selectedLanguage={selectedLanguage}
            descriptiveMediaText={accessibility.descriptiveMediaText}
            onLikePost={handleLikePost}
            onTipCreator={handleTipCreator}
          />
        )}

        {activeTab === 'messages' && (
          <MessagesView
            conversations={conversations}
            activeConversationId={activeConversationId}
            onSelectConversation={setActiveConversationId}
            messages={messages}
            currentUser={currentUser}
            authToken={authToken}
            onSendMessage={handleSendMessage}
            onStartCall={(participant, isVideo, options) =>
              setActiveCall({
                participant,
                isVideo,
                callMode: options?.callMode,
                meetingTitle: options?.meetingTitle,
                roomCode: options?.roomCode,
              })
            }
            onStartConversationWithUser={handleStartConversationWithUser}
            onOpenAuthModal={() => openAuthPrompt('login')}
            selectedLanguage={selectedLanguage}
          />
        )}

        {activeTab === 'live' && (
          <LiveStreamView
            liveStreams={liveStreams}
            currentUser={currentUser}
            selectedLanguage={selectedLanguage}
            descriptiveMediaText={accessibility.descriptiveMediaText}
            onSendTip={handleSendLiveTip}
          />
        )}

        {activeTab === 'communities' && (
          <CommunitiesView
            communities={communities}
            proposals={proposals}
            currentUser={currentUser}
            onJoinCommunity={handleJoinCommunity}
            onVoteProposal={handleVoteProposal}
          />
        )}

        {activeTab === 'creator' && (
          <CreatorStudioView
            currentUser={currentUser}
            authToken={authToken}
            onOpenAuthModal={() => openAuthPrompt('login')}
            onGenerateAiAssist={handleGenerateAiAssist}
          />
        )}

        {activeTab === 'about' && (
          <AboutFounderView
            currentUser={currentUser}
            selectedLanguage={selectedLanguage}
            onNavigateTab={setActiveTab}
            onOpenAssistant={() => setShowAssistant(true)}
            onOpenTranslateModal={() => setShowTranslateModal(true)}
            onOpenAuthModal={(tab = 'founder') => openAuthPrompt(tab)}
          />
        )}

        {activeTab === 'founder' && (
          <FounderDashboardView
            currentUser={currentUser}
            authToken={authToken}
            metrics={metrics}
            onRefreshMetrics={loadMetrics}
            onOpenFounderLogin={() => openAuthPrompt('founder')}
          />
        )}
      </main>

      {/* Global Footer with Founder & Designer Credit and Official Contact */}
      <footer className="border-t border-slate-800/80 bg-[#06090f] text-slate-400">
        <div className="habesha-tibeb-bar h-[2px] w-full opacity-90" aria-hidden="true" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-slate-800/70">
            <div className="md:col-span-5 space-y-3">
              <div className="flex items-center gap-3">
                <img
                  src="/girmaic-logo.png"
                  alt="GIRMAIC WORLDLINK logo"
                  className="w-10 h-10 rounded-xl object-cover ring-1 ring-amber-500/45 shrink-0"
                />
                <div className="text-sm font-bold text-[#f6f2e8] tracking-tight">GIRMAIC WORLDLINK</div>
              </div>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed max-w-sm">
                One World. Every Language. Every Voice. Unified multilingual communication connecting 8 billion people worldwide from Dire Dawa, Ethiopia.
              </p>
            </div>

            <div className="md:col-span-4 space-y-2">
              <div className="text-xs font-semibold text-white">Founder &amp; Designer</div>
              <p className="text-sm font-medium text-amber-300">Mr. Girma Haile Bunaro</p>
              <a
                href="mailto:girmaiclogic2018@gmail.com"
                className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white transition"
              >
                <Mail className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>girmaiclogic2018@gmail.com</span>
              </a>
              <p className="text-xs text-slate-500">Dire Dawa, Ethiopia · Global Operations</p>
            </div>

            <div className="md:col-span-3 space-y-2">
              <div className="text-xs font-semibold text-white">Navigate</div>
              <div className="flex flex-col items-start gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => setActiveTab('feed')}
                  className="text-slate-400 hover:text-white transition"
                >
                  Global Feed
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('about')}
                  className="text-slate-400 hover:text-white transition"
                >
                  Founder &amp; 2027 Vision
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('about');
                    setTimeout(() => {
                      document.getElementById('contact-founder')?.scrollIntoView({ behavior: 'smooth' });
                    }, 80);
                  }}
                  className="text-slate-400 hover:text-white transition"
                >
                  Contact Founder
                </button>
                <button
                  type="button"
                  onClick={() => setShowAssistant(true)}
                  className="text-slate-400 hover:text-white transition"
                >
                  Multilingual AI Voice Guide
                </button>
                <button
                  type="button"
                  onClick={() => openAuthPrompt('founder')}
                  className="text-amber-300/90 hover:text-amber-200 transition"
                >
                  Admin &amp; Founder Portal
                </button>
              </div>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <span>© {new Date().getFullYear()} GIRMAIC WORLDLINK · Founded &amp; Designed by Mr. Girma Haile Bunaro</span>
            <span>Built for smartphones, tablets, and desktops worldwide</span>
          </div>
        </div>
      </footer>

      {/* Modals */}
      {activeCall && (
        <CallModal
          participant={activeCall.participant}
          isVideo={activeCall.isVideo}
          callMode={activeCall.callMode}
          meetingTitle={activeCall.meetingTitle}
          roomCode={activeCall.roomCode}
          onEndCall={handleEndCall}
          selectedLanguage={selectedLanguage}
        />
      )}

      <WorldTranslateModal
        isOpen={showTranslateModal}
        onClose={() => setShowTranslateModal(false)}
        onPerformTranslate={handleTranslateStandalone}
      />

      <CreatePostModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        currentUser={currentUser}
        onSubmitPost={handleCreatePost}
        onGenerateAiAssist={handleGenerateAiAssist}
      />

      <PrivacyCenterModal
        isOpen={showPrivacyModal}
        onClose={() => setShowPrivacyModal(false)}
        currentUser={currentUser}
        authToken={authToken}
        onOpenAuthModal={() => openAuthPrompt('login')}
      />

      <AuthModal
        isOpen={showAuthModal}
        initialTab={authModalTab}
        onClose={() => setShowAuthModal(false)}
        onAuthenticated={handleAuthenticated}
      />

      <EditProfileModal
        isOpen={showEditProfileModal}
        onClose={() => setShowEditProfileModal(false)}
        currentUser={currentUser}
        onSaveProfile={handleSaveProfile}
      />

      <AccessibilityModal
        isOpen={showAccessibilityModal}
        onClose={() => setShowAccessibilityModal(false)}
        settings={accessibility}
        onChange={handleAccessibilityChange}
      />

      <WorldLinkAssistant
        isOpen={showAssistant}
        onOpen={() => setShowAssistant(true)}
        onClose={() => setShowAssistant(false)}
        currentUser={currentUser}
        authToken={authToken}
        selectedLanguage={selectedLanguage}
        isOnline={isOnline}
      />
    </div>
  );
}
