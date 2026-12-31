import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Send,
  Phone,
  Video,
  Mic,
  Sparkles,
  Globe,
  Lock,
  LogIn,
  UserPlus,
  Users,
  Trash2,
  Clock,
  Copy,
  Check,
  Image as ImageIcon,
  Plus,
  Radio,
  Search,
} from 'lucide-react';
import {
  Conversation,
  DirectMessage,
  User,
  INITIAL_LANGUAGES,
  ContactRecord,
  CallHistoryEntry,
  StudioMeeting,
} from '../types';
import { CallMode } from './CallModal';

interface MessagesViewProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  onSelectConversation: (convoId: string) => void;
  messages: DirectMessage[];
  currentUser: User | null;
  authToken: string | null;
  onSendMessage: (
    text: string,
    autoTranslateTo?: string,
    attachment?: { mediaType: 'image' | 'video'; mediaUrl: string }
  ) => Promise<void>;
  onStartCall: (
    participant: User,
    isVideo: boolean,
    options?: { callMode?: CallMode; meetingTitle?: string; roomCode?: string }
  ) => void;
  onOpenAuthModal: () => void;
  onStartConversationWithUser?: (targetUserId: string) => Promise<void>;
  selectedLanguage: string;
}

export const MessagesView: React.FC<MessagesViewProps> = ({
  conversations,
  activeConversationId,
  onSelectConversation,
  messages,
  currentUser,
  authToken,
  onSendMessage,
  onStartCall,
  onOpenAuthModal,
  onStartConversationWithUser,
  selectedLanguage,
}) => {
  const [hubTab, setHubTab] = useState<'chats' | 'contacts' | 'studios' | 'calls'>('chats');
  const [inputText, setInputText] = useState('');
  const [autoTranslateEnabled, setAutoTranslateEnabled] = useState(true);
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [audioDuration, setAudioDuration] = useState(0);
  const [pendingAttachment, setPendingAttachment] = useState<{
    mediaType: 'image' | 'video';
    mediaUrl: string;
    name: string;
  } | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  // Contacts state
  const [contacts, setContacts] = useState<ContactRecord[]>([]);
  const [contactSearch, setContactSearch] = useState('');
  const [showAddContact, setShowAddContact] = useState(false);
  const [newContactName, setNewContactName] = useState('');
  const [newContactTarget, setNewContactTarget] = useState('');
  const [newContactLang, setNewContactLang] = useState(selectedLanguage || 'en');
  const [newContactCountry, setNewContactCountry] = useState('');
  const [savingContact, setSavingContact] = useState(false);

  // Studio Meetings & Group Calls state
  const [meetings, setMeetings] = useState<StudioMeeting[]>([]);
  const [showCreateMeeting, setShowCreateMeeting] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [newMeetingTitle, setNewMeetingTitle] = useState('');
  const [newMeetingDesc, setNewMeetingDesc] = useState('');
  const [newMeetingType, setNewMeetingType] = useState<'studio_call' | 'group_call' | 'town_hall'>('studio_call');
  const [newMeetingLang, setNewMeetingLang] = useState(selectedLanguage || 'en');
  const [creatingMeeting, setCreatingMeeting] = useState(false);
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);

  // Call History state
  const [callHistory, setCallHistory] = useState<CallHistoryEntry[]>([]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const durationRef = useRef(0);

  const flash = (msg: string) => {
    setStatusFeedback(msg);
    setTimeout(() => setStatusFeedback(null), 3500);
  };

  const loadMeetings = useCallback(async () => {
    try {
      const res = await fetch('/api/meetings');
      const data = await res.json();
      if (Array.isArray(data.meetings)) setMeetings(data.meetings);
    } catch {
      // Offline fallback keeps cached meetings
    }
  }, []);

  const loadContactsAndCalls = useCallback(async () => {
    if (!authToken) {
      setContacts([]);
      setCallHistory([]);
      return;
    }
    try {
      const [cRes, hRes] = await Promise.all([
        fetch('/api/contacts', { headers: { Authorization: `Bearer ${authToken}` } }),
        fetch('/api/calls/history', { headers: { Authorization: `Bearer ${authToken}` } }),
      ]);
      if (cRes.ok) {
        const cData = await cRes.json();
        if (Array.isArray(cData.contacts)) setContacts(cData.contacts);
      }
      if (hRes.ok) {
        const hData = await hRes.json();
        if (Array.isArray(hData.calls)) setCallHistory(hData.calls);
      }
    } catch {
      // Gracefully ignore when offline
    }
  }, [authToken]);

  useEffect(() => {
    loadMeetings();
    loadContactsAndCalls();
  }, [loadMeetings, loadContactsAndCalls]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const buildGuestUserFromMeeting = (m: StudioMeeting): User => ({
    id: m.hostId,
    username: m.code.toLowerCase(),
    displayName: m.hostName,
    email: '',
    avatarUrl: m.hostAvatarUrl || '/founder-emblem.jpg',
    bio: m.description,
    primaryLanguage: m.primaryLanguage,
    spokenLanguages: [m.primaryLanguage, 'en'],
    isCreator: true,
    isVerified: true,
    followerCount: m.participantsCount,
    followingCount: 0,
    role: 'creator',
    createdAt: m.createdAt,
    walletBalance: 0,
    currency: 'USD',
    bandwidthMode: 'standard',
    privacy: {
      profileVisibility: 'public',
      allowDirectMessages: 'everyone',
      showLocation: false,
      dataSaverDefault: false,
    },
  });

  const buildUserFromContact = (c: ContactRecord): User => ({
    id: c.linkedUserId || c.id,
    username: c.handle || c.name.toLowerCase().replace(/\s+/g, '.'),
    displayName: c.name,
    email: c.phoneOrEmail.includes('@') ? c.phoneOrEmail : '',
    avatarUrl: c.avatarUrl,
    bio: c.note || '',
    primaryLanguage: c.primaryLanguage,
    spokenLanguages: [c.primaryLanguage],
    location: c.country,
    isCreator: false,
    isVerified: Boolean(c.linkedUserId),
    followerCount: 0,
    followingCount: 0,
    role: 'user',
    createdAt: c.createdAt,
    walletBalance: 0,
    currency: 'USD',
    bandwidthMode: 'standard',
    privacy: {
      profileVisibility: 'public',
      allowDirectMessages: 'everyone',
      showLocation: false,
      dataSaverDefault: false,
    },
  });

  const activeConvo = conversations.find((c) => c.id === activeConversationId) || conversations[0];
  const participants = activeConvo?.participants || [];
  const otherParticipant = participants.find((p) => p.id !== currentUser?.id) || participants[0];
  const targetTranslateLang = otherParticipant?.primaryLanguage || 'en';
  const targetLangObj = INITIAL_LANGUAGES.find((l) => l.code === targetTranslateLang) || INITIAL_LANGUAGES[0];

  const handleChatFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isImg = file.type.startsWith('image/');
    const isVid = file.type.startsWith('video/');
    if (!isImg && !isVid) {
      flash('Please select a photo or short video file.');
      return;
    }
    const maxBytes = isImg ? 1_900_000 : 5_500_000;
    if (file.size > maxBytes) {
      flash(isImg ? 'Photo exceeds 1.8 MB limit.' : 'Video exceeds 5.5 MB limit.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPendingAttachment({
          mediaType: isImg ? 'image' : 'video',
          mediaUrl: reader.result,
          name: file.name,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSend = async () => {
    if ((!inputText.trim() && !pendingAttachment) || !activeConvo) return;
    const text = inputText.trim() || (pendingAttachment?.mediaType === 'image' ? 'Shared a photo' : 'Shared a video');
    const att = pendingAttachment ? { mediaType: pendingAttachment.mediaType, mediaUrl: pendingAttachment.mediaUrl } : undefined;
    setInputText('');
    setPendingAttachment(null);
    await onSendMessage(text, autoTranslateEnabled ? targetTranslateLang : undefined, att);
  };

  const stopRecordingAndSend = (seconds: number) => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsRecordingAudio(false);
    setAudioDuration(0);
    durationRef.current = 0;
    if (seconds > 0 && activeConvo) {
      onSendMessage(`[Voice Message: ${seconds}s audio note]`, autoTranslateEnabled ? targetTranslateLang : undefined);
    }
  };

  const handleVoiceRecord = () => {
    if (!isRecordingAudio) {
      setIsRecordingAudio(true);
      durationRef.current = 1;
      setAudioDuration(1);
      timerRef.current = setInterval(() => {
        const next = durationRef.current + 1;
        durationRef.current = next;
        if (next >= 10) stopRecordingAndSend(10);
        else setAudioDuration(next);
      }, 1000);
    } else {
      stopRecordingAndSend(Math.max(1, durationRef.current));
    }
  };

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) {
      onOpenAuthModal();
      return;
    }
    setSavingContact(true);
    try {
      const res = await fetch('/api/contacts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          name: newContactName.trim(),
          phoneOrEmail: newContactTarget.trim(),
          primaryLanguage: newContactLang,
          country: newContactCountry.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        flash(data.error || 'Could not add contact.');
        return;
      }
      setContacts((prev) => [data.contact, ...prev]);
      setNewContactName('');
      setNewContactTarget('');
      setNewContactCountry('');
      setShowAddContact(false);
      flash(`Added ${data.contact.name} to your contacts.`);
    } catch {
      flash('Network error while adding contact.');
    } finally {
      setSavingContact(false);
    }
  };

  const handleDeleteContact = async (id: string) => {
    if (!authToken) return;
    const res = await fetch(`/api/contacts/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.ok) {
      setContacts((prev) => prev.filter((c) => c.id !== id));
      flash('Contact removed.');
    }
  };

  const handleCreateMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) {
      onOpenAuthModal();
      return;
    }
    setCreatingMeeting(true);
    try {
      const res = await fetch('/api/meetings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          title: newMeetingTitle.trim(),
          description: newMeetingDesc.trim() || undefined,
          meetingType: newMeetingType,
          primaryLanguage: newMeetingLang,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        flash(data.error || 'Could not create studio meeting.');
        return;
      }
      const m: StudioMeeting = data.meeting;
      setMeetings((prev) => [m, ...prev]);
      setNewMeetingTitle('');
      setNewMeetingDesc('');
      setShowCreateMeeting(false);
      flash(`Studio room ${m.code} is live.`);
      onStartCall(buildGuestUserFromMeeting(m), true, {
        callMode: m.meetingType === 'group_call' ? 'group' : 'studio',
        meetingTitle: m.title,
        roomCode: m.code,
      });
    } catch {
      flash('Network error creating studio.');
    } finally {
      setCreatingMeeting(false);
    }
  };

  const handleJoinMeeting = async (idOrCode: string) => {
    const clean = idOrCode.trim();
    if (!clean) return;
    try {
      const res = await fetch(`/api/meetings/${encodeURIComponent(clean)}/join`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        flash(data.error || 'Room code not found.');
        return;
      }
      const m: StudioMeeting = data.meeting;
      setMeetings((prev) => prev.map((item) => (item.id === m.id ? m : item)));
      setJoinCodeInput('');
      onStartCall(buildGuestUserFromMeeting(m), true, {
        callMode: m.meetingType === 'group_call' ? 'group' : 'studio',
        meetingTitle: m.title,
        roomCode: m.code,
      });
    } catch {
      flash('Unable to join room while offline.');
    }
  };

  const handleCloseMeeting = async (id: string) => {
    if (!authToken) return;
    const res = await fetch(`/api/meetings/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.ok) {
      setMeetings((prev) => prev.filter((m) => m.id !== id));
      flash('Studio meeting closed.');
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCodeId(code);
      setTimeout(() => setCopiedCodeId(null), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const filteredContacts = contacts.filter((c) => {
    const q = contactSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.phoneOrEmail.toLowerCase().includes(q) ||
      (c.country || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="max-w-6xl mx-auto py-5 px-3 sm:px-4 space-y-4">
      {/* Unified Communications Hub Mode Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0c121e] border border-slate-800">
          {[
            { id: 'chats', label: 'Chats' },
            { id: 'contacts', label: `Contacts (${contacts.length})` },
            { id: 'studios', label: `Studio & Group (${meetings.length})` },
            { id: 'calls', label: `Calls (${callHistory.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setHubTab(tab.id as any)}
              className={`px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                hubTab === tab.id
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {hubTab === 'contacts' && (
            <button
              type="button"
              onClick={() => (currentUser ? setShowAddContact((v) => !v) : onOpenAuthModal())}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition"
            >
              <UserPlus className="w-3.5 h-3.5" /> Add Contact
            </button>
          )}
          {hubTab === 'studios' && (
            <button
              type="button"
              onClick={() => (currentUser ? setShowCreateMeeting((v) => !v) : onOpenAuthModal())}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition"
            >
              <Plus className="w-3.5 h-3.5" /> Start Studio Meeting
            </button>
          )}
        </div>
      </div>

      {statusFeedback && (
        <div className="px-4 py-2 rounded-xl bg-emerald-950/50 border border-emerald-700/40 text-xs text-emerald-200">
          {statusFeedback}
        </div>
      )}

      {/* TAB 1: DIRECT CHATS */}
      {hubTab === 'chats' && (
        !currentUser ? (
          <div className="max-w-xl mx-auto py-14 px-4 text-center">
            <div className="p-8 rounded-2xl bg-[#0c121e] border border-slate-800 space-y-4">
              <Lock className="w-10 h-10 text-amber-400 mx-auto" />
              <h2 className="text-lg font-bold text-[#f6f2e8]">Private Multilingual Chats & Calls</h2>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                Sign in to message friends worldwide, send photos and videos, add contacts, and launch encrypted voice or video calls. You can still join public **Studio &amp; Group** rooms anytime.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  onClick={onOpenAuthModal}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition"
                >
                  <LogIn className="w-4 h-4" /> Sign In or Register
                </button>
                <button
                  onClick={() => setHubTab('studios')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs transition"
                >
                  <Radio className="w-4 h-4 text-emerald-400" /> Browse Studio Meetings
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="h-[72vh] rounded-2xl bg-[#0c121e] border border-slate-800 shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-3">
            {/* Conversations List */}
            <div className="border-r border-slate-800 flex flex-col bg-[#06090f]/70">
              <div className="p-4 border-b border-slate-800 flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#f6f2e8]">Direct Messages</h2>
                <button
                  type="button"
                  onClick={() => {
                    setHubTab('contacts');
                    setShowAddContact(true);
                  }}
                  className="text-xs text-amber-300 hover:text-amber-200 inline-flex items-center gap-1"
                >
                  <UserPlus className="w-3.5 h-3.5" /> Add
                </button>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-slate-800/40">
                {conversations.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">No direct conversations yet.</div>
                ) : (
                  conversations.map((convo) => {
                    const list = convo.participants || [];
                    const other = list.find((p) => p.id !== currentUser.id) || list[0];
                    const isSelected = convo.id === (activeConversationId || activeConvo?.id);
                    return (
                      <button
                        key={convo.id}
                        onClick={() => onSelectConversation(convo.id)}
                        className={`w-full text-left p-3.5 flex items-start gap-3 transition ${
                          isSelected ? 'bg-amber-500/10' : 'hover:bg-slate-800/40'
                        }`}
                      >
                        <img
                          src={other?.avatarUrl}
                          alt={other?.displayName || 'Participant'}
                          className="w-10 h-10 rounded-full object-cover ring-1 ring-slate-700 shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-xs text-white truncate">{other?.displayName || 'Member'}</span>
                            <span className="text-[10px] text-slate-500 shrink-0">
                              {new Date(convo.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 truncate mt-0.5">
                            {convo.lastMessage?.content || 'Started conversation'}
                          </p>
                          <div className="mt-1 text-[10px] text-sky-400">
                            {other?.primaryLanguage?.toUpperCase() || 'EN'}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Active Chat Room */}
            {otherParticipant ? (
              <div className="md:col-span-2 flex flex-col h-full min-h-0 bg-[#070b13]/70">
                <div className="p-3.5 border-b border-slate-800 flex items-center justify-between bg-[#0c121e]">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={otherParticipant.avatarUrl}
                      alt={otherParticipant.displayName}
                      className="w-9 h-9 rounded-full object-cover ring-1 ring-amber-500/50 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="font-bold text-xs sm:text-sm text-[#f6f2e8] truncate">{otherParticipant.displayName}</div>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                        <Globe className="w-3 h-3 text-sky-400" />
                        <span>{(otherParticipant.spokenLanguages || ['en']).join(', ').toUpperCase()}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onStartCall(otherParticipant, false, { callMode: 'voice' })}
                      className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-400 transition"
                      title="Direct Voice Call"
                      aria-label="Start voice call"
                    >
                      <Phone className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onStartCall(otherParticipant, true, { callMode: 'video' })}
                      className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sky-400 transition"
                      title="HD Video Call"
                      aria-label="Start video call"
                    >
                      <Video className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() =>
                        onStartCall(otherParticipant, true, {
                          callMode: 'group',
                          meetingTitle: `Group with ${otherParticipant.displayName}`,
                        })
                      }
                      className="hidden sm:inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs font-medium transition"
                      title="Start Group Call"
                    >
                      <Users className="w-3.5 h-3.5" /> Group
                    </button>
                  </div>
                </div>

                <div className="bg-sky-950/20 border-b border-sky-900/20 px-4 py-1.5 flex items-center justify-between text-[11px] text-sky-300">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    Auto-translate into <strong>{targetLangObj.name}</strong>
                  </span>
                  <button
                    onClick={() => setAutoTranslateEnabled(!autoTranslateEnabled)}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                      autoTranslateEnabled ? 'bg-sky-500/20 text-sky-300 border-sky-500/40' : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}
                  >
                    {autoTranslateEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {messages.map((msg) => {
                    const isMe = msg.senderId === currentUser.id;
                    const otherLang = isMe ? targetTranslateLang : currentUser.primaryLanguage || 'en';
                    const translation = msg.translations?.[otherLang] || Object.values(msg.translations || {})[0];
                    return (
                      <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`max-w-[82%] rounded-2xl p-3 space-y-1.5 ${
                            isMe
                              ? 'bg-amber-500/20 border border-amber-500/35 text-[#f6f2e8]'
                              : 'bg-slate-800/85 border border-slate-700 text-slate-100'
                          }`}
                        >
                          {msg.mediaType === 'image' && msg.mediaUrl && (
                            <img src={msg.mediaUrl} alt={msg.content} className="rounded-xl max-h-60 object-cover" />
                          )}
                          {msg.mediaType === 'video' && msg.mediaUrl && (
                            <video src={msg.mediaUrl} controls className="rounded-xl max-h-60 w-full bg-black" />
                          )}
                          <p className="text-xs sm:text-sm leading-relaxed">{msg.content}</p>
                          {translation && (
                            <div className="pt-1 border-t border-slate-700/50 text-xs text-sky-200">{translation}</div>
                          )}
                          <span className="block text-[10px] text-slate-400 text-right">
                            {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={messagesEndRef} />
                </div>

                <div className="p-3 border-t border-slate-800 bg-[#0c121e] space-y-2">
                  {pendingAttachment && (
                    <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200">
                      <span className="truncate">Attached: {pendingAttachment.name}</span>
                      <button
                        type="button"
                        onClick={() => setPendingAttachment(null)}
                        className="text-rose-400 hover:text-rose-300 ml-2"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <label
                      title="Attach photo or short video"
                      className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 cursor-pointer transition shrink-0"
                    >
                      <ImageIcon className="w-4 h-4" />
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm"
                        onChange={handleChatFilePick}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={handleVoiceRecord}
                      title="Record voice note"
                      className={`p-2 rounded-xl transition shrink-0 ${
                        isRecordingAudio ? 'bg-rose-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                      }`}
                    >
                      <Mic className="w-4 h-4" />
                    </button>
                    <input
                      type="text"
                      value={inputText}
                      onChange={(e) => setInputText(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                      placeholder={
                        isRecordingAudio
                          ? `Recording voice note (${audioDuration}s)... click mic to send`
                          : 'Write a message in your native language...'
                      }
                      className="flex-1 min-w-0 bg-slate-950 border border-slate-800 focus:border-amber-400 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSend}
                      aria-label="Send message"
                      className="p-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 transition shrink-0"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="md:col-span-2 flex items-center justify-center p-8 text-xs text-slate-400">
                Select a conversation or add a contact to start messaging.
              </div>
            )}
          </div>
        )
      )}

      {/* TAB 2: CONTACTS DIRECTORY */}
      {hubTab === 'contacts' && (
        <div className="space-y-5">
          {showAddContact && (
            <form
              onSubmit={handleAddContact}
              className="p-5 rounded-2xl bg-[#0c121e] border border-amber-500/35 space-y-4"
            >
              <h3 className="text-sm font-bold text-[#f6f2e8]">Add New Global Contact</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  required
                  type="text"
                  value={newContactName}
                  onChange={(e) => setNewContactName(e.target.value)}
                  placeholder="Full name *"
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                />
                <input
                  required
                  type="text"
                  value={newContactTarget}
                  onChange={(e) => setNewContactTarget(e.target.value)}
                  placeholder="Phone, email, or @username *"
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                />
                <select
                  value={newContactLang}
                  onChange={(e) => setNewContactLang(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                >
                  {INITIAL_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.nativeName}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={newContactCountry}
                  onChange={(e) => setNewContactCountry(e.target.value)}
                  placeholder="Country / City (optional)"
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddContact(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingContact}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                >
                  {savingContact ? 'Saving...' : 'Save Contact'}
                </button>
              </div>
            </form>
          )}

          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="search"
              value={contactSearch}
              onChange={(e) => setContactSearch(e.target.value)}
              placeholder="Search contacts..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#0c121e] border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>

          {!currentUser ? (
            <div className="p-10 rounded-2xl bg-[#0c121e] border border-slate-800 text-center space-y-3">
              <p className="text-sm text-slate-300">Sign in to save and call your personal contacts.</p>
              <button
                onClick={onOpenAuthModal}
                className="px-5 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-semibold"
              >
                Sign In
              </button>
            </div>
          ) : filteredContacts.length === 0 ? (
            <div className="p-10 rounded-2xl bg-[#0c121e] border border-slate-800 text-center text-xs text-slate-400">
              No contacts saved yet. Click <strong>Add Contact</strong> to connect family, friends, or colleagues worldwide.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredContacts.map((c) => {
                const contactUser = buildUserFromContact(c);
                return (
                  <div
                    key={c.id}
                    className="p-4 rounded-2xl bg-[#0c121e] border border-slate-800 flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start gap-3">
                      <img src={c.avatarUrl} alt={c.name} className="w-11 h-11 rounded-full object-cover shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-sm text-[#f6f2e8] truncate">{c.name}</div>
                        <div className="text-xs text-slate-400 truncate">{c.phoneOrEmail}</div>
                        <div className="text-[11px] text-amber-300 mt-0.5">
                          {c.primaryLanguage.toUpperCase()}
                          {c.country ? ` · ${c.country}` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onStartCall(contactUser, false, { callMode: 'voice' })}
                          className="p-2 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 text-emerald-300 transition"
                          title="Voice Call"
                        >
                          <Phone className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onStartCall(contactUser, true, { callMode: 'video' })}
                          className="p-2 rounded-lg bg-sky-600/20 hover:bg-sky-600/35 text-sky-300 transition"
                          title="Video Call"
                        >
                          <Video className="w-3.5 h-3.5" />
                        </button>
                        {c.linkedUserId && onStartConversationWithUser && (
                          <button
                            type="button"
                            onClick={() => {
                              onStartConversationWithUser(c.linkedUserId!);
                              setHubTab('chats');
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs font-medium transition"
                          >
                            Message
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteContact(c.id)}
                        className="p-1.5 text-slate-500 hover:text-rose-400 transition"
                        title="Remove contact"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: STUDIO CALLS, GROUP CALLS & MEETINGS */}
      {hubTab === 'studios' && (
        <div className="space-y-5">
          {/* HD Habesha Tibeb Banner */}
          <div className="relative rounded-2xl overflow-hidden border border-amber-500/30 min-h-[160px] flex items-center">
            <img
              src="/habesha-tibeb-banner.jpg"
              alt="Habesha woven Tibeb silk border in burnished gold, emerald, crimson, and ivory on obsidian indigo"
              className="absolute inset-0 w-full h-full object-cover opacity-55"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#06090f]/95 via-[#06090f]/75 to-[#06090f]/45" />
            <div className="relative z-10 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 w-full">
              <div className="space-y-1 max-w-xl">
                <h2 className="text-xl sm:text-2xl font-bold text-[#f6f2e8]">
                  Studio Calls, Group Calls &amp; Global Meetings
                </h2>
                <p className="text-xs sm:text-sm text-slate-300">
                  Host crystal-clear multilingual studios, town halls, and group video meetings with screen sharing, live captions, and instant room invite codes.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <input
                  type="text"
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleJoinMeeting(joinCodeInput)}
                  placeholder="Room code (e.g. GWL-2027)"
                  className="bg-[#06090f]/90 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-amber-400 w-44"
                />
                <button
                  type="button"
                  onClick={() => handleJoinMeeting(joinCodeInput)}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition"
                >
                  Join
                </button>
              </div>
            </div>
          </div>

          {showCreateMeeting && (
            <form
              onSubmit={handleCreateMeeting}
              className="p-5 rounded-2xl bg-[#0c121e] border border-amber-500/35 space-y-4"
            >
              <h3 className="text-sm font-bold text-[#f6f2e8]">Launch a New Studio Room</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  required
                  type="text"
                  value={newMeetingTitle}
                  onChange={(e) => setNewMeetingTitle(e.target.value)}
                  placeholder="Studio or meeting title *"
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                />
                <select
                  value={newMeetingType}
                  onChange={(e) => setNewMeetingType(e.target.value as any)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                >
                  <option value="studio_call">Studio Call / Meeting</option>
                  <option value="group_call">Group Video Call</option>
                  <option value="town_hall">Public Town Hall</option>
                </select>
                <select
                  value={newMeetingLang}
                  onChange={(e) => setNewMeetingLang(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                >
                  {INITIAL_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.nativeName}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                value={newMeetingDesc}
                onChange={(e) => setNewMeetingDesc(e.target.value)}
                placeholder="Brief agenda or description (optional)"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateMeeting(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingMeeting}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold"
                >
                  {creatingMeeting ? 'Launching...' : 'Start Live Room'}
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {meetings.map((m) => (
              <div
                key={m.id}
                className="p-5 rounded-2xl bg-[#0c121e] border border-slate-800 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="font-mono text-amber-300 font-semibold">{m.code}</span>
                    <span>
                      {m.meetingType === 'studio_call'
                        ? 'Studio'
                        : m.meetingType === 'group_call'
                        ? 'Group'
                        : 'Town Hall'}
                      {' · '}
                      {m.primaryLanguage.toUpperCase()}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-[#f6f2e8]">{m.title}</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">{m.description}</p>
                  <div className="flex items-center gap-2 text-xs text-slate-400 pt-1">
                    <img src={m.hostAvatarUrl} alt={m.hostName} className="w-6 h-6 rounded-full object-cover" />
                    <span className="truncate">{m.hostName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{m.participantsCount} joined</span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-800/80">
                  <button
                    type="button"
                    onClick={() => handleJoinMeeting(m.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition"
                  >
                    <Video className="w-3.5 h-3.5" /> Join Room
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(m.code)}
                    className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
                    title="Copy room code"
                  >
                    {copiedCodeId === m.code ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                  {currentUser && (currentUser.id === m.hostId || currentUser.role === 'founder' || currentUser.role === 'admin') && (
                    <button
                      type="button"
                      onClick={() => handleCloseMeeting(m.id)}
                      className="p-2 rounded-xl bg-slate-800 hover:bg-rose-900/50 text-slate-400 hover:text-rose-300 transition"
                      title="Close studio room"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: CALL HISTORY */}
      {hubTab === 'calls' && (
        <div className="space-y-4">
          {!currentUser ? (
            <div className="p-10 rounded-2xl bg-[#0c121e] border border-slate-800 text-center space-y-3">
              <p className="text-sm text-slate-300">Sign in to view your voice, video, group, and studio call history.</p>
              <button
                onClick={onOpenAuthModal}
                className="px-5 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-semibold"
              >
                Sign In
              </button>
            </div>
          ) : callHistory.length === 0 ? (
            <div className="p-10 rounded-2xl bg-[#0c121e] border border-slate-800 text-center space-y-3">
              <Clock className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-sm font-semibold text-white">No calls logged yet</p>
              <p className="text-xs text-slate-400">
                Start a voice call, HD video call, group call, or studio meeting and your history will appear here.
              </p>
              <button
                type="button"
                onClick={() => setHubTab('studios')}
                className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-semibold"
              >
                Explore Studio Rooms
              </button>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#0c121e] border border-slate-800 divide-y divide-slate-800/80 overflow-hidden">
              {callHistory.map((call) => (
                <div key={call.id} className="p-4 flex items-center justify-between gap-3 text-xs">
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-semibold text-sm text-[#f6f2e8] truncate">{call.targetName}</div>
                    <div className="text-slate-400">
                      <span className="capitalize text-amber-300">{call.callType}</span>
                      {' · '}
                      <span>{Math.floor(call.durationSec / 60)}m {call.durationSec % 60}s</span>
                      {' · '}
                      <span>{new Date(call.createdAt).toLocaleString()}</span>
                    </div>
                  </div>
                  <span className="text-xs text-emerald-400 capitalize shrink-0">{call.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
