import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  ShieldCheck,
  Languages,
  Copy,
  Check,
  Loader2,
  LogIn,
  Lock,
} from 'lucide-react';
import { User, INITIAL_LANGUAGES, Transaction } from '../types';

interface CreatorStudioViewProps {
  currentUser: User | null;
  authToken: string | null;
  onOpenAuthModal: () => void;
  onGenerateAiAssist: (description: string, targetLanguage: string) => Promise<any>;
}

interface CreatorApiStats {
  totalFollowers: number;
  walletBalance: number;
  monthlyRevenue: number;
  grossRevenueToDate: number;
  subscriberCount: number;
  tipsReceivedCount: number;
  impressionsCount: number;
  topAudienceLanguages: Array<{ lang: string; percentage: number }>;
}

const LANG_COLORS = ['bg-sky-500', 'bg-amber-500', 'bg-emerald-500', 'bg-indigo-500', 'bg-purple-500'];

export const CreatorStudioView: React.FC<CreatorStudioViewProps> = ({
  currentUser,
  authToken,
  onOpenAuthModal,
  onGenerateAiAssist,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'analytics' | 'ledger' | 'ai-studio'>('analytics');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLanguage, setAiLanguage] = useState(currentUser?.primaryLanguage || 'en');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<any | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [stats, setStats] = useState<CreatorApiStats | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loadingStats, setLoadingStats] = useState(false);

  useEffect(() => {
    if (!authToken || !currentUser) {
      setStats(null);
      setTransactions([]);
      return;
    }

    let cancelled = false;
    setLoadingStats(true);
    fetch('/api/creator/stats', {
      headers: { Authorization: `Bearer ${authToken}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) {
          setStats(data.stats);
          setTransactions(Array.isArray(data.transactions) ? data.transactions : []);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingStats(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authToken, currentUser?.id]);

  if (!currentUser || !authToken) {
    return (
      <div className="max-w-xl mx-auto py-16 px-4 text-center">
        <div className="p-8 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-4 shadow-2xl">
          <Lock className="w-10 h-10 text-amber-400 mx-auto" />
          <h2 className="text-lg font-bold text-white">Creator Studio & Ledger</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Sign in to view your live audience analytics, immutable payout history, and multilingual Creator AI tools.
          </p>
          <button
            onClick={onOpenAuthModal}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow transition"
          >
            <LogIn className="w-4 h-4" /> Sign In to Creator Studio
          </button>
        </div>
      </div>
    );
  }

  const handleGenerateAi = async () => {
    if (!aiPrompt.trim()) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await onGenerateAiAssist(aiPrompt, aiLanguage);
      if (res?.error) {
        setAiError(res.error);
      } else {
        setAiResult(res);
      }
    } catch {
      setAiError('Creator AI request failed. Please try again.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  return (
    <div className="max-w-6xl mx-auto py-6 px-4 space-y-6">
      {/* Studio Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-white">Creator Studio & Transparent Economics</h1>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold">
              90% Payout Standard
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Every transaction is recorded on our immutable cryptographic ledger with zero hidden deductions.
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-slate-900 p-1 rounded-2xl border border-slate-800">
          <button
            onClick={() => setActiveSubTab('analytics')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
              activeSubTab === 'analytics' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
            }`}
          >
            Analytics
          </button>
          <button
            onClick={() => setActiveSubTab('ledger')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
              activeSubTab === 'ledger' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
            }`}
          >
            Immutable Ledger
          </button>
          <button
            onClick={() => setActiveSubTab('ai-studio')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition flex items-center gap-1 ${
              activeSubTab === 'ai-studio' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-sky-400" /> Creator AI Tools
          </button>
        </div>
      </div>

      {activeSubTab === 'analytics' && (
        <div className="space-y-6">
          {loadingStats ? (
            <div className="p-8 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-amber-400" /> Loading your live creator metrics...
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
                  <span className="text-[11px] text-slate-400 font-medium">Wallet Balance</span>
                  <div className="text-xl font-extrabold text-emerald-400 font-mono">
                    ${(stats?.walletBalance ?? currentUser.walletBalance).toFixed(2)}
                  </div>
                  <span className="text-[10px] text-slate-500 block">Live account balance</span>
                </div>

                <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
                  <span className="text-[11px] text-slate-400 font-medium">Net Earned</span>
                  <div className="text-xl font-extrabold text-white font-mono">
                    ${(stats?.grossRevenueToDate ?? 0).toFixed(2)}
                  </div>
                  <span className="text-[10px] text-emerald-400 block">
                    {stats?.tipsReceivedCount ?? 0} incoming transactions
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
                  <span className="text-[11px] text-slate-400 font-medium">Subscribers</span>
                  <div className="text-xl font-extrabold text-amber-400 font-mono">
                    {stats?.subscriberCount ?? 0}
                  </div>
                  <span className="text-[10px] text-slate-500 block">Multilingual supporters</span>
                </div>

                <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
                  <span className="text-[11px] text-slate-400 font-medium">Global Impressions</span>
                  <div className="text-xl font-extrabold text-sky-400 font-mono">
                    {(stats?.impressionsCount ?? 0).toLocaleString()}
                  </div>
                  <span className="text-[10px] text-slate-500 block">Across 15 languages</span>
                </div>
              </div>

              <div className="p-5 rounded-3xl bg-slate-900/80 border border-slate-800 space-y-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Languages className="w-4 h-4 text-sky-400" /> Audience Linguistic Reach
                </h3>
                <div className="space-y-3 pt-2">
                  {(stats?.topAudienceLanguages || []).map((lang, idx) => (
                    <div key={lang.lang} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-300 font-medium">{lang.lang}</span>
                        <span className="text-slate-400 font-mono">{lang.percentage}%</span>
                      </div>
                      <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className={`${LANG_COLORS[idx % LANG_COLORS.length]} h-full rounded-full`}
                          style={{ width: `${lang.percentage}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {activeSubTab === 'ledger' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-emerald-950/20 border border-emerald-500/30 text-xs text-emerald-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>
                <strong>Zero-Tampering Ledger:</strong> Every tip, grant, and subscription is hashed with SHA-256.
                Creators receive 90% net with no opaque intermediary cuts.
              </span>
            </div>
          </div>

          <div className="rounded-3xl bg-slate-900 border border-slate-800 overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950 border-b border-slate-800 text-slate-400 uppercase text-[10px]">
                  <tr>
                    <th className="p-3">Date</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Memo</th>
                    <th className="p-3">Gross</th>
                    <th className="p-3">Fee (10%)</th>
                    <th className="p-3">Net (90%)</th>
                    <th className="p-3">Block Hash</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-300 font-mono">
                  {transactions.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-6 text-center text-slate-500 font-sans">
                        No transactions recorded for your account yet.
                      </td>
                    </tr>
                  ) : (
                    transactions.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-800/40 transition">
                        <td className="p-3">{new Date(row.createdAt).toLocaleDateString()}</td>
                        <td className="p-3 font-sans font-medium text-white uppercase">{row.type}</td>
                        <td className="p-3 font-sans text-slate-300 max-w-[220px] truncate">{row.memo || '—'}</td>
                        <td className="p-3 font-bold text-slate-200">${row.grossAmount.toFixed(2)}</td>
                        <td className="p-3 text-slate-400">${row.platformFee.toFixed(2)}</td>
                        <td className="p-3 font-bold text-emerald-400">${row.creatorNetAmount.toFixed(2)}</td>
                        <td className="p-3 text-[10px] text-slate-400">
                          {row.ledgerHash.slice(0, 12)}...{row.ledgerHash.slice(-6)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeSubTab === 'ai-studio' && (
        <div className="rounded-3xl bg-slate-900/90 border border-slate-800 p-6 space-y-5 shadow-xl">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-sky-400" /> CREATOR AI: Multilingual Production Assistant
            </h3>
            <p className="text-xs text-slate-400">
              Generate optimized captions, hashtags, and title variants in your target language.
            </p>
          </div>

          <div className="space-y-3">
            <textarea
              rows={3}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="Describe your upcoming video, story, or discussion..."
              className="w-full bg-slate-800 border border-slate-700 rounded-2xl p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
            />

            {aiError && (
              <div className="p-2.5 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
                {aiError}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span>Target Language:</span>
                <select
                  value={aiLanguage}
                  onChange={(e) => setAiLanguage(e.target.value)}
                  className="bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-amber-300 font-semibold focus:outline-none"
                >
                  {INITIAL_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.flag} {l.name}
                    </option>
                  ))}
                </select>
              </div>
              <button
                onClick={handleGenerateAi}
                disabled={aiLoading || !aiPrompt.trim()}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-xs shadow transition"
              >
                {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>Generate Creator Package</span>
              </button>
            </div>
          </div>

          {aiResult && (
            <div className="p-4 rounded-2xl bg-slate-950 border border-sky-500/30 space-y-4 text-xs">
              <div className="flex items-center justify-between text-sky-400 font-bold text-xs">
                <span>AI Generated Package</span>
                <span className="text-[10px] text-slate-400 uppercase">{aiLanguage}</span>
              </div>

              <div className="space-y-1">
                <span className="font-semibold text-amber-300">Recommended Title Variants:</span>
                <div className="space-y-1 pl-2">
                  {aiResult.titleVariants?.map((t: string, i: number) => (
                    <div key={i} className="text-slate-300 flex items-center justify-between">
                      <span>• {t}</span>
                      <button
                        onClick={() => handleCopy(t, `title-${i}`)}
                        className="text-[10px] text-slate-500 hover:text-white"
                      >
                        {copiedKey === `title-${i}` ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <span className="font-semibold text-amber-300">Caption:</span>
                <p className="p-2.5 rounded-xl bg-slate-900 text-slate-200">{aiResult.captions}</p>
              </div>

              <div className="space-y-1">
                <span className="font-semibold text-amber-300">Hashtags:</span>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {aiResult.suggestedTags?.map((tag: string) => (
                    <span key={tag} className="px-2 py-0.5 rounded bg-sky-950 text-sky-300 border border-sky-800 text-[11px]">
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
