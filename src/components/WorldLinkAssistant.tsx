import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  X,
  Mic,
  MicOff,
  Send,
  Volume2,
  VolumeX,
  Square,
  Sparkles,
  Loader2,
  Globe2,
  ShieldCheck,
  WifiOff,
  Trash2,
  Headphones,
} from 'lucide-react';
import { AssistantMessage, INITIAL_LANGUAGES, User } from '../types';

interface WorldLinkAssistantProps {
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  currentUser: User | null;
  authToken: string | null;
  selectedLanguage: string;
  isOnline: boolean;
}

const BCP47_MAP: Record<string, string> = {
  auto: 'en-US',
  en: 'en-US',
  am: 'am-ET',
  om: 'om-ET',
  ti: 'ti-ET',
  so: 'so-SO',
  ar: 'ar-SA',
  fr: 'fr-FR',
  es: 'es-ES',
  pt: 'pt-BR',
  sw: 'sw-KE',
  hi: 'hi-IN',
  ur: 'ur-PK',
  zh: 'zh-CN',
  ja: 'ja-JP',
  ko: 'ko-KR',
};

const QUICK_PROMPTS = [
  'How do I sign in with Google or create an account?',
  'Explain GIRMAIC WORLDLINK safety, privacy, and international policies.',
  'How do I install this app on Android, iPhone, or my computer?',
  'How does offline mode and low-bandwidth saving work?',
];

function getOfflineGuidanceReply(question: string): string {
  const q = question.toLowerCase();
  if (q.includes('policy') || q.includes('rule') || q.includes('law') || q.includes('privacy') || q.includes('safety')) {
    return 'GIRMAIC WORLDLINK strictly respects national and international laws, privacy rights, and respectful human communication. Hate speech, harassment, fraud, scams, and harmful content are prohibited. You can export your personal data or adjust privacy settings anytime from your Account Menu under Privacy Center.';
  }
  if (q.includes('install') || q.includes('android') || q.includes('iphone') || q.includes('pwa') || q.includes('app')) {
    return 'To install GIRMAIC WORLDLINK as an app: on Android Chrome or Edge, tap Install App in the top header or use the browser menu and select Install app. On iPhone Safari, tap Share and choose Add to Home Screen. On laptops and desktops, click the install icon in the address bar.';
  }
  if (q.includes('google') || q.includes('sign') || q.includes('login') || q.includes('admin') || q.includes('account')) {
    return 'GIRMAIC WORLDLINK provides separate portals for Users and Admins. Tap Sign In in the header for standard user email or Google sign-in and registration. Admins and the Founder use the dedicated Admin Portal button. You will need an internet connection to authenticate new sessions.';
  }
  if (q.includes('profile') || q.includes('photo') || q.includes('avatar')) {
    return 'Once signed in and online, open your Account Menu in the top-right corner and select Edit Profile & Photo. You can update your name, bio, languages, and upload a personal photo from your device.';
  }
  if (q.includes('offline') || q.includes('bandwidth') || q.includes('draft') || q.includes('data')) {
    return 'Even without internet, you can browse cached posts and save new posts as offline drafts in IndexedDB. As soon as your connection returns, Background Sync uploads queued drafts automatically. You can also switch to Low or Ultra-Low Bandwidth Mode in the header to save mobile data.';
  }
  return 'You are currently offline. I can still answer questions about app installation, separate User and Admin login, privacy and safety policies, profile editing, and offline drafts. Reconnect to the internet anytime for full live multilingual AI answers across every language.';
}

const VOICES = [
  { id: 'Kore', label: 'Kore (Clear)' },
  { id: 'Zephyr', label: 'Zephyr (Warm)' },
  { id: 'Puck', label: 'Puck (Friendly)' },
  { id: 'Charon', label: 'Charon (Calm)' },
  { id: 'Fenrir', label: 'Fenrir (Deep)' },
];

export const WorldLinkAssistant: React.FC<WorldLinkAssistantProps> = ({
  isOpen,
  onOpen,
  onClose,
  currentUser,
  authToken,
  selectedLanguage,
  isOnline,
}) => {
  const [assistantLang, setAssistantLang] = useState<string>(selectedLanguage || 'auto');
  const [voice, setVoice] = useState<string>('Kore');
  const [autoSpeak, setAutoSpeak] = useState<boolean>(true);
  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      id: 'welcome-msg',
      role: 'assistant',
      content:
        'Welcome to the GIRMAIC WORLDLINK AI Assistant. Ask me anything by voice or typing in any national or international language. I follow international laws, privacy standards, and platform policies, and I respond both in writing and aloud.',
      language: 'en',
      createdAt: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const scrollEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setAssistantLang(selectedLanguage || 'auto');
  }, [selectedLanguage]);

  useEffect(() => {
    if (isOpen) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  // ESC closes drawer
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const stopSpeaking = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMessageId(null);
    setIsGeneratingAudio(false);
  }, []);

  // Clean up media/audio on unmount
  useEffect(() => {
    return () => {
      stopSpeaking();
      try {
        recognitionRef.current?.stop();
      } catch {}
      try {
        mediaRecorderRef.current?.stop();
      } catch {}
    };
  }, [stopSpeaking]);

  const speakWithBrowserFallback = useCallback(
    (text: string, langCode: string, messageId: string) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setSpeakingMessageId(null);
        return;
      }
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = BCP47_MAP[langCode] || 'en-US';
      utter.rate = 0.98;
      utter.pitch = 1;
      utter.onstart = () => setSpeakingMessageId(messageId);
      utter.onend = () => setSpeakingMessageId(null);
      utter.onerror = () => setSpeakingMessageId(null);
      window.speechSynthesis.speak(utter);
    },
    []
  );

  const speakMessage = useCallback(
    async (msg: AssistantMessage) => {
      stopSpeaking();
      if (!msg.content.trim()) return;

      if (!isOnline || msg.isOffline) {
        speakWithBrowserFallback(msg.content, msg.language, msg.id);
        return;
      }

      setIsGeneratingAudio(true);
      setSpeakingMessageId(msg.id);
      try {
        const res = await fetch('/api/ai/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: msg.content,
            language: msg.language || assistantLang,
            voice,
          }),
        });

        if (!res.ok) {
          setIsGeneratingAudio(false);
          speakWithBrowserFallback(msg.content, msg.language || assistantLang, msg.id);
          return;
        }

        const data = await res.json();
        if (!data.audioBase64) {
          setIsGeneratingAudio(false);
          speakWithBrowserFallback(msg.content, msg.language || assistantLang, msg.id);
          return;
        }

        const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
        audioRef.current = audio;
        audio.onended = () => {
          setSpeakingMessageId(null);
          audioRef.current = null;
        };
        audio.onerror = () => {
          setSpeakingMessageId(null);
          audioRef.current = null;
          speakWithBrowserFallback(msg.content, msg.language || assistantLang, msg.id);
        };
        setIsGeneratingAudio(false);
        await audio.play();
      } catch {
        setIsGeneratingAudio(false);
        speakWithBrowserFallback(msg.content, msg.language || assistantLang, msg.id);
      }
    },
    [assistantLang, isOnline, speakWithBrowserFallback, stopSpeaking, voice]
  );

  const sendMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || isSending) return;

      setErrorBanner(null);
      setInput('');
      stopSpeaking();

      const userMsg: AssistantMessage = {
        id: 'u-' + Date.now(),
        role: 'user',
        content: text,
        language: assistantLang,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setIsSending(true);

      if (!isOnline) {
        const offlineReply: AssistantMessage = {
          id: 'a-off-' + Date.now(),
          role: 'assistant',
          content: getOfflineGuidanceReply(text),
          language: assistantLang === 'auto' ? 'en' : assistantLang,
          createdAt: new Date().toISOString(),
          isOffline: true,
        };
        setMessages((prev) => [...prev, offlineReply]);
        setIsSending(false);
        if (autoSpeak) {
          speakWithBrowserFallback(offlineReply.content, offlineReply.language, offlineReply.id);
        }
        return;
      }

      try {
        const historyPayload = messages
          .filter((m) => m.id !== 'welcome-msg' && !m.isOffline)
          .slice(-8)
          .map((m) => ({ role: m.role, content: m.content }));

        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (authToken) headers.Authorization = `Bearer ${authToken}`;

        const res = await fetch('/api/ai/assistant', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            message: text,
            language: assistantLang,
            history: historyPayload,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          setErrorBanner(data.error || 'Assistant could not answer right now. Please try again.');
          return;
        }

        const assistantMsg: AssistantMessage = {
          id: 'a-' + Date.now(),
          role: 'assistant',
          content: data.reply,
          language: assistantLang,
          createdAt: new Date().toISOString(),
          voiceUsed: voice,
        };
        setMessages((prev) => [...prev, assistantMsg]);

        if (autoSpeak) {
          speakMessage(assistantMsg);
        }
      } catch {
        const fallbackMsg: AssistantMessage = {
          id: 'a-fb-' + Date.now(),
          role: 'assistant',
          content: getOfflineGuidanceReply(text),
          language: 'en',
          createdAt: new Date().toISOString(),
          isOffline: true,
        };
        setMessages((prev) => [...prev, fallbackMsg]);
        setErrorBanner('Connection interrupted — switched to offline guidance.');
        if (autoSpeak) {
          speakWithBrowserFallback(fallbackMsg.content, 'en', fallbackMsg.id);
        }
      } finally {
        setIsSending(false);
      }
    },
    [assistantLang, authToken, autoSpeak, isOnline, isSending, messages, speakMessage, speakWithBrowserFallback, stopSpeaking, voice]
  );

  const stopVoiceInput = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {}
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsListening(false);
  }, []);

  const startVoiceInput = useCallback(async () => {
    setErrorBanner(null);
    stopSpeaking();

    if (isListening) {
      stopVoiceInput();
      return;
    }

    // 1. Prefer native browser SpeechRecognition when available (Android Chrome, Desktop Chrome/Edge, Safari)
    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        recognitionRef.current = rec;
        rec.lang = BCP47_MAP[assistantLang] || 'en-US';
        rec.interimResults = false;
        rec.maxAlternatives = 1;

        rec.onstart = () => setIsListening(true);
        rec.onerror = (event: any) => {
          setIsListening(false);
          if (event?.error === 'not-allowed') {
            setErrorBanner('Microphone permission was blocked. Please allow microphone access in your browser settings.');
          } else {
            setErrorBanner('Could not hear clearly. Please try speaking again or type your question.');
          }
        };
        rec.onend = () => setIsListening(false);
        rec.onresult = (event: any) => {
          const transcript = event?.results?.[0]?.[0]?.transcript || '';
          if (transcript.trim()) {
            sendMessage(transcript);
          }
        };
        rec.start();
        return;
      } catch {
        // Fall through to MediaRecorder + Gemini transcription
      }
    }

    // 2. Universal fallback: record short clip and transcribe server-side with Gemini
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorBanner('Voice input is not supported in this browser. Please type your question below.');
      return;
    }

    if (!isOnline) {
      setErrorBanner('Voice transcription requires an internet connection on this browser. Please type your question.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      recordedChunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setIsListening(false);
        const blob = new Blob(recordedChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size < 200) return;

        setIsTranscribing(true);
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const result = typeof reader.result === 'string' ? reader.result : '';
              const commaIdx = result.indexOf(',');
              resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
            };
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });

          const res = await fetch('/api/ai/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              audioBase64: base64,
              mimeType: blob.type || 'audio/webm',
              language: assistantLang,
            }),
          });
          const data = await res.json();
          if (res.ok && data.text) {
            sendMessage(data.text);
          } else {
            setErrorBanner(data.error || 'Could not transcribe voice recording.');
          }
        } catch {
          setErrorBanner('Voice transcription failed. Please try again or type.');
        } finally {
          setIsTranscribing(false);
        }
      };

      setIsListening(true);
      recorder.start();
    } catch {
      setIsListening(false);
      setErrorBanner('Microphone access denied. Please enable microphone permission or type your question.');
    }
  }, [assistantLang, isListening, isOnline, sendMessage, stopSpeaking, stopVoiceInput]);

  return (
    <>
      {/* Floating Launch Button */}
      {!isOpen && (
        <button
          type="button"
          onClick={onOpen}
          aria-label="Open Gemini AI Voice and Text Assistant"
          className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 group flex items-center gap-2.5 pl-3.5 pr-4 py-3 rounded-full bg-gradient-to-r from-amber-500 via-amber-400 to-sky-400 text-slate-950 font-extrabold text-xs sm:text-sm shadow-2xl shadow-amber-500/30 hover:scale-[1.03] active:scale-95 transition"
        >
          <span className="relative flex h-6 w-6 items-center justify-center rounded-full bg-slate-950/90 text-amber-300">
            <Sparkles className="w-3.5 h-3.5" />
          </span>
          <span>Ask AI Voice</span>
          <Mic className="w-4 h-4 text-slate-950" />
        </button>
      )}

      {/* Assistant Drawer / Full Mobile Sheet */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-end justify-end bg-black/50 sm:bg-black/30 backdrop-blur-[2px] sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-labelledby="assistant-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <div className="w-full sm:w-[430px] h-[100dvh] sm:h-[660px] sm:max-h-[88vh] bg-[#0a101d] border-t sm:border border-slate-700/90 sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
            {/* Header */}
            <div className="p-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-amber-400/25 via-sky-500/25 to-indigo-500/25 border border-amber-400/40 flex items-center justify-center shrink-0">
                  <Headphones className="w-4 h-4 text-amber-300" />
                </div>
                <div className="min-w-0">
                  <h2 id="assistant-title" className="text-sm font-extrabold text-white truncate">
                    WorldLink Gemini AI Assistant
                  </h2>
                  <p className="text-[10px] text-slate-400 flex items-center gap-1.5">
                    {isOnline ? (
                      <>
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        <span>Voice & text • Every language</span>
                      </>
                    ) : (
                      <>
                        <WifiOff className="w-3 h-3 text-amber-400" />
                        <span className="text-amber-300">Offline Help Mode</span>
                      </>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    setMessages((prev) => prev.slice(0, 1));
                  }}
                  title="Clear conversation"
                  aria-label="Clear conversation"
                  className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    onClose();
                  }}
                  aria-label="Close AI Assistant"
                  className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Language & Voice Controls Bar */}
            <div className="px-3.5 py-2.5 bg-slate-900/90 border-b border-slate-800 flex flex-wrap items-center gap-2 text-[11px] shrink-0">
              <div className="flex items-center gap-1.5 flex-1 min-w-[130px]">
                <Globe2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <select
                  aria-label="Assistant language"
                  value={assistantLang}
                  onChange={(e) => setAssistantLang(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-slate-100 focus:outline-none focus:border-amber-400"
                >
                  <option value="auto">🌐 Auto (Any Language)</option>
                  {INITIAL_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.flag} {l.nativeName} ({l.name})
                    </option>
                  ))}
                </select>
              </div>

              <select
                aria-label="Voice speaker style"
                value={voice}
                onChange={(e) => setVoice(e.target.value)}
                className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-slate-100 focus:outline-none focus:border-amber-400"
              >
                {VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => {
                  const next = !autoSpeak;
                  setAutoSpeak(next);
                  if (!next) stopSpeaking();
                }}
                aria-pressed={autoSpeak}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold border transition ${
                  autoSpeak
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-slate-950 border-slate-700 text-slate-400'
                }`}
                title="Automatically speak every AI answer aloud"
              >
                {autoSpeak ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                <span>{autoSpeak ? 'Speak On' : 'Muted'}</span>
              </button>
            </div>

            {/* Conversation Stream */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                const isThisSpeaking = speakingMessageId === msg.id;

                return (
                  <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap ${
                        isUser
                          ? 'bg-amber-500 text-slate-950 font-medium rounded-br-sm'
                          : 'bg-slate-900 border border-slate-800 text-slate-100 rounded-bl-sm'
                      }`}
                    >
                      {msg.content}
                    </div>

                    {!isUser && (
                      <div className="flex items-center gap-2 mt-1 px-1">
                        {isThisSpeaking ? (
                          <button
                            type="button"
                            onClick={stopSpeaking}
                            className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300 hover:text-amber-200"
                          >
                            {isGeneratingAudio ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Square className="w-2.5 h-2.5 fill-current" />
                            )}
                            <span>{isGeneratingAudio ? 'Preparing voice...' : 'Stop Voice'}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => speakMessage(msg)}
                            className="inline-flex items-center gap-1 text-[10px] font-semibold text-sky-400 hover:text-sky-300"
                          >
                            <Volume2 className="w-3 h-3" />
                            <span>Speak Aloud</span>
                          </button>
                        )}
                        {msg.isOffline && (
                          <span className="text-[10px] text-amber-400">• Offline guide</span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {isSending && (
                <div className="flex items-center gap-2 text-xs text-slate-400 px-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
                  <span>Thinking in {assistantLang === 'auto' ? 'your language' : assistantLang.toUpperCase()}...</span>
                </div>
              )}

              {messages.length <= 2 && !isSending && (
                <div className="pt-2 space-y-1.5">
                  <p className="text-[10px] uppercase font-bold tracking-wider text-slate-500 px-1">
                    Quick Questions
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_PROMPTS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => sendMessage(q)}
                        className="text-left text-[11px] px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white transition"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {errorBanner && (
                <div className="p-2.5 rounded-xl bg-rose-950/50 border border-rose-500/40 text-rose-200 text-[11px]">
                  {errorBanner}
                </div>
              )}

              <div ref={scrollEndRef} />
            </div>

            {/* Composer */}
            <div className="p-3 bg-slate-950 border-t border-slate-800 space-y-2 shrink-0">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendMessage(input);
                }}
                className="flex items-center gap-2"
              >
                <button
                  type="button"
                  onClick={startVoiceInput}
                  disabled={isTranscribing || isSending}
                  aria-label={isListening ? 'Stop voice recording' : 'Speak your question'}
                  className={`p-2.5 rounded-xl border transition shrink-0 ${
                    isListening
                      ? 'bg-rose-500 text-white border-rose-400 animate-pulse'
                      : 'bg-slate-900 hover:bg-slate-800 text-amber-300 border-slate-700'
                  }`}
                  title={isListening ? 'Tap to stop listening' : 'Speak in any language'}
                >
                  {isTranscribing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : isListening ? (
                    <MicOff className="w-4 h-4" />
                  ) : (
                    <Mic className="w-4 h-4" />
                  )}
                </button>

                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={
                    isListening
                      ? 'Listening... speak now'
                      : isTranscribing
                      ? 'Transcribing your voice...'
                      : currentUser
                      ? `Ask in any language, ${currentUser.displayName.split(' ')[0]}...`
                      : 'Type or speak in any language...'
                  }
                  className="flex-1 bg-slate-900 border border-slate-700 focus:border-amber-400 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none"
                />

                <button
                  type="submit"
                  disabled={!input.trim() || isSending}
                  aria-label="Send message to AI Assistant"
                  className="p-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold transition shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>

              <p className="text-[10px] text-slate-500 flex items-center justify-center gap-1.5 text-center">
                <ShieldCheck className="w-3 h-3 text-emerald-400 shrink-0" />
                <span>Follows national & international rules, privacy standards, and platform policies.</span>
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
