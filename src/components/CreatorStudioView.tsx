import React, { useState } from 'react';
import {
  Sparkles,
  DollarSign,
  TrendingUp,
  Users,
  Eye,
  ShieldCheck,
  Languages,
  CheckCircle2,
  Copy,
  Check,
  Send,
  Loader2,
} from 'lucide-react';
import { User } from '../types';

interface CreatorStudioViewProps {
  currentUser: User | null;
  onGenerateAiAssist: (description: string, targetLanguage: string) => Promise<any>;
}

export const CreatorStudioView: React.FC<CreatorStudioViewProps> = ({
  currentUser,
  onGenerateAiAssist,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'analytics' | 'ledger' | 'ai-studio'>('analytics');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLanguage, setAiLanguage] = useState('en');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<any | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const stats = {
    followers: currentUser?.followerCount || 24800,
    grossRevenue: 6090.0,
    monthlyRevenue: 1240.0,
    subscriberCount: 382,
    impressions: '94.8K',
  };

  const sampleLedger = [
    {
      id: 'tx-ledger-881',
      date: '2026-03-15',
      type: 'Live Stream Tip',
      gross: 25.0,
      fee: 2.5,
      net: 22.5,
      hash: '9f83a8b7245b0a34b22c7102e3b8a4f103b447814981d3923c8e5476a081aef1',
    },
    {
      id: 'tx-ledger-882',
      date: '2026-03-14',
      type: 'Supporter Tier Sub',
      gross: 9.99,
      fee: 0.99,
      net: 9.0,
      hash: '3e41ab78c01d9f826315ef987654a321908bcda12480017ea65239e019b88231',
    },
    {
      id: 'tx-ledger-883',
      date: '2026-03-12',
      type: 'Community Bounty Grant',
      gross: 100.0,
      fee: 10.0,
      net: 90.0,
      hash: '57a09148d21b06981273549210ebfac719468204918237581298450912abced8',
    },
  ];

  const handleGenerateAi = async () => {
    if (!aiPrompt.trim()) return;
    setAiLoading(true);
    try {
      const res = await onGenerateAiAssist(aiPrompt, aiLanguage);
      setAiResult(res);
    } finally {
      setAiLoading(false);
    }
  };

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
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

        {/* Subtabs */}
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
          {/* Top KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
              <span className="text-[11px] text-slate-400 font-medium">Wallet Balance</span>
              <div className="text-xl font-extrabold text-emerald-400 font-mono">
                ${currentUser?.walletBalance.toFixed(2) || '4,850.00'}
              </div>
              <span className="text-[10px] text-slate-500 block">Available for instant wire</span>
            </div>

            <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
              <span className="text-[11px] text-slate-400 font-medium">Monthly Gross</span>
              <div className="text-xl font-extrabold text-white font-mono">${stats.monthlyRevenue.toFixed(2)}</div>
              <span className="text-[10px] text-emerald-400 block">+18% vs last cycle</span>
            </div>

            <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
              <span className="text-[11px] text-slate-400 font-medium">Subscribers</span>
              <div className="text-xl font-extrabold text-amber-400 font-mono">{stats.subscriberCount}</div>
              <span className="text-[10px] text-slate-500 block">Multilingual supporters</span>
            </div>

            <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
              <span className="text-[11px] text-slate-400 font-medium">Global Impressions</span>
              <div className="text-xl font-extrabold text-sky-400 font-mono">{stats.impressions}</div>
              <span className="text-[10px] text-slate-500 block">Across 15 languages</span>
            </div>
          </div>

          {/* Linguistic Reach Distribution */}
          <div className="p-5 rounded-3xl bg-slate-900/80 border border-slate-800 space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Languages className="w-4 h-4 text-sky-400" /> Audience Linguistic Reach
            </h3>
            <p className="text-xs text-slate-400">
              Because GIRMAIC WORLDLINK auto-translates your content, your stories are consumed globally:
            </p>

            <div className="space-y-3 pt-2">
              {[
                { name: 'English', pct: 34, color: 'bg-sky-500' },
                { name: 'Amharic (አማርኛ)', pct: 26, color: 'bg-amber-500' },
                { name: 'Swahili (Kiswahili)', pct: 18, color: 'bg-emerald-500' },
                { name: 'French (Français)', pct: 12, color: 'bg-indigo-500' },
                { name: 'Arabic (العربية)', pct: 10, color: 'bg-purple-500' },
              ].map((lang) => (
                <div key={lang.name} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300 font-medium">{lang.name}</span>
                    <span className="text-slate-400 font-mono">{lang.pct}%</span>
                  </div>
                  <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                    <div className={`${lang.color} h-full rounded-full`} style={{ width: `${lang.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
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
                    <th className="p-3">Gross</th>
                    <th className="p-3">Platform Fee (10%)</th>
                    <th className="p-3">Creator Net (90%)</th>
                    <th className="p-3">Block Hash</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-300 font-mono">
                  {sampleLedger.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-800/40 transition">
                      <td className="p-3">{row.date}</td>
                      <td className="p-3 font-sans font-medium text-white">{row.type}</td>
                      <td className="p-3 font-bold text-slate-200">${row.gross.toFixed(2)}</td>
                      <td className="p-3 text-slate-400">${row.fee.toFixed(2)}</td>
                      <td className="p-3 font-bold text-emerald-400">${row.net.toFixed(2)}</td>
                      <td className="p-3 text-[10px] text-slate-400">
                        {row.hash.slice(0, 16)}...{row.hash.slice(-8)}
                      </td>
                    </tr>
                  ))}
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
              Generate optimized captions, timed subtitles, cultural hashtags, and title variants powered by Gemini.
            </p>
          </div>

          <div className="space-y-3">
            <textarea
              rows={3}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="Describe your upcoming video, story, or discussion (e.g. 'A documentary about traditional coffee ceremonies in Harar and modern youth innovators')..."
              className="w-full bg-slate-800 border border-slate-700 rounded-2xl p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
            />

            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">Target Language: English + Global Auto-Translate</span>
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

          {/* AI Result Card */}
          {aiResult && (
            <div className="p-4 rounded-2xl bg-slate-950 border border-sky-500/30 space-y-4 text-xs">
              <div className="flex items-center justify-between text-sky-400 font-bold text-xs">
                <span>AI Generated Package</span>
                <span className="text-[10px] text-slate-400">Gemini 3.8 Flash</span>
              </div>

              {/* Title Variants */}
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

              {/* Captions */}
              <div className="space-y-1">
                <span className="font-semibold text-amber-300">Caption:</span>
                <p className="p-2.5 rounded-xl bg-slate-900 text-slate-200">{aiResult.captions}</p>
              </div>

              {/* Suggested Tags */}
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
