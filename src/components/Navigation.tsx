import React from 'react';
import {
  Compass,
  Film,
  MessageSquare,
  Radio,
  Users2,
  Sparkles,
  PlusCircle,
  Crown,
  LayoutGrid,
  Globe2,
} from 'lucide-react';
import { User } from '../types';

export type TabType = 'feed' | 'reels' | 'messages' | 'live' | 'communities' | 'creator' | 'about' | 'founder';

interface NavigationProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  onOpenCreateModal: () => void;
  currentUser: User | null;
  unreadCount?: number;
  activeLiveCount?: number;
}

export const Navigation: React.FC<NavigationProps> = ({
  activeTab,
  onTabChange,
  onOpenCreateModal,
  currentUser,
  unreadCount = 0,
  activeLiveCount = 2,
}) => {
  const isFounder = currentUser?.role === 'founder' || currentUser?.role === 'admin';

  const navItems: Array<{ id: TabType; label: string; icon: React.FC<{ className?: string }>; badge?: number | string }> = [
    { id: 'feed', label: 'Feed', icon: Compass },
    { id: 'reels', label: 'Watch & Reels', icon: Film },
    { id: 'messages', label: 'Messages & Calls', icon: MessageSquare, badge: unreadCount > 0 ? unreadCount : undefined },
    { id: 'live', label: 'Live Stream', icon: Radio, badge: activeLiveCount > 0 ? 'LIVE' : undefined },
    { id: 'communities', label: 'Communities', icon: Users2 },
    { id: 'creator', label: 'Creator Studio', icon: Sparkles },
    { id: 'about', label: 'Founder & 2027', icon: Globe2 },
  ];

  if (isFounder) {
    navItems.push({ id: 'founder', label: 'Founder Suite', icon: Crown });
  }

  return (
    <nav className="bg-[#0b101c] border-b border-slate-800/80 sticky top-16 z-30 shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between overflow-x-auto no-scrollbar py-2 gap-1 sm:gap-2">
          <div className="flex items-center space-x-1 sm:space-x-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onTabChange(item.id)}
                  className={`relative flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition whitespace-nowrap ${
                    isActive
                      ? 'bg-gradient-to-r from-amber-500/20 to-sky-500/20 text-white border border-amber-500/40 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-amber-400' : 'text-slate-400'}`} />
                  <span>{item.label}</span>

                  {item.badge && (
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                        item.badge === 'LIVE'
                          ? 'bg-rose-600 text-white animate-pulse'
                          : 'bg-amber-500 text-slate-950'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Create Button */}
          <button
            onClick={onOpenCreateModal}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-xs sm:text-sm shadow-md shadow-amber-500/10 transition shrink-0 ml-2"
          >
            <PlusCircle className="w-4 h-4" />
            <span className="hidden sm:inline">Create Post</span>
            <span className="sm:hidden">Post</span>
          </button>
        </div>
      </div>
    </nav>
  );
};
