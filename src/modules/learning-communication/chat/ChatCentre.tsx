import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Archive,
  CheckCheck,
  MessageSquare,
  Plus,
  Search,
  Send,
  Trash2,
  Users,
} from 'lucide-react';
import {
  learningCommunicationApi,
  type ChatMessageItem,
  type ConversationItem,
  type DirectoryUser,
} from '../services/learningCommunicationApi';
import type { LCRealtimeEvent } from '../services/learningCommunicationSocket';

interface ChatCentreProps {
  actorUserId: string;
  actorRole: string;
  permissions: string[];
  onlineUserIds: string[];
  wsConnected: boolean;
  lastRealtimeEvent: LCRealtimeEvent | null;
  onSubscribeConversation: (conversationId: string) => void;
  onSendTyping: (conversationId: string, isTyping: boolean) => void;
  onRefreshSummary?: () => void;
}

const CHAT_TYPES = ['DIRECT', 'GROUP', 'COURSE', 'DEPARTMENT', 'SUPPORT', 'PARENT', 'LECTURER', 'ADMIN'] as const;

export default function ChatCentre({
  actorUserId,
  actorRole,
  permissions,
  onlineUserIds,
  wsConnected,
  lastRealtimeEvent,
  onSubscribeConversation,
  onSendTyping,
  onRefreshSummary,
}: ChatCentreProps) {
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeConvId, setActiveConvId] = useState<string>('');
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [messageInput, setMessageInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [typingUsers, setTypingUsers] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // New conversation modal/drawer
  const [showNewChat, setShowNewChat] = useState(false);
  const [newChatType, setNewChatType] = useState<string>('DIRECT');
  const [newChatTitle, setNewChatTitle] = useState('');
  const [directorySearch, setDirectorySearch] = useState('');
  const [directoryUsers, setDirectoryUsers] = useState<DirectoryUser[]>([]);
  const [selectedRecipientIds, setSelectedRecipientIds] = useState<string[]>([]);

  const seenMessageIdsRef = useRef<Set<string>>(new Set());
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const canCreateGroup =
    actorRole === 'ADMIN' ||
    actorRole === 'SUPER_ADMIN' ||
    permissions.includes('chat:create_group');

  const loadConversations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await learningCommunicationApi.listConversations();
      setConversations(list);
      if (list.length > 0 && !list.some((c) => c.id === activeConvId)) {
        setActiveConvId(list[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load conversations.');
    } finally {
      setLoading(false);
    }
  }, [activeConvId]);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  const loadMessages = useCallback(
    async (convId: string, q?: string) => {
      if (!convId) {
        setMessages([]);
        return;
      }
      try {
        const list = await learningCommunicationApi.listMessages(convId, q);
        seenMessageIdsRef.current = new Set(list.map((m) => m.id));
        setMessages(list);
        onSubscribeConversation(convId);
        await learningCommunicationApi.markConversationRead(convId);
        onRefreshSummary?.();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load messages.');
      }
    },
    [onRefreshSummary, onSubscribeConversation]
  );

  useEffect(() => {
    if (activeConvId) {
      void loadMessages(activeConvId, searchQuery.trim() || undefined);
    }
  }, [activeConvId, searchQuery, loadMessages]);

  // Apply real-time WebSocket updates idempotently
  useEffect(() => {
    if (!lastRealtimeEvent) return;
    if (lastRealtimeEvent.type === 'message:new') {
      const convId = String(lastRealtimeEvent.conversationId ?? '');
      const msg = lastRealtimeEvent.message as ChatMessageItem | undefined;
      if (msg && convId === activeConvId && !seenMessageIdsRef.current.has(msg.id)) {
        seenMessageIdsRef.current.add(msg.id);
        setMessages((prev) => [...prev, msg]);
        if (msg.senderUserId !== actorUserId) {
          void learningCommunicationApi.markConversationRead(convId);
        }
      }
      void loadConversations();
    } else if (lastRealtimeEvent.type === 'message:updated') {
      const msgId = String(lastRealtimeEvent.messageId ?? '');
      const content = String(lastRealtimeEvent.content ?? '');
      setMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, content, isEdited: true } : m))
      );
    } else if (lastRealtimeEvent.type === 'message:deleted') {
      const msgId = String(lastRealtimeEvent.messageId ?? '');
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId ? { ...m, isDeleted: true, content: 'This message was deleted.' } : m
        )
      );
    } else if (lastRealtimeEvent.type === 'typing:changed') {
      const convId = String(lastRealtimeEvent.conversationId ?? '');
      if (convId !== activeConvId) return;
      const uid = String(lastRealtimeEvent.userId ?? '');
      const uname = String(lastRealtimeEvent.userName ?? 'Someone');
      const isTyping = Boolean(lastRealtimeEvent.isTyping);
      setTypingUsers((prev) => {
        const next = { ...prev };
        if (isTyping) next[uid] = uname;
        else delete next[uid];
        return next;
      });
    }
  }, [lastRealtimeEvent, activeConvId, actorUserId, loadConversations]);

  useEffect(() => {
    if (!showNewChat) return;
    let active = true;
    void learningCommunicationApi.searchDirectory(directorySearch).then((list) => {
      if (active) setDirectoryUsers(list);
    });
    return () => {
      active = false;
    };
  }, [showNewChat, directorySearch]);

  const activeConversation = conversations.find((c) => c.id === activeConvId) ?? null;
  const visibleConversations = conversations.filter((c) =>
    showArchived ? c.isArchived : !c.isArchived
  );

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConvId || !messageInput.trim()) return;
    const text = messageInput.trim();
    setMessageInput('');
    onSendTyping(activeConvId, false);
    try {
      const sent = await learningCommunicationApi.sendMessage(activeConvId, {
        messageType: 'TEXT',
        content: text,
      });
      if (!seenMessageIdsRef.current.has(sent.id)) {
        seenMessageIdsRef.current.add(sent.id);
        setMessages((prev) => [...prev, sent]);
      }
      await loadConversations();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#102D50] dark:text-white">
              Real-Time College Chat Centre
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Live WebSocket channel: {wsConnected ? 'Connected' : 'Reconnecting'} · Online users:{' '}
              <span className="font-mono tabular-nums">{onlineUserIds.length}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
          >
            <Archive size={13} />
            <span>{showArchived ? 'Active Chats' : 'Archived'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowNewChat((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1769AA] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#102D50] whitespace-nowrap"
          >
            <Plus size={14} />
            <span>New Chat</span>
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-xs text-red-800 dark:text-red-200">
          {error}
        </div>
      )}

      {showNewChat && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-[#102D50] dark:text-white">Start New Verified Conversation</h4>
            <button
              type="button"
              onClick={() => setShowNewChat(false)}
              className="text-xs text-slate-500 hover:text-slate-900"
            >
              Close
            </button>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <select
              value={newChatType}
              onChange={(e) => setNewChatType(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
            >
              {CHAT_TYPES.filter((t) => canCreateGroup || t === 'DIRECT' || t === 'SUPPORT' || t === 'PARENT' || t === 'LECTURER').map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <input
              type="text"
              value={newChatTitle}
              onChange={(e) => setNewChatTitle(e.target.value)}
              placeholder="Channel title (optional for Direct)"
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={directorySearch}
              onChange={(e) => setDirectorySearch(e.target.value)}
              placeholder="Search student, lecturer, staff..."
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
            />
          </div>

          <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
            {directoryUsers.length === 0 ? (
              <div className="p-3 text-xs text-slate-500">No matching active portal accounts found.</div>
            ) : (
              directoryUsers.map((u) => {
                const selected = selectedRecipientIds.includes(u.userId);
                return (
                  <label
                    key={u.userId}
                    className="flex items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() => {
                          if (newChatType === 'DIRECT') {
                            setSelectedRecipientIds(selected ? [] : [u.userId]);
                          } else {
                            setSelectedRecipientIds((prev) =>
                              selected ? prev.filter((id) => id !== u.userId) : [...prev, u.userId]
                            );
                          }
                        }}
                      />
                      <span className="font-semibold text-slate-900 dark:text-white">{u.fullName}</span>
                      <span className="text-slate-500">{u.role}</span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-500">
                      {u.registrationNumber ?? u.email}
                    </span>
                  </label>
                );
              })
            )}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={selectedRecipientIds.length === 0}
              onClick={async () => {
                const created = await learningCommunicationApi.createConversation({
                  type: newChatType,
                  title: newChatTitle || undefined,
                  memberUserIds: selectedRecipientIds,
                });
                setShowNewChat(false);
                setSelectedRecipientIds([]);
                setNewChatTitle('');
                await loadConversations();
                setActiveConvId(created.id);
              }}
              className="rounded-lg bg-[#1769AA] px-4 py-2 text-xs font-semibold text-white hover:bg-[#102D50] disabled:opacity-50"
            >
              Start Conversation ({selectedRecipientIds.length})
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Conversation list */}
        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
          <div className="p-3">
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5">
              <Search size={14} className="text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search message history..."
                className="w-full bg-transparent text-xs focus:outline-none"
              />
            </div>
          </div>

          {loading ? (
            <div className="p-6 text-xs text-slate-500">Loading conversations...</div>
          ) : visibleConversations.length === 0 ? (
            <div className="p-6 text-xs text-slate-500">
              No conversations here. Click &ldquo;New Chat&rdquo; to message a lecturer, student, department, or support.
            </div>
          ) : (
            visibleConversations.map((conv) => {
              const peerOnline = conv.members.some(
                (m) => m.userId !== actorUserId && onlineUserIds.includes(m.userId)
              );
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => setActiveConvId(conv.id)}
                  className={`w-full text-left p-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors ${
                    conv.id === activeConvId ? 'bg-blue-50/70 dark:bg-slate-800' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span className="font-semibold text-[#1769AA]">
                      {conv.type} {peerOnline ? '· Online' : ''}
                    </span>
                    {conv.unreadCount > 0 && (
                      <span className="font-mono font-bold text-[#1769AA] tabular-nums">
                        {conv.unreadCount} unread
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-xs font-bold text-slate-900 dark:text-white truncate">
                    {conv.displayTitle}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500 truncate">
                    {conv.lastMessage ? `${conv.lastMessage.senderName}: ${conv.lastMessage.content}` : 'No messages yet'}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Message thread */}
        <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col min-h-[440px]">
          {!activeConversation ? (
            <div className="m-auto p-8 text-center text-xs text-slate-500">
              Select a conversation to view messages and collaborate in real time.
            </div>
          ) : (
            <>
              <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#102D50] dark:text-white truncate flex items-center gap-1.5">
                    <Users size={14} className="text-[#1769AA]" />
                    <span>{activeConversation.displayTitle}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {activeConversation.members.map((m) => m.userName).join(', ')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await learningCommunicationApi.updateConversationPrefs(activeConversation.id, {
                      isArchived: !activeConversation.isArchived,
                    });
                    await loadConversations();
                  }}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0"
                >
                  {activeConversation.isArchived ? 'Unarchive' : 'Archive'}
                </button>
              </div>

              <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[420px]">
                {messages.length === 0 ? (
                  <div className="text-xs text-slate-500 py-8 text-center">
                    Start the conversation with your first message.
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isMine = msg.senderUserId === actorUserId;
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[80%] rounded-xl px-3.5 py-2.5 text-xs space-y-1 ${
                            isMine
                              ? 'bg-[#102D50] text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3 text-[10px] opacity-80">
                            <span className="font-semibold">{msg.senderName}</span>
                            <span className="tabular-nums">
                              {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                          <div className="flex items-center justify-between gap-2 text-[10px] opacity-80">
                            <span>{msg.isEdited ? 'Edited' : ''}</span>
                            <div className="flex items-center gap-2">
                              {isMine && msg.readByCount > 0 && (
                                <span className="inline-flex items-center gap-0.5">
                                  <CheckCheck size={11} /> Read
                                </span>
                              )}
                              {isMine && !msg.isDeleted && (
                                <button
                                  type="button"
                                  aria-label="Delete message"
                                  onClick={async () => {
                                    await learningCommunicationApi.deleteMessage(msg.id);
                                    await loadMessages(activeConversation.id);
                                  }}
                                  className="hover:text-red-300"
                                >
                                  <Trash2 size={11} />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                {Object.values(typingUsers).length > 0 && (
                  <div className="text-[11px] text-slate-500">
                    {Object.values(typingUsers).join(', ')} typing...
                  </div>
                )}
              </div>

              <form
                onSubmit={handleSendMessage}
                className="p-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2"
              >
                <MessageSquare size={15} className="text-slate-400 shrink-0" />
                <input
                  type="text"
                  value={messageInput}
                  onChange={(e) => {
                    setMessageInput(e.target.value);
                    onSendTyping(activeConvId, true);
                    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
                    typingTimeoutRef.current = setTimeout(() => {
                      onSendTyping(activeConvId, false);
                    }, 1500);
                  }}
                  placeholder="Write a message..."
                  className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!messageInput.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1769AA] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#102D50] disabled:opacity-50 whitespace-nowrap"
                >
                  <Send size={13} />
                  <span>Send</span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
