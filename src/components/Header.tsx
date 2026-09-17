import React, { useState } from 'react';
import {
  Globe2,
  Zap,
  Shield,
  Languages,
  UserCheck,
  ChevronDown,
  Sparkles,
  Wifi,
  Activity,
  Award,
} from 'lucide-react';
import { User, INITIAL_LANGUAGES, NetworkQuality } from '../types';

interface HeaderProps {
  currentUser: User | null;
  selectedLanguage: string;
  onLanguageChange: (lang: string) => void;
  bandwidthMode: NetworkQuality;
  onBandwidthModeChange: (mode: NetworkQuality) => void;
  onOpenTranslateModal: () => void;
  onOpenPrivacyCenter: () => void;
  onSwitchUser: (userId: string) => void;
  availableUsers: User[];
  onOpenFounderDashboard: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentUser,
  selectedLanguage,
  onLanguageChange,
  bandwidthMode,
  onBandwidthModeChange,
  onOpenTranslateModal,
  onOpenPrivacyCenter,
  onSwitchUser,
  availableUsers,
  onOpenFounderDashboard,
}) => {
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const [showBandwidthDropdown, setShowBandwidthDropdown] = useState(false);
  const [showLangDropdown, setShowLangDropdown] = useState(false);

  const currentLangObj = INITIAL_LANGUAGES.find((l) => l.code === selectedLanguage) || INITIAL_LANGUAGES[0];

  const bandwidthLabels: Record<NetworkQuality, { label: string; desc: string; color: string }> = {
    'ultra-low': { label: 'Ultra-Low (Text/Audio)', desc: '<20 kbps minimal data', color: 'text-amber-400' },
    low: { label: 'Low-Bandwidth (Data Saver)', desc: 'Compressed images, no auto-play', color: 'text-emerald-400' },
    standard: { label: 'Standard Mode', desc: 'Adaptive 720p & smart cache', color: 'text-sky-400' },
    high: { label: 'High-Quality', desc: 'Full HD & lossy-free audio', color: 'text-purple-400' },
  };

  return (
    <header className="sticky top-0 z-40 bg-[#070b13]/95 backdrop-blur-md border-b border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand Logo & Tagline */}
        <div className="flex items-center gap-3">
          <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400/20 via-sky-500/20 to-indigo-600/20 border border-amber-500/40 shadow-lg shadow-amber-500/5">
            <Globe2 className="w-6 h-6 text-amber-400 animate-subtle-glow" />
            <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-sky-400 rounded-full animate-ping" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-base sm:text-lg tracking-tight bg-gradient-to-r from-amber-300 via-white to-sky-300 bg-clip-text text-transparent">
                GIRMAIC WORLDLINK
              </span>
              <span className="hidden md:inline-flex items-center gap-1 text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20">
                <Award className="w-3 h-3" /> Founder: Mr. Girma Haile Bunaro
              </span>
            </div>
            <p className="text-[10px] text-slate-400 tracking-wider font-medium uppercase">
              One World. Every Language. Every Voice.
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Quick World Translate Button */}
          <button
            onClick={onOpenTranslateModal}
            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-sky-600/20 to-indigo-600/20 border border-sky-500/30 text-sky-300 hover:text-white hover:border-sky-400 text-xs font-medium transition shadow-sm"
          >
            <Sparkles className="w-3.5 h-3.5 text-sky-400" />
            <span>World Translate</span>
          </button>

          {/* Network Quality Mode Indicator */}
          <div className="relative">
            <button
              onClick={() => setShowBandwidthDropdown(!showBandwidthDropdown)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-xs text-slate-300 transition"
              title="Bandwidth & Data-Saver Mode"
            >
              <Wifi className={`w-3.5 h-3.5 ${bandwidthLabels[bandwidthMode].color}`} />
              <span className="hidden lg:inline capitalize font-medium">{bandwidthMode}</span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {showBandwidthDropdown && (
              <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95">
                <div className="px-3 py-2 border-b border-slate-800 text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center justify-between">
                  <span>Network Adaptability</span>
                  <Activity className="w-3.5 h-3.5 text-sky-400" />
                </div>
                {(['ultra-low', 'low', 'standard', 'high'] as NetworkQuality[]).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => {
                      onBandwidthModeChange(mode);
                      setShowBandwidthDropdown(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl transition flex flex-col ${
                      bandwidthMode === mode ? 'bg-amber-500/15 border border-amber-500/30' : 'hover:bg-slate-800/80'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white capitalize">{mode} Mode</span>
                      <span className={`text-[10px] ${bandwidthLabels[mode].color}`}>●</span>
                    </div>
                    <span className="text-[10px] text-slate-400">{bandwidthLabels[mode].desc}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Global Language Selector (15 Initial Languages) */}
          <div className="relative">
            <button
              onClick={() => setShowLangDropdown(!showLangDropdown)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-xs text-slate-300 transition"
            >
              <span className="text-sm">{currentLangObj.flag}</span>
              <span className="hidden sm:inline font-medium">{currentLangObj.nativeName}</span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {showLangDropdown && (
              <div className="absolute right-0 mt-2 w-56 max-h-80 overflow-y-auto rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl p-2 z-50">
                <div className="px-3 py-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                  Select System Language
                </div>
                {INITIAL_LANGUAGES.map((lang) => (
                  <button
                    key={lang.code}
                    onClick={() => {
                      onLanguageChange(lang.code);
                      setShowLangDropdown(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs flex items-center justify-between transition ${
                      selectedLanguage === lang.code ? 'bg-sky-500/15 text-sky-300 font-semibold' : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span>{lang.flag}</span>
                      <span>{lang.nativeName}</span>
                    </div>
                    <span className="text-[10px] text-slate-400 uppercase">{lang.code}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Active User Switcher / Profile */}
          <div className="relative">
            <button
              onClick={() => setShowUserDropdown(!showUserDropdown)}
              className="flex items-center gap-2 p-1.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition"
            >
              <img
                src={currentUser?.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100'}
                alt={currentUser?.displayName}
                className="w-7 h-7 rounded-full object-cover ring-1 ring-amber-500/40"
              />
              <span className="hidden md:inline text-xs font-semibold text-slate-200">
                {currentUser?.displayName?.split(' ')[0]}
              </span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {showUserDropdown && (
              <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl p-2 z-50">
                <div className="px-3 py-2 border-b border-slate-800">
                  <p className="text-xs font-bold text-white">{currentUser?.displayName}</p>
                  <p className="text-[11px] text-slate-400">@{currentUser?.username}</p>
                  <div className="mt-1 flex items-center gap-1.5">
                    <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                      {currentUser?.role}
                    </span>
                    <span className="text-[10px] text-emerald-400 font-mono">
                      Balance: ${currentUser?.walletBalance.toFixed(2)}
                    </span>
                  </div>
                </div>

                {currentUser?.role === 'founder' && (
                  <button
                    onClick={() => {
                      onOpenFounderDashboard();
                      setShowUserDropdown(false);
                    }}
                    className="w-full text-left px-3 py-2 mt-1 rounded-xl text-xs font-semibold text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 flex items-center gap-2 transition"
                  >
                    <Award className="w-4 h-4 text-amber-400" />
                    <span>Founder Executive Suite</span>
                  </button>
                )}

                <button
                  onClick={() => {
                    onOpenPrivacyCenter();
                    setShowUserDropdown(false);
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs text-slate-300 hover:bg-slate-800 flex items-center gap-2 transition"
                >
                  <Shield className="w-4 h-4 text-sky-400" />
                  <span>Privacy Center & Data Export</span>
                </button>

                <div className="px-3 pt-2 pb-1 text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                  Switch Global Identity
                </div>
                {availableUsers.map((u) => (
                  <button
                    key={u.id}
                    onClick={() => {
                      onSwitchUser(u.id);
                      setShowUserDropdown(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 rounded-xl text-xs flex items-center justify-between transition ${
                      currentUser?.id === u.id ? 'bg-slate-800 text-amber-400 font-bold' : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <img src={u.avatarUrl} alt="" className="w-5 h-5 rounded-full object-cover" />
                      <span className="truncate">{u.displayName}</span>
                    </div>
                    <span className="text-[10px] text-slate-400 uppercase">{u.role}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
