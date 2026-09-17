import React, { useState } from 'react';
import {
  Heart,
  MessageCircle,
  Share2,
  Sparkles,
  Volume2,
  VolumeX,
  Languages,
  DollarSign,
  Play,
  Pause,
  Award,
} from 'lucide-react';
import { Post, User, INITIAL_LANGUAGES } from '../types';

interface VideoReelsViewProps {
  videos: Post[];
  currentUser: User | null;
  selectedLanguage: string;
  onTipCreator: (authorId: string, amount: number) => void;
}

export const VideoReelsView: React.FC<VideoReelsViewProps> = ({
  videos,
  currentUser,
  selectedLanguage,
  onTipCreator,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [showTipModal, setShowTipModal] = useState(false);
  const [tipAmount, setTipAmount] = useState(5);

  const videoList = videos.filter((p) => p.mediaType === 'video');
  const currentVideo = videoList[currentIndex] || videoList[0];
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

  const handleNext = () => {
    if (currentIndex < videoList.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      setCurrentIndex(0);
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    } else {
      setCurrentIndex(videoList.length - 1);
    }
  };

  return (
    <div className="max-w-md mx-auto py-4 px-4 flex flex-col items-center">
      {/* Reel Stage Container */}
      <div className="relative w-full aspect-[9/16] max-h-[75vh] bg-black rounded-3xl overflow-hidden border border-slate-800 shadow-2xl flex items-center justify-center group">
        <video
          key={currentVideo.id}
          src={currentVideo.mediaUrl}
          autoPlay={isPlaying}
          loop
          muted={isMuted}
          playsInline
          poster={currentVideo.thumbnailUrl}
          className="w-full h-full object-cover"
        />

        {/* Top Controls Overlay */}
        <div className="absolute top-4 left-4 right-4 flex items-center justify-between z-20 pointer-events-auto">
          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/10 text-xs text-white">
            <Languages className="w-3.5 h-3.5 text-amber-400" />
            <span>Subtitles: {currentLangObj.nativeName}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowSubtitles(!showSubtitles)}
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
              alt=""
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

        {/* Right Action Bar (TikTok / Reels style) */}
        <div className="absolute right-3 bottom-8 flex flex-col items-center gap-4 z-20 pointer-events-auto">
          {/* Like */}
          <button className="flex flex-col items-center gap-1 text-white">
            <div className="p-2.5 rounded-full bg-black/60 backdrop-blur-md border border-white/10 hover:bg-rose-600/80 transition">
              <Heart className="w-5 h-5 text-rose-400" />
            </div>
            <span className="text-[11px] font-bold">{currentVideo.likesCount}</span>
          </button>

          {/* Comment */}
          <button className="flex flex-col items-center gap-1 text-white">
            <div className="p-2.5 rounded-full bg-black/60 backdrop-blur-md border border-white/10 hover:bg-sky-600/80 transition">
              <MessageCircle className="w-5 h-5 text-sky-400" />
            </div>
            <span className="text-[11px] font-bold">{currentVideo.commentsCount}</span>
          </button>

          {/* Tip Creator Modal Trigger */}
          <button
            onClick={() => setShowTipModal(true)}
            className="flex flex-col items-center gap-1 text-white"
          >
            <div className="p-2.5 rounded-full bg-gradient-to-tr from-amber-500 to-amber-600 border border-amber-300 text-slate-950 font-black shadow-lg shadow-amber-500/30 hover:scale-105 transition">
              <DollarSign className="w-5 h-5 text-slate-950" />
            </div>
            <span className="text-[10px] font-bold text-amber-300">Tip</span>
          </button>

          {/* Share */}
          <button className="flex flex-col items-center gap-1 text-white">
            <div className="p-2.5 rounded-full bg-black/60 backdrop-blur-md border border-white/10 hover:bg-slate-800 transition">
              <Share2 className="w-5 h-5 text-slate-200" />
            </div>
            <span className="text-[11px] font-bold">{currentVideo.sharesCount}</span>
          </button>
        </div>
      </div>

      {/* Navigation Controls */}
      <div className="flex items-center gap-4 mt-4">
        <button
          onClick={handlePrev}
          className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs font-semibold text-slate-300 hover:text-white transition"
        >
          Previous
        </button>
        <span className="text-xs text-slate-500">
          Reel {currentIndex + 1} of {videoList.length}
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

            {/* Transparent Economics Breakdown */}
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] space-y-1">
              <div className="flex justify-between text-slate-400">
                <span>Creator Receives (90%):</span>
                <span className="text-emerald-400 font-bold">${(tipAmount * 0.9).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Platform Fee (10%):</span>
                <span className="text-slate-300">${(tipAmount * 0.1).toFixed(2)}</span>
              </div>
              <div className="pt-1 text-[10px] text-slate-500">
                Recorded to immutable SHA-256 ledger block with verifiable receipt.
              </div>
            </div>

            <button
              onClick={() => {
                onTipCreator(currentVideo.authorId, tipAmount);
                setShowTipModal(false);
              }}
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
