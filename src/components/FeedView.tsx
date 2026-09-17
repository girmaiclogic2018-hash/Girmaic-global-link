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
  Volume2,
  Check,
  Send,
  Loader2,
  AlertTriangle,
  FileText,
  Filter,
  Clock,
} from 'lucide-react';
import { Post, Comment, User, NetworkQuality, INITIAL_LANGUAGES } from '../types';

interface FeedViewProps {
  posts: Post[];
  currentUser: User | null;
  selectedLanguage: string;
  bandwidthMode: NetworkQuality;
  onLikePost: (postId: string) => void;
  onBookmarkPost: (postId: string) => void;
  onVotePoll: (postId: string, optionId: string) => void;
  onTranslatePost: (postId: string, targetLanguage: string) => Promise<string>;
  onAddComment: (postId: string, content: string) => Promise<void>;
  isLoadingCommentsFor?: string;
  commentsByPost: Record<string, Comment[]>;
  onLoadComments: (postId: string) => void;
  onOpenCreateModal: () => void;
}

export const FeedView: React.FC<FeedViewProps> = ({
  posts,
  currentUser,
  selectedLanguage,
  bandwidthMode,
  onLikePost,
  onBookmarkPost,
  onVotePoll,
  onTranslatePost,
  onAddComment,
  commentsByPost,
  onLoadComments,
  onOpenCreateModal,
}) => {
  const [activeFilter, setActiveFilter] = useState<'all' | 'media' | 'polls'>('all');
  const [translatingPostId, setTranslatingPostId] = useState<string | null>(null);
  const [expandedCommentsPostId, setExpandedCommentsPostId] = useState<string | null>(null);
  const [commentInput, setCommentInput] = useState<Record<string, string>>({});
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);

  const currentLangObj = INITIAL_LANGUAGES.find((l) => l.code === selectedLanguage) || INITIAL_LANGUAGES[0];

  const filteredPosts = posts.filter((p) => {
    if (activeFilter === 'media') return p.mediaType === 'image' || p.mediaType === 'video' || p.mediaType === 'audio';
    if (activeFilter === 'polls') return p.mediaType === 'poll';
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

  return (
    <div className="max-w-2xl mx-auto py-6 px-4 space-y-6">
      {/* Quick Creator Box */}
      <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4 shadow-lg backdrop-blur-sm flex items-center gap-3">
        <img
          src={currentUser?.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100'}
          alt=""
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

      {/* Feed Filters */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-800/60">
        <div className="flex items-center gap-1">
          {(['all', 'media', 'polls'] as const).map((filter) => (
            <button
              key={filter}
              onClick={() => setActiveFilter(filter)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition ${
                activeFilter === filter ? 'bg-slate-800 text-amber-300' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {filter}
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
        {filteredPosts.map((post) => {
          const hasTranslation = post.translations && post.translations[selectedLanguage];
          const isOriginalSelected = post.originalLanguage === selectedLanguage;
          const comments = commentsByPost[post.id] || [];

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

                {/* Translate with Gemini AI Button */}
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

              {/* Post Content */}
              <div className="px-4 sm:px-5 pb-3 text-sm text-slate-200 leading-relaxed space-y-3">
                <p>{post.content}</p>

                {/* Real-time AI Translated Transcript Box */}
                {hasTranslation && (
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
                <div className="px-4 sm:px-5 pb-3">
                  <div className="rounded-xl overflow-hidden border border-slate-800 bg-slate-950">
                    <img
                      src={post.mediaUrl}
                      alt="Content media"
                      className="w-full max-h-[450px] object-cover"
                      loading="lazy"
                    />
                  </div>
                </div>
              )}

              {post.mediaType === 'video' && post.mediaUrl && (
                <div className="px-4 sm:px-5 pb-3">
                  <div className="rounded-xl overflow-hidden border border-slate-800 bg-black aspect-video relative">
                    <video
                      src={post.mediaUrl}
                      controls
                      poster={post.thumbnailUrl}
                      className="w-full h-full object-cover"
                      preload={bandwidthMode === 'ultra-low' ? 'none' : 'metadata'}
                    />
                  </div>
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
                    className={`flex items-center gap-1.5 transition ${
                      expandedCommentsPostId === post.id ? 'text-sky-400 font-bold' : 'hover:text-sky-400'
                    }`}
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>{post.commentsCount}</span>
                  </button>

                  {/* Repost */}
                  <button className="flex items-center gap-1.5 hover:text-emerald-400 transition">
                    <Repeat2 className="w-4 h-4" />
                    <span>{post.repostsCount}</span>
                  </button>

                  {/* Bookmark */}
                  <button
                    onClick={() => onBookmarkPost(post.id)}
                    className={`flex items-center gap-1.5 transition ${
                      post.hasBookmarked ? 'text-amber-400 font-bold' : 'hover:text-amber-400'
                    }`}
                  >
                    <Bookmark className={`w-4 h-4 ${post.hasBookmarked ? 'fill-amber-400' : ''}`} />
                  </button>
                </div>

                <button className="hover:text-slate-200 transition">
                  <Share2 className="w-4 h-4" />
                </button>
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
                      placeholder="Write a respectful, multilingual comment..."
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
                    {comments.map((comm) => (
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
                    ))}
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
};
