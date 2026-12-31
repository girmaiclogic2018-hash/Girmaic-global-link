import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  PhoneOff,
  MonitorUp,
  Sparkles,
  Wifi,
  Copy,
  Check,
  Hand,
  Users,
  Send,
  X,
} from 'lucide-react';
import { User, INITIAL_LANGUAGES } from '../types';

export type CallMode = 'voice' | 'video' | 'group' | 'studio';

interface CallModalProps {
  participant: User;
  isVideo: boolean;
  callMode?: CallMode;
  meetingTitle?: string;
  roomCode?: string;
  onEndCall: (durationSec: number) => void;
  selectedLanguage: string;
}

export const CallModal: React.FC<CallModalProps> = ({
  participant,
  isVideo: initialIsVideo,
  callMode = initialIsVideo ? 'video' : 'voice',
  meetingTitle,
  roomCode,
  onEndCall,
  selectedLanguage,
}) => {
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoEnabled, setIsVideoEnabled] = useState(initialIsVideo);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [showSidePanel, setShowSidePanel] = useState(callMode === 'studio' || callMode === 'group');
  const [callDurationSec, setCallDurationSec] = useState(0);
  const [copiedCode, setCopiedCode] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [liveCaptions, setLiveCaptions] = useState<string>('Connected securely with multilingual caption support.');
  const [inCallNote, setInCallNote] = useState('');
  const [callNotes, setCallNotes] = useState<Array<{ id: string; sender: string; text: string; time: string }>>([
    {
      id: 'sys-1',
      sender: 'GIRMAIC Studio',
      text: roomCode
        ? `Room ${roomCode} is open. Share the code to invite colleagues or family worldwide.`
        : `Encrypted call started with ${participant.displayName}.`,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const screenVideoRef = useRef<HTMLVideoElement>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const durationRef = useRef(0);

  const currentLangObj = INITIAL_LANGUAGES.find((l) => l.code === selectedLanguage) || INITIAL_LANGUAGES[0];

  useEffect(() => {
    const interval = setInterval(() => {
      durationRef.current += 1;
      setCallDurationSec(durationRef.current);
    }, 1000);

    const sampleSubtitles = [
      `${participant.displayName}: Welcome — audio and video are tuned for global clarity.`,
      `Live Caption (${currentLangObj.name}): Ready to bridge your conversation across every language.`,
      `Studio Notice: Recording and sharing follow platform privacy and international law.`,
    ];
    let idx = 0;
    const subInterval = setInterval(() => {
      setLiveCaptions(sampleSubtitles[idx % sampleSubtitles.length]);
      idx += 1;
    }, 5000);

    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      navigator.mediaDevices
        .getUserMedia({ video: initialIsVideo, audio: true })
        .then((stream) => {
          localStreamRef.current = stream;
          if (localVideoRef.current) {
            localVideoRef.current.srcObject = stream;
          }
        })
        .catch(() => {
          setCameraError('Microphone/camera permission unavailable. Audio controls remain ready.');
        });
    }

    return () => {
      clearInterval(interval);
      clearInterval(subInterval);
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [participant.displayName, currentLangObj.name, initialIsVideo]);

  // Actually mute/unmute local audio tracks
  const handleToggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
  };

  // Actually toggle local video track (and lazily request camera if started audio-only)
  const handleToggleVideo = async () => {
    const next = !isVideoEnabled;
    if (next && localStreamRef.current && localStreamRef.current.getVideoTracks().length === 0) {
      try {
        const camStream = await navigator.mediaDevices.getUserMedia({ video: true });
        const camTrack = camStream.getVideoTracks()[0];
        if (camTrack) {
          localStreamRef.current.addTrack(camTrack);
          if (localVideoRef.current) localVideoRef.current.srcObject = localStreamRef.current;
        }
      } catch {
        setCameraError('Camera access denied or unavailable on this device.');
        return;
      }
    }
    setIsVideoEnabled(next);
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
  };

  const handleToggleScreenShare = async () => {
    if (isScreenSharing) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      setIsScreenSharing(false);
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      setCameraError('Screen sharing is not supported by this browser.');
      return;
    }
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      screenStreamRef.current = displayStream;
      setIsScreenSharing(true);
      if (screenVideoRef.current) {
        screenVideoRef.current.srcObject = displayStream;
      }
      displayStream.getVideoTracks()[0]?.addEventListener('ended', () => {
        setIsScreenSharing(false);
      });
    } catch {
      // User canceled screen share picker
    }
  };

  const handleCopyInvite = async () => {
    const text = roomCode
      ? `Join my GIRMAIC WORLDLINK Studio Meeting (${meetingTitle || 'Global Call'}) · Room Code: ${roomCode} · ${window.location.origin}?tab=messages`
      : `Connect with me on GIRMAIC WORLDLINK · ${window.location.origin}?tab=messages`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleSendNote = () => {
    const text = inCallNote.trim();
    if (!text) return;
    setCallNotes((prev) => [
      ...prev,
      {
        id: 'note-' + Date.now(),
        sender: 'You',
        text,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setInCallNote('');
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const modeTitle =
    callMode === 'studio'
      ? 'Studio Meeting'
      : callMode === 'group'
      ? 'Group Call'
      : callMode === 'video'
      ? 'HD Video Call'
      : 'Direct Voice Call';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-2 sm:p-4">
      <div className="w-full max-w-5xl rounded-2xl bg-[#0c121e] border border-amber-500/30 shadow-2xl overflow-hidden flex flex-col max-h-[94vh]">
        {/* Woven Habesha Accent Strip */}
        <div className="habesha-tibeb-bar h-1 w-full shrink-0" />

        {/* Call Header */}
        <div className="p-3 sm:p-4 bg-[#06090f] border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={participant.avatarUrl}
              alt={participant.displayName}
              className="w-10 h-10 rounded-full object-cover ring-2 ring-amber-400/70 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-sm text-[#f6f2e8] truncate">
                  {meetingTitle || participant.displayName}
                </span>
                <span className="text-xs text-emerald-400 font-medium">{modeTitle}</span>
                {roomCode && (
                  <span className="text-xs font-mono text-amber-300">· {roomCode}</span>
                )}
              </div>
              <span className="text-xs text-slate-400 font-mono tabular-nums">
                {formatDuration(callDurationSec)} · End-to-End Protected
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyInvite}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 font-medium transition"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCode ? 'Copied' : 'Invite'}</span>
            </button>
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-300 pl-1">
              <Wifi className="w-4 h-4 text-emerald-400" />
              <span>HD</span>
            </div>
          </div>
        </div>

        {/* Main Stage + Optional Studio Chat Panel */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
          {/* Stage */}
          <div className="relative flex-1 bg-[#05080f] min-h-[260px] sm:min-h-[380px] flex items-center justify-center overflow-hidden">
            {isScreenSharing ? (
              <video ref={screenVideoRef} autoPlay playsInline className="w-full h-full object-contain bg-black" />
            ) : (
              <div className="flex flex-col items-center gap-4 p-6 text-center">
                <img
                  src={participant.avatarUrl}
                  alt={participant.displayName}
                  className="w-24 h-24 sm:w-32 sm:h-32 rounded-full object-cover ring-4 ring-amber-500/30"
                />
                <div className="space-y-1">
                  <div className="text-base sm:text-lg font-semibold text-[#f6f2e8]">
                    {meetingTitle || participant.displayName}
                  </div>
                  <div className="text-xs text-slate-400">
                    {handRaised ? 'You raised your hand to speak' : `${participant.displayName} · ${currentLangObj.nativeName}`}
                  </div>
                </div>
              </div>
            )}

            {/* Local Picture-in-Picture Camera */}
            {isVideoEnabled && (
              <div className="absolute bottom-3 right-3 w-28 sm:w-44 aspect-video rounded-xl bg-slate-900 border border-amber-500/40 overflow-hidden shadow-2xl">
                <video ref={localVideoRef} autoPlay muted playsInline className="w-full h-full object-cover" />
                <span className="absolute bottom-1 left-2 text-[10px] text-white/90 bg-black/70 px-1.5 rounded">
                  You{isMuted ? ' (Muted)' : ''}
                </span>
              </div>
            )}

            {/* Live Caption Overlay */}
            <div className="absolute bottom-3 left-3 right-32 sm:right-52 pointer-events-none">
              <div className="inline-block max-w-full p-2.5 sm:p-3 rounded-xl bg-black/80 border border-slate-700 text-xs text-slate-100">
                <div className="text-[11px] text-amber-300 font-semibold flex items-center gap-1.5 mb-0.5">
                  <Sparkles className="w-3 h-3" />
                  <span>Live Captions · {currentLangObj.name}</span>
                </div>
                <div className="line-clamp-2">{cameraError || liveCaptions}</div>
              </div>
            </div>
          </div>

          {/* Studio / In-Call Chat & Notes Panel */}
          {showSidePanel && (
            <div className="w-full lg:w-72 border-t lg:border-t-0 lg:border-l border-slate-800 bg-[#080d17] flex flex-col max-h-60 lg:max-h-none">
              <div className="px-3.5 py-2.5 border-b border-slate-800 flex items-center justify-between text-xs font-semibold text-white">
                <span className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-amber-400" />
                  In-Call Chat
                </span>
                <button
                  type="button"
                  onClick={() => setShowSidePanel(false)}
                  aria-label="Close in-call chat"
                  className="text-slate-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-3 space-y-2.5 text-xs">
                {callNotes.map((n) => (
                  <div key={n.id} className="space-y-0.5">
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span className="font-semibold text-amber-300">{n.sender}</span>
                      <span>{n.time}</span>
                    </div>
                    <p className="text-slate-200 leading-relaxed">{n.text}</p>
                  </div>
                ))}
              </div>
              <div className="p-2.5 border-t border-slate-800 flex items-center gap-2">
                <input
                  type="text"
                  value={inCallNote}
                  onChange={(e) => setInCallNote(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendNote()}
                  placeholder="Write a message..."
                  className="flex-1 min-w-0 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  onClick={handleSendNote}
                  aria-label="Send in-call message"
                  className="p-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Controls */}
        <div className="p-3.5 bg-[#06090f] border-t border-slate-800 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
            className={`p-3 rounded-full transition ${
              isMuted ? 'bg-rose-700 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-100'
            }`}
            title={isMuted ? 'Unmute' : 'Mute'}
          >
            {isMuted ? <MicOff className="w-4 h-4 sm:w-5 sm:h-5" /> : <Mic className="w-4 h-4 sm:w-5 sm:h-5" />}
          </button>

          <button
            type="button"
            onClick={handleToggleVideo}
            aria-label={isVideoEnabled ? 'Stop camera' : 'Start camera'}
            className={`p-3 rounded-full transition ${
              !isVideoEnabled ? 'bg-rose-700 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-100'
            }`}
            title={isVideoEnabled ? 'Stop Video' : 'Start Video'}
          >
            {!isVideoEnabled ? <VideoOff className="w-4 h-4 sm:w-5 sm:h-5" /> : <Video className="w-4 h-4 sm:w-5 sm:h-5" />}
          </button>

          <button
            type="button"
            onClick={handleToggleScreenShare}
            aria-label={isScreenSharing ? 'Stop screen share' : 'Share screen'}
            className={`p-3 rounded-full transition ${
              isScreenSharing ? 'bg-emerald-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-100'
            }`}
            title={isScreenSharing ? 'Stop Sharing' : 'Share Screen'}
          >
            <MonitorUp className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          <button
            type="button"
            onClick={() => setHandRaised((prev) => !prev)}
            aria-label={handRaised ? 'Lower hand' : 'Raise hand'}
            className={`p-3 rounded-full transition ${
              handRaised ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 hover:bg-slate-700 text-slate-100'
            }`}
            title={handRaised ? 'Lower Hand' : 'Raise Hand'}
          >
            <Hand className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          <button
            type="button"
            onClick={() => setShowSidePanel((prev) => !prev)}
            aria-label="Toggle in-call chat"
            className={`px-3.5 py-2.5 rounded-full text-xs font-semibold transition ${
              showSidePanel ? 'bg-sky-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
            }`}
          >
            Chat
          </button>

          <button
            type="button"
            onClick={() => onEndCall(durationRef.current)}
            className="px-5 py-2.5 rounded-full bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs flex items-center gap-2 transition"
          >
            <PhoneOff className="w-4 h-4" />
            <span>End Call</span>
          </button>
        </div>
      </div>
    </div>
  );
};
