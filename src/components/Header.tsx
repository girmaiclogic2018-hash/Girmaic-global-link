import React, { useState, useEffect, useRef } from 'react';
import {
  Globe2,
  Shield,
  ChevronDown,
  Sparkles,
  Wifi,
  Activity,
  Award,
  Bell,
  Search,
  Eye,
  UserCog,
  LogIn,
  LogOut,
  Heart,
  MessageCircle,
  AtSign,
  Vote,
  DollarSign,
  Users2,
  FileText,
  X,
  CheckCheck,
  Loader2,
  Headphones,
  Crown,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import {
  User,
  INITIAL_LANGUAGES,
  NetworkQuality,
  NotificationItem,
  SearchResults,
} from '../types';
import { TabType } from './Navigation';

interface HeaderProps {
  currentUser: User | null;
  selectedLanguage: string;
  onLanguageChange: (lang: string) => void;
  bandwidthMode: NetworkQuality;
  onBandwidthModeChange: (mode: NetworkQuality) => void;
  onOpenTranslateModal: () => void;
  onOpenPrivacyCenter: () => void;
  onOpenAccessibilityModal: () => void;
  onOpenEditProfile: () => void;
  onOpenAuthModal: (tab?: 'login' | 'register' | 'founder') => void;
  onLogout: () => void;
  onOpenFounderDashboard: () => void;
  notifications: NotificationItem[];
  unreadNotificationsCount: number;
  onMarkAllNotificationsRead: () => void;
  onNotificationClick: (notif: NotificationItem) => void;
  onNavigateTab: (tab: TabType) => void;
  onSearchFilterFeed: (query: string) => void;
  onOpenAssistant: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentUser,
  selectedLanguage,
  onLanguageChange,
  bandwidthMode,
  onBandwidthModeChange,
  onOpenTranslateModal,
  onOpenPrivacyCenter,
  onOpenAccessibilityModal,
  onOpenEditProfile,
  onOpenAuthModal,
  onLogout,
  onOpenFounderDashboard,
  notifications,
  unreadNotificationsCount,
  onMarkAllNotificationsRead,
  onNotificationClick,
  onNavigateTab,
  onSearchFilterFeed,
  onOpenAssistant,
}) => {
  const [openMenu, setOpenMenu] = useState<'none' | 'user' | 'bandwidth' | 'lang' | 'notifications'>('none');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResults | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);

  const headerRef = useRef<HTMLElement>(null);

  const currentLangObj = INITIAL_LANGUAGES.find((l) => l.code === selectedLanguage) || INITIAL_LANGUAGES[0];

  const bandwidthLabels: Record<NetworkQuality, { label: string; desc: string; color: string }> = {
    'ultra-low': { label: 'Ultra-Low (Text/Audio)', desc: '<20 kbps minimal data', color: 'text-amber-400' },
    low: { label: 'Low-Bandwidth (Data Saver)', desc: 'Compressed images, no auto-play', color: 'text-emerald-400' },
    standard: { label: 'Standard Mode', desc: 'Adaptive 720p & smart cache', color: 'text-sky-400' },
    high: { label: 'High-Quality', desc: 'Full HD & lossless audio', color: 'text-purple-400' },
  };

  // Click-outside closes all dropdowns cleanly
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setOpenMenu('none');
        setShowSearchDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Debounced global search against /api/search
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults(null);
      setSearchLoading(false);
      return;
    }

    const timer = setTimeout(async () => {
      setSearchLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
        const data = await res.json();
        setSearchResults(data);
        setShowSearchDropdown(true);
      } catch {
        setSearchResults(null);
      } finally {
        setSearchLoading(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const getNotificationIcon = (type: NotificationItem['type']) => {
    switch (type) {
      case 'like':
        return <Heart className="w-3.5 h-3.5 text-rose-400" />;
      case 'comment':
        return <MessageCircle className="w-3.5 h-3.5 text-sky-400" />;
      case 'mention':
        return <AtSign className="w-3.5 h-3.5 text-amber-400" />;
      case 'proposal':
        return <Vote className="w-3.5 h-3.5 text-emerald-400" />;
      case 'tip':
        return <DollarSign className="w-3.5 h-3.5 text-amber-400" />;
      default:
        return <Bell className="w-3.5 h-3.5 text-sky-400" />;
    }
  };

  const toggleMenu = (menu: 'user' | 'bandwidth' | 'lang' | 'notifications') => {
    setShowSearchDropdown(false);
    setOpenMenu((prev) => (prev === menu ? 'none' : menu));
  };

  const totalSearchHits =
    (searchResults?.posts.length || 0) +
    (searchResults?.communities.length || 0) +
    (searchResults?.users.length || 0);

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 bg-[#070b13]/95 backdrop-blur-md border-b border-slate-800"
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
        {/* Brand Logo & Tagline */}
        <button
          type="button"
          onClick={() => onNavigateTab('feed')}
          className="flex items-center gap-2.5 text-left shrink-0"
        >
          <img
            src="/girmaic-logo.png"
            alt="GIRMAIC WORLDLINK logo"
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl object-cover ring-1 ring-amber-500/45 shadow-lg shadow-amber-500/10 shrink-0"
          />
          <div className="hidden sm:block">
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-sm lg:text-base tracking-tight bg-gradient-to-r from-amber-300 via-[#f6f2e8] to-emerald-300 bg-clip-text text-transparent">
                GIRMAIC WORLDLINK
              </span>
            </div>
            <p className="text-[10px] text-slate-400 tracking-wider font-medium uppercase">
              One World. Every Language. Every Voice.
            </p>
          </div>
        </button>

        {/* Global Search Bar */}
        <div className="relative flex-1 min-w-0 max-w-md">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onFocus={() => {
                setOpenMenu('none');
                if (searchQuery.trim()) setShowSearchDropdown(true);
              }}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && searchQuery.trim()) {
                  onSearchFilterFeed(searchQuery.trim());
                  onNavigateTab('feed');
                  setShowSearchDropdown(false);
                }
              }}
              aria-label="Search posts, communities, and users"
              placeholder="Search posts, communities, people..."
              className="w-full bg-slate-900/90 border border-slate-800 focus:border-amber-400/70 rounded-xl pl-9 pr-8 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none transition"
            />
            {searchLoading ? (
              <Loader2 className="w-3.5 h-3.5 text-amber-400 animate-spin absolute right-3" />
            ) : (
              searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchResults(null);
                    setShowSearchDropdown(false);
                    onSearchFilterFeed('');
                  }}
                  aria-label="Clear search"
                  className="absolute right-2.5 text-slate-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )
            )}
          </div>

          {showSearchDropdown && searchResults && (
            <div className="absolute left-0 right-0 mt-2 max-h-96 overflow-y-auto rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl p-2 z-50 space-y-2 text-xs">
              {totalSearchHits === 0 ? (
                <div className="p-4 text-center text-slate-400">
                  No results found for “{searchResults.query}”.
                </div>
              ) : (
                <>
                  {searchResults.users.length > 0 && (
                    <div>
                      <div className="px-2.5 py-1 text-[10px] font-bold uppercase text-slate-400 tracking-wider">
                        People ({searchResults.users.length})
                      </div>
                      {searchResults.users.map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => {
                            onSearchFilterFeed(u.displayName);
                            onNavigateTab('feed');
                            setShowSearchDropdown(false);
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-slate-800 flex items-center gap-2.5 transition"
                        >
                          <img src={u.avatarUrl} alt="" className="w-7 h-7 rounded-full object-cover" />
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold text-white truncate">{u.displayName}</div>
                            <div className="text-[10px] text-slate-400 truncate">@{u.username} • {u.role}</div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.communities.length > 0 && (
                    <div>
                      <div className="px-2.5 py-1 text-[10px] font-bold uppercase text-slate-400 tracking-wider">
                        Communities ({searchResults.communities.length})
                      </div>
                      {searchResults.communities.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            onNavigateTab('communities');
                            setShowSearchDropdown(false);
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-slate-800 flex items-center gap-2.5 transition"
                        >
                          <Users2 className="w-4 h-4 text-sky-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold text-white truncate">{c.name}</div>
                            <div className="text-[10px] text-slate-400 truncate">
                              {c.memberCount.toLocaleString()} members
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.posts.length > 0 && (
                    <div>
                      <div className="px-2.5 py-1 text-[10px] font-bold uppercase text-slate-400 tracking-wider">
                        Posts ({searchResults.posts.length})
                      </div>
                      {searchResults.posts.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            onSearchFilterFeed(searchResults.query);
                            onNavigateTab('feed');
                            setShowSearchDropdown(false);
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-slate-800 flex items-start gap-2.5 transition"
                        >
                          <FileText className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-semibold text-amber-300 truncate">
                              {p.author.displayName}
                            </div>
                            <div className="text-[11px] text-slate-300 line-clamp-2">{p.content}</div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Quick World Translate Button */}
          <button
            onClick={onOpenTranslateModal}
            className="hidden xl:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-sky-600/20 to-indigo-600/20 border border-sky-500/30 text-sky-300 hover:text-white hover:border-sky-400 text-xs font-medium transition shadow-sm"
          >
            <Sparkles className="w-3.5 h-3.5 text-sky-400" />
            <span>Translate</span>
          </button>

          {/* AI Voice & Text Assistant Quick Button */}
          <button
            onClick={onOpenAssistant}
            aria-label="Open Gemini AI Voice Assistant"
            title="Ask Gemini AI Assistant (Voice & Text)"
            className="flex items-center gap-1.5 p-2 sm:px-2.5 sm:py-1.5 rounded-xl bg-gradient-to-r from-amber-500/15 to-sky-500/15 border border-amber-500/35 text-amber-300 hover:text-white hover:border-amber-400 text-xs font-semibold transition"
          >
            <Headphones className="w-4 h-4 text-amber-300" />
            <span className="hidden lg:inline">AI Voice</span>
          </button>

          {/* In-App PWA Install Button */}
          <div className="hidden sm:block">
            <PWAInstallButton compact />
          </div>

          {/* Notifications Bell Dropdown */}
          <div className="relative">
            <button
              onClick={() => toggleMenu('notifications')}
              aria-label={`Notifications (${unreadNotificationsCount} unread)`}
              className="relative p-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white transition"
            >
              <Bell className="w-4 h-4" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                </span>
              )}
            </button>

            {openMenu === 'notifications' && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden z-50">
                <div className="px-4 py-3 bg-slate-950/90 border-b border-slate-800 flex items-center justify-between">
                  <span className="text-xs font-bold text-white">Notifications</span>
                  {currentUser && unreadNotificationsCount > 0 && (
                    <button
                      onClick={onMarkAllNotificationsRead}
                      className="text-[11px] text-amber-400 hover:text-amber-300 font-semibold flex items-center gap-1"
                    >
                      <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                    </button>
                  )}
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-slate-800/70">
                  {notifications.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-400">
                      You're all caught up.
                    </div>
                  ) : (
                    notifications.map((notif) => (
                      <button
                        key={notif.id}
                        type="button"
                        onClick={() => {
                          onNotificationClick(notif);
                          setOpenMenu('none');
                        }}
                        className={`w-full text-left px-4 py-3 hover:bg-slate-800/70 transition flex items-start gap-3 ${
                          !notif.read ? 'bg-amber-500/5' : ''
                        }`}
                      >
                        <div className="mt-0.5 p-1.5 rounded-lg bg-slate-950 border border-slate-800 shrink-0">
                          {getNotificationIcon(notif.type)}
                        </div>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-white truncate">{notif.title}</span>
                            {!notif.read && <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />}
                          </div>
                          <p className="text-[11px] text-slate-400 line-clamp-2">{notif.message}</p>
                          <span className="text-[10px] text-slate-500 block">
                            {new Date(notif.createdAt).toLocaleString([], {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Network Quality Mode Indicator */}
          <div className="relative">
            <button
              onClick={() => toggleMenu('bandwidth')}
              className="flex items-center gap-1 p-2 sm:px-2.5 sm:py-1.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-xs text-slate-300 transition"
              title="Bandwidth & Data-Saver Mode"
              aria-label="Bandwidth mode selector"
            >
              <Wifi className={`w-3.5 h-3.5 ${bandwidthLabels[bandwidthMode].color}`} />
              <span className="hidden lg:inline capitalize font-medium">{bandwidthMode}</span>
              <ChevronDown className="w-3 h-3 text-slate-400 hidden sm:inline" />
            </button>

            {openMenu === 'bandwidth' && (
              <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl p-2 z-50">
                <div className="px-3 py-2 border-b border-slate-800 text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center justify-between">
                  <span>Network Adaptability</span>
                  <Activity className="w-3.5 h-3.5 text-sky-400" />
                </div>
                {(['ultra-low', 'low', 'standard', 'high'] as NetworkQuality[]).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => {
                      onBandwidthModeChange(mode);
                      setOpenMenu('none');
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

          {/* Global Language Selector */}
          <div className="relative">
            <button
              onClick={() => toggleMenu('lang')}
              aria-label="Language selector"
              className="flex items-center gap-1 p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-xs text-slate-300 transition"
            >
              <span className="text-sm">{currentLangObj.flag}</span>
              <span className="hidden lg:inline font-medium">{currentLangObj.nativeName}</span>
              <ChevronDown className="w-3 h-3 text-slate-400 hidden sm:inline" />
            </button>

            {openMenu === 'lang' && (
              <div className="absolute right-0 mt-2 w-56 max-h-80 overflow-y-auto rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl p-2 z-50">
                <div className="px-3 py-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                  Select System Language
                </div>
                {INITIAL_LANGUAGES.map((lang) => (
                  <button
                    key={lang.code}
                    onClick={() => {
                      onLanguageChange(lang.code);
                      setOpenMenu('none');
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

          {/* Account / Settings Menu */}
          <div className="relative">
            {currentUser ? (
              <button
                onClick={() => toggleMenu('user')}
                aria-label="Account and settings menu"
                className="flex items-center gap-2 p-1 pr-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition"
              >
                <img
                  src={currentUser.avatarUrl}
                  alt={currentUser.displayName}
                  className="w-7 h-7 rounded-full object-cover ring-1 ring-amber-500/40"
                />
                <span className="hidden md:inline text-xs font-semibold text-slate-200 max-w-[90px] truncate">
                  {currentUser.displayName.split(' ')[0]}
                </span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => onOpenAuthModal('login')}
                  className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold transition shadow-sm"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Sign In</span>
                </button>
                <button
                  onClick={() => onOpenAuthModal('founder')}
                  aria-label="Open Admin and Founder sign-in portal"
                  title="Admin & Founder Portal"
                  className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-bold transition"
                >
                  <Crown className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Admin</span>
                </button>
              </div>
            )}

            {openMenu === 'user' && currentUser && (
              <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl p-2 z-50 space-y-1">
                <div className="px-3 py-2 border-b border-slate-800">
                  <p className="text-xs font-bold text-white truncate">{currentUser.displayName}</p>
                  <p className="text-[11px] text-slate-400 truncate">@{currentUser.username}</p>
                  <div className="mt-1 flex items-center gap-1.5">
                    <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                      {currentUser.role}
                    </span>
                    <span className="text-[10px] text-emerald-400 font-mono">
                      ${currentUser.walletBalance.toFixed(2)}
                    </span>
                  </div>
                </div>

                {(currentUser.role === 'founder' || currentUser.role === 'admin') && (
                  <button
                    onClick={() => {
                      onOpenFounderDashboard();
                      setOpenMenu('none');
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 flex items-center gap-2 transition"
                  >
                    <Award className="w-4 h-4 text-amber-400" />
                    <span>Founder Executive Suite</span>
                  </button>
                )}

                <button
                  onClick={() => {
                    onOpenEditProfile();
                    setOpenMenu('none');
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs text-slate-200 hover:bg-slate-800 flex items-center gap-2 transition"
                >
                  <UserCog className="w-4 h-4 text-amber-400" />
                  <span>Edit Profile & Photo</span>
                </button>

                <button
                  onClick={() => {
                    onOpenAccessibilityModal();
                    setOpenMenu('none');
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs text-slate-200 hover:bg-slate-800 flex items-center gap-2 transition"
                >
                  <Eye className="w-4 h-4 text-emerald-400" />
                  <span>Accessibility Settings</span>
                </button>

                <button
                  onClick={() => {
                    onOpenPrivacyCenter();
                    setOpenMenu('none');
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs text-slate-200 hover:bg-slate-800 flex items-center gap-2 transition"
                >
                  <Shield className="w-4 h-4 text-sky-400" />
                  <span>Privacy Center & Export</span>
                </button>

                <button
                  onClick={() => {
                    onOpenTranslateModal();
                    setOpenMenu('none');
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs text-slate-200 hover:bg-slate-800 flex items-center gap-2 transition xl:hidden"
                >
                  <Sparkles className="w-4 h-4 text-sky-400" />
                  <span>World Translate Studio</span>
                </button>

                <div className="px-1 pt-1">
                  <PWAInstallButton />
                </div>

                <div className="pt-1 border-t border-slate-800">
                  <button
                    onClick={() => {
                      onLogout();
                      setOpenMenu('none');
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs text-rose-300 hover:bg-rose-950/40 flex items-center gap-2 transition"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
