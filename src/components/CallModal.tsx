import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  PhoneOff,
  Share2,
  Sparkles,
  Wifi,
  Volume2,
  Maximize2,
} from 'lucide-react';
import { User, INITIAL_LANGUAGES } from '../types';

interface CallModalProps {
  participant: User;
  isVideo: boolean;
  onEndCall: () => void;
  selectedLanguage: string;
}

export const CallModal: React.FC<CallModalProps> = ({
  participant,
  isVideo: initialIsVideo,
  onEndCall,
  selectedLanguage,
}) => {
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoEnabled, setIsVideoEnabled] = useState(initialIsVideo);
  const [callDurationSec, setCallDurationSec] = useState(0);
  const [callQuality, setCallQuality] = useState<'Excellent' | 'Good' | 'Fair'>('Excellent');
  const [liveCaptions, setLiveCaptions] = useState<string>('Translating audio stream in real-time...');

  const localVideoRef = useRef<HTMLVideoElement>(null);

  const currentLangObj = INITIAL_LANGUAGES.find((l) => l.code === selectedLanguage) || INITIAL_LANGUAGES[0];

  useEffect(() => {
    // Call duration timer
    const interval = setInterval(() => {
      setCallDurationSec((prev) => prev + 1);
    }, 1000);

    // Simulated live multilingual subtitle stream
    const sampleSubtitles = [
      `[${participant.displayName}]: Hello! The audio clarity is extraordinary across our networks.`,
      `[TRANSLATE AI → ${currentLangObj.name}]: Connecting vocal streams with sub-second neural translation.`,
      `[${participant.displayName}]: Every person on Earth can now speak in their mother tongue and be understood.`,
      `[TRANSLATE AI → ${currentLangObj.name}]: The low-bandwidth codec preserves pitch and cultural cadence.`,
    ];

    let subIndex = 0;
    const subInterval = setInterval(() => {
      setLiveCaptions(sampleSubtitles[subIndex % sampleSubtitles.length]);
      subIndex++;
    }, 4000);

    // Request real local camera/mic stream safely
    let localStream: MediaStream | null = null;
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      navigator.mediaDevices
        .getUserMedia({ video: initialIsVideo, audio: true })
        .then((stream) => {
          localStream = stream;
          if (localVideoRef.current) {
            localVideoRef.current.srcObject = stream;
          }
        })
        .catch((err) => {
          console.warn('Camera/mic access unavailable or denied:', err);
        });
    }

    return () => {
      clearInterval(interval);
      clearInterval(subInterval);
      if (localStream) {
        localStream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [participant.displayName, currentLangObj.name, initialIsVideo]);

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4">
      <div className="w-full max-w-3xl rounded-3xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden flex flex-col">
        {/* Call Header */}
        <div className="p-4 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src={participant.avatarUrl}
              alt=""
              className="w-10 h-10 rounded-full object-cover ring-2 ring-amber-400"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm text-white">{participant.displayName}</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-semibold">
                  WebRTC P2P Secure
                </span>
              </div>
              <span className="text-xs text-slate-400 font-mono">{formatDuration(callDurationSec)}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-300">
            <Wifi className="w-4 h-4 text-emerald-400" />
            <span className="font-semibold">{callQuality} (42ms)</span>
          </div>
        </div>

        {/* Video Canvas / Avatar Stage */}
        <div className="relative aspect-video bg-black flex items-center justify-center overflow-hidden">
          {/* Remote Video Participant Placeholder */}
          <div className="relative w-full h-full flex items-center justify-center">
            <img
              src={participant.avatarUrl}
              alt=""
              className="w-32 h-32 rounded-full object-cover ring-4 ring-amber-500/30 animate-pulse"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
          </div>

          {/* Local User Picture-in-Picture Video */}
          {isVideoEnabled && (
            <div className="absolute bottom-4 right-4 w-32 sm:w-44 aspect-video rounded-xl bg-slate-800 border-2 border-slate-600 overflow-hidden shadow-2xl">
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-1 left-2 text-[9px] text-white/90 bg-black/60 px-1 rounded">You</div>
            </div>
          )}

          {/* Real-time AI Subtitles Banner */}
          <div className="absolute bottom-4 left-4 right-4 sm:right-48 pointer-events-none">
            <div className="inline-block p-3 rounded-2xl bg-black/80 backdrop-blur-md border border-sky-500/40 text-xs sm:text-sm text-sky-100 shadow-xl">
              <span className="text-[10px] text-amber-400 font-bold uppercase tracking-wider block mb-0.5 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                Live Subtitles ({currentLangObj.name})
              </span>
              {liveCaptions}
            </div>
          </div>
        </div>

        {/* Bottom Call Controls */}
        <div className="p-4 bg-slate-950 flex items-center justify-center gap-4">
          <button
            onClick={() => setIsMuted(!isMuted)}
            className={`p-3.5 rounded-full transition shadow ${
              isMuted ? 'bg-rose-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
            }`}
            title={isMuted ? 'Unmute' : 'Mute'}
          >
            {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>

          <button
            onClick={() => setIsVideoEnabled(!isVideoEnabled)}
            className={`p-3.5 rounded-full transition shadow ${
              !isVideoEnabled ? 'bg-rose-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
            }`}
            title={isVideoEnabled ? 'Stop Video' : 'Start Video'}
          >
            {!isVideoEnabled ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
          </button>

          <button
            onClick={onEndCall}
            className="p-3.5 rounded-full bg-rose-600 hover:bg-rose-500 text-white font-bold transition shadow-lg px-6 flex items-center gap-2"
          >
            <PhoneOff className="w-5 h-5" />
            <span className="text-xs">End Call</span>
          </button>
        </div>
      </div>
    </div>
  );
};
