import React, { useState, useEffect } from 'react';
import {
  Crown,
  Award,
  Globe2,
  ShieldCheck,
  Zap,
  Activity,
  DollarSign,
  Languages,
  Sparkles,
  Server,
  FileCheck2,
  RefreshCw,
  Loader2,
  Cpu,
} from 'lucide-react';
import { User, SystemHealthMetrics } from '../types';

interface FounderDashboardViewProps {
  currentUser: User | null;
  metrics: SystemHealthMetrics;
  onRefreshMetrics: () => void;
}

export const FounderDashboardView: React.FC<FounderDashboardViewProps> = ({
  currentUser,
  metrics,
  onRefreshMetrics,
}) => {
  const [executiveBrief, setExecutiveBrief] = useState<string | null>(null);
  const [isGeneratingBrief, setIsGeneratingBrief] = useState(false);

  const handleGenerateBrief = async () => {
    setIsGeneratingBrief(true);
    try {
      const res = await fetch('/api/founder/generate-brief', { method: 'POST' });
      const data = await res.json();
      setExecutiveBrief(data.brief);
    } catch (e) {
      console.error(e);
    } finally {
      setIsGeneratingBrief(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto py-6 px-4 space-y-6">
      {/* Visionary Header Card */}
      <div className="relative rounded-3xl bg-gradient-to-r from-amber-500/15 via-sky-500/15 to-indigo-500/15 border border-amber-500/40 p-6 sm:p-8 shadow-2xl overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold text-xs uppercase tracking-wider">
                <Crown className="w-3.5 h-3.5" /> Founder & Visionary Control Center
              </span>
              <span className="text-xs text-emerald-400 font-mono">Platform v1.0.0 Global Production</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Mr. Girma Haile Bunaro
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 font-medium">
              Platform Mandate: <span className="text-amber-300 italic font-serif">“ONE WORLD. EVERY LANGUAGE. EVERY VOICE.”</span>
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleGenerateBrief}
              disabled={isGeneratingBrief}
              className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-xs shadow-lg transition"
            >
              {isGeneratingBrief ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>Ask Executive AI for Brief</span>
            </button>
            <button
              onClick={onRefreshMetrics}
              className="p-2.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
              title="Refresh Realtime Metrics"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Realtime KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Translations Served</span>
            <Languages className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-black text-white font-mono">
            {metrics.totalTranslationsServed.toLocaleString()}
          </div>
          <span className="text-[10px] text-emerald-400 font-semibold">Sub-second neural delivery</span>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Active WebRTC Nodes</span>
            <Activity className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-black text-amber-400 font-mono">
            {metrics.activeWebSocketConnections} peers
          </div>
          <span className="text-[10px] text-slate-500">Real-time STUN / Signaling</span>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Average Latency</span>
            <Zap className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-emerald-400 font-mono">
            {metrics.geminiApiLatencyMs} ms
          </div>
          <span className="text-[10px] text-slate-500">Gemini 3.8 Flash Edge</span>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Platform Revenue</span>
            <DollarSign className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-2xl font-black text-purple-400 font-mono">
            ${metrics.totalPlatformRevenueUSD.toFixed(2)}
          </div>
          <span className="text-[10px] text-emerald-400 font-semibold">100% Balanced on Ledger</span>
        </div>
      </div>

      {/* Generated Executive AI Brief */}
      {executiveBrief && (
        <div className="p-5 rounded-3xl bg-slate-900 border border-amber-500/40 shadow-xl space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-400" /> Executive AI Strategic Brief for Mr. Girma Haile Bunaro
            </h3>
            <span className="text-[10px] text-slate-500 font-mono">Real-time Gemini Model Synthesis</span>
          </div>
          <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 text-xs sm:text-sm text-slate-200 leading-relaxed whitespace-pre-line">
            {executiveBrief}
          </div>
        </div>
      )}

      {/* The 10 Bounded Specialized AI Agents Matrix */}
      <div className="p-6 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Cpu className="w-4 h-4 text-sky-400" /> The 10 Specialized AI Agents Framework
            </h3>
            <p className="text-xs text-slate-400">
              Deterministic boundaries, zero autonomous hallucination, strict human-in-the-loop governance.
            </p>
          </div>
          <span className="text-[10px] px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-400 font-bold">
            All 10 Agents Online
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 pt-2">
          {[
            { name: 'GUARDIAN AI', role: 'Safety, Anti-Hate & Risk Scoring', status: 'Enforced' },
            { name: 'TRANSLATE AI', role: 'Multilingual Preservation (15 Languages)', status: 'Active' },
            { name: 'CREATOR AI', role: 'Subtitles, Metadata & Distribution', status: 'Active' },
            { name: 'COMMUNITY AI', role: 'Discovery & Civic Harmony', status: 'Active' },
            { name: 'TRUST AI', role: 'Anti-Impersonation & Bot Defense', status: 'Enforced' },
            { name: 'FINANCE AI', role: 'Cryptographic Ledger Reconciliation', status: 'Balanced' },
            { name: 'PRIVACY AI', role: 'Zero-Knowledge Export & GDPR', status: 'Enforced' },
            { name: 'INFRASTRUCTURE AI', role: 'Adaptive Low-Bandwidth Routing', status: 'Optimized' },
            { name: 'GOVERNANCE AI', role: 'Civic Proposals & Voting Consensus', status: 'Active' },
            { name: 'EXECUTIVE AI', role: 'Founder Intelligence & Ops Briefs', status: 'Active' },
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

      {/* Global Linguistic Reach Breakdown */}
      <div className="p-6 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-4">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Globe2 className="w-4 h-4 text-amber-400" /> Active Regional Language Nodes
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 text-xs">
          {[
            { lang: 'Amharic (አማርኛ)', region: 'East Africa / Global', speakers: '3.4M' },
            { lang: 'Afaan Oromo', region: 'Horn of Africa', speakers: '2.1M' },
            { lang: 'Tigrinya (ትግርኛ)', region: 'Eritrea / Diaspora', speakers: '840K' },
            { lang: 'Somali (Soomaali)', region: 'Somalia / Global', speakers: '1.2M' },
            { lang: 'Swahili (Kiswahili)', region: 'Kenya / Tanzania', speakers: '4.8M' },
            { lang: 'Arabic (العربية)', region: 'Middle East & North Africa', speakers: '6.2M' },
            { lang: 'French (Français)', region: 'West Africa / Europe', speakers: '5.1M' },
            { lang: 'Spanish (Español)', region: 'Latin America / Iberia', speakers: '5.8M' },
          ].map((item) => (
            <div key={item.lang} className="p-3 rounded-xl bg-slate-950 border border-slate-800/80">
              <span className="font-bold text-slate-200 block">{item.lang}</span>
              <span className="text-[10px] text-slate-400 block">{item.region}</span>
              <span className="text-[11px] text-amber-400 font-mono font-bold mt-1 block">
                {item.speakers} Reached
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
