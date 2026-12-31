import React, { useState, useEffect } from 'react';
import {
  Radio,
  Users,
  DollarSign,
  Send,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  Eye,
} from 'lucide-react';
import { LiveStream, User, INITIAL_LANGUAGES } from '../types';

interface LiveStreamViewProps {
  liveStreams: LiveStream[];
  currentUser: User | null;
  selectedLanguage: string;
  descriptiveMediaText?: boolean;
  onSendTip: (streamId: string, amount: number) => Promise<any>;
}

export const LiveStreamView: React.FC<LiveStreamViewProps> = ({
  liveStreams,
  currentUser,
  selectedLanguage,
  descriptiveMediaText = false,
  onSendTip,
}) => {
  const [activeStreamId, setActiveStreamId] = useState<string>(liveStreams[0]?.id || '');
  const [chatMessages, setChatMessages] = useState<Array<{ user: string; text: string; lang: string }>>([
    { user: 'Kofi (Accra)', text: 'The multilingual bridge is working smoothly across West Africa!', lang: 'en' },
    { user: 'Elena (Madrid)', text: '¡Increíble la nitidez de la transmisión en tiempo real!', lang: 'es' },
    { user: 'Abdi (Mogadishu)', text: 'Soomaalidu waxay u baahnayd madal noocan oo kale ah!', lang: 'so' },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [showTipModal, setShowTipModal] = useState(false);
  const [tipAmount, setTipAmount] = useState(10);
  const [recentTipReceipt, setRecentTipReceipt] = useState<any | null>(null);
  const [tipError, setTipError] = useState<string | null>(null);

  const activeStream = liveStreams.find((s) => s.id === activeStreamId) || liveStreams[0];
  const currentLangObj = INITIAL_LANGUAGES.find((l) => l.code === selectedLanguage) || INITIAL_LANGUAGES[0];

  useEffect(() => {
    setRecentTipReceipt(null);
    setTipError(null);
  }, [activeStreamId]);

  if (!activeStream) {
    return (
      <div className="max-w-4xl mx-auto py-12 text-center text-slate-400">
        <Radio className="w-12 h-12 text-amber-400 mx-auto mb-3 animate-pulse" />
        <h3 className="text-lg font-bold text-white">No Active Livestreams</h3>
        <p className="text-xs text-slate-400 mt-1">Be the first creator to start a global multilingual stream.</p>
      </div>
    );
  }

  const handleSendChat = () => {
    if (!chatInput.trim()) return;
    setChatMessages((prev) => [
      ...prev,
      {
        user: currentUser?.displayName || 'Guest',
        text: chatInput.trim(),
        lang: selectedLanguage,
      },
    ]);
    setChatInput('');
  };

  const handleConfirmTip = async () => {
    setTipError(null);
    try {
      const res = await onSendTip(activeStream.id, tipAmount);
      if (res?.error) {
        setTipError(res.error);
        return;
      }
      if (res?.transaction) {
        setRecentTipReceipt(res.transaction);
      }
      setShowTipModal(false);
    } catch {
      setTipError('Could not process tip. Please sign in and try again.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto py-6 px-4 space-y-6">
      {/* Stream Switcher */}
      {liveStreams.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          {liveStreams.map((stream) => {
            const isSelected = stream.id === activeStream.id;
            return (
              <button
                key={stream.id}
                onClick={() => setActiveStreamId(stream.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition flex items-center gap-2 ${
                  isSelected
                    ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                    : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                <span className="truncate max-w-[200px]">{stream.title}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Stream Video Player */}
        <div className="lg:col-span-2 space-y-4">
          <div className="relative aspect-video rounded-3xl bg-black border border-slate-800 shadow-2xl overflow-hidden group">
            <img
              src={activeStream.thumbnailUrl}
              alt={`${activeStream.title} hosted by ${activeStream.creator.displayName}`}
              className="w-full h-full object-cover opacity-90"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30" />

            {/* Badges */}
            <div className="absolute top-4 left-4 flex items-center gap-2">
              <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-600 text-white font-bold text-xs animate-pulse">
                <Radio className="w-3.5 h-3.5" /> LIVE
              </span>
              <span className="flex items-center gap-1 px-3 py-1 rounded-full bg-black/60 backdrop-blur-md text-xs text-white border border-white/10 font-mono">
                <Users className="w-3.5 h-3.5 text-amber-400" /> {activeStream.viewerCount.toLocaleString()} watching
              </span>
            </div>

            {/* Overlay Title & Creator */}
            <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-2">
              <div className="space-y-1">
                <h2 className="text-base sm:text-lg font-bold text-white drop-shadow-md">{activeStream.title}</h2>
                <div className="flex items-center gap-2">
                  <img
                    src={activeStream.creator.avatarUrl}
                    alt={activeStream.creator.displayName}
                    className="w-6 h-6 rounded-full object-cover ring-1 ring-amber-400"
                  />
                  <span className="text-xs text-slate-200 font-medium">{activeStream.creator.displayName}</span>
                  {activeStream.creator.verificationBadgeType === 'founder' && (
                    <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-bold">
                      Founder
                    </span>
                  )}
                </div>
              </div>

              <button
                onClick={() => {
                  setTipError(null);
                  setShowTipModal(true);
                }}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-xs shadow-lg transition shrink-0"
              >
                <DollarSign className="w-4 h-4" /> Tip Creator
              </button>
            </div>
          </div>

          {descriptiveMediaText && (
            <div
              className="p-3 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-200 flex items-start gap-2"
              role="note"
            >
              <Eye className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                <strong className="text-emerald-300">Livestream description:</strong> {activeStream.title} —{' '}
                {activeStream.description}
              </span>
            </div>
          )}

          {/* Stream Description & Transparency Note */}
          <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2">
            <p className="text-xs text-slate-300 leading-relaxed">{activeStream.description}</p>
            <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-[11px] text-slate-400">
              <span className="flex items-center gap-1.5 text-emerald-400">
                <ShieldCheck className="w-4 h-4" /> Guardian AI Realtime Stream Guard Active
              </span>
              <span>Total Stream Tips: ${activeStream.totalTipsEarned.toFixed(2)} USD</span>
            </div>
          </div>

          {recentTipReceipt && (
            <div className="p-4 rounded-2xl bg-emerald-950/20 border border-emerald-500/30 text-emerald-200 space-y-1 text-xs">
              <div className="flex items-center gap-2 font-bold text-emerald-400">
                <CheckCircle2 className="w-4 h-4" /> Tip Confirmed on Immutable Ledger
              </div>
              <p className="text-[11px] text-slate-300">
                Gross: ${recentTipReceipt.grossAmount.toFixed(2)} | Creator Net (90%): $
                {recentTipReceipt.creatorNet.toFixed(2)} | Platform Fee (10%): $
                {recentTipReceipt.platformFee.toFixed(2)}
              </p>
              <p className="font-mono text-[10px] text-emerald-300 break-all">
                Ledger SHA-256: {recentTipReceipt.ledgerHash}
              </p>
            </div>
          )}
        </div>

        {/* Right: Realtime Multilingual Live Chat */}
        <div className="rounded-3xl bg-slate-900/90 border border-slate-800 flex flex-col h-[550px] shadow-xl overflow-hidden">
          <div className="p-3.5 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between">
            <h3 className="text-xs font-bold text-white flex items-center gap-2">
              <span>Multilingual Live Chat</span>
              <span className="text-[10px] text-amber-400 font-mono">({currentLangObj.name})</span>
            </h3>
            <span className="text-[10px] text-slate-400 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-sky-400" /> Live
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {chatMessages.map((msg, i) => (
              <div key={i} className="p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/50 text-xs space-y-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-bold text-amber-300">{msg.user}</span>
                  <span className="uppercase text-slate-500 font-mono">{msg.lang}</span>
                </div>
                <p className="text-slate-200">{msg.text}</p>
              </div>
            ))}
          </div>

          <div className="p-3 border-t border-slate-800 bg-slate-950/60 flex items-center gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendChat()}
              placeholder="Send live comment in any language..."
              className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
            />
            <button
              onClick={handleSendChat}
              className="p-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl transition"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Tip Modal */}
      {showTipModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-700 p-6 shadow-2xl text-white space-y-4">
            <h3 className="text-sm font-bold text-amber-400 flex items-center gap-2">
              <DollarSign className="w-4 h-4" /> Tip {activeStream.creator.displayName}
            </h3>

            <p className="text-xs text-slate-300">
              Select an amount to send directly to this creator. Backed by GIRMAIC WORLDLINK immutable ledger.
            </p>

            {tipError && (
              <div className="p-2.5 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
                {tipError}
              </div>
            )}

            <div className="grid grid-cols-4 gap-2">
              {[5, 10, 20, 50].map((val) => (
                <button
                  key={val}
                  onClick={() => setTipAmount(val)}
                  className={`py-2 rounded-xl text-xs font-bold border transition ${
                    tipAmount === val
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                >
                  ${val}
                </button>
              ))}
            </div>

            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] space-y-1">
              <div className="flex justify-between text-slate-400">
                <span>Creator Receives (90%):</span>
                <span className="text-emerald-400 font-bold">${(tipAmount * 0.9).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Platform Fee (10%):</span>
                <span className="text-slate-300">${(tipAmount * 0.1).toFixed(2)}</span>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setShowTipModal(false)}
                className="flex-1 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmTip}
                className="flex-1 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-lg transition"
              >
                Confirm Tip
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
