import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  Plus,
  MessageCircle,
  MessagesSquare,
  Send,
  ArrowLeft,
  RefreshCw,
  BookOpen,
  Users,
  Clock3,
  AlertCircle,
  X,
  Loader2,
  Filter,
} from "lucide-react";

type DiscussionType = "GENERAL" | "COURSE" | "QUESTION" | "ANNOUNCEMENT";

interface Discussion {
  id: string;
  title: string;
  description: string;
  discussionType: DiscussionType;
  courseId?: string | null;
  createdByName?: string;
  createdAt: string;
  replyCount?: number;
}

interface DiscussionReply {
  id: string;
  content: string;
  createdByName?: string;
  createdAt: string;
}

interface ApiResult<T> {
  success: boolean;
  data: T;
  error?: string;
}

const API = "/api/learning-communication";

async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const result = await response.json() as ApiResult<T>;

  if (!response.ok || !result.success) {
    throw new Error(result.error || "The request could not be completed.");
  }

  return result.data;
}

function formatDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return new Intl.DateTimeFormat("en-KE", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function getTypeLabel(type: DiscussionType): string {
  const labels: Record<DiscussionType, string> = {
    GENERAL: "General",
    COURSE: "Course",
    QUESTION: "Question",
    ANNOUNCEMENT: "Announcement",
  };

  return labels[type];
}

const TYPE_STYLES: Record<DiscussionType, string> = {
  GENERAL: "bg-slate-100 text-slate-700",
  COURSE: "bg-blue-100 text-blue-800",
  QUESTION: "bg-amber-100 text-amber-800",
  ANNOUNCEMENT: "bg-emerald-100 text-emerald-800",
};

export default function DiscussionCentre() {
  const [discussions, setDiscussions] = useState<Discussion[]>([]);
  const [selected, setSelected] = useState<Discussion | null>(null);
  const [replies, setReplies] = useState<DiscussionReply[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [replyText, setReplyText] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingReplies, setLoadingReplies] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [form, setForm] = useState({
    title: "",
    description: "",
    discussionType: "GENERAL" as DiscussionType,
    courseId: "",
  });

  const loadDiscussions = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const result = await apiRequest<Discussion[]>("/discussions");
      setDiscussions(Array.isArray(result) ? result : []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load discussions."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const loadReplies = useCallback(async (discussionId: string) => {
    setLoadingReplies(true);
    setError("");

    try {
      const result = await apiRequest<DiscussionReply[]>(
        `/discussions/${encodeURIComponent(discussionId)}/replies`
      );

      setReplies(Array.isArray(result) ? result : []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load replies."
      );
      setReplies([]);
    } finally {
      setLoadingReplies(false);
    }
  }, []);

  useEffect(() => {
    void loadDiscussions();
  }, [loadDiscussions]);

  const filteredDiscussions = useMemo(() => {
    const query = search.trim().toLowerCase();

    return discussions.filter((item) => {
      const matchesType =
        filter === "ALL" || item.discussionType === filter;

      const matchesSearch =
        !query ||
        item.title.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query) ||
        (item.createdByName || "").toLowerCase().includes(query);

      return matchesType && matchesSearch;
    });
  }, [discussions, search, filter]);

  async function openDiscussion(item: Discussion) {
    setSelected(item);
    setReplies([]);
    await loadReplies(item.id);
  }

  async function createDiscussion(event: React.FormEvent) {
    event.preventDefault();

    if (!form.title.trim() || !form.description.trim()) {
      setError("Enter a discussion title and description.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      await apiRequest<{ id: string }>("/discussions", {
        method: "POST",
        body: JSON.stringify({
          title: form.title.trim(),
          description: form.description.trim(),
          discussionType: form.discussionType,
          courseId: form.courseId.trim() || undefined,
        }),
      });

      setShowCreate(false);
      setForm({
        title: "",
        description: "",
        discussionType: "GENERAL",
        courseId: "",
      });

      setSuccess("Discussion created successfully.");
      await loadDiscussions();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create discussion."
      );
    } finally {
      setSaving(false);
    }
  }

  async function submitReply(event: React.FormEvent) {
    event.preventDefault();

    if (!selected || !replyText.trim()) return;

    setSaving(true);
    setError("");

    try {
      await apiRequest<{ id: string }>(
        `/discussions/${encodeURIComponent(selected.id)}/replies`,
        {
          method: "POST",
          body: JSON.stringify({
            content: replyText.trim(),
          }),
        }
      );

      setReplyText("");
      await loadReplies(selected.id);
      await loadDiscussions();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to submit reply."
      );
    } finally {
      setSaving(false);
    }
  }

  const closeDiscussion = () => {
    setSelected(null);
    setReplies([]);
    setReplyText("");
    setError("");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="text-xs font-bold tracking-widest text-blue-700">
            ACADEMIC COMMUNICATION
          </span>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            Discussion Centre
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Ask academic questions, exchange ideas and communicate with
            lecturers and fellow students.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void loadDiscussions()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={16} />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#153b70] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-900"
          >
            <Plus size={16} />
            New discussion
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            className="ml-auto"
            aria-label="Dismiss error"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {success && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"
        >
          {success}
        </div>
      )}

      {selected ? (
        <section className="space-y-5">
          <button
            type="button"
            onClick={closeDiscussion}
            className="inline-flex items-center gap-2 text-sm font-semibold text-blue-800 hover:text-blue-950"
          >
            <ArrowLeft size={16} />
            Back to discussions
          </button>

          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-bold ${TYPE_STYLES[selected.discussionType]}`}
              >
                {getTypeLabel(selected.discussionType)}
              </span>
              <span className="text-xs text-slate-500">
                {formatDate(selected.createdAt)}
              </span>
            </div>

            <h2 className="mt-4 text-xl font-bold text-slate-900">
              {selected.title}
            </h2>

            <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-700">
              {selected.description}
            </p>

            <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
              <Users size={15} />
              Started by {selected.createdByName || "College member"}
            </div>
          </article>

          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="mb-5 flex items-center justify-between">
              <h3 className="font-bold text-slate-900">
                Replies ({replies.length})
              </h3>
              <button
                type="button"
                onClick={() => void loadReplies(selected.id)}
                className="text-xs font-semibold text-blue-700"
              >
                Refresh replies
              </button>
            </div>

            {loadingReplies ? (
              <div className="flex justify-center py-8 text-slate-500">
                <Loader2 className="animate-spin" size={22} />
              </div>
            ) : replies.length === 0 ? (
              <div className="rounded-xl bg-slate-50 py-8 text-center">
                <MessagesSquare
                  size={28}
                  className="mx-auto text-slate-400"
                />
                <p className="mt-2 text-sm font-semibold text-slate-700">
                  No replies yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Start the conversation by adding a reply.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {replies.map((reply) => (
                  <article
                    key={reply.id}
                    className="rounded-xl border border-slate-100 bg-slate-50 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-800">
                        {reply.createdByName || "College member"}
                      </span>
                      <span className="text-xs text-slate-500">
                        {formatDate(reply.createdAt)}
                      </span>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                      {reply.content}
                    </p>
                  </article>
                ))}
              </div>
            )}

            <form onSubmit={submitReply} className="mt-5 border-t border-slate-100 pt-5">
              <label
                htmlFor="discussion-reply"
                className="mb-2 block text-sm font-semibold text-slate-800"
              >
                Your reply
              </label>
              <textarea
                id="discussion-reply"
                value={replyText}
                onChange={(event) => setReplyText(event.target.value)}
                rows={4}
                maxLength={5000}
                placeholder="Write a helpful and respectful response..."
                className="w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
              <div className="mt-3 flex justify-end">
                <button
                  type="submit"
                  disabled={saving || !replyText.trim()}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#153b70] px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Send size={16} />
                  )}
                  Post reply
                </button>
              </div>
            </form>
          </section>
        </section>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <MessageCircle className="text-blue-700" size={21} />
              <p className="mt-3 text-2xl font-bold text-slate-900">
                {discussions.length}
              </p>
              <p className="text-xs text-slate-500">Total discussions</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <BookOpen className="text-emerald-700" size={21} />
              <p className="mt-3 text-2xl font-bold text-slate-900">
                {discussions.filter((d) => d.discussionType === "COURSE").length}
              </p>
              <p className="text-xs text-slate-500">Course discussions</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <MessagesSquare className="text-amber-700" size={21} />
              <p className="mt-3 text-2xl font-bold text-slate-900">
                {discussions.filter((d) => d.discussionType === "QUESTION").length}
              </p>
              <p className="text-xs text-slate-500">Academic questions</p>
            </div>
          </div>

          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:flex-row">
            <div className="relative flex-1">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search discussions..."
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <Filter size={16} className="text-slate-500" />
              <select
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
                aria-label="Filter discussion type"
              >
                <option value="ALL">All discussions</option>
                <option value="GENERAL">General</option>
                <option value="COURSE">Course</option>
                <option value="QUESTION">Questions</option>
                <option value="ANNOUNCEMENT">Announcements</option>
              </select>
            </div>
          </div>

          <div className="space-y-3">
            {loading ? (
              <div className="rounded-2xl border border-slate-200 bg-white py-16 text-center">
                <Loader2 className="mx-auto animate-spin text-blue-700" size={28} />
                <p className="mt-3 text-sm text-slate-500">
                  Loading discussions...
                </p>
              </div>
            ) : filteredDiscussions.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center">
                <MessagesSquare
                  size={34}
                  className="mx-auto text-slate-400"
                />
                <h3 className="mt-3 font-bold text-slate-800">
                  No discussions found
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Change your search or start a new discussion.
                </p>
                <button
                  type="button"
                  onClick={() => setShowCreate(true)}
                  className="mt-4 rounded-xl bg-[#153b70] px-4 py-2 text-sm font-semibold text-white"
                >
                  Start a discussion
                </button>
              </div>
            ) : (
              filteredDiscussions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void openDiscussion(item)}
                  className="w-full rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-blue-300 hover:shadow-md"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-bold ${TYPE_STYLES[item.discussionType]}`}
                    >
                      {getTypeLabel(item.discussionType)}
                    </span>
                    <span className="flex items-center gap-1 text-xs text-slate-500">
                      <Clock3 size={13} />
                      {formatDate(item.createdAt)}
                    </span>
                  </div>

                  <h3 className="mt-3 text-base font-bold text-slate-900">
                    {item.title}
                  </h3>

                  <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600">
                    {item.description}
                  </p>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-500">
                    <span>
                      Started by {item.createdByName || "College member"}
                    </span>
                    <span className="flex items-center gap-1 font-semibold text-blue-700">
                      <MessageCircle size={14} />
                      {item.replyCount ?? 0} replies
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>
        </>
      )}

      {showCreate && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setShowCreate(false);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-discussion-title"
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="mb-5 flex items-start justify-between">
              <div>
                <h2
                  id="new-discussion-title"
                  className="text-xl font-bold text-slate-900"
                >
                  Start a discussion
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Share an academic question or topic.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                aria-label="Close dialog"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={createDiscussion} className="space-y-4">
              <div>
                <label
                  htmlFor="discussion-title"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  Discussion title
                </label>
                <input
                  id="discussion-title"
                  value={form.title}
                  onChange={(event) =>
                    setForm({ ...form, title: event.target.value })
                  }
                  required
                  maxLength={180}
                  placeholder="Enter a clear discussion title"
                  className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="discussion-type"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  Discussion category
                </label>
                <select
                  id="discussion-type"
                  value={form.discussionType}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      discussionType: event.target.value as DiscussionType,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm"
                >
                  <option value="GENERAL">General discussion</option>
                  <option value="COURSE">Course discussion</option>
                  <option value="QUESTION">Academic question</option>
                  <option value="ANNOUNCEMENT">Announcement</option>
                </select>
              </div>

              {form.discussionType === "COURSE" && (
                <div>
                  <label
                    htmlFor="discussion-course"
                    className="mb-1.5 block text-sm font-semibold text-slate-700"
                  >
                    Course ID
                  </label>
                  <input
                    id="discussion-course"
                    value={form.courseId}
                    onChange={(event) =>
                      setForm({ ...form, courseId: event.target.value })
                    }
                    required
                    placeholder="Select or enter the authorized course ID"
                    className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-blue-500"
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    The server must verify your membership or teaching assignment.
                  </p>
                </div>
              )}

              <div>
                <label
                  htmlFor="discussion-description"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  Description
                </label>
                <textarea
                  id="discussion-description"
                  value={form.description}
                  onChange={(event) =>
                    setForm({ ...form, description: event.target.value })
                  }
                  required
                  maxLength={5000}
                  rows={6}
                  placeholder="Explain the topic, question or issue..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#153b70] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {saving && <Loader2 size={15} className="animate-spin" />}
                  Create discussion
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
