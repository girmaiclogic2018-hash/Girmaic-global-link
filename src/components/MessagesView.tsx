import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  Phone,
  Video,
  Mic,
  MicOff,
  Sparkles,
  Lock,
  Globe,
  Smile,
  Clock,
  CheckCheck,
  Languages,
} from 'lucide-react';
import { Conversation, DirectMessage, User, INITIAL_LANGUAGES } from '../types';

interface MessagesViewProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  onSelectConversation: (convoId: string) => void;
  messages: DirectMessage[];
  currentUser: User | null;
  onSendMessage: (text: string, autoTranslateTo?: string) => Promise<void>;
  onStartCall: (participant: User, isVideo: boolean) => void;
  selectedLanguage: string;
}

export const MessagesView: React.FC<MessagesViewProps> = ({
  conversations,
  activeConversationId,
  onSelectConversation,
  messages,
  currentUser,
  onSendMessage,
  onStartCall,
  selectedLanguage,
}) => {
  const [inputText, setInputText] = useState('');
  const [autoTranslateEnabled, setAutoTranslateEnabled] = useState(true);
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [audioDuration, setAudioDuration] = useState(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const activeConvo = conversations.find((c) => c.id === activeConversationId) || conversations[0];
  const otherParticipant =
    activeConvo?.participants.find((p) => p.id !== currentUser?.id) ||
    activeConvo?.participants[0];

  const targetTranslateLang = otherParticipant?.primaryLanguage || 'en';
  const targetLangObj =
    INITIAL_LANGUAGES.find((l) => l.code === targetTranslateLang) || INITIAL_LANGUAGES[0];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    if (!inputText.trim()) return;
    const text = inputText;
    setInputText('');
    await onSendMessage(text, autoTranslateEnabled ? targetTranslateLang : undefined);
  };

  const handleVoiceRecord = () => {
    if (!isRecordingAudio) {
      setIsRecordingAudio(true);
      setAudioDuration(1);
      const timer = setInterval(() => {
        setAudioDuration((prev) => {
          if (prev >= 10) {
            clearInterval(timer);
            setIsRecordingAudio(false);
            onSendMessage('[Voice Message: 10s audio note]', autoTranslateEnabled ? targetTranslateLang : undefined);
            return 0;
          }
          return prev + 1;
        });
      }, 1000);
    } else {
      setIsRecordingAudio(false);
      onSendMessage(`[Voice Message: ${audioDuration}s audio note]`, autoTranslateEnabled ? targetTranslateLang : undefined);
      setAudioDuration(0);
    }
  };

  return (
    <div className="max-w-5xl mx-auto py-6 px-4">
      <div className="h-[75vh] rounded-3xl bg-slate-900/90 border border-slate-800 shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-3">
        {/* Left: Conversation List */}
        <div className="border-r border-slate-800 flex flex-col bg-slate-950/40">
          <div className="p-4 border-b border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <span>Direct Multilingual Messages</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-semibold">
                E2E Encrypted
              </span>
            </h2>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-800/40">
            {conversations.map((convo) => {
              const other = convo.participants.find((p) => p.id !== currentUser?.id) || convo.participants[0];
              const isSelected = convo.id === (activeConversationId || activeConvo?.id);

              return (
                <button
                  key={convo.id}
                  onClick={() => onSelectConversation(convo.id)}
                  className={`w-full text-left p-3.5 flex items-start gap-3 transition ${
                    isSelected ? 'bg-slate-800/80 border-l-4 border-amber-400' : 'hover:bg-slate-800/40'
                  }`}
                >
                  <img
                    src={other?.avatarUrl}
                    alt=""
                    className="w-10 h-10 rounded-full object-cover ring-1 ring-slate-700 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs text-white truncate">{other?.displayName}</span>
                      <span className="text-[10px] text-slate-500">
                        {new Date(convo.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 truncate mt-0.5">
                      {convo.lastMessage?.content || 'Started conversation'}
                    </p>
                    <div className="mt-1 flex items-center gap-1.5 text-[10px] text-sky-400 font-mono">
                      <span>Primary: {other?.primaryLanguage?.toUpperCase()}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Active Chat Room */}
        {otherParticipant ? (
          <div className="col-span-2 flex flex-col h-full bg-[#070b13]/60">
            {/* Header */}
            <div className="p-3.5 border-b border-slate-800 flex items-center justify-between bg-slate-900/60 backdrop-blur-md">
              <div className="flex items-center gap-3">
                <img
                  src={otherParticipant.avatarUrl}
                  alt=""
                  className="w-9 h-9 rounded-full object-cover ring-2 ring-amber-500/40"
                />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs sm:text-sm text-white">{otherParticipant.displayName}</span>
                    <span className="text-[10px] text-emerald-400">● Active</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Globe className="w-3 h-3 text-sky-400" />
                    <span>Speaks: {otherParticipant.spokenLanguages.join(', ').toUpperCase()}</span>
                  </div>
                </div>
              </div>

              {/* Start WebRTC Audio / Video Call Buttons */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => onStartCall(otherParticipant, false)}
                  className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
                  title="WebRTC Voice Call"
                >
                  <Phone className="w-4 h-4 text-emerald-400" />
                </button>
                <button
                  onClick={() => onStartCall(otherParticipant, true)}
                  className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
                  title="WebRTC Video Call"
                >
                  <Video className="w-4 h-4 text-sky-400" />
                </button>
              </div>
            </div>

            {/* Translation Preference Indicator */}
            <div className="bg-sky-950/20 border-b border-sky-900/20 px-4 py-1.5 flex items-center justify-between text-[11px] text-sky-300">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-sky-400" />
                <span>
                  Real-time auto-translation active into <strong>{targetLangObj.name}</strong> ({targetLangObj.flag})
                </span>
              </div>
              <button
                onClick={() => setAutoTranslateEnabled(!autoTranslateEnabled)}
                className={`px-2 py-0.5 rounded text-[10px] font-bold border transition ${
                  autoTranslateEnabled
                    ? 'bg-sky-500/20 text-sky-300 border-sky-500/40'
                    : 'bg-slate-800 text-slate-400 border-slate-700'
                }`}
              >
                {autoTranslateEnabled ? 'ON' : 'OFF'}
              </button>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.map((msg) => {
                const isMe = msg.senderId === currentUser?.id;
                const otherLang = isMe ? targetTranslateLang : currentUser?.primaryLanguage || 'en';
                const translation = msg.translations?.[otherLang] || Object.values(msg.translations || {})[0];

                return (
                  <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[80%] rounded-2xl p-3.5 space-y-1.5 shadow-md ${
                        isMe
                          ? 'bg-gradient-to-r from-amber-600/30 to-amber-500/20 border border-amber-500/30 text-white'
                          : 'bg-slate-800/80 border border-slate-700 text-slate-100'
                      }`}
                    >
                      <div className="text-[10px] font-semibold text-slate-400 flex items-center justify-between gap-3">
                        <span>{msg.senderName}</span>
                        <span>
                          {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>

                      <p className="text-xs sm:text-sm leading-relaxed">{msg.content}</p>

                      {/* Multilingual Translation Snippet */}
                      {translation && (
                        <div className="pt-2 border-t border-white/10 text-xs text-sky-200">
                          <span className="text-[9px] uppercase font-bold text-sky-400 flex items-center gap-1">
                            <Sparkles className="w-3 h-3" /> Auto-Translated:
                          </span>
                          <p className="mt-0.5 italic">{translation}</p>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            {/* Input Bar */}
            <div className="p-3 border-t border-slate-800 bg-slate-900/80">
              <div className="flex items-center gap-2">
                <button
                  onClick={handleVoiceRecord}
                  className={`p-2.5 rounded-xl transition ${
                    isRecordingAudio
                      ? 'bg-rose-600 text-white animate-pulse'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                  }`}
                  title={isRecordingAudio ? 'Stop Recording' : 'Record Voice Message'}
                >
                  {isRecordingAudio ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>

                {isRecordingAudio ? (
                  <div className="flex-1 px-4 py-2 bg-rose-950/30 border border-rose-800/40 rounded-xl text-xs text-rose-300 flex items-center justify-between">
                    <span>Recording audio message... ({audioDuration}s)</span>
                    <span className="animate-ping w-2 h-2 rounded-full bg-rose-500" />
                  </div>
                ) : (
                  <input
                    type="text"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                    placeholder={`Type in your language... will auto-translate to ${targetLangObj.name}`}
                    className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                  />
                )}

                <button
                  onClick={handleSend}
                  disabled={!inputText.trim()}
                  className="p-2.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 rounded-xl font-bold transition shadow"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="col-span-2 flex items-center justify-center text-slate-500 text-xs">
            Select a conversation to start messaging.
          </div>
        )}
      </div>
    </div>
  );
};
