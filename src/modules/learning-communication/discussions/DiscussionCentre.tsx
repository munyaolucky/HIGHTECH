import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Flag,
  Lock,
  MessageSquare,
  Pin,
  Plus,
  Search,
  Send,
  ThumbsUp,
} from 'lucide-react';
import {
  learningCommunicationApi,
  type CourseItem,
  type DiscussionItem,
  type DiscussionReplyItem,
} from '../services/learningCommunicationApi';

interface DiscussionCentreProps {
  courses: CourseItem[];
  actorUserId: string;
  actorRole: string;
  permissions: string[];
  onRefreshSummary?: () => void;
}

const CATEGORIES = ['ALL', 'COURSE', 'CLASS', 'QUESTION', 'PROJECT', 'GROUP', 'GENERAL'] as const;

export default function DiscussionCentre({
  courses,
  actorUserId,
  actorRole,
  permissions,
  onRefreshSummary,
}: DiscussionCentreProps) {
  const [discussions, setDiscussions] = useState<DiscussionItem[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [replies, setReplies] = useState<DiscussionReplyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [courseFilter, setCourseFilter] = useState<string>('');
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Composer state
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('COURSE');
  const [courseId, setCourseId] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptionsText, setPollOptionsText] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Reply state
  const [replyText, setReplyText] = useState('');
  const [replyAnonymous, setReplyAnonymous] = useState(false);
  const [replyParentId, setReplyParentId] = useState<string | null>(null);

  const canModerate =
    actorRole === 'ADMIN' ||
    actorRole === 'SUPER_ADMIN' ||
    permissions.includes('discussion:moderate');
  const canVerifyAnswer =
    actorRole === 'ADMIN' ||
    actorRole === 'SUPER_ADMIN' ||
    permissions.includes('discussion:verify_answer');

  const loadDiscussions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await learningCommunicationApi.listDiscussions({
        courseId: courseFilter || undefined,
        category: categoryFilter,
        q: searchQuery.trim() || undefined,
      });
      setDiscussions(items);
      if (items.length > 0 && !items.some((i) => i.id === selectedId)) {
        setSelectedId(items[0].id);
      } else if (items.length === 0) {
        setSelectedId('');
        setReplies([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load discussions.');
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, courseFilter, searchQuery, selectedId]);

  useEffect(() => {
    void loadDiscussions();
  }, [loadDiscussions]);

  const loadReplies = useCallback(async (discussionId: string) => {
    if (!discussionId) return;
    try {
      const data = await learningCommunicationApi.getReplies(discussionId);
      setReplies(data);
    } catch {
      setReplies([]);
    }
  }, []);

  useEffect(() => {
    if (selectedId) {
      void loadReplies(selectedId);
    }
  }, [selectedId, loadReplies]);

  const selectedDiscussion = discussions.find((d) => d.id === selectedId) ?? null;

  const handleCreateDiscussion = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const pollOptions = pollOptionsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      const attachments =
        attachmentUrl.trim().length > 0
          ? [{ name: attachmentName.trim() || 'Attachment', url: attachmentUrl.trim(), mimeType: 'application/pdf' }]
          : [];
      const created = await learningCommunicationApi.createDiscussion({
        title,
        content,
        category,
        courseId: courseId || undefined,
        isAnonymous,
        pollQuestion: pollQuestion.trim() || undefined,
        pollOptions,
        attachments,
      });
      setTitle('');
      setContent('');
      setPollQuestion('');
      setPollOptionsText('');
      setAttachmentName('');
      setAttachmentUrl('');
      setIsAnonymous(false);
      setShowCreateForm(false);
      await loadDiscussions();
      setSelectedId(created.id);
      onRefreshSummary?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create discussion.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDiscussion || !replyText.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await learningCommunicationApi.addReply(selectedDiscussion.id, {
        content: replyText.trim(),
        isAnonymous: replyAnonymous,
        parentReplyId: replyParentId ?? undefined,
      });
      setReplyText('');
      setReplyAnonymous(false);
      setReplyParentId(null);
      await Promise.all([loadReplies(selectedDiscussion.id), loadDiscussions()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to post reply.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
          <div className="flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 flex-1 min-w-[200px]">
            <Search size={15} className="text-slate-500 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search course discussions, topics, Q&A..."
              className="w-full bg-transparent text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
            />
          </div>
          <select
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            aria-label="Filter by course"
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-800 dark:text-slate-100"
          >
            <option value="">All Courses</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} · {c.title}
              </option>
            ))}
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-800 dark:text-slate-100"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'ALL' ? 'All Categories' : cat}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1769AA] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#102D50] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus size={14} />
          <span>{showCreateForm ? 'Close Composer' : 'Start Discussion'}</span>
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-xs text-red-800 dark:text-red-200">
          {error}
        </div>
      )}

      {showCreateForm && (
        <form
          onSubmit={handleCreateDiscussion}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#102D50] dark:text-white">Create Academic Discussion or Poll</h3>
            <span className="text-xs text-slate-500 dark:text-slate-400">Course &amp; Peer Forum</span>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Topic Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Subnetting walkthrough for Computer Networking Lab 3"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                {CATEGORIES.filter((c) => c !== 'ALL').map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Course (optional)</label>
              <select
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="">General College Forum</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} · {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end pb-1.5">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isAnonymous}
                  onChange={(e) => setIsAnonymous(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>Post anonymously to peers (moderation retains accountability)</span>
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Discussion Body</label>
            <textarea
              required
              rows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write your question, lecture reflection, or group project update..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 border-t border-slate-100 dark:border-slate-800 pt-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Optional Poll Question</label>
              <input
                type="text"
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                placeholder="Preferred revision tutorial slot?"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Poll Options (one per line)</label>
              <textarea
                rows={2}
                value={pollOptionsText}
                onChange={(e) => setPollOptionsText(e.target.value)}
                placeholder={'Tuesday 4:00 PM\nThursday 2:00 PM'}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Attachment Label (optional)</label>
              <input
                type="text"
                value={attachmentName}
                onChange={(e) => setAttachmentName(e.target.value)}
                placeholder="e.g. Lab Topology Worksheet.pdf"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Attachment Resource URL (optional)</label>
              <input
                type="url"
                value={attachmentUrl}
                onChange={(e) => setAttachmentUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#1769AA] px-4 py-2 text-xs font-semibold text-white hover:bg-[#102D50] disabled:opacity-60 whitespace-nowrap"
            >
              {submitting ? 'Publishing...' : 'Publish Discussion'}
            </button>
          </div>
        </form>
      )}

      {/* Split Thread List + Active Thread */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
          <div className="px-4 py-3 flex items-center justify-between">
            <span className="text-xs font-bold text-[#102D50] dark:text-white">
              Academic Discussions
            </span>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              {discussions.length} threads
            </span>
          </div>

          {loading ? (
            <div className="p-6 text-xs text-slate-500 dark:text-slate-400">Loading discussions...</div>
          ) : discussions.length === 0 ? (
            <div className="p-6 text-xs text-slate-500 dark:text-slate-400">
              No discussions found for the selected filter. Start a new course discussion above.
            </div>
          ) : (
            discussions.map((disc) => {
              const active = disc.id === selectedId;
              return (
                <button
                  key={disc.id}
                  type="button"
                  onClick={() => setSelectedId(disc.id)}
                  className={`w-full text-left p-4 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60 ${
                    active ? 'bg-blue-50/70 dark:bg-slate-800' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-[#1769AA] dark:text-blue-400 truncate">
                      {disc.courseCode ? `${disc.courseCode} · ` : ''}
                      {disc.category}
                    </span>
                    <span className="tabular-nums shrink-0">
                      {new Date(disc.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="mt-1 flex items-start gap-1.5">
                    {disc.isPinned && <Pin size={13} className="text-amber-600 mt-0.5 shrink-0" />}
                    {disc.isClosed && <Lock size={13} className="text-slate-500 mt-0.5 shrink-0" />}
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2">
                      {disc.title}
                    </h4>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                    {disc.content}
                  </p>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="truncate">{disc.authorName}</span>
                    <span className="tabular-nums shrink-0">
                      {disc.repliesCount} replies · {disc.reactionCounts.LIKE ?? 0} likes
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          {!selectedDiscussion ? (
            <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
              Select a discussion thread to read replies, vote on polls, and participate.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {selectedDiscussion.courseCode ? `${selectedDiscussion.courseCode} · ` : ''}
                    {selectedDiscussion.category} · Posted by {selectedDiscussion.authorName} ·{' '}
                    <span className="tabular-nums">
                      {new Date(selectedDiscussion.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-[#102D50] dark:text-white">
                    {selectedDiscussion.title}
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      await learningCommunicationApi.reactDiscussion(selectedDiscussion.id, 'LIKE');
                      await loadDiscussions();
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <ThumbsUp size={13} />
                    <span className="tabular-nums">{selectedDiscussion.reactionCounts.LIKE ?? 0}</span>
                  </button>
                  {canModerate && (
                    <>
                      <button
                        type="button"
                        onClick={async () => {
                          await learningCommunicationApi.moderateDiscussion(
                            selectedDiscussion.id,
                            selectedDiscussion.isPinned ? 'UNPIN' : 'PIN'
                          );
                          await loadDiscussions();
                        }}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                      >
                        {selectedDiscussion.isPinned ? 'Unpin' : 'Pin'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await learningCommunicationApi.moderateDiscussion(
                            selectedDiscussion.id,
                            selectedDiscussion.isClosed ? 'REOPEN' : 'CLOSE'
                          );
                          await loadDiscussions();
                        }}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                      >
                        {selectedDiscussion.isClosed ? 'Reopen' : 'Close'}
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      await learningCommunicationApi.reportDiscussion(
                        selectedDiscussion.id,
                        'Flagged by user for moderation review'
                      );
                      await loadDiscussions();
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs text-slate-600 dark:text-slate-300 hover:bg-red-50 dark:hover:bg-red-950/30 whitespace-nowrap"
                  >
                    <Flag size={12} />
                    <span>Report</span>
                  </button>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                {selectedDiscussion.content}
              </p>

              {selectedDiscussion.attachments.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {selectedDiscussion.attachments.map((att, idx) => (
                    <a
                      key={`${att.url}-${idx}`}
                      href={att.url}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-[#1769AA] dark:text-blue-400 hover:underline"
                    >
                      {att.name}
                    </a>
                  ))}
                </div>
              )}

              {selectedDiscussion.pollQuestion && selectedDiscussion.pollOptions.length > 0 && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-4 space-y-2.5">
                  <div className="text-xs font-bold text-[#102D50] dark:text-white">
                    Poll: {selectedDiscussion.pollQuestion}
                  </div>
                  <div className="space-y-2">
                    {selectedDiscussion.pollOptions.map((opt) => {
                      const totalVotes = selectedDiscussion.pollOptions.reduce((s, o) => s + o.votes, 0);
                      const pct = totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0;
                      const picked = selectedDiscussion.myPollVoteOptionId === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={async () => {
                            await learningCommunicationApi.votePoll(selectedDiscussion.id, opt.id);
                            await loadDiscussions();
                          }}
                          className={`w-full flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                            picked
                              ? 'border-[#1769AA] bg-blue-50 dark:bg-blue-950/40 font-semibold text-[#102D50] dark:text-white'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          <span>{opt.label}</span>
                          <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                            {opt.votes} ({pct}%)
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Replies */}
              <div className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#102D50] dark:text-white flex items-center gap-1.5">
                    <MessageSquare size={14} className="text-[#1769AA]" />
                    Replies ({replies.length})
                  </span>
                </div>

                {replies.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No replies yet. Be the first to respond.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {replies.map((rp) => (
                      <div
                        key={rp.id}
                        className={`rounded-xl border p-3.5 space-y-1.5 ${
                          rp.isVerifiedAnswer
                            ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="font-semibold text-slate-800 dark:text-slate-100">
                            {rp.authorName} · {rp.authorRole}
                          </span>
                          <div className="flex items-center gap-2">
                            {rp.isVerifiedAnswer && (
                              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300">
                                <CheckCircle2 size={12} />
                                Verified Lecturer Answer
                              </span>
                            )}
                            <span className="tabular-nums">
                              {new Date(rp.createdAt).toLocaleString()}
                            </span>
                          </div>
                        </div>
                        <p className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                          {rp.content}
                        </p>
                        <div className="flex items-center gap-3 pt-1 text-[11px]">
                          <button
                            type="button"
                            onClick={() => setReplyParentId(rp.id)}
                            className="font-semibold text-[#1769AA] dark:text-blue-400 hover:underline"
                          >
                            Reply
                          </button>
                          {canVerifyAnswer && (
                            <button
                              type="button"
                              onClick={async () => {
                                await learningCommunicationApi.toggleVerifyReply(rp.id);
                                await loadReplies(selectedDiscussion.id);
                              }}
                              className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                            >
                              {rp.isVerifiedAnswer ? 'Remove Verification' : 'Verify Answer'}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {!selectedDiscussion.isClosed && (
                  <form onSubmit={handleSendReply} className="space-y-2 pt-2">
                    {replyParentId && (
                      <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
                        <span>Replying to nested comment</span>
                        <button
                          type="button"
                          onClick={() => setReplyParentId(null)}
                          className="text-[#1769AA] hover:underline"
                        >
                          Cancel nested reply
                        </button>
                      </div>
                    )}
                    <textarea
                      rows={2}
                      required
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Write a helpful response..."
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={replyAnonymous}
                          onChange={(e) => setReplyAnonymous(e.target.checked)}
                        />
                        <span>Reply anonymously to peers</span>
                      </label>
                      <button
                        type="submit"
                        disabled={submitting || !replyText.trim()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#1769AA] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#102D50] disabled:opacity-60 whitespace-nowrap"
                      >
                        <Send size={13} />
                        <span>Post Reply</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
