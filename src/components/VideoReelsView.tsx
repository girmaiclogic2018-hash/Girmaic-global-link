import React, { useState, useRef } from 'react';
import {
  Heart,
  Share2,
  Volume2,
  VolumeX,
  Languages,
  DollarSign,
  Check,
  Eye,
  Play,
} from 'lucide-react';
import { Post, User, INITIAL_LANGUAGES } from '../types';

interface VideoReelsViewProps {
  videos: Post[];
  currentUser: User | null;
  selectedLanguage: string;
  descriptiveMediaText?: boolean;
  onLikePost?: (postId: string) => void;
  onTipCreator: (authorId: string, amount: number) => Promise<{ error?: string; success?: boolean } | void>;
}

export const VideoReelsView: React.FC<VideoReelsViewProps> = ({
  videos,
  currentUser,
  selectedLanguage,
  descriptiveMediaText = false,
  onLikePost,
  onTipCreator,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [showTipModal, setShowTipModal] = useState(false);
  const [tipAmount, setTipAmount] = useState(5);
  const [tipFeedback, setTipFeedback] = useState<{ text: string; isError?: boolean } | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  const videoList = videos.filter((p) => p.mediaType === 'video' && p.mediaUrl);
  const safeIndex = currentIndex < videoList.length ? currentIndex : 0;
  const currentVideo = videoList[safeIndex];
  const currentLangObj = INITIAL_LANGUAGES.find((l) => l.code === selectedLanguage) || INITIAL_LANGUAGES[0];

  if (!currentVideo) {
    return (
      <div className="max-w-md mx-auto py-12 text-center text-slate-400">
        <p>No video reels currently available.</p>
      </div>
    );
  }

  const translatedContent =
    currentVideo.translations?.[selectedLanguage] || currentVideo.content;
  const mediaDescription =
    currentVideo.mediaAlt?.trim() ||
    `Video reel by ${currentVideo.author.displayName}: ${currentVideo.content.slice(0, 120)}`;

  const togglePlayback = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
      setIsPlaying(true);
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  const handleNext = () => {
    setTipFeedback(null);
    setCurrentIndex((prev) => (prev < videoList.length - 1 ? prev + 1 : 0));
    setIsPlaying(true);
  };

  const handlePrev = () => {
    setTipFeedback(null);
    setCurrentIndex((prev) => (prev > 0 ? prev - 1 : videoList.length - 1));
    setIsPlaying(true);
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(`${currentVideo.author.displayName}: ${currentVideo.content}`);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleConfirmTip = async () => {
    setTipFeedback(null);
    const res = await onTipCreator(currentVideo.authorId, tipAmount);
    if (res && res.error) {
      setTipFeedback({ text: res.error, isError: true });
      return;
    }
    setTipFeedback({ text: `Tip of $${tipAmount.toFixed(2)} sent to ${currentVideo.author.displayName}.` });
    setShowTipModal(false);
  };

  return (
    <div className="max-w-md mx-auto py-4 px-4 flex flex-col items-center space-y-3">
      {/* Reel Stage Container */}
      <div className="relative w-full aspect-[9/16] max-h-[75vh] bg-black rounded-3xl overflow-hidden border border-slate-800 shadow-2xl flex items-center justify-center group">
        <video
          ref={videoRef}
          key={currentVideo.id}
          src={currentVideo.mediaUrl}
          autoPlay
          loop
          muted={isMuted}
          playsInline
          aria-label={mediaDescription}
          onClick={togglePlayback}
          poster={currentVideo.thumbnailUrl}
          className="w-full h-full object-cover cursor-pointer"
        />

        {!isPlaying && (
          <button
            onClick={togglePlayback}
            aria-label="Play video"
            className="absolute inset-0 flex items-center justify-center bg-black/30 z-10"
          >
            <div className="p-4 rounded-full bg-black/70 text-white border border-white/20">
              <Play className="w-7 h-7" />
            </div>
          </button>
        )}

        {/* Top Controls Overlay */}
        <div className="absolute top-4 left-4 right-4 flex items-center justify-between z-20 pointer-events-auto">
          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/10 text-xs text-white">
            <Languages className="w-3.5 h-3.5 text-amber-400" />
            <span>Subtitles: {currentLangObj.nativeName}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowSubtitles(!showSubtitles)}
              aria-label="Toggle subtitles"
              className={`px-2.5 py-1 rounded-full text-xs font-bold transition border ${
                showSubtitles
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-black/60 text-white border-white/10'
              }`}
            >
              CC
            </button>
            <button
              onClick={() => setIsMuted(!isMuted)}
              aria-label={isMuted ? 'Unmute video' : 'Mute video'}
              className="p-2 rounded-full bg-black/60 text-white backdrop-blur-md border border-white/10"
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Live Subtitle Banner Overlay */}
        {showSubtitles && (
          <div className="absolute bottom-28 left-4 right-16 z-20 pointer-events-none">
            <div className="inline-block p-2.5 rounded-xl bg-black/80 backdrop-blur-md border border-sky-500/30 text-xs sm:text-sm text-sky-100 font-medium leading-relaxed shadow-lg">
              <span className="text-[10px] text-amber-400 font-bold uppercase tracking-wider block mb-0.5">
                AI Live Translation ({currentLangObj.name}):
              </span>
              {translatedContent}
            </div>
          </div>
        )}

        {/* Bottom Metadata & Creator Info */}
        <div className="absolute bottom-4 left-4 right-16 z-20 space-y-2 pointer-events-auto">
          <div className="flex items-center gap-2">
            <img
              src={currentVideo.author.avatarUrl}
              alt={currentVideo.author.displayName}
              className="w-9 h-9 rounded-full object-cover ring-2 ring-amber-400"
            />
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold text-white shadow-sm">{currentVideo.author.displayName}</span>
                {currentVideo.author.verificationBadgeType === 'founder' && (
                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500 text-slate-950 font-bold">
                    Founder
                  </span>
                )}
              </div>
              <span className="text-[11px] text-slate-300">@{currentVideo.author.username}</span>
            </div>
          </div>

          <p className="text-xs text-slate-100 line-clamp-2 leading-relaxed drop-shadow-md">
            {currentVideo.content}
          </p>
        </div>

        {/* Right Action Bar */}
        <div className="absolute right-3 bottom-8 flex flex-col items-center gap-4 z-20 pointer-events-auto">
          <button
            onClick={() => onLikePost && onLikePost(currentVideo.id)}
            aria-label={`Like video (${currentVideo.likesCount})`}
            className="flex flex-col items-center gap-1 text-white"
          >
            <div className="p-2.5 rounded-full bg-black/60 backdrop-blur-md border border-white/10 hover:bg-rose-600/80 transition">
              <Heart className={`w-5 h-5 text-rose-400 ${currentVideo.hasLiked ? 'fill-rose-500' : ''}`} />
            </div>
            <span className="text-[11px] font-bold">{currentVideo.likesCount}</span>
          </button>

          <button
            onClick={() => {
              setTipFeedback(null);
              setShowTipModal(true);
            }}
            aria-label="Tip creator"
            className="flex flex-col items-center gap-1 text-white"
          >
            <div className="p-2.5 rounded-full bg-gradient-to-tr from-amber-500 to-amber-600 border border-amber-300 text-slate-950 font-black shadow-lg shadow-amber-500/30 hover:scale-105 transition">
              <DollarSign className="w-5 h-5 text-slate-950" />
            </div>
            <span className="text-[10px] font-bold text-amber-300">Tip</span>
          </button>

          <button
            onClick={handleShare}
            aria-label="Share video summary"
            className="flex flex-col items-center gap-1 text-white"
          >
            <div className="p-2.5 rounded-full bg-black/60 backdrop-blur-md border border-white/10 hover:bg-slate-800 transition">
              {copiedShare ? (
                <Check className="w-5 h-5 text-emerald-400" />
              ) : (
                <Share2 className="w-5 h-5 text-slate-200" />
              )}
            </div>
            <span className="text-[11px] font-bold">{copiedShare ? 'Copied' : currentVideo.sharesCount}</span>
          </button>
        </div>
      </div>

      {descriptiveMediaText && (
        <div
          className="w-full p-3 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-200 flex items-start gap-2"
          role="note"
        >
          <Eye className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            <strong className="text-emerald-300">Media description:</strong> {mediaDescription}
          </span>
        </div>
      )}

      {tipFeedback && (
        <div
          className={`w-full p-3 rounded-xl text-xs border ${
            tipFeedback.isError
              ? 'bg-rose-950/50 border-rose-500/40 text-rose-200'
              : 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
          }`}
        >
          {tipFeedback.text}
        </div>
      )}

      {/* Navigation Controls */}
      <div className="flex items-center gap-4">
        <button
          onClick={handlePrev}
          className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs font-semibold text-slate-300 hover:text-white transition"
        >
          Previous
        </button>
        <span className="text-xs text-slate-500">
          Reel {safeIndex + 1} of {videoList.length}
        </span>
        <button
          onClick={handleNext}
          className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition shadow"
        >
          Next Reel
        </button>
      </div>

      {/* Tip Creator Modal */}
      {showTipModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-700 p-6 shadow-2xl text-white space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-amber-400 flex items-center gap-1.5">
                <DollarSign className="w-4 h-4" /> Tip Creator
              </h3>
              <button onClick={() => setShowTipModal(false)} className="text-xs text-slate-400">
                Cancel
              </button>
            </div>

            <p className="text-xs text-slate-300">
              Support <strong>{currentVideo.author.displayName}</strong> directly via GIRMAIC WORLDLINK's transparent
              immutable transaction ledger.
            </p>

            {!currentUser && (
              <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl p-2.5">
                Please sign in before confirming a creator tip.
              </p>
            )}

            <div className="grid grid-cols-4 gap-2">
              {[2, 5, 10, 25].map((amt) => (
                <button
                  key={amt}
                  onClick={() => setTipAmount(amt)}
                  className={`py-2 rounded-xl text-xs font-bold border transition ${
                    tipAmount === amt
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                >
                  ${amt}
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

            <button
              onClick={handleConfirmTip}
              className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-lg transition"
            >
              Confirm & Tip ${tipAmount}.00 USD
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
