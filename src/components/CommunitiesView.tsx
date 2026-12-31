import React, { useState } from 'react';
import {
  Users2,
  Vote,
  CheckCircle,
  XCircle,
  MinusCircle,
  Award,
  Check,
  Loader2,
} from 'lucide-react';
import { Community, GovernanceProposal, User } from '../types';

interface CommunitiesViewProps {
  communities: Community[];
  proposals: GovernanceProposal[];
  currentUser: User | null;
  onJoinCommunity: (communityId: string) => Promise<void> | void;
  onVoteProposal: (proposalId: string, vote: 'yes' | 'no' | 'abstain') => void;
}

export const CommunitiesView: React.FC<CommunitiesViewProps> = ({
  communities,
  proposals,
  currentUser,
  onJoinCommunity,
  onVoteProposal,
}) => {
  const [activeTab, setActiveTab] = useState<'communities' | 'governance'>('communities');
  const [joiningId, setJoiningId] = useState<string | null>(null);

  const handleJoinClick = async (communityId: string) => {
    setJoiningId(communityId);
    try {
      await onJoinCommunity(communityId);
    } finally {
      setJoiningId(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto py-6 px-4 space-y-6">
      {/* Top Selector Tabs */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('communities')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition ${
              activeTab === 'communities'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users2 className="w-4 h-4" /> Global Communities
          </button>
          <button
            onClick={() => setActiveTab('governance')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition ${
              activeTab === 'governance'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Vote className="w-4 h-4" /> Civic Governance & Voting
          </button>
        </div>

        <span className="text-[11px] text-slate-400 font-mono hidden sm:inline">
          Democracy by Design • Zero Algorithmic Censorship
        </span>
      </div>

      {activeTab === 'communities' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {communities.map((comm) => (
            <div
              key={comm.id}
              className="rounded-3xl bg-slate-900/80 border border-slate-800 overflow-hidden shadow-xl hover:border-slate-700 transition flex flex-col justify-between"
            >
              <div>
                <div className="h-32 bg-slate-800 relative overflow-hidden">
                  <img
                    src={comm.coverImageUrl}
                    alt={`${comm.name} cover`}
                    className="w-full h-full object-cover opacity-80"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-900 to-transparent" />
                  <div className="absolute bottom-3 left-4 flex items-center gap-2">
                    <img
                      src={comm.iconUrl}
                      alt={`${comm.name} icon`}
                      className="w-10 h-10 rounded-2xl object-cover ring-2 ring-amber-400 bg-slate-950"
                    />
                    <div>
                      <h3 className="text-sm font-bold text-white">{comm.name}</h3>
                      <p className="text-[11px] text-slate-300 font-mono">
                        {comm.memberCount.toLocaleString()} global members
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-4 space-y-3">
                  <p className="text-xs text-slate-300 leading-relaxed">{comm.description}</p>

                  <div className="space-y-1.5 pt-2 border-t border-slate-800/80">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Multilingual Charter Rules:
                    </div>
                    {comm.rules.map((rule, idx) => (
                      <div key={idx} className="flex items-center gap-2 text-[11px] text-slate-400">
                        <Check className="w-3 h-3 text-emerald-400 shrink-0" />
                        <span>{rule}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="p-4 pt-0">
                <button
                  onClick={() => handleJoinClick(comm.id)}
                  disabled={joiningId === comm.id}
                  className={`w-full py-2 rounded-xl text-xs font-semibold transition flex items-center justify-center gap-1.5 border ${
                    comm.isJoined
                      ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/40'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                  }`}
                >
                  {joiningId === comm.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : comm.isJoined ? (
                    <>
                      <Check className="w-3.5 h-3.5" /> Joined Community
                    </>
                  ) : currentUser ? (
                    'Join Community'
                  ) : (
                    'Sign In to Join'
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-400 shrink-0" />
              <span>
                <strong>GIRMAIC CIVIC GOVERNANCE:</strong> Every verified member has direct voting rights on platform
                parameters, creator fund distribution, and low-bandwidth accessibility priorities.
              </span>
            </div>
          </div>

          <div className="space-y-4">
            {proposals.map((prop) => {
              const rawTotal = prop.yesVotes + prop.noVotes + prop.abstainVotes;
              const denom = rawTotal || 1;
              const yesPct = Math.round((prop.yesVotes / denom) * 100);
              const noPct = Math.round((prop.noVotes / denom) * 100);
              const abstainPct = Math.round((prop.abstainVotes / denom) * 100);

              return (
                <div
                  key={prop.id}
                  className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 shadow-xl space-y-4"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-sky-500/20 text-sky-300">
                          {prop.category.replace('_', ' ')}
                        </span>
                        <span className="text-[10px] text-emerald-400 font-semibold uppercase">● Voting Active</span>
                      </div>
                      <h3 className="text-base font-bold text-white">{prop.title}</h3>
                      <p className="text-xs text-slate-400">Proposed by: {prop.proposer}</p>
                    </div>

                    <div className="text-right text-xs text-slate-400 shrink-0">
                      <div>Total Votes Cast</div>
                      <div className="text-base font-bold text-amber-400 font-mono">
                        {rawTotal.toLocaleString()}
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">{prop.description}</p>

                  {/* Voting Progress Tally */}
                  <div className="space-y-1.5 pt-2">
                    <div className="h-3 w-full bg-slate-800 rounded-full overflow-hidden flex">
                      <div className="bg-emerald-500 transition-all duration-500" style={{ width: `${yesPct}%` }} />
                      <div className="bg-rose-500 transition-all duration-500" style={{ width: `${noPct}%` }} />
                      <div className="bg-slate-500 transition-all duration-500" style={{ width: `${abstainPct}%` }} />
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                      <span className="text-emerald-400 font-bold">Yes: {yesPct}% ({prop.yesVotes})</span>
                      <span className="text-rose-400 font-bold">No: {noPct}% ({prop.noVotes})</span>
                      <span className="text-slate-400 font-bold">Abstain: {abstainPct}% ({prop.abstainVotes})</span>
                    </div>
                  </div>

                  {/* Voting Action Buttons */}
                  <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-800">
                    <span className="text-xs text-slate-400 font-medium">
                      {currentUser ? 'Cast Your Vote:' : 'Sign in to vote:'}
                    </span>
                    <button
                      onClick={() => onVoteProposal(prop.id, 'yes')}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition border ${
                        prop.userVote === 'yes'
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                          : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/30'
                      }`}
                    >
                      <CheckCircle className="w-3.5 h-3.5" /> Yes
                    </button>

                    <button
                      onClick={() => onVoteProposal(prop.id, 'no')}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition border ${
                        prop.userVote === 'no'
                          ? 'bg-rose-500 text-slate-950 border-rose-400'
                          : 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border-rose-500/30'
                      }`}
                    >
                      <XCircle className="w-3.5 h-3.5" /> No
                    </button>

                    <button
                      onClick={() => onVoteProposal(prop.id, 'abstain')}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition border ${
                        prop.userVote === 'abstain'
                          ? 'bg-slate-300 text-slate-950 border-slate-200'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-400 border-slate-700'
                      }`}
                    >
                      <MinusCircle className="w-3.5 h-3.5" /> Abstain
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
