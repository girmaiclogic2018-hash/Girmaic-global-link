import React, { useState, useEffect, useRef } from 'react';
import { Header } from './components/Header';
import { Navigation, TabType } from './components/Navigation';
import { FeedView } from './components/FeedView';
import { VideoReelsView } from './components/VideoReelsView';
import { MessagesView } from './components/MessagesView';
import { CallModal } from './components/CallModal';
import { LiveStreamView } from './components/LiveStreamView';
import { CommunitiesView } from './components/CommunitiesView';
import { CreatorStudioView } from './components/CreatorStudioView';
import { FounderDashboardView } from './components/FounderDashboardView';
import { WorldTranslateModal } from './components/WorldTranslateModal';
import { CreatePostModal } from './components/CreatePostModal';
import { PrivacyCenterModal } from './components/PrivacyCenterModal';
import { PWAInstallBanner } from './components/PWAInstallBanner';
import { Wifi, WifiOff, RefreshCw, CheckCircle2, Clock } from 'lucide-react';
import { onDraftsSynced, triggerManualSync, updateServiceWorkerBandwidthMode, requestBackgroundSync } from './registerServiceWorker';
import { getAllDraftsFromIndexedDB, saveDraftToIndexedDB, PostDraft } from './utils/offlineStorage';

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
} from './types';

export default function App() {
  // Global App States
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [availableUsers, setAvailableUsers] = useState<User[]>([]);
  const [selectedLanguage, setSelectedLanguage] = useState<string>('en');
  const [bandwidthMode, setBandwidthMode] = useState<NetworkQuality>('standard');
  const [activeTab, setActiveTab] = useState<TabType>('feed');

  // Domain Data States
  const [posts, setPosts] = useState<Post[]>([]);
  const [commentsByPost, setCommentsByPost] = useState<Record<string, Comment[]>>({});
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [liveStreams, setLiveStreams] = useState<LiveStream[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [proposals, setProposals] = useState<GovernanceProposal[]>([]);
  const [metrics, setMetrics] = useState<SystemHealthMetrics>({
    serverStatus: 'healthy',
    uptimeSeconds: 3600,
    activeWebSocketConnections: 84,
    geminiApiLatencyMs: 240,
    avgNetworkBandwidthKbps: 480,
    moderationQueueLength: 0,
    totalUsersCount: 1424,
    totalPostsCount: 3894,
    totalTranslationsServed: 1420,
    liveStreamsActive: 2,
    totalPlatformRevenueUSD: 2840.5,
  });

  // Modals & Realtime Call States
  const [showTranslateModal, setShowTranslateModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [activeCall, setActiveCall] = useState<{ participant: User; isVideo: boolean } | null>(null);

  // Offline & Service Worker Sync States
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [pendingDraftsCount, setPendingDraftsCount] = useState(0);
  const [isSyncingDrafts, setIsSyncingDrafts] = useState(false);
  const [offlineSyncMessage, setOfflineSyncMessage] = useState<{
    text: string;
    type: 'info' | 'success' | 'warning';
  } | null>(null);

  // WebSocket Ref
  const wsRef = useRef<WebSocket | null>(null);

  // Initialize Session & Data & Service Worker Sync Listeners
  useEffect(() => {
    loadUserSession();
    loadFeed();
    loadConversations();
    loadLiveStreams();
    loadCommunities();
    loadProposals();
    loadMetrics();
    updateServiceWorkerBandwidthMode(bandwidthMode);

    // Check initial pending drafts from IndexedDB
    getAllDraftsFromIndexedDB().then((drafts) => {
      setPendingDraftsCount(drafts.length);
    });

    // Listen for Service Worker background sync completion events
    const unsubscribeSync = onDraftsSynced((data) => {
      if (data.syncedCount > 0) {
        setOfflineSyncMessage({
          text: `Connectivity restored: ${data.syncedCount} offline draft${
            data.syncedCount > 1 ? 's were' : ' was'
          } successfully synchronized to GIRMAIC WORLDLINK!`,
          type: 'success',
        });
        setTimeout(() => setOfflineSyncMessage(null), 6000);

        if (data.syncedPosts && data.syncedPosts.length > 0) {
          setPosts((prev) => {
            const syncedIds = new Set(data.syncedPosts.map((p: any) => p.id));
            const remaining = prev.filter((p) => !syncedIds.has(p.id) && !p.isOfflineDraft);
            return [...data.syncedPosts, ...remaining];
          });
        } else {
          loadFeed();
        }

        getAllDraftsFromIndexedDB().then((drafts) => setPendingDraftsCount(drafts.length));
      }
    });

    const handleOnline = () => {
      setIsOnline(true);
      setOfflineSyncMessage({
        text: 'Network connectivity restored. Syncing offline drafts...',
        type: 'info',
      });
      handleManualSync();
    };

    const handleOffline = () => {
      setIsOnline(false);
      setOfflineSyncMessage({
        text: 'Offline mode active. Using Service Worker cache. Drafts will sync when online.',
        type: 'warning',
      });
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      unsubscribeSync();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // WebSockets Setup
  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;

    let ws: WebSocket;
    try {
      ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (currentUser) {
          ws.send(
            JSON.stringify({
              type: 'AUTH',
              payload: {
                userId: currentUser.id,
                username: currentUser.username,
                bandwidthMode,
              },
            })
          );
        }
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'NEW_DIRECT_MESSAGE') {
            const newMsg: DirectMessage = data.payload;
            setMessages((prev) => [...prev, newMsg]);
          }
        } catch (e) {
          console.error('Error handling WS event:', e);
        }
      };

      ws.onerror = (err) => {
        console.warn('WS error:', err);
      };
    } catch (e) {
      console.warn('WS connection attempt failed:', e);
    }

    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [currentUser?.id, bandwidthMode]);

  // Load Active Conversation Messages whenever activeConversationId changes
  useEffect(() => {
    if (activeConversationId) {
      fetch(`/api/conversations/${activeConversationId}/messages`)
        .then((res) => res.json())
        .then((data) => {
          if (data.messages) setMessages(data.messages);
        })
        .catch((e) => console.error(e));
    }
  }, [activeConversationId]);

  // API Methods
  const loadUserSession = async () => {
    try {
      const res = await fetch('/api/auth/me');
      const data = await res.json();
      if (data.user) {
        setCurrentUser(data.user);
        setSelectedLanguage(data.user.primaryLanguage || 'en');
        if (data.user.bandwidthMode) {
          setBandwidthMode(data.user.bandwidthMode);
          updateServiceWorkerBandwidthMode(data.user.bandwidthMode);
        }
      }
      if (data.availableUsers) {
        setAvailableUsers(data.availableUsers);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const loadFeed = async () => {
    try {
      const res = await fetch('/api/feed');
      const data = await res.json();
      if (data.posts) setPosts(data.posts);
    } catch (e) {
      console.error(e);
    }
  };

  const loadConversations = async () => {
    try {
      const res = await fetch('/api/conversations');
      const data = await res.json();
      if (data.conversations && data.conversations.length > 0) {
        setConversations(data.conversations);
        if (!activeConversationId) {
          setActiveConversationId(data.conversations[0].id);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const loadLiveStreams = async () => {
    try {
      const res = await fetch('/api/live');
      const data = await res.json();
      if (data.liveStreams) setLiveStreams(data.liveStreams);
    } catch (e) {
      console.error(e);
    }
  };

  const loadCommunities = async () => {
    try {
      const res = await fetch('/api/communities');
      const data = await res.json();
      if (data.communities) setCommunities(data.communities);
    } catch (e) {
      console.error(e);
    }
  };

  const loadProposals = async () => {
    try {
      const res = await fetch('/api/governance/proposals');
      const data = await res.json();
      if (data.proposals) setProposals(data.proposals);
    } catch (e) {
      console.error(e);
    }
  };

  const loadMetrics = async () => {
    try {
      const res = await fetch('/api/health');
      const data = await res.json();
      if (data.metrics) setMetrics(data.metrics);
    } catch (e) {
      console.error(e);
    }
  };

  const handleSwitchUser = async (userId: string) => {
    try {
      const res = await fetch('/api/auth/switch-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
      if (data.user) {
        setCurrentUser(data.user);
        setSelectedLanguage(data.user.primaryLanguage || 'en');
        loadFeed();
        loadConversations();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleBandwidthModeChange = async (mode: NetworkQuality) => {
    setBandwidthMode(mode);
    updateServiceWorkerBandwidthMode(mode);
    try {
      await fetch('/api/auth/update-bandwidth-mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode }),
      });
    } catch (e) {
      console.error(e);
    }
  };

  const handleLikePost = async (postId: string) => {
    try {
      const res = await fetch(`/api/feed/${postId}/like`, { method: 'POST' });
      const data = await res.json();
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, likesCount: data.likesCount, hasLiked: data.hasLiked } : p))
      );
    } catch (e) {
      console.error(e);
    }
  };

  const handleBookmarkPost = async (postId: string) => {
    try {
      const res = await fetch(`/api/feed/${postId}/bookmark`, { method: 'POST' });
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

  const handleVotePoll = async (postId: string, optionId: string) => {
    try {
      const res = await fetch(`/api/feed/${postId}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ optionId }),
      });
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
    try {
      const res = await fetch(`/api/feed/${postId}/comments`, {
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

  const handleSendMessage = async (content: string, autoTranslateTo?: string) => {
    if (!activeConversationId) return;
    try {
      const res = await fetch(`/api/conversations/${activeConversationId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, autoTranslateTo }),
      });
      const data = await res.json();
      if (data.message) {
        setMessages((prev) => [...prev, data.message]);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleSendTip = async (streamId: string, amount: number) => {
    const res = await fetch(`/api/live/${streamId}/tip`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount, currency: 'USD' }),
    });
    const data = await res.json();
    loadLiveStreams();
    return data;
  };

  const handleVoteProposal = async (proposalId: string, vote: 'yes' | 'no' | 'abstain') => {
    try {
      const res = await fetch(`/api/governance/proposals/${proposalId}/vote`, {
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

  const handleManualSync = async () => {
    setIsSyncingDrafts(true);
    try {
      const result = await triggerManualSync();
      if (result.syncedCount > 0) {
        setOfflineSyncMessage({
          text: `Synchronized ${result.syncedCount} offline draft${
            result.syncedCount > 1 ? 's' : ''
          } to GIRMAIC WORLDLINK!`,
          type: 'success',
        });
        setTimeout(() => setOfflineSyncMessage(null), 5000);
        if (result.syncedPosts && result.syncedPosts.length > 0) {
          setPosts((prev) => {
            const newIds = new Set(result.syncedPosts.map((p: any) => p.id));
            const filtered = prev.filter((p) => !newIds.has(p.id) && !p.isOfflineDraft);
            return [...result.syncedPosts, ...filtered];
          });
        }
      }
      const remaining = await getAllDraftsFromIndexedDB();
      setPendingDraftsCount(remaining.length);
    } catch (err) {
      console.warn('Manual sync error:', err);
    } finally {
      setIsSyncingDrafts(false);
    }
  };

  const handleCreatePost = async (postData: any) => {
    try {
      const res = await fetch('/api/feed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(postData),
      });
      const data = await res.json();
      if (data.post) {
        setPosts((prev) => [data.post, ...prev]);
      }
      if (data.offlineQueued) {
        const drafts = await getAllDraftsFromIndexedDB();
        setPendingDraftsCount(drafts.length);
        setOfflineSyncMessage({
          text: 'Post queued as offline draft. Service Worker will auto-sync when online.',
          type: 'info',
        });
        setTimeout(() => setOfflineSyncMessage(null), 5000);
      }
    } catch (networkErr) {
      console.warn('Network offline during post creation. Storing in local IndexedDB drafts:', networkErr);
      const draft: PostDraft = {
        id: 'draft-' + Date.now(),
        content: postData.content,
        mediaType: postData.mediaType || 'none',
        mediaUrl: postData.mediaUrl,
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
            'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
          isVerified: false,
        },
        originalLanguage: draft.originalLanguage,
        content: draft.content,
        mediaType: draft.mediaType,
        mediaUrl: draft.mediaUrl,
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
      setOfflineSyncMessage({
        text: 'Device is offline: Post saved to offline drafts. Will sync automatically when connection restores.',
        type: 'info',
      });
      setTimeout(() => setOfflineSyncMessage(null), 5000);
    }
  };

  const handleGenerateAiAssist = async (description: string, targetLanguage: string) => {
    const res = await fetch('/api/creator/assist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ description, targetLanguage }),
    });
    return await res.json();
  };

  return (
    <div className="min-h-screen bg-[#070b13] text-slate-100 flex flex-col font-sans selection:bg-amber-500/30 selection:text-amber-200">
      {/* PWA Install Banner */}
      <PWAInstallBanner />

      {/* Global Brand Header */}
      <Header
        currentUser={currentUser}
        selectedLanguage={selectedLanguage}
        onLanguageChange={setSelectedLanguage}
        bandwidthMode={bandwidthMode}
        onBandwidthModeChange={handleBandwidthModeChange}
        onOpenTranslateModal={() => setShowTranslateModal(true)}
        onOpenPrivacyCenter={() => setShowPrivacyModal(true)}
        onSwitchUser={handleSwitchUser}
        availableUsers={availableUsers}
        onOpenFounderDashboard={() => setActiveTab('founder')}
      />

      {/* Navigation Sub-bar */}
      <Navigation
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onOpenCreateModal={() => setShowCreateModal(true)}
        currentUser={currentUser}
        activeLiveCount={liveStreams.length}
      />

      {/* PWA Offline & Drafts Sync Status Bar */}
      {(!isOnline || pendingDraftsCount > 0 || offlineSyncMessage) && (
        <div
          className={`border-b px-4 py-2 transition flex flex-wrap items-center justify-between gap-3 text-xs ${
            !isOnline
              ? 'bg-rose-950/40 border-rose-800/40 text-rose-200'
              : offlineSyncMessage?.type === 'success'
              ? 'bg-emerald-950/40 border-emerald-800/40 text-emerald-200'
              : 'bg-amber-950/40 border-amber-800/40 text-amber-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {!isOnline ? (
              <WifiOff className="w-4 h-4 text-rose-400" />
            ) : offlineSyncMessage?.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <Wifi className="w-4 h-4 text-emerald-400" />
            )}

            <span>
              {offlineSyncMessage ? (
                offlineSyncMessage.text
              ) : !isOnline ? (
                <>
                  <strong>Offline Mode:</strong> Viewing cached feed & assets. Created drafts are safely queued.
                </>
              ) : pendingDraftsCount > 0 ? (
                <>
                  <strong>{pendingDraftsCount} offline draft{pendingDraftsCount > 1 ? 's' : ''}</strong> ready to sync.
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

            {offlineSyncMessage && (
              <button
                onClick={() => setOfflineSyncMessage(null)}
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
            onLikePost={handleLikePost}
            onBookmarkPost={handleBookmarkPost}
            onVotePoll={handleVotePoll}
            onTranslatePost={handleTranslatePost}
            onAddComment={handleAddComment}
            commentsByPost={commentsByPost}
            onLoadComments={handleLoadComments}
            onOpenCreateModal={() => setShowCreateModal(true)}
          />
        )}

        {activeTab === 'reels' && (
          <VideoReelsView
            videos={posts}
            currentUser={currentUser}
            selectedLanguage={selectedLanguage}
            onTipCreator={async (authorId, amt) => {
              if (liveStreams[0]) {
                await handleSendTip(liveStreams[0].id, amt);
              }
            }}
          />
        )}

        {activeTab === 'messages' && (
          <MessagesView
            conversations={conversations}
            activeConversationId={activeConversationId}
            onSelectConversation={setActiveConversationId}
            messages={messages}
            currentUser={currentUser}
            onSendMessage={handleSendMessage}
            onStartCall={(participant, isVideo) => setActiveCall({ participant, isVideo })}
            selectedLanguage={selectedLanguage}
          />
        )}

        {activeTab === 'live' && (
          <LiveStreamView
            liveStreams={liveStreams}
            currentUser={currentUser}
            selectedLanguage={selectedLanguage}
            onSendTip={handleSendTip}
          />
        )}

        {activeTab === 'communities' && (
          <CommunitiesView
            communities={communities}
            proposals={proposals}
            currentUser={currentUser}
            onVoteProposal={handleVoteProposal}
          />
        )}

        {activeTab === 'creator' && (
          <CreatorStudioView currentUser={currentUser} onGenerateAiAssist={handleGenerateAiAssist} />
        )}

        {activeTab === 'founder' && (
          <FounderDashboardView
            currentUser={currentUser}
            metrics={metrics}
            onRefreshMetrics={loadMetrics}
          />
        )}
      </main>

      {/* Realtime WebRTC Audio & Video Call Modal */}
      {activeCall && (
        <CallModal
          participant={activeCall.participant}
          isVideo={activeCall.isVideo}
          onEndCall={() => setActiveCall(null)}
          selectedLanguage={selectedLanguage}
        />
      )}

      {/* Standalone World Translate Studio Modal */}
      <WorldTranslateModal
        isOpen={showTranslateModal}
        onClose={() => setShowTranslateModal(false)}
        onPerformTranslate={handleTranslateStandalone}
      />

      {/* Create Post Modal */}
      <CreatePostModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        currentUser={currentUser}
        onSubmitPost={handleCreatePost}
        onGenerateAiAssist={handleGenerateAiAssist}
      />

      {/* Privacy Center & Data Export Modal */}
      <PrivacyCenterModal
        isOpen={showPrivacyModal}
        onClose={() => setShowPrivacyModal(false)}
        currentUser={currentUser}
      />
    </div>
  );
}
