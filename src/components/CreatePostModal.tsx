import React, { useState, useEffect } from 'react';
import {
  X,
  Image,
  Video,
  BarChart2,
  Sparkles,
  ShieldCheck,
  Send,
  Loader2,
  Plus,
  Trash2,
  Save,
  FileText,
  Clock,
  CloudOff,
  Check,
  Upload,
} from 'lucide-react';
import { INITIAL_LANGUAGES, User } from '../types';
import {
  saveDraftToIndexedDB,
  getAllDraftsFromIndexedDB,
  deleteDraftFromIndexedDB,
  PostDraft,
} from '../utils/offlineStorage';
import { requestBackgroundSync } from '../registerServiceWorker';

interface CreatePostModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User | null;
  onSubmitPost: (postData: {
    content: string;
    mediaType: 'none' | 'image' | 'video' | 'poll';
    mediaUrl?: string;
    mediaAlt?: string;
    tags: string[];
    originalLanguage: string;
    pollData?: { question: string; options: Array<{ id: string; text: string; votes: number }>; totalVotes: number };
  }) => Promise<void>;
  onGenerateAiAssist: (description: string, targetLanguage: string) => Promise<any>;
}

export const CreatePostModal: React.FC<CreatePostModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onSubmitPost,
  onGenerateAiAssist,
}) => {
  const [content, setContent] = useState('');
  const [mediaType, setMediaType] = useState<'none' | 'image' | 'video' | 'poll'>('none');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaAlt, setMediaAlt] = useState('');
  const [tagsInput, setTagsInput] = useState('WorldLink, GlobalVoice');
  const [originalLanguage, setOriginalLanguage] = useState(currentUser?.primaryLanguage || 'en');

  // Poll state
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState(['Option 1', 'Option 2']);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAiAssisting, setIsAiAssisting] = useState(false);
  const [savedDrafts, setSavedDrafts] = useState<PostDraft[]>([]);
  const [showDraftsList, setShowDraftsList] = useState(false);
  const [draftFeedback, setDraftFeedback] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);

  const handleMediaFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const isImg = file.type.startsWith('image/');
    const isVid = file.type.startsWith('video/');
    if (mediaType === 'image' && !isImg) {
      setUploadError('Please select a PNG, JPG, WebP, or GIF photo.');
      return;
    }
    if (mediaType === 'video' && !isVid) {
      setUploadError('Please select an MP4, WebM, MOV, or OGG video.');
      return;
    }
    const maxBytes = mediaType === 'image' ? 1_900_000 : 6_000_000;
    if (file.size > maxBytes) {
      setUploadError(
        mediaType === 'image'
          ? 'Photo is too large (max ~1.8 MB). Please choose a smaller photo.'
          : 'Video is too large for direct upload (max ~6 MB). Use a shorter clip or paste a video URL.'
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setMediaUrl(reader.result);
        setUploadedFileName(file.name);
        if (!mediaAlt.trim()) {
          setMediaAlt(file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '));
        }
      }
    };
    reader.onerror = () => setUploadError('Could not read the selected file.');
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    if (isOpen) {
      loadDrafts();
    }
    const updateOnline = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', updateOnline);
    window.addEventListener('offline', updateOnline);
    return () => {
      window.removeEventListener('online', updateOnline);
      window.removeEventListener('offline', updateOnline);
    };
  }, [isOpen]);

  const loadDrafts = async () => {
    try {
      const drafts = await getAllDraftsFromIndexedDB();
      setSavedDrafts(drafts);
    } catch (e) {
      console.warn('Failed to load drafts:', e);
    }
  };

  const handleSaveDraft = async () => {
    if (!content.trim()) {
      setDraftFeedback('Cannot save an empty draft');
      setTimeout(() => setDraftFeedback(null), 2500);
      return;
    }

    const draft: PostDraft = {
      id: 'draft-' + Date.now(),
      content,
      mediaType,
      mediaUrl: mediaUrl.trim() || undefined,
      mediaAlt: mediaAlt.trim() || undefined,
      tags: tagsInput
        .split(',')
        .map((t) => t.trim().replace(/^#/, ''))
        .filter(Boolean),
      originalLanguage,
      pollData:
        mediaType === 'poll' && pollQuestion.trim()
          ? {
              question: pollQuestion,
              options: pollOptions.map((text, i) => ({ id: `opt-${i}`, text, votes: 0 })),
              totalVotes: 0,
            }
          : undefined,
      createdAt: new Date().toISOString(),
    };

    await saveDraftToIndexedDB(draft);
    await loadDrafts();
    await requestBackgroundSync('sync-drafts');
    setDraftFeedback('Draft saved offline in IndexedDB (Sync queued)');
    setTimeout(() => setDraftFeedback(null), 3000);
  };

  const handleLoadDraft = (draft: PostDraft) => {
    setContent(draft.content);
    setMediaType(draft.mediaType);
    setMediaUrl(draft.mediaUrl || '');
    setMediaAlt(draft.mediaAlt || '');
    setTagsInput(draft.tags ? draft.tags.join(', ') : 'WorldLink');
    setOriginalLanguage(draft.originalLanguage || 'en');
    if (draft.pollData) {
      setPollQuestion(draft.pollData.question);
      setPollOptions(draft.pollData.options.map((o) => o.text));
    }
    setShowDraftsList(false);
    setDraftFeedback('Draft restored into editor');
    setTimeout(() => setDraftFeedback(null), 2500);
  };

  const handleDeleteDraft = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await deleteDraftFromIndexedDB(id);
    await loadDrafts();
  };

  if (!isOpen) return null;

  const handleAddPollOption = () => {
    if (pollOptions.length < 4) {
      setPollOptions([...pollOptions, `Option ${pollOptions.length + 1}`]);
    }
  };

  const handleRemovePollOption = (index: number) => {
    if (pollOptions.length > 2) {
      setPollOptions(pollOptions.filter((_, i) => i !== index));
    }
  };

  const handleAiAssist = async () => {
    if (!content.trim()) return;
    setIsAiAssisting(true);
    try {
      const res = await onGenerateAiAssist(content, originalLanguage);
      if (res.captions) {
        setContent(res.captions);
      }
      if (res.suggestedTags && res.suggestedTags.length > 0) {
        setTagsInput(res.suggestedTags.join(', '));
      }
    } finally {
      setIsAiAssisting(false);
    }
  };

  const handleSubmit = async () => {
    if (!content.trim()) return;
    setIsSubmitting(true);
    try {
      const tags = tagsInput
        .split(',')
        .map((t) => t.trim().replace(/^#/, ''))
        .filter(Boolean);

      let pollData = undefined;
      if (mediaType === 'poll' && pollQuestion.trim()) {
        pollData = {
          question: pollQuestion,
          options: pollOptions.map((text, i) => ({ id: `opt-${i}`, text, votes: 0 })),
          totalVotes: 0,
        };
      }

      await onSubmitPost({
        content,
        mediaType,
        mediaUrl: mediaUrl.trim() || undefined,
        mediaAlt: mediaAlt.trim() || undefined,
        tags,
        originalLanguage,
        pollData,
      });
      setContent('');
      setMediaUrl('');
      setMediaAlt('');
      setUploadedFileName(null);
      setUploadError(null);
      setMediaType('none');
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-xl rounded-3xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-4 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <img
              src={currentUser?.avatarUrl}
              alt=""
              className="w-8 h-8 rounded-full object-cover ring-1 ring-amber-400"
            />
            <div>
              <h2 className="text-sm font-bold text-white">Create Global Post</h2>
              <p className="text-[10px] text-slate-400">Broadcasting across 15 multilingual nodes</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-full text-slate-400 hover:text-white transition">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
          {/* Language selector & AI Assist */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 font-medium">Original Language:</span>
              <select
                value={originalLanguage}
                onChange={(e) => setOriginalLanguage(e.target.value)}
                className="bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-1 text-xs text-amber-300 font-semibold focus:outline-none"
              >
                {INITIAL_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.flag} {l.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={handleAiAssist}
              disabled={isAiAssisting || !content.trim()}
              className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-300 hover:bg-sky-500/25 text-xs font-semibold transition"
            >
              {isAiAssisting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>Polish with Creator AI</span>
            </button>
          </div>

          {/* Main Text Content */}
          <textarea
            rows={4}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Share your story, observation, or message with the world..."
            className="w-full bg-slate-950 border border-slate-800 rounded-2xl p-3.5 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-400 leading-relaxed resize-none"
          />

          {/* Media Format Picker */}
          <div className="flex items-center gap-2 pt-1 border-t border-slate-800">
            <span className="text-xs text-slate-400">Attach Media:</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMediaType(mediaType === 'image' ? 'none' : 'image')}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                  mediaType === 'image'
                    ? 'bg-amber-500 text-slate-950 border-amber-400'
                    : 'bg-slate-800 text-slate-300 border-slate-700'
                }`}
              >
                <Image className="w-3.5 h-3.5" /> Image
              </button>
              <button
                type="button"
                onClick={() => setMediaType(mediaType === 'video' ? 'none' : 'video')}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                  mediaType === 'video'
                    ? 'bg-amber-500 text-slate-950 border-amber-400'
                    : 'bg-slate-800 text-slate-300 border-slate-700'
                }`}
              >
                <Video className="w-3.5 h-3.5" /> Video
              </button>
              <button
                type="button"
                onClick={() => setMediaType(mediaType === 'poll' ? 'none' : 'poll')}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                  mediaType === 'poll'
                    ? 'bg-amber-500 text-slate-950 border-amber-400'
                    : 'bg-slate-800 text-slate-300 border-slate-700'
                }`}
              >
                <BarChart2 className="w-3.5 h-3.5" /> Poll
              </button>
            </div>
          </div>

          {/* Media File Upload, URL & Accessibility Alt Text */}
          {(mediaType === 'image' || mediaType === 'video') && (
            <div className="space-y-3 p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-xs font-semibold cursor-pointer transition">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{mediaType === 'image' ? 'Upload Photo from Device' : 'Upload Short Video'}</span>
                  <input
                    type="file"
                    accept={mediaType === 'image' ? 'image/png,image/jpeg,image/webp,image/gif' : 'video/mp4,video/webm,video/quicktime,video/ogg'}
                    onChange={handleMediaFileSelect}
                    className="hidden"
                  />
                </label>
                {uploadedFileName && (
                  <button
                    type="button"
                    onClick={() => {
                      setMediaUrl('');
                      setUploadedFileName(null);
                    }}
                    className="text-[11px] text-rose-300 hover:text-rose-200 underline"
                  >
                    Remove {uploadedFileName}
                  </button>
                )}
              </div>

              {uploadError && (
                <p className="text-xs text-rose-300">{uploadError}</p>
              )}

              {mediaUrl && (
                <div className="rounded-xl overflow-hidden border border-slate-800 bg-black max-h-52 flex items-center justify-center">
                  {mediaType === 'image' ? (
                    <img src={mediaUrl} alt={mediaAlt || 'Upload preview'} className="max-h-52 w-full object-contain" />
                  ) : (
                    <video src={mediaUrl} controls className="max-h-52 w-full" />
                  )}
                </div>
              )}

              <div className="space-y-1">
                <label className="text-[11px] text-slate-400 font-semibold">
                  {mediaType === 'image' ? 'Or paste image URL' : 'Or paste video URL (MP4 / WebM)'}
                </label>
                <input
                  type="url"
                  value={mediaUrl.startsWith('data:') ? '' : mediaUrl}
                  onChange={(e) => {
                    setUploadedFileName(null);
                    setMediaUrl(e.target.value);
                  }}
                  placeholder={mediaType === 'image' ? 'https://... image link' : 'https://... video link'}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-amber-400"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-slate-400 font-semibold">
                  Descriptive text (alt text for screen readers)
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={mediaAlt}
                  onChange={(e) => setMediaAlt(e.target.value)}
                  placeholder="Briefly describe what appears in this photo or video..."
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>
          )}

          {/* Poll Configuration */}
          {mediaType === 'poll' && (
            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
              <input
                type="text"
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                placeholder="Ask a community question..."
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
              />

              <div className="space-y-2">
                {pollOptions.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={opt}
                      onChange={(e) => {
                        const updated = [...pollOptions];
                        updated[idx] = e.target.value;
                        setPollOptions(updated);
                      }}
                      className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none"
                    />
                    {pollOptions.length > 2 && (
                      <button
                        type="button"
                        onClick={() => handleRemovePollOption(idx)}
                        className="p-1.5 text-slate-500 hover:text-rose-400 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {pollOptions.length < 4 && (
                <button
                  type="button"
                  onClick={handleAddPollOption}
                  className="flex items-center gap-1 text-xs text-amber-400 hover:text-amber-300 font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Option
                </button>
              )}
            </div>
          )}

          {/* Tags */}
          <div className="space-y-1.5">
            <label className="text-[11px] text-slate-400 font-semibold uppercase">Hashtags</label>
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="WorldLink, GlobalVoice, Innovation"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-amber-400"
            />
          </div>

          {/* Feedback alert */}
          {draftFeedback && (
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs animate-in fade-in">
              <Check className="w-4 h-4 text-amber-400" />
              <span>{draftFeedback}</span>
            </div>
          )}

          {/* Saved Drafts Drawer */}
          {showDraftsList && (
            <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
                <span className="flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-amber-400" />
                  Saved Offline Drafts ({savedDrafts.length})
                </span>
                <button
                  type="button"
                  onClick={() => setShowDraftsList(false)}
                  className="text-[11px] text-slate-500 hover:text-slate-300"
                >
                  Close
                </button>
              </div>

              {savedDrafts.length === 0 ? (
                <p className="text-[11px] text-slate-500 italic py-2">No saved drafts in local storage.</p>
              ) : (
                <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                  {savedDrafts.map((d) => (
                    <div
                      key={d.id}
                      onClick={() => handleLoadDraft(d)}
                      className="p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800/80 border border-slate-800 cursor-pointer transition flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-slate-200 truncate font-medium">{d.content}</p>
                        <div className="flex items-center gap-2 text-[10px] text-slate-500 mt-0.5">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {new Date(d.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                          <span>•</span>
                          <span className="uppercase">{d.originalLanguage}</span>
                          {d.mediaType !== 'none' && <span>• {d.mediaType}</span>}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-[11px] text-amber-400 font-semibold px-2 py-0.5 rounded-lg bg-amber-400/10">
                          Restore
                        </span>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteDraft(d.id, e)}
                          className="p-1.5 text-slate-500 hover:text-rose-400 transition rounded-lg hover:bg-slate-800"
                          title="Delete draft"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-950/80 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSaveDraft}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition"
              title="Save draft to device IndexedDB"
            >
              <Save className="w-3.5 h-3.5 text-amber-400" />
              <span>Save Draft</span>
            </button>

            <button
              type="button"
              onClick={() => setShowDraftsList(!showDraftsList)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                showDraftsList
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'bg-slate-900 hover:bg-slate-800 text-slate-400 border-slate-800'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Drafts ({savedDrafts.length})</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {!isOnline && (
              <span className="text-[11px] text-amber-400 flex items-center gap-1 bg-amber-500/10 px-2 py-1 rounded-lg border border-amber-500/20">
                <CloudOff className="w-3.5 h-3.5" /> Offline Mode
              </span>
            )}

            <button
              onClick={handleSubmit}
              disabled={isSubmitting || !content.trim()}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-xs shadow-lg transition"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : !isOnline ? (
                <CloudOff className="w-4 h-4" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span>{!isOnline ? 'Queue Offline Draft' : 'Publish Post'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
