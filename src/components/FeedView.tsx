import React, { useState } from 'react';
import {
  Heart,
  MessageCircle,
  Repeat2,
  Bookmark,
  Share2,
  Sparkles,
  Award,
  CheckCircle,
  Check,
  Send,
  Loader2,
  Clock,
  Flag,
  Search,
  X,
  Eye,
  Pencil,
  Trash2,
} from 'lucide-react';
import { Post, Comment, User, NetworkQuality, INITIAL_LANGUAGES } from '../types';

interface FeedViewProps {
  posts: Post[];
  currentUser: User | null;
  selectedLanguage: string;
  bandwidthMode: NetworkQuality;
  searchQuery?: string;
  onClearSearch?: () => void;
  descriptiveMediaText?: boolean;
  onLikePost: (postId: string) => void;
  onBookmarkPost: (postId: string) => void;
  onRepostPost: (postId: string) => void;
  onEditPost?: (postId: string, content: string, tags: string[], mediaAlt?: string) => Promise<void>;
  onDeletePost?: (postId: string) => Promise<void>;
  onSharePost?: (postId: string) => Promise<void>;
  onReportPost?: (post: Post) => void;
  onVotePoll: (postId: string, optionId: string) => void;
  onTranslatePost: (postId: string, targetLanguage: string) => Promise<string>;
  onAddComment: (postId: string, content: string) => Promise<void>;
  commentsByPost: Record<string, Comment[]>;
  onLoadComments: (postId: string) => void;
  onOpenCreateModal: () => void;
}

export const FeedView: React.FC<FeedViewProps> = ({
  posts,
  currentUser,
  selectedLanguage,
  bandwidthMode,
  searchQuery = '',
  onClearSearch,
  descriptiveMediaText = false,
  onLikePost,
  onBookmarkPost,
  onRepostPost,
  onEditPost,
  onDeletePost,
  onSharePost,
  onReportPost,
  onVotePoll,
  onTranslatePost,
  onAddComment,
  commentsByPost,
  onLoadComments,
  onOpenCreateModal,
}) => {
  const [activeFilter, setActiveFilter] = useState<'all' | 'media' | 'polls' | 'saved'>('all');
  const [translatingPostId, setTranslatingPostId] = useState<string | null>(null);
  const [expandedCommentsPostId, setExpandedCommentsPostId] = useState<string | null>(null);
  const [commentInput, setCommentInput] = useState<Record<string, string>>({});
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [copiedPostId, setCopiedPostId] = useState<string | null>(null);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [editTags, setEditTags] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const currentLangObj = INITIAL_LANGUAGES.find((l) => l.code === selectedLanguage) || INITIAL_LANGUAGES[0];

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredPosts = posts.filter((p) => {
    if (activeFilter === 'media' && !(p.mediaType === 'image' || p.mediaType === 'video' || p.mediaType === 'audio')) {
      return false;
    }
    if (activeFilter === 'polls' && p.mediaType !== 'poll') {
      return false;
    }
    if (activeFilter === 'saved' && !p.hasBookmarked) {
      return false;
    }
    if (normalizedQuery) {
      return (
        p.content.toLowerCase().includes(normalizedQuery) ||
        p.author.displayName.toLowerCase().includes(normalizedQuery) ||
        p.author.username.toLowerCase().includes(normalizedQuery) ||
        (p.tags || []).some((t) => t.toLowerCase().includes(normalizedQuery))
      );
    }
    return true;
  });

  const handleTranslate = async (postId: string) => {
    setTranslatingPostId(postId);
    try {
      await onTranslatePost(postId, selectedLanguage);
    } finally {
      setTranslatingPostId(null);
    }
  };

  const handleCommentSubmit = async (postId: string) => {
    const text = commentInput[postId]?.trim();
    if (!text) return;
    setIsSubmittingComment(true);
    try {
      await onAddComment(postId, text);
      setCommentInput((prev) => ({ ...prev, [postId]: '' }));
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const toggleComments = (postId: string) => {
    if (expandedCommentsPostId === postId) {
      setExpandedCommentsPostId(null);
    } else {
      setExpandedCommentsPostId(postId);
      onLoadComments(postId);
    }
  };

  const handleShare = async (post: Post) => {
    const shareText = `${post.author.displayName}: ${post.content.slice(0, 160)}`;
    const shareUrl = typeof window !== 'undefined' ? window.location.origin : '';
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({
          title: `GIRMAIC WORLDLINK · ${post.author.displayName}`,
          text: shareText,
          url: shareUrl,
        });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(`${shareText} — ${shareUrl}`);
      }
      setCopiedPostId(post.id);
      setTimeout(() => setCopiedPostId(null), 2000);
      if (onSharePost && !post.isOfflineDraft) {
        await onSharePost(post.id);
      }
    } catch {
      // User dismissed share sheet or clipboard unavailable
    }
  };

  const startEditing = (post: Post) => {
    setEditingPostId(post.id);
    setEditContent(post.content);
    setEditTags((post.tags || []).join(', '));
    setConfirmDeleteId(null);
  };

  const saveEdit = async (postId: string) => {
    if (!onEditPost || !editContent.trim()) return;
    setSavingEdit(true);
    try {
      const cleanedTags = editTags
        .split(',')
        .map((t) => t.trim().replace(/^#/, ''))
        .filter(Boolean);
      await onEditPost(postId, editContent.trim(), cleanedTags);
      setEditingPostId(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const confirmDelete = async (postId: string) => {
    if (!onDeletePost) return;
    setDeletingId(postId);
    try {
      await onDeletePost(postId);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  const getMediaDescription = (post: Post) => {
    if (post.mediaAlt && post.mediaAlt.trim()) return post.mediaAlt.trim();
    const kind = post.mediaType === 'video' ? 'Video' : 'Image';
    const snippet = post.content.trim().slice(0, 120);
    return `${kind} shared by ${post.author.displayName}${snippet ? `: ${snippet}` : ''}`;
  };

  return (
    <div className="max-w-2xl mx-auto py-6 px-4 space-y-6">
      {/* Quick Creator Box */}
      <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4 shadow-lg backdrop-blur-sm flex items-center gap-3">
        <img
          src={
            currentUser?.avatarUrl ||
            'https://ui-avatars.com/api/?name=Guest&background=0f172a&color=fbbf24&size=128'
          }
          alt={currentUser ? currentUser.displayName : 'Guest avatar'}
          className="w-10 h-10 rounded-full object-cover ring-2 ring-amber-500/20"
        />
        <button
          onClick={onOpenCreateModal}
          className="flex-1 text-left px-4 py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-400 text-xs sm:text-sm font-medium transition flex items-center justify-between"
        >
          <span>Share a thought, story, or poll across every language...</span>
          <Sparkles className="w-4 h-4 text-amber-400 shrink-0 ml-2" />
        </button>
      </div>

      {/* Active Search Filter Chip */}
      {normalizedQuery && (
        <div className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
          <span className="flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-amber-400" />
            Showing {filteredPosts.length} post{filteredPosts.length === 1 ? '' : 's'} matching{' '}
            <strong>“{searchQuery}”</strong>
          </span>
          {onClearSearch && (
            <button
              onClick={onClearSearch}
              className="flex items-center gap-1 text-amber-300 hover:text-white font-semibold"
            >
              <X className="w-3.5 h-3.5" /> Clear
            </button>
          )}
        </div>
      )}

      {/* Feed Filters */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-800/60">
        <div className="flex items-center gap-1">
          {(['all', 'media', 'polls', 'saved'] as const).map((filter) => (
            <button
              key={filter}
              onClick={() => setActiveFilter(filter)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition ${
                activeFilter === filter ? 'bg-slate-800 text-amber-300' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {filter === 'saved' ? 'Saved' : filter}
            </button>
          ))}
        </div>

        <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
          <span>Translating to:</span>
          <span className="font-semibold text-amber-300 flex items-center gap-1">
            {currentLangObj.flag} {currentLangObj.name}
          </span>
        </div>
      </div>

      {/* Posts List */}
      <div className="space-y-6">
        {filteredPosts.length === 0 ? (
          <div className="p-10 rounded-2xl bg-slate-900/60 border border-slate-800 text-center space-y-2 text-xs text-slate-400">
            <p className="font-semibold text-slate-200">No posts match this view.</p>
            <p>Try clearing your filter or share the first message in this topic.</p>
          </div>
        ) : (
          filteredPosts.map((post) => {
            const hasTranslation = post.translations && post.translations[selectedLanguage];
            const isOriginalSelected = post.originalLanguage === selectedLanguage;
            const comments = commentsByPost[post.id] || [];
            const mediaDesc = getMediaDescription(post);

            return (
              <article
                key={post.id}
                className="rounded-2xl bg-slate-900/80 border border-slate-800/90 shadow-lg overflow-hidden transition hover:border-slate-700/80"
              >
                {/* Post Header */}
                <div className="p-4 sm:p-5 flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={post.author.avatarUrl}
                      alt={post.author.displayName}
                      className="w-10 h-10 rounded-full object-cover ring-1 ring-slate-700"
                    />
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-sm text-white">{post.author.displayName}</span>
                        {post.author.verificationBadgeType === 'founder' ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">
                            <Award className="w-3 h-3" /> Founder
                          </span>
                        ) : post.author.isVerified ? (
                          <CheckCircle className="w-3.5 h-3.5 text-sky-400 fill-sky-400/20" />
                        ) : null}
                        {post.isOfflineDraft && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse">
                            <Clock className="w-3 h-3" /> Offline Draft (Pending Sync)
                          </span>
                        )}
                        <span className="text-xs text-slate-400">@{post.author.username}</span>
                      </div>

                      <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-500">
                        <span>{new Date(post.createdAt).toLocaleDateString()}</span>
                        <span>•</span>
                        <span className="uppercase font-medium tracking-wider text-slate-400">
                          Language: {post.originalLanguage}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Translate Button */}
                  {!isOriginalSelected && (
                    <button
                      onClick={() => handleTranslate(post.id)}
                      disabled={translatingPostId === post.id}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold transition shrink-0 ${
                        hasTranslation
                          ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20'
                          : 'bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 border border-sky-500/30'
                      }`}
                    >
                      {translatingPostId === post.id ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Sparkles className="w-3 h-3 text-sky-400" />
                      )}
                      <span>{hasTranslation ? 'Translated' : `Translate to ${currentLangObj.nativeName}`}</span>
                    </button>
                  )}
                </div>

                {/* Post Content / Inline Edit Form */}
                <div className="px-4 sm:px-5 pb-3 text-sm text-slate-200 leading-relaxed space-y-3">
                  {editingPostId === post.id ? (
                    <div className="space-y-2.5 p-3.5 rounded-xl bg-slate-950 border border-amber-500/40">
                      <textarea
                        rows={4}
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-sm text-white focus:outline-none focus:border-amber-400 resize-y"
                      />
                      <input
                        type="text"
                        value={editTags}
                        onChange={(e) => setEditTags(e.target.value)}
                        placeholder="Tags separated by commas"
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-sky-300 focus:outline-none focus:border-amber-400"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingPostId(null)}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs font-medium hover:bg-slate-700"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={savingEdit || !editContent.trim()}
                          onClick={() => saveEdit(post.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 text-xs font-semibold"
                        >
                          {savingEdit && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          Save Changes
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="whitespace-pre-line">{post.content}</p>
                      {post.updatedAt && (
                        <span className="text-[11px] text-slate-500 block">
                          Edited {new Date(post.updatedAt).toLocaleString()}
                        </span>
                      )}
                    </>
                  )}

                  {/* Real-time AI Translated Transcript Box */}
                  {hasTranslation && editingPostId !== post.id && (
                    <div className="mt-3 p-3.5 rounded-xl bg-sky-950/30 border border-sky-500/25 text-sky-100 text-sm space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-sky-300 font-semibold uppercase tracking-wider">
                        <span className="flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-sky-400" />
                          TRANSLATE AI — {currentLangObj.name}
                        </span>
                        <span className="text-[10px] text-slate-400">Preserving Original Meaning</span>
                      </div>
                      <p className="font-normal text-slate-200">{post.translations![selectedLanguage]}</p>
                    </div>
                  )}

                  {/* Poll Rendering */}
                  {post.mediaType === 'poll' && post.pollData && (
                    <div className="my-3 p-4 rounded-xl bg-slate-800/60 border border-slate-700/60 space-y-2.5">
                      <p className="text-xs font-bold text-amber-300">{post.pollData.question}</p>
                      <div className="space-y-2">
                        {post.pollData.options.map((opt) => {
                          const pct =
                            post.pollData!.totalVotes > 0
                              ? Math.round((opt.votes / post.pollData!.totalVotes) * 100)
                              : 0;
                          const isVoted = post.pollData!.userVotedOptionId === opt.id;
                          return (
                            <button
                              key={opt.id}
                              onClick={() => onVotePoll(post.id, opt.id)}
                              className={`w-full relative overflow-hidden rounded-xl p-2.5 text-left text-xs transition border ${
                                isVoted
                                  ? 'border-amber-500/50 bg-amber-500/15'
                                  : 'border-slate-700 bg-slate-900/60 hover:border-slate-600'
                              }`}
                            >
                              <div
                                className="absolute top-0 bottom-0 left-0 bg-amber-500/20 transition-all duration-500"
                                style={{ width: `${pct}%` }}
                              />
                              <div className="relative flex items-center justify-between z-10">
                                <span className="font-medium text-slate-200 flex items-center gap-2">
                                  {opt.text}
                                  {isVoted && <Check className="w-3.5 h-3.5 text-amber-400" />}
                                </span>
                                <span className="font-bold text-amber-400">{pct}%</span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                      <div className="text-[11px] text-slate-400 flex items-center justify-between pt-1">
                        <span>{post.pollData.totalVotes.toLocaleString()} votes cast</span>
                        <span>Civic Consensus Active</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Media Display */}
                {post.mediaType === 'image' && post.mediaUrl && (
                  <div className="px-4 sm:px-5 pb-3 space-y-1.5">
                    <div className="rounded-xl overflow-hidden border border-slate-800 bg-slate-950">
                      <img
                        src={post.mediaUrl}
                        alt={mediaDesc}
                        className="w-full max-h-[450px] object-cover"
                        loading="lazy"
                      />
                    </div>
                    {descriptiveMediaText && (
                      <div
                        className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-[11px] text-slate-200 flex items-start gap-2"
                        role="note"
                        aria-label="Media description"
                      >
                        <Eye className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>
                          <strong className="text-emerald-300">Image description:</strong> {mediaDesc}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {post.mediaType === 'video' && post.mediaUrl && (
                  <div className="px-4 sm:px-5 pb-3 space-y-1.5">
                    <div className="rounded-xl overflow-hidden border border-slate-800 bg-black aspect-video relative">
                      <video
                        src={post.mediaUrl}
                        controls
                        aria-label={mediaDesc}
                        poster={post.thumbnailUrl}
                        className="w-full h-full object-cover"
                        preload={bandwidthMode === 'ultra-low' ? 'none' : 'metadata'}
                      />
                    </div>
                    {descriptiveMediaText && (
                      <div
                        className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-[11px] text-slate-200 flex items-start gap-2"
                        role="note"
                        aria-label="Video description"
                      >
                        <Eye className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>
                          <strong className="text-emerald-300">Video description:</strong> {mediaDesc}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* Tags */}
                {post.tags && post.tags.length > 0 && (
                  <div className="px-4 sm:px-5 pb-3 flex flex-wrap gap-1.5">
                    {post.tags.map((tag) => (
                      <span
                        key={tag}
                        className="text-[11px] font-medium text-sky-400 bg-sky-950/40 hover:bg-sky-950/80 px-2 py-0.5 rounded-md border border-sky-800/40 transition"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}

                {/* Action Buttons Bar */}
                <div className="px-4 sm:px-5 py-3 border-t border-slate-800/70 flex items-center justify-between text-xs text-slate-400">
                  <div className="flex items-center gap-4 sm:gap-6">
                    {/* Like */}
                    <button
                      onClick={() => onLikePost(post.id)}
                      aria-label={`Like post (${post.likesCount})`}
                      className={`flex items-center gap-1.5 transition ${
                        post.hasLiked ? 'text-rose-500 font-bold' : 'hover:text-rose-400'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${post.hasLiked ? 'fill-rose-500' : ''}`} />
                      <span>{post.likesCount}</span>
                    </button>

                    {/* Comment */}
                    <button
                      onClick={() => toggleComments(post.id)}
                      aria-label={`Toggle comments (${post.commentsCount})`}
                      className={`flex items-center gap-1.5 transition ${
                        expandedCommentsPostId === post.id ? 'text-sky-400 font-bold' : 'hover:text-sky-400'
                      }`}
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>{post.commentsCount}</span>
                    </button>

                    {/* Repost */}
                    <button
                      onClick={() => onRepostPost(post.id)}
                      aria-label={`Repost (${post.repostsCount})`}
                      className={`flex items-center gap-1.5 transition ${
                        post.hasReposted ? 'text-emerald-400 font-bold' : 'hover:text-emerald-400'
                      }`}
                    >
                      <Repeat2 className="w-4 h-4" />
                      <span>{post.repostsCount}</span>
                    </button>

                    {/* Bookmark */}
                    <button
                      onClick={() => onBookmarkPost(post.id)}
                      aria-label="Bookmark post"
                      className={`flex items-center gap-1.5 transition ${
                        post.hasBookmarked ? 'text-amber-400 font-bold' : 'hover:text-amber-400'
                      }`}
                    >
                      <Bookmark className={`w-4 h-4 ${post.hasBookmarked ? 'fill-amber-400' : ''}`} />
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    {currentUser &&
                      (currentUser.id === post.authorId || currentUser.role === 'founder' || currentUser.role === 'admin') &&
                      !post.isOfflineDraft && (
                        confirmDeleteId === post.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deletingId === post.id}
                              onClick={() => confirmDelete(post.id)}
                              className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-semibold"
                            >
                              {deletingId === post.id ? 'Deleting...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded bg-slate-800 text-slate-300 text-[10px]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <>
                            {onEditPost && (
                              <button
                                type="button"
                                onClick={() => startEditing(post)}
                                aria-label="Edit post"
                                title="Edit post"
                                className="hover:text-amber-300 transition"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {onDeletePost && (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(post.id)}
                                aria-label="Delete post"
                                title="Delete post"
                                className="hover:text-rose-400 transition"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </>
                        )
                      )}
                    {onReportPost && (
                      <button
                        onClick={() => onReportPost(post)}
                        aria-label="Report post"
                        title="Report to Guardian AI moderation"
                        className="hover:text-amber-400 transition"
                      >
                        <Flag className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      onClick={() => handleShare(post)}
                      aria-label="Share post"
                      title="Share post"
                      className="flex items-center gap-1 hover:text-slate-200 transition"
                    >
                      {copiedPostId === post.id ? (
                        <Check className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Share2 className="w-4 h-4" />
                      )}
                      {post.sharesCount > 0 && <span>{post.sharesCount}</span>}
                    </button>
                  </div>
                </div>

                {/* Comments Section Drawer */}
                {expandedCommentsPostId === post.id && (
                  <div className="bg-slate-950/60 border-t border-slate-800/80 p-4 space-y-3">
                    <div className="text-xs font-bold text-slate-300">Comments ({comments.length})</div>

                    {/* Add Comment Input */}
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={commentInput[post.id] || ''}
                        onChange={(e) => setCommentInput({ ...commentInput, [post.id]: e.target.value })}
                        onKeyDown={(e) => e.key === 'Enter' && handleCommentSubmit(post.id)}
                        placeholder={
                          currentUser
                            ? 'Write a respectful, multilingual comment...'
                            : 'Sign in to join the conversation...'
                        }
                        className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                      />
                      <button
                        onClick={() => handleCommentSubmit(post.id)}
                        disabled={isSubmittingComment || !commentInput[post.id]?.trim()}
                        className="p-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 rounded-xl transition font-bold"
                      >
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Existing Comments */}
                    <div className="space-y-2.5 pt-2 max-h-60 overflow-y-auto">
                      {comments.length === 0 ? (
                        <p className="text-[11px] text-slate-500 italic">No comments yet. Be the first to respond.</p>
                      ) : (
                        comments.map((comm) => (
                          <div key={comm.id} className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800 text-xs">
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-slate-200">{comm.author.displayName}</span>
                              <span className="text-[10px] text-slate-500">
                                {new Date(comm.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                            <p className="text-slate-300 mt-1">{comm.content}</p>
                            {comm.translations && comm.translations[selectedLanguage] && (
                              <div className="mt-1.5 p-2 rounded bg-sky-950/30 border border-sky-800/30 text-sky-200 text-[11px]">
                                <span className="text-[9px] text-sky-400 uppercase font-bold block">
                                  AI Translated ({currentLangObj.name}):
                                </span>
                                {comm.translations[selectedLanguage]}
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
};
