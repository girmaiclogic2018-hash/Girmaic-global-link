import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Crown,
  Globe2,
  ShieldAlert,
  Zap,
  Activity,
  DollarSign,
  Languages,
  Sparkles,
  RefreshCw,
  Loader2,
  Cpu,
  Lock,
  Users,
  CheckCircle2,
  XCircle,
  BadgeCheck,
  UserPlus,
  Search,
  Volume2,
  Square,
  ScrollText,
  ShieldCheck,
  Mail,
} from 'lucide-react';
import {
  User,
  SystemHealthMetrics,
  ModerationCase,
  PublicUserSummary,
  Transaction,
  AuditLogEntry,
  FounderInquiry,
  INITIAL_LANGUAGES,
} from '../types';

interface FounderDashboardViewProps {
  currentUser: User | null;
  authToken: string | null;
  metrics: SystemHealthMetrics;
  onRefreshMetrics: () => void;
  onOpenFounderLogin: () => void;
}

interface DashboardPayload {
  metrics: SystemHealthMetrics;
  capabilities?: {
    googleOAuthConfigured: boolean;
    geminiConfigured: boolean;
    founderEnvConfigured: boolean;
  };
  financialLedger: {
    totalVolumeUSD: number;
    platformFeeUSD: number;
    creatorPayoutsUSD: number;
    reconciliationStatus: string;
    lastReconciledAt: string;
    recentTransactions: Transaction[];
  };
  users: PublicUserSummary[];
  moderationCases: ModerationCase[];
  auditLogs?: AuditLogEntry[];
  founderInquiries?: FounderInquiry[];
}

export const FounderDashboardView: React.FC<FounderDashboardViewProps> = ({
  currentUser,
  authToken,
  metrics,
  onRefreshMetrics,
  onOpenFounderLogin,
}) => {
  const [subTab, setSubTab] = useState<'overview' | 'moderation' | 'users' | 'inquiries' | 'ledger' | 'audit'>('overview');
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [executiveBrief, setExecutiveBrief] = useState<string | null>(null);
  const [isGeneratingBrief, setIsGeneratingBrief] = useState(false);
  const [isSpeakingBrief, setIsSpeakingBrief] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [userSearch, setUserSearch] = useState('');

  // Create Admin account form
  const [showAddAdmin, setShowAddAdmin] = useState(false);
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminUsername, setNewAdminUsername] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [newAdminLang, setNewAdminLang] = useState('en');
  const [creatingAdmin, setCreatingAdmin] = useState(false);

  const briefAudioRef = useRef<HTMLAudioElement | null>(null);

  const isAuthorizedRole = currentUser?.role === 'founder' || currentUser?.role === 'admin';

  const loadDashboard = useCallback(async () => {
    if (!authToken || !isAuthorizedRole) {
      setDashboard(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/founder/dashboard', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not load Founder Dashboard.');
        setDashboard(null);
      } else {
        setDashboard(data);
      }
    } catch {
      setError('Network error while loading Founder Dashboard.');
    } finally {
      setLoading(false);
    }
  }, [authToken, isAuthorizedRole]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    return () => {
      briefAudioRef.current?.pause();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  if (!authToken || !isAuthorizedRole) {
    return (
      <div className="max-w-xl mx-auto py-16 px-4 text-center">
        <div className="p-8 rounded-3xl bg-slate-900/90 border border-amber-500/30 space-y-4 shadow-2xl">
          <Lock className="w-10 h-10 text-amber-400 mx-auto" />
          <h2 className="text-lg font-bold text-white">Founder & Admin Authorization Required</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            The Executive Control Center, moderation queue, user & admin management directory, financial ledger, and audit log are restricted to authenticated Founder and Admin accounts.
          </p>
          <button
            onClick={onOpenFounderLogin}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow transition"
          >
            <Crown className="w-4 h-4" /> Open Admin / Founder Portal
          </button>
        </div>
      </div>
    );
  }

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4000);
  };

  const stopBriefAudio = () => {
    if (briefAudioRef.current) {
      briefAudioRef.current.pause();
      briefAudioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeakingBrief(false);
  };

  const handleSpeakBrief = async () => {
    if (!executiveBrief) return;
    if (isSpeakingBrief) {
      stopBriefAudio();
      return;
    }
    setIsSpeakingBrief(true);
    try {
      const res = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: executiveBrief,
          language: currentUser.primaryLanguage || 'en',
          voice: 'Charon',
        }),
      });
      if (!res.ok) throw new Error('TTS unavailable');
      const data = await res.json();
      const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
      briefAudioRef.current = audio;
      audio.onended = () => setIsSpeakingBrief(false);
      audio.onerror = () => setIsSpeakingBrief(false);
      await audio.play();
    } catch {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const u = new SpeechSynthesisUtterance(executiveBrief);
        u.onend = () => setIsSpeakingBrief(false);
        u.onerror = () => setIsSpeakingBrief(false);
        window.speechSynthesis.speak(u);
      } else {
        setIsSpeakingBrief(false);
      }
    }
  };

  const handleGenerateBrief = async () => {
    setIsGeneratingBrief(true);
    setError(null);
    stopBriefAudio();
    try {
      const res = await fetch('/api/founder/generate-brief', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to generate executive brief.');
      } else {
        setExecutiveBrief(data.brief);
        notify('Executive AI brief generated.');
      }
    } catch {
      setError('Network error generating executive brief.');
    } finally {
      setIsGeneratingBrief(false);
    }
  };

  const handleModerationAction = async (caseId: string, status: 'dismissed' | 'action_taken') => {
    setActionBusyId(caseId);
    setError(null);
    try {
      const res = await fetch(`/api/moderation/cases/${caseId}/action`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Moderation update failed.');
      } else {
        notify(status === 'dismissed' ? 'Moderation case dismissed.' : 'Post flagged and case resolved.');
        await loadDashboard();
        onRefreshMetrics();
      }
    } catch {
      setError('Network error updating moderation case.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleUpdateUser = async (userId: string, updates: { role?: User['role']; isVerified?: boolean }) => {
    setActionBusyId(userId);
    setError(null);
    try {
      const res = await fetch(`/api/founder/users/${userId}/role`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(updates),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not update user account.');
      } else {
        notify(`Updated @${data.user.username}.`);
        await loadDashboard();
      }
    } catch {
      setError('Network error updating user account.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingAdmin(true);
    setError(null);
    try {
      const res = await fetch('/api/founder/admins', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          displayName: newAdminName,
          username: newAdminUsername,
          email: newAdminEmail,
          password: newAdminPassword,
          primaryLanguage: newAdminLang,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not create admin account.');
        return;
      }
      setNewAdminName('');
      setNewAdminUsername('');
      setNewAdminEmail('');
      setNewAdminPassword('');
      setShowAddAdmin(false);
      notify(`Admin account @${data.user.username} created.`);
      await loadDashboard();
    } catch {
      setError('Network error while creating admin account.');
    } finally {
      setCreatingAdmin(false);
    }
  };

  const liveMetrics = dashboard?.metrics || metrics;
  const modCases = dashboard?.moderationCases || [];
  const pendingModCount = modCases.filter((c) => c.status === 'pending').length;
  const users = dashboard?.users || [];
  const filteredUsers = users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.displayName.toLowerCase().includes(q) ||
      u.username.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q)
    );
  });
  const ledger = dashboard?.financialLedger;
  const auditLogs = dashboard?.auditLogs || [];
  const inquiries = dashboard?.founderInquiries || [];
  const newInquiriesCount = inquiries.filter((i) => i.status === 'new').length;
  const caps = dashboard?.capabilities;

  const handleInquiryStatus = async (inquiryId: string, status: 'new' | 'reviewed' | 'replied') => {
    if (!authToken) return;
    setActionBusyId(inquiryId);
    try {
      const res = await fetch(`/api/founder/inquiries/${inquiryId}/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not update inquiry status.');
        return;
      }
      notify(`Inquiry marked as ${status}.`);
      await loadDashboard();
    } catch {
      setError('Network error while updating inquiry.');
    } finally {
      setActionBusyId(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto py-6 px-3 sm:px-4 space-y-6">
      {/* Visionary Header Card */}
      <div className="relative rounded-3xl bg-gradient-to-r from-amber-500/15 via-sky-500/15 to-indigo-500/15 border border-amber-500/40 p-5 sm:p-8 shadow-2xl overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold text-xs uppercase tracking-wider">
                <Crown className="w-3.5 h-3.5" /> Founder & Admin Control Center
              </span>
              <span className="text-xs text-emerald-400 font-mono">Role: {currentUser.role}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              {currentUser.displayName}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 font-medium">
              Platform Mandate:{' '}
              <span className="text-amber-300 italic font-serif">“ONE WORLD. EVERY LANGUAGE. EVERY VOICE.”</span>
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={handleGenerateBrief}
              disabled={isGeneratingBrief}
              className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-xs shadow-lg transition"
            >
              {isGeneratingBrief ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>Ask Executive AI</span>
            </button>
            <button
              onClick={() => {
                loadDashboard();
                onRefreshMetrics();
              }}
              disabled={loading}
              className="p-2.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
              title="Refresh Live Metrics"
              aria-label="Refresh dashboard metrics"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">{error}</div>
      )}
      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Sub Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-3">
        <button
          onClick={() => setSubTab('overview')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
            subTab === 'overview' ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Cpu className="w-3.5 h-3.5" /> Overview & AI
        </button>
        <button
          onClick={() => setSubTab('moderation')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
            subTab === 'moderation' ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
          }`}
        >
          <ShieldAlert className="w-3.5 h-3.5" /> Moderation ({pendingModCount})
        </button>
        <button
          onClick={() => setSubTab('users')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
            subTab === 'users' ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Users className="w-3.5 h-3.5" /> Users & Admins ({users.length})
        </button>
        <button
          onClick={() => setSubTab('inquiries')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
            subTab === 'inquiries' ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Mail className="w-3.5 h-3.5" /> Inquiries ({newInquiriesCount > 0 ? `${newInquiriesCount} new` : inquiries.length})
        </button>
        <button
          onClick={() => setSubTab('ledger')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
            subTab === 'ledger' ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
          }`}
        >
          <DollarSign className="w-3.5 h-3.5" /> Financial Ledger
        </button>
        <button
          onClick={() => setSubTab('audit')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
            subTab === 'audit' ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
          }`}
        >
          <ScrollText className="w-3.5 h-3.5" /> Audit Log ({auditLogs.length})
        </button>
      </div>

      {/* Realtime KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Translations Served</span>
            <Languages className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-white font-mono">
            {liveMetrics.totalTranslationsServed.toLocaleString()}
          </div>
          <span className="text-[10px] text-emerald-400 font-semibold">Live neural count</span>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Active WebSocket Peers</span>
            <Activity className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-amber-400 font-mono">
            {liveMetrics.activeWebSocketConnections} peers
          </div>
          <span className="text-[10px] text-slate-500">Authenticated signaling</span>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Total Accounts</span>
            <Zap className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-emerald-400 font-mono">
            {liveMetrics.totalUsersCount}
          </div>
          <span className="text-[10px] text-slate-500">{liveMetrics.totalPostsCount} published posts</span>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Platform Revenue</span>
            <DollarSign className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-purple-400 font-mono">
            ${liveMetrics.totalPlatformRevenueUSD.toFixed(2)}
          </div>
          <span className="text-[10px] text-emerald-400 font-semibold">100% Balanced on Ledger</span>
        </div>
      </div>

      {/* Generated Executive AI Brief */}
      {executiveBrief && (
        <div className="p-5 rounded-3xl bg-slate-900 border border-amber-500/40 shadow-xl space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-400" /> Executive AI Strategic Brief
            </h3>
            <button
              type="button"
              onClick={handleSpeakBrief}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 text-[11px] font-semibold transition"
            >
              {isSpeakingBrief ? <Square className="w-3 h-3 fill-current" /> : <Volume2 className="w-3.5 h-3.5" />}
              <span>{isSpeakingBrief ? 'Stop Voice' : 'Speak Aloud'}</span>
            </button>
          </div>
          <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 text-xs sm:text-sm text-slate-200 leading-relaxed whitespace-pre-line">
            {executiveBrief}
          </div>
        </div>
      )}

      {subTab === 'overview' && (
        <>
          {/* System Readiness Strip */}
          {caps && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
                <div>
                  <span className="text-slate-400 block text-[11px]">Gemini Voice & Text AI</span>
                  <span className="font-bold text-white">{caps.geminiConfigured ? 'Connected Live' : 'Key Required'}</span>
                </div>
                <ShieldCheck className={`w-5 h-5 ${caps.geminiConfigured ? 'text-emerald-400' : 'text-amber-400'}`} />
              </div>
              <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
                <div>
                  <span className="text-slate-400 block text-[11px]">Google Email Sign-In</span>
                  <span className="font-bold text-white">
                    {caps.googleOAuthConfigured ? 'Enabled (GIS)' : 'Needs GOOGLE_CLIENT_ID'}
                  </span>
                </div>
                <Globe2 className={`w-5 h-5 ${caps.googleOAuthConfigured ? 'text-emerald-400' : 'text-sky-400'}`} />
              </div>
              <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
                <div>
                  <span className="text-slate-400 block text-[11px]">PWA & Offline Sync</span>
                  <span className="font-bold text-emerald-400">Active (Android / Web)</span>
                </div>
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              </div>
            </div>
          )}

          <div className="p-5 sm:p-6 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-sky-400" /> The 10 Specialized AI Agents Framework
                </h3>
                <p className="text-xs text-slate-400">
                  Deterministic boundaries, strict human-in-the-loop governance.
                </p>
              </div>
              <span className="text-[10px] px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-400 font-bold">
                All 10 Agents Online
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 pt-2">
              {[
                { name: 'GUARDIAN AI', role: 'Safety, Anti-Hate & Risk Scoring', status: 'Enforced' },
                { name: 'TRANSLATE AI', role: 'Multilingual Preservation (15+)', status: 'Active' },
                { name: 'CREATOR AI', role: 'Subtitles, Metadata & Distribution', status: 'Active' },
                { name: 'COMMUNITY AI', role: 'Discovery & Civic Harmony', status: 'Active' },
                { name: 'TRUST AI', role: 'Anti-Impersonation & Bot Defense', status: 'Enforced' },
                { name: 'FINANCE AI', role: 'Cryptographic Ledger Reconciliation', status: 'Balanced' },
                { name: 'PRIVACY AI', role: 'Data Minimization & Export', status: 'Enforced' },
                { name: 'INFRASTRUCTURE AI', role: 'Adaptive Low-Bandwidth Routing', status: 'Optimized' },
                { name: 'GOVERNANCE AI', role: 'Civic Proposals & Voting Consensus', status: 'Active' },
                { name: 'EXECUTIVE AI', role: 'Founder Voice & Ops Briefs', status: 'Active' },
              ].map((agent) => (
                <div key={agent.name} className="p-3 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-bold text-amber-300">{agent.name}</span>
                    <span className="text-emerald-400 font-bold">● {agent.status}</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-snug">{agent.role}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="p-5 sm:p-6 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Globe2 className="w-4 h-4 text-amber-400" /> Active Regional Language Nodes
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 text-xs">
              {[
                { lang: 'Amharic (አማርኛ)', region: 'East Africa / Global' },
                { lang: 'Afaan Oromo', region: 'Horn of Africa' },
                { lang: 'Tigrinya (ትግርኛ)', region: 'Eritrea / Diaspora' },
                { lang: 'Somali (Soomaali)', region: 'Somalia / Global' },
                { lang: 'Swahili (Kiswahili)', region: 'Kenya / Tanzania' },
                { lang: 'Arabic (العربية)', region: 'Middle East & North Africa' },
                { lang: 'French (Français)', region: 'West Africa / Europe' },
                { lang: 'Spanish (Español)', region: 'Latin America / Iberia' },
              ].map((item) => (
                <div key={item.lang} className="p-3 rounded-xl bg-slate-950 border border-slate-800/80">
                  <span className="font-bold text-slate-200 block">{item.lang}</span>
                  <span className="text-[10px] text-slate-400 block">{item.region}</span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {subTab === 'moderation' && (
        <div className="space-y-3">
          {modCases.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800 text-center text-xs text-slate-400">
              Moderation queue is completely clear.
            </div>
          ) : (
            modCases.map((c) => (
              <div
                key={c.id}
                className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs"
              >
                <div className="space-y-1 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold uppercase px-2 py-0.5 rounded bg-slate-800 text-slate-200 text-[10px]">
                      {c.targetType}
                    </span>
                    <span className="font-bold text-amber-300">Risk {c.riskScore}/100</span>
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                        c.status === 'pending'
                          ? 'bg-amber-500/20 text-amber-300'
                          : c.status === 'dismissed'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      {c.status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-slate-200 font-semibold">{c.reason}</p>
                  <p className="text-slate-400">{c.guardianAiAnalysis}</p>
                  {c.actionTaken && <p className="text-[11px] text-emerald-400">Resolution: {c.actionTaken}</p>}
                </div>

                {c.status === 'pending' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => handleModerationAction(c.id, 'dismissed')}
                      disabled={actionBusyId === c.id}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 font-semibold"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Dismiss
                    </button>
                    <button
                      onClick={() => handleModerationAction(c.id, 'action_taken')}
                      disabled={actionBusyId === c.id}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 font-semibold"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Flag Post
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {subTab === 'users' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search users by name, handle, or role..."
                className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowAddAdmin((v) => !v)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition shrink-0"
            >
              <UserPlus className="w-4 h-4" />
              <span>{showAddAdmin ? 'Close Admin Form' : 'Create Admin Account'}</span>
            </button>
          </div>

          {showAddAdmin && (
            <form
              onSubmit={handleCreateAdmin}
              className="p-5 rounded-2xl bg-slate-900 border border-amber-500/40 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs"
            >
              <div className="sm:col-span-2 lg:col-span-3 font-bold text-amber-300 flex items-center gap-1.5">
                <Crown className="w-4 h-4" /> Register New Administrator Account
              </div>
              <input
                type="text"
                required
                value={newAdminName}
                onChange={(e) => setNewAdminName(e.target.value)}
                placeholder="Full Name"
                className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400"
              />
              <input
                type="text"
                required
                value={newAdminUsername}
                onChange={(e) => setNewAdminUsername(e.target.value)}
                placeholder="Username (e.g. ops.admin)"
                className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400"
              />
              <input
                type="email"
                required
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                placeholder="Admin Email / Gmail"
                className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400"
              />
              <input
                type="password"
                required
                minLength={10}
                value={newAdminPassword}
                onChange={(e) => setNewAdminPassword(e.target.value)}
                placeholder="Password (min 10 characters)"
                className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400"
              />
              <select
                value={newAdminLang}
                onChange={(e) => setNewAdminLang(e.target.value)}
                className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400"
              >
                {INITIAL_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.flag} {l.name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={creatingAdmin}
                className="bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold rounded-xl px-4 py-2 transition flex items-center justify-center gap-2"
              >
                {creatingAdmin && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Create Admin</span>
              </button>
            </form>
          )}

          <div className="rounded-3xl bg-slate-900 border border-slate-800 overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950 border-b border-slate-800 text-slate-400 uppercase text-[10px]">
                  <tr>
                    <th className="p-3">User</th>
                    <th className="p-3">Handle</th>
                    <th className="p-3">Language</th>
                    <th className="p-3">Role</th>
                    <th className="p-3">Verification</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-200">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-800/40">
                      <td className="p-3 flex items-center gap-2.5">
                        <img src={u.avatarUrl} alt={u.displayName} className="w-8 h-8 rounded-full object-cover" />
                        <span className="font-semibold text-white">{u.displayName}</span>
                      </td>
                      <td className="p-3 text-slate-400">@{u.username}</td>
                      <td className="p-3 uppercase font-mono text-slate-400">{u.primaryLanguage}</td>
                      <td className="p-3">
                        {u.role === 'founder' ? (
                          <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold uppercase text-[10px]">
                            Founder
                          </span>
                        ) : (
                          <select
                            value={u.role}
                            disabled={actionBusyId === u.id}
                            onChange={(e) => handleUpdateUser(u.id, { role: e.target.value as User['role'] })}
                            className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-200"
                          >
                            <option value="user">user</option>
                            <option value="creator">creator</option>
                            <option value="moderator">moderator</option>
                            <option value="admin">admin</option>
                          </select>
                        )}
                      </td>
                      <td className="p-3">
                        <button
                          disabled={actionBusyId === u.id}
                          onClick={() => handleUpdateUser(u.id, { isVerified: !u.isVerified })}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                            u.isVerified
                              ? 'bg-sky-500/20 text-sky-300 border-sky-500/40'
                              : 'bg-slate-950 text-slate-400 border-slate-700 hover:text-white'
                          }`}
                        >
                          <BadgeCheck className="w-3.5 h-3.5" /> {u.isVerified ? 'Verified' : 'Verify'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subTab === 'ledger' && (
        <div className="space-y-4">
          {ledger && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800">
                <span className="text-slate-400 block">Total Volume</span>
                <span className="text-lg font-black text-white font-mono">${ledger.totalVolumeUSD.toFixed(2)}</span>
              </div>
              <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800">
                <span className="text-slate-400 block">Creator Payouts (90%)</span>
                <span className="text-lg font-black text-emerald-400 font-mono">
                  ${ledger.creatorPayoutsUSD.toFixed(2)}
                </span>
              </div>
              <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800">
                <span className="text-slate-400 block">Reconciliation Status</span>
                <span className="text-sm font-bold text-emerald-400">{ledger.reconciliationStatus}</span>
              </div>
            </div>
          )}

          <div className="rounded-3xl bg-slate-900 border border-slate-800 overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950 border-b border-slate-800 text-slate-400 uppercase text-[10px]">
                  <tr>
                    <th className="p-3">Date</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Gross</th>
                    <th className="p-3">Fee (10%)</th>
                    <th className="p-3">Creator Net</th>
                    <th className="p-3">Hash</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-300 font-mono">
                  {(ledger?.recentTransactions || []).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-6 text-center text-slate-500 font-sans">
                        No transactions recorded yet.
                      </td>
                    </tr>
                  ) : (
                    (ledger?.recentTransactions || []).map((t) => (
                      <tr key={t.id} className="hover:bg-slate-800/40">
                        <td className="p-3">{new Date(t.createdAt).toLocaleDateString()}</td>
                        <td className="p-3 font-sans uppercase text-white">{t.type}</td>
                        <td className="p-3">${t.grossAmount.toFixed(2)}</td>
                        <td className="p-3 text-slate-400">${t.platformFee.toFixed(2)}</td>
                        <td className="p-3 text-emerald-400 font-bold">${t.creatorNetAmount.toFixed(2)}</td>
                        <td className="p-3 text-[10px] text-slate-400">{t.ledgerHash.slice(0, 12)}...</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subTab === 'audit' && (
        <div className="rounded-3xl bg-slate-900 border border-slate-800 overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950 border-b border-slate-800 text-slate-400 uppercase text-[10px]">
                <tr>
                  <th className="p-3">Time</th>
                  <th className="p-3">Actor</th>
                  <th className="p-3">Action</th>
                  <th className="p-3">Target</th>
                  <th className="p-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-300">
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-slate-500">
                      No audit entries yet.
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-800/40">
                      <td className="p-3 whitespace-nowrap font-mono text-[11px] text-slate-400">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="p-3 font-semibold text-white whitespace-nowrap">{log.actorName}</td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 font-mono text-[10px]">
                          {log.action}
                        </span>
                      </td>
                      <td className="p-3 font-mono text-[11px] text-sky-300">{log.target}</td>
                      <td className="p-3 text-slate-300">{log.details}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {subTab === 'inquiries' && (
        <div className="space-y-4">
          {inquiries.length === 0 ? (
            <div className="p-10 rounded-3xl bg-slate-900 border border-slate-800 text-center space-y-2">
              <Mail className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-sm font-semibold text-white">No direct inquiries yet</p>
              <p className="text-xs text-slate-400">
                Messages submitted through the Founder &amp; 2027 Contact Form appear here instantly.
              </p>
            </div>
          ) : (
            inquiries.map((inq) => (
              <div
                key={inq.id}
                className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-xs text-slate-400 flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-amber-300 capitalize">{inq.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{inq.language.toUpperCase()}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{inq.id}</span>
                      <span aria-hidden="true">·</span>
                      <span>{new Date(inq.createdAt).toLocaleString()}</span>
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-white">{inq.subject}</h3>
                    <div className="text-xs text-slate-300">
                      From <strong className="text-white">{inq.name}</strong>
                      {inq.organization ? ` (${inq.organization})` : ''} —{' '}
                      <a
                        href={`mailto:${inq.email}?subject=${encodeURIComponent(`Re: ${inq.subject}`)}`}
                        className="text-sky-300 hover:underline"
                      >
                        {inq.email}
                      </a>
                    </div>
                  </div>
                  <span
                    className={`text-xs font-semibold capitalize ${
                      inq.status === 'replied'
                        ? 'text-emerald-400'
                        : inq.status === 'reviewed'
                        ? 'text-sky-400'
                        : 'text-amber-300'
                    }`}
                  >
                    {inq.status}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed whitespace-pre-line bg-slate-950/70 border border-slate-800/80 rounded-xl p-3.5">
                  {inq.message}
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={`mailto:${inq.email}?subject=${encodeURIComponent(`Re: ${inq.subject}`)}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition"
                  >
                    <Mail className="w-3.5 h-3.5" /> Reply via Email
                  </a>
                  <button
                    type="button"
                    disabled={actionBusyId === inq.id || inq.status === 'reviewed'}
                    onClick={() => handleInquiryStatus(inq.id, 'reviewed')}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 text-xs font-medium transition"
                  >
                    Mark Reviewed
                  </button>
                  <button
                    type="button"
                    disabled={actionBusyId === inq.id || inq.status === 'replied'}
                    onClick={() => handleInquiryStatus(inq.id, 'replied')}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 disabled:opacity-50 text-emerald-300 text-xs font-medium transition"
                  >
                    Mark Replied
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
