import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowDownToLine,
  Bell,
  Bookmark,
  BookOpen,
  Check,
  CheckCheck,
  ChevronLeft,
  CircleHelp,
  File,
  FileImage,
  FileText,
  Flag,
  Forward,
  Group,
  Hash,
  Image,
  Info,
  MessageCircle,
  MoreHorizontal,
  Paperclip,
  Phone,
  Pin,
  Plus,
  Search,
  Send,
  Settings,
  Smile,
  Star,
  UserRound,
  UserPlus,
  Users,
  Video,
  TrendingUp,
  X,
} from 'lucide-react';

type ConversationKind = 'DIRECT' | 'GROUP' | 'ANNOUNCEMENT' | 'FORUM';
type Section =
  | 'chats'
  | 'private'
  | 'groups'
  | 'forum'
  | 'my-discussions'
  | 'course-discussions'
  | 'saved-discussions'
  | 'trending'
  | 'archived'
  | 'files'
  | 'calls'
  | 'notifications';

interface ConnectUser {
  id: number;
  fullName: string;
  role: string;
  registrationNumber?: string | null;
  departmentId?: string | null;
  department?: string | null;
  avatarUrl?: string | null;
  presence?: string | null;
  lastSeenAt?: string | null;
  membershipRole?: string;
}

interface MembershipRequest {
  id: string;
  userId: number;
  fullName: string;
  role: string;
  status: string;
  createdAt: string;
}

interface Conversation {
  id: string;
  kind: ConversationKind;
  title: string;
  description: string;
  departmentId?: string | null;
  courseCode?: string | null;
  topicStatus: string;
  acceptedAnswerMessageId?: string | null;
  visibility: string;
  metadata?: Record<string, unknown>;
  createdByUserId: number;
  membership?: {
    role: string;
    pinnedAt?: string | null;
    starredAt?: string | null;
    archivedAt?: string | null;
    mutedUntil?: string | null;
  } | null;
  unreadCount: number;
  isMember: boolean;
  latestMessage?: { body: string; createdAt: string } | null;
  members: ConnectUser[];
}

interface Attachment {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

interface ConnectMessage {
  id: string;
  conversationId: string;
  body: string;
  senderUserId: number;
  sender: { senderName: string; senderRole: string; senderAvatar?: string | null };
  messageType: string;
  replyToId?: string | null;
  forwardedFromId?: string | null;
  editedAt?: string | null;
  deletedAt?: string | null;
  pinnedAt?: string | null;
  createdAt: string;
  readByOthers?: boolean;
  reactions: Array<{ userId: number; emoji: string }>;
  attachments: Attachment[];
}

interface ApiResult<T> {
  success: boolean;
  data?: T;
  error?: string;
  code?: string;
}

interface CallRecord {
  call: { id: string; callType: string; status: string; startedAt: string };
  conversation: { id: string; title: string };
}

interface Notice {
  id: string;
  title: string;
  message: string;
  readAt?: string | null;
  createdAt: string;
}

interface SharedFile {
  attachment: Attachment & { createdAt: string };
  conversation: { id: string; title: string };
}

interface Invitation {
  request: { id: string; createdAt: string };
  conversation: { id: string; title: string; description: string };
}

interface RemoteParticipant {
  userId: number;
  userName: string;
  stream: MediaStream;
}

class ConnectApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (!(init?.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const response = await fetch(url, {
    credentials: 'include',
    ...init,
    headers,
  });
  const result = (await response.json().catch(() => null)) as ApiResult<T> | null;
  if (!response.ok || !result?.success || result.data === undefined) {
    throw new ConnectApiError(
      result?.error || `Request failed (${response.status}).`,
      response.status,
      result?.code
    );
  }
  return result.data;
}

const sectionLabels: Array<{ id: Section; label: string; icon: typeof MessageCircle }> = [
  { id: 'chats', label: 'All chats', icon: MessageCircle },
  { id: 'private', label: 'Private messages', icon: UserRound },
  { id: 'groups', label: 'Group chats', icon: Users },
  { id: 'forum', label: 'Discussion forum', icon: CircleHelp },
  { id: 'my-discussions', label: 'My discussions', icon: MessageCircle },
  { id: 'course-discussions', label: 'Course discussions', icon: BookOpen },
  { id: 'saved-discussions', label: 'Saved discussions', icon: Bookmark },
  { id: 'trending', label: 'Trending topics', icon: TrendingUp },
  { id: 'archived', label: 'Archived chats', icon: Archive },
  { id: 'files', label: 'Shared files', icon: FileText },
  { id: 'calls', label: 'Calls & meetings', icon: Video },
  { id: 'notifications', label: 'Notifications', icon: Bell },
];

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || '?';
}

function formatTime(value?: string | null) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function fileIcon(mimeType: string) {
  if (mimeType.startsWith('image/')) return Image;
  if (mimeType.includes('pdf') || mimeType.includes('word') || mimeType.includes('presentation')) {
    return FileText;
  }
  return File;
}

export default function CollegeConnectPortal({ displayName }: { displayName?: string }) {
  const [section, setSection] = useState<Section>('chats');
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ConnectMessage[]>([]);
  const [contacts, setContacts] = useState<ConnectUser[]>([]);
  const [calls, setCalls] = useState<CallRecord[]>([]);
  const [sharedFiles, setSharedFiles] = useState<SharedFile[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [notifications, setNotifications] = useState<Notice[]>([]);
  const [query, setQuery] = useState('');
  const [userQuery, setUserQuery] = useState('');
  const [historyQuery, setHistoryQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<ConnectMessage | null>(null);
  const [editMessage, setEditMessage] = useState<ConnectMessage | null>(null);
  const [forwardMessage, setForwardMessage] = useState<ConnectMessage | null>(null);
  const [shareFiles, setShareFiles] = useState<File[]>([]);
  const [showInfo, setShowInfo] = useState(true);
  const [showInvite, setShowInvite] = useState(false);
  const [membershipRequests, setMembershipRequests] = useState<MembershipRequest[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [createKind, setCreateKind] = useState<'GROUP' | 'ANNOUNCEMENT' | 'DIRECT' | 'FORUM'>('GROUP');
  const [selectedUsers, setSelectedUsers] = useState<ConnectUser[]>([]);
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newGroupType, setNewGroupType] = useState('CLASS');
  const [newCourseCode, setNewCourseCode] = useState('');
  const [newVisibility, setNewVisibility] = useState('PRIVATE');
  const [announcementMode, setAnnouncementMode] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [profilePresence, setProfilePresence] = useState('ONLINE');
  const [activeCallId, setActiveCallId] = useState<string | null>(null);
  const [activeCallType, setActiveCallType] = useState('VIDEO');
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteParticipants, setRemoteParticipants] = useState<RemoteParticipant[]>([]);
  const [typingUser, setTypingUser] = useState('');
  const [microphoneEnabled, setMicrophoneEnabled] = useState(true);
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const messageEndRef = useRef<HTMLDivElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const createPeerConnectionRef = useRef<((userId: number, userName: string) => RTCPeerConnection) | null>(null);
  const offerPeerRef = useRef<((userId: number, userName: string) => Promise<void>) | null>(null);
  const activeRoomRef = useRef<string | null>(null);
  const activeCallRef = useRef<string | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const peerConnectionsRef = useRef(new Map<number, RTCPeerConnection>());
  const pendingIceRef = useRef(new Map<number, RTCIceCandidateInit[]>());
  const typingTimerRef = useRef<number | null>(null);
  const signaledCallRef = useRef<string | null>(null);
  const historyQueryRef = useRef('');
  const lastTypingAtRef = useRef(0);
  const schemaUnavailableRef = useRef(false);

  const loadBootstrap = useCallback(async () => {
    const data = await api<{
      conversations: Conversation[];
      currentUserId: number;
      profile: { presence?: string };
    }>('/api/college-connect/bootstrap');
    setConversations(data.conversations);
    setCurrentUserId(data.currentUserId);
    setProfilePresence(data.profile.presence ?? 'ONLINE');
  }, []);

  const loadMessages = useCallback(async (roomId: string, search = '') => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('q', search.trim());
    const data = await api<ConnectMessage[]>(
      `/api/college-connect/conversations/${encodeURIComponent(roomId)}/messages?${params}`
    );
    setMessages(data);
    return data;
  }, []);

  const loadAuxiliary = useCallback(async () => {
    const [callData, notificationData, fileData, invitationData] = await Promise.all([
      api<CallRecord[]>('/api/college-connect/calls'),
      api<{ items: Notice[] }>('/api/notifications?category=ACADEMIC'),
      api<SharedFile[]>('/api/college-connect/shared-files'),
      api<Invitation[]>('/api/college-connect/invitations'),
    ]);
    setCalls(callData);
    setNotifications(notificationData.items);
    setSharedFiles(fileData);
    setInvitations(invitationData);
  }, []);

  const reload = useCallback(async () => {
    try {
      setError('');
      await loadBootstrap();
      schemaUnavailableRef.current = false;
      await loadAuxiliary();
    } catch (loadError) {
      if (loadError instanceof ConnectApiError && loadError.code === 'SCHEMA_NOT_SYNCED') {
        schemaUnavailableRef.current = true;
      }
      setError(loadError instanceof Error ? loadError.message : 'Unable to load College Connect.');
    } finally {
      setLoading(false);
    }
  }, [loadAuxiliary, loadBootstrap]);

  useEffect(() => {
    let timer: number | undefined;
    void reload().then(() => {
      if (schemaUnavailableRef.current) return;
      void api('/api/college-connect/presence/heartbeat', { method: 'POST', body: '{}' }).catch(() => {});
      timer = window.setInterval(() => {
        if (schemaUnavailableRef.current) {
          if (timer !== undefined) window.clearInterval(timer);
          return;
        }
        void loadBootstrap().catch((loadError) => {
          if (loadError instanceof ConnectApiError && loadError.code === 'SCHEMA_NOT_SYNCED') {
            schemaUnavailableRef.current = true;
            if (timer !== undefined) window.clearInterval(timer);
          }
          setError(loadError instanceof Error ? loadError.message : 'Could not refresh chats.');
        });
        void api('/api/college-connect/presence/heartbeat', { method: 'POST', body: '{}' }).catch(() => {});
      }, 20_000);
    });
    return () => {
      if (timer !== undefined) window.clearInterval(timer);
      if (schemaUnavailableRef.current) return;
      void api('/api/college-connect/profile', {
        method: 'PATCH',
        body: JSON.stringify({ presence: 'OFFLINE' }),
        keepalive: true,
      }).catch(() => {});
    };
  }, [loadBootstrap, reload]);

  useEffect(() => {
    if (!activeRoomId) {
      setMessages([]);
      return;
    }
    const room = conversations.find((item) => item.id === activeRoomId);
    if (!room?.isMember) {
      setMessages([]);
      return;
    }
    let active = true;
    const refresh = () => loadMessages(activeRoomId, historyQuery).then((data) => {
      if (active) setMessages(data);
    });
    void refresh().catch((loadError) => {
      if (active) setError(loadError instanceof Error ? loadError.message : 'Unable to load conversation.');
    });
    const timer = window.setInterval(() => {
      void refresh().catch((loadError) => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Unable to refresh messages.');
      });
    }, 6_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [activeRoomId, conversations, historyQuery, loadMessages]);

  useEffect(() => {
    const room = conversations.find((item) => item.id === activeRoomId);
    if (!room || !['OWNER', 'ADMIN'].includes(room.membership?.role ?? '')) {
      setMembershipRequests([]);
      return;
    }
    let active = true;
    api<MembershipRequest[]>(`/api/college-connect/conversations/${encodeURIComponent(room.id)}/membership-requests`)
      .then((requests) => {
        if (active) setMembershipRequests(requests);
      })
      .catch((requestError) => {
        if (active) setError(requestError instanceof Error ? requestError.message : 'Unable to load membership requests.');
      });
    return () => { active = false; };
  }, [activeRoomId, conversations]);

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages]);

  useEffect(() => {
    if (localVideoRef.current) localVideoRef.current.srcObject = localStream;
  }, [localStream]);

  useEffect(() => {
    if (userQuery.trim().length < 2) {
      setContacts([]);
      return;
    }
    let active = true;
    const timeout = window.setTimeout(() => {
      api<ConnectUser[]>(`/api/college-connect/users?q=${encodeURIComponent(userQuery.trim())}`)
        .then((data) => {
          if (active) setContacts(data);
        })
        .catch((loadError) => {
          if (active) setError(loadError instanceof Error ? loadError.message : 'Contact search failed.');
        });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [userQuery]);

  useEffect(() => {
    if (!currentUserId || !('WebSocket' in window)) return;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const socket = new WebSocket(`${protocol}//${window.location.host}/ws/college-connect`);
    wsRef.current = socket;
    const signalCallJoin = (callId: string) => {
      if (socket.readyState !== WebSocket.OPEN || signaledCallRef.current === callId) return;
      socket.send(JSON.stringify({ type: 'call:join', callId }));
      signaledCallRef.current = callId;
    };
    socket.onopen = () => {
      if (activeRoomRef.current) {
        socket.send(JSON.stringify({ type: 'subscribe', conversationId: activeRoomRef.current }));
      }
      if (activeCallRef.current) signalCallJoin(activeCallRef.current);
    };
    socket.onmessage = (event) => {
      void (async () => {
        try {
          const packet = JSON.parse(String(event.data)) as Record<string, unknown>;
          const packetRoomId = typeof packet.conversationId === 'string' ? packet.conversationId : '';
          if (packet.type === 'error') {
            setErrorText(String(packet.error || 'Realtime connection reported an error.'));
          } else if (
            (packet.type === 'message:new' || packet.type === 'message:updated') &&
            packetRoomId === activeRoomRef.current
          ) {
            await loadMessages(packetRoomId, historyQueryRef.current);
          } else if (packet.type === 'typing' && packetRoomId === activeRoomRef.current) {
            setTypingUser(String(packet.userName || 'Someone'));
            if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
            typingTimerRef.current = window.setTimeout(() => setTypingUser(''), 1800);
          } else if (packet.type === 'call:participants' && packet.callId === activeCallRef.current) {
            const participants = Array.isArray(packet.participants) ? packet.participants : [];
            for (const value of participants) {
              const participant = value as { userId?: number; userName?: string };
              if (typeof participant.userId === 'number' && currentUserId < participant.userId) {
                const offer = offerPeerRef.current;
                if (!offer) throw new Error('Call media is not ready.');
                await offer(participant.userId, participant.userName || 'Participant');
              }
            }
          } else if (
            packet.type === 'call:participant-joined' &&
            packet.callId === activeCallRef.current &&
            typeof packet.userId === 'number' &&
            currentUserId < packet.userId
          ) {
            const offer = offerPeerRef.current;
            if (!offer) throw new Error('Call media is not ready.');
            await offer(packet.userId, String(packet.userName || 'Participant'));
          } else if (
            packet.type === 'call:participant-left' &&
            packet.callId === activeCallRef.current &&
            typeof packet.userId === 'number'
          ) {
            peerConnectionsRef.current.get(packet.userId)?.close();
            peerConnectionsRef.current.delete(packet.userId);
            pendingIceRef.current.delete(packet.userId);
            setRemoteParticipants((participants) =>
              participants.filter((participant) => participant.userId !== packet.userId)
            );
          } else if (
            packet.type === 'call:signal' &&
            packet.callId === activeCallRef.current &&
            typeof packet.fromUserId === 'number'
          ) {
            const remoteId = packet.fromUserId;
            const createPeer = createPeerConnectionRef.current;
            if (!createPeer) throw new Error('Call media is not ready.');
            const peer = createPeer(remoteId, String(packet.fromUserName || 'Participant'));
            if (packet.signalType === 'offer') {
              const signal = packet.signal as RTCSessionDescriptionInit;
              if (typeof signal?.sdp !== 'string') throw new Error('Call offer is invalid.');
              await peer.setRemoteDescription(new RTCSessionDescription(signal));
              for (const candidate of pendingIceRef.current.get(remoteId) ?? []) {
                await peer.addIceCandidate(new RTCIceCandidate(candidate));
              }
              pendingIceRef.current.delete(remoteId);
              const answer = await peer.createAnswer();
              await peer.setLocalDescription(answer);
              sendCallSignal(remoteId, 'answer', peer.localDescription);
            } else if (packet.signalType === 'answer') {
              const signal = packet.signal as RTCSessionDescriptionInit;
              if (typeof signal?.sdp !== 'string') throw new Error('Call answer is invalid.');
              await peer.setRemoteDescription(new RTCSessionDescription(signal));
              for (const candidate of pendingIceRef.current.get(remoteId) ?? []) {
                await peer.addIceCandidate(new RTCIceCandidate(candidate));
              }
              pendingIceRef.current.delete(remoteId);
            } else if (packet.signalType === 'ice') {
              const signal = packet.signal as RTCIceCandidateInit;
              if (peer.remoteDescription) {
                await peer.addIceCandidate(new RTCIceCandidate(signal));
              } else {
                const queued = pendingIceRef.current.get(remoteId) ?? [];
                pendingIceRef.current.set(remoteId, [...queued, signal].slice(-30));
              }
            }
          }
        } catch (realtimeError) {
          setErrorText(realtimeError instanceof Error ? realtimeError.message : 'Realtime message could not be processed.');
        }
      })();
    };
    socket.onclose = () => {
      if (wsRef.current === socket) wsRef.current = null;
      signaledCallRef.current = null;
      if (activeCallRef.current) setErrorText('The call signaling connection closed. Leave and rejoin the meeting to reconnect.');
    };
    socket.onerror = () => setErrorText('Could not establish the realtime connection. Messages will continue refreshing periodically.');
    return () => {
      if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
      if (activeCallRef.current && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'call:leave', callId: activeCallRef.current }));
      }
      socket.close();
      if (wsRef.current === socket) wsRef.current = null;
      signaledCallRef.current = null;
    };
  }, [currentUserId, loadMessages]);

  useEffect(() => {
    const socket = wsRef.current;
    if (activeRoomId && socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'subscribe', conversationId: activeRoomId }));
    }
  }, [activeRoomId]);

  useEffect(() => {
    const socket = wsRef.current;
    if (activeCallId && socket?.readyState === WebSocket.OPEN && signaledCallRef.current !== activeCallId) {
      socket.send(JSON.stringify({ type: 'call:join', callId: activeCallId }));
      signaledCallRef.current = activeCallId;
    }
  }, [activeCallId]);

  const activeRoom = conversations.find((conversation) => conversation.id === activeRoomId) ?? null;
  activeRoomRef.current = activeRoomId;
  activeCallRef.current = activeCallId;
  localStreamRef.current = localStream;
  historyQueryRef.current = historyQuery;
  const visibleConversations = useMemo(() => {
    const search = query.trim().toLowerCase();
    return conversations
      .filter((conversation) => {
        const archived = Boolean(conversation.membership?.archivedAt);
        if (section === 'archived' ? !archived : archived) return false;
        if (section === 'private' && conversation.kind !== 'DIRECT') return false;
        if (section === 'groups' && !['GROUP', 'ANNOUNCEMENT'].includes(conversation.kind)) return false;
        if (section === 'forum' && conversation.kind !== 'FORUM') return false;
        if (section === 'my-discussions' && (conversation.kind !== 'FORUM' || conversation.createdByUserId !== currentUserId)) return false;
        if (section === 'course-discussions' && (conversation.kind !== 'FORUM' || !conversation.courseCode)) return false;
        if (section === 'saved-discussions' && (conversation.kind !== 'FORUM' || !conversation.membership?.starredAt)) return false;
        if (section === 'trending' && conversation.kind !== 'FORUM') return false;
        if (section === 'files' && conversation.kind === 'DIRECT') return false;
        if (search && !`${conversation.title} ${conversation.description} ${conversation.courseCode ?? ''}`.toLowerCase().includes(search)) return false;
        return true;
      })
      .sort((a, b) => section === 'trending'
        ? b.members.length - a.members.length || (b.latestMessage?.createdAt ?? '').localeCompare(a.latestMessage?.createdAt ?? '')
        : Number(Boolean(b.membership?.pinnedAt)) - Number(Boolean(a.membership?.pinnedAt)));
  }, [conversations, currentUserId, query, section]);

  const selectedContact = (room: Conversation) =>
    room.kind === 'DIRECT'
      ? room.members.find((member) => member.id !== currentUserId)?.fullName ?? room.title
      : room.title;

  const setErrorText = (message: string) => {
    setError(message);
    setNotice('');
  };

  const sendCallSignal = (targetUserId: number, signalType: 'offer' | 'answer' | 'ice', signal: unknown) => {
    const socket = wsRef.current;
    if (!activeCallRef.current || socket?.readyState !== WebSocket.OPEN) {
      setErrorText('The call signaling connection is not ready.');
      return;
    }
    socket.send(JSON.stringify({
      type: 'call:signal',
      callId: activeCallRef.current,
      targetUserId,
      signalType,
      signal,
    }));
  };

  const createPeerConnection = useCallback((userId: number, userName: string) => {
    const existing = peerConnectionsRef.current.get(userId);
    if (existing) return existing;
    const peer = new RTCPeerConnection({ iceServers: [] });
    const stream = localStreamRef.current;
    stream?.getTracks().forEach((track) => peer.addTrack(track, stream));
    peer.onicecandidate = (event) => {
      if (event.candidate) sendCallSignal(userId, 'ice', event.candidate.toJSON());
    };
    peer.ontrack = (event) => {
      const remoteStream = event.streams[0];
      if (!remoteStream) return;
      setRemoteParticipants((participants) => [
        ...participants.filter((participant) => participant.userId !== userId),
        { userId, userName, stream: remoteStream },
      ]);
    };
    peer.onconnectionstatechange = () => {
      if (peer.connectionState === 'failed' || peer.connectionState === 'closed') {
        peer.close();
        peerConnectionsRef.current.delete(userId);
        setRemoteParticipants((participants) =>
          participants.filter((participant) => participant.userId !== userId)
        );
      }
    };
    peerConnectionsRef.current.set(userId, peer);
    return peer;
  }, []);

  const offerPeer = useCallback(async (userId: number, userName: string) => {
    const peer = createPeerConnection(userId, userName);
    const offer = await peer.createOffer();
    await peer.setLocalDescription(offer);
    sendCallSignal(userId, 'offer', peer.localDescription);
  }, [createPeerConnection]);
  createPeerConnectionRef.current = createPeerConnection;
  offerPeerRef.current = offerPeer;

  const acquireCallMedia = async (callType: string) => {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Audio/video calls require a supported browser and a secure connection (HTTPS or localhost).');
    }
    return navigator.mediaDevices.getUserMedia({
      audio: true,
      video: callType !== 'AUDIO',
    });
  };

  const createConversation = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      setError('');
      const person = selectedUsers[0];
      const title = createKind === 'DIRECT' ? person?.fullName : newTitle.trim();
      if (!title) throw new Error(createKind === 'DIRECT' ? 'Choose a person to message.' : 'Enter a title.');
      const created = await api<Conversation>('/api/college-connect/conversations', {
        method: 'POST',
        body: JSON.stringify({
          kind: createKind,
          title,
          description: newDescription,
          visibility: createKind === 'FORUM' ? 'PUBLIC' : newVisibility,
          memberIds: selectedUsers.map((person) => person.id),
          metadata: { groupType: newGroupType },
          courseCode: newCourseCode.trim() || undefined,
        }),
      });
      await loadBootstrap();
      setActiveRoomId(created.id);
      setSection(createKind === 'FORUM' ? 'forum' : createKind === 'DIRECT' ? 'private' : 'groups');
      setShowCreate(false);
      setSelectedUsers([]);
      setNewTitle('');
      setNewDescription('');
      setNewCourseCode('');
      setNewVisibility('PRIVATE');
      setNotice(createKind === 'FORUM' ? 'Discussion topic created.' : 'Conversation created. Invitees can accept their invitation.');
    } catch (createError) {
      setErrorText(createError instanceof Error ? createError.message : 'Unable to create conversation.');
    }
  };

  const sendMessage = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (!activeRoomId || sending || (!draft.trim() && shareFiles.length === 0)) return;
    setSending(true);
    setError('');
    try {
      if (editMessage) {
        await api(`/api/college-connect/messages/${editMessage.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ body: draft.trim() }),
        });
        setEditMessage(null);
      } else {
        const uploaded = await Promise.all(
          shareFiles.map(async (file) => {
            const contentBase64 = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => {
                if (typeof reader.result === 'string') resolve(reader.result);
                else reject(new Error(`Unable to read ${file.name}.`));
              };
              reader.onerror = () => reject(new Error(`Unable to read ${file.name}.`));
              reader.readAsDataURL(file);
            });
            return api<Attachment>(`/api/college-connect/conversations/${activeRoomId}/attachments`, {
              method: 'POST',
              body: JSON.stringify({ fileName: file.name, mimeType: file.type, contentBase64 }),
            });
          })
        );
        await api(`/api/college-connect/conversations/${activeRoomId}/messages`, {
          method: 'POST',
          body: JSON.stringify({
            body: draft.trim(),
            replyToId: replyTo?.id,
            forwardedFromId: forwardMessage?.id,
            messageType: announcementMode ? 'ANNOUNCEMENT' : 'TEXT',
            attachmentIds: uploaded.map((file) => file.id),
          }),
        });
        setReplyTo(null);
        setForwardMessage(null);
        setAnnouncementMode(false);
      }
      setDraft('');
      setShareFiles([]);
      await Promise.all([loadMessages(activeRoomId, historyQuery), loadBootstrap()]);
    } catch (sendError) {
      setErrorText(sendError instanceof Error ? sendError.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  };

  const startConversation = (person: ConnectUser) => {
    setCreateKind('DIRECT');
    setSelectedUsers([person]);
    setShowCreate(true);
  };

  const createCall = async (callType: 'AUDIO' | 'VIDEO' | 'MEETING', room = activeRoom) => {
    if (!room) return;
    let media: MediaStream | null = null;
    try {
      media = await acquireCallMedia(callType);
      const call = await api<{ id: string; joinUrl: string }>(
        `/api/college-connect/conversations/${room.id}/calls`,
        { method: 'POST', body: JSON.stringify({ callType }) }
      );
      setLocalStream(media);
      setActiveCallType(callType);
      setActiveCallId(call.id);
      setNotice(`${callType.toLowerCase()} call started. Share the meeting link with participants.`);
      await loadAuxiliary();
      window.history.replaceState({}, '', call.joinUrl);
    } catch (callError) {
      media?.getTracks().forEach((track) => track.stop());
      setErrorText(callError instanceof Error ? callError.message : 'Unable to start a call.');
    }
  };

  const joinCall = async (callId: string) => {
    let media: MediaStream | null = null;
    try {
      const callType = calls.find((item) => item.call.id === callId)?.call.callType ?? 'VIDEO';
      media = await acquireCallMedia(callType);
      await api(`/api/college-connect/calls/${callId}/join`, { method: 'POST', body: '{}' });
      setLocalStream(media);
      setActiveCallType(callType);
      setActiveCallId(callId);
      await loadAuxiliary();
    } catch (callError) {
      media?.getTracks().forEach((track) => track.stop());
      setErrorText(callError instanceof Error ? callError.message : 'Unable to join call.');
    }
  };

  const leaveCall = async () => {
    if (!activeCallId) return;
    try {
      await api(`/api/college-connect/calls/${activeCallId}/leave`, { method: 'POST', body: '{}' });
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'call:leave', callId: activeCallId }));
      }
      peerConnectionsRef.current.forEach((peer) => peer.close());
      peerConnectionsRef.current.clear();
      pendingIceRef.current.clear();
      localStreamRef.current?.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
      setLocalStream(null);
      setRemoteParticipants([]);
      setActiveCallId(null);
      setMicrophoneEnabled(true);
      setCameraEnabled(true);
      await loadAuxiliary();
      window.history.replaceState({}, '', window.location.pathname);
      setNotice('You left the meeting.');
    } catch (callError) {
      setErrorText(callError instanceof Error ? callError.message : 'Unable to leave call.');
    }
  };

  const togglePreference = async (
    room: Conversation,
    key: 'pinned' | 'starred' | 'archived' | 'muted',
    value: boolean
  ) => {
    try {
      await api(`/api/college-connect/conversations/${room.id}/preferences`, {
        method: 'PATCH',
        body: JSON.stringify({ [key]: value }),
      });
      if (key === 'archived') setSection(value ? 'archived' : 'chats');
      await loadBootstrap();
    } catch (preferenceError) {
      setErrorText(preferenceError instanceof Error ? preferenceError.message : 'Unable to update conversation.');
    }
  };

  const requestMembership = async (room: Conversation) => {
    try {
      await api(`/api/college-connect/conversations/${room.id}/join-requests`, {
        method: 'POST',
        body: '{}',
      });
      setNotice('Membership request sent to the group administrators.');
    } catch (joinError) {
      setErrorText(joinError instanceof Error ? joinError.message : 'Unable to request access.');
    }
  };

  const acceptInvitation = async (invitation: Invitation) => {
    try {
      await api(`/api/college-connect/invitations/${invitation.request.id}/accept`, {
        method: 'POST',
        body: '{}',
      });
      await Promise.all([loadBootstrap(), loadAuxiliary()]);
      setNotice(`Joined ${invitation.conversation.title}.`);
    } catch (invitationError) {
      setErrorText(invitationError instanceof Error ? invitationError.message : 'Unable to accept invitation.');
    }
  };

  const decideMembershipRequest = async (request: MembershipRequest, decision: 'APPROVE' | 'REJECT') => {
    try {
      await api(`/api/college-connect/membership-requests/${request.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ decision }),
      });
      setMembershipRequests((items) => items.filter((item) => item.id !== request.id));
      await loadBootstrap();
      setNotice(decision === 'APPROVE' ? `${request.fullName} joined the group.` : 'Membership request declined.');
    } catch (requestError) {
      setErrorText(requestError instanceof Error ? requestError.message : 'Unable to update membership request.');
    }
  };

  const inviteSelectedUsers = async () => {
    if (!activeRoom || !selectedUsers.length) return;
    try {
      await api(`/api/college-connect/conversations/${activeRoom.id}/invitations`, {
        method: 'POST',
        body: JSON.stringify({ userIds: selectedUsers.map((person) => person.id) }),
      });
      setSelectedUsers([]);
      setUserQuery('');
      setShowInvite(false);
      await loadBootstrap();
      setNotice('Invitation sent.');
    } catch (inviteError) {
      setErrorText(inviteError instanceof Error ? inviteError.message : 'Unable to invite members.');
    }
  };

  const updateMemberRole = async (member: ConnectUser) => {
    if (!activeRoom) return;
    const role = member.membershipRole === 'ADMIN' ? 'MEMBER' : 'ADMIN';
    try {
      await api(`/api/college-connect/conversations/${activeRoom.id}/members/${member.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      await loadBootstrap();
    } catch (memberError) {
      setErrorText(memberError instanceof Error ? memberError.message : 'Unable to update member role.');
    }
  };

  const removeMember = async (member: ConnectUser) => {
    if (!activeRoom || !window.confirm(`Remove ${member.fullName} from this conversation?`)) return;
    try {
      await api(`/api/college-connect/conversations/${activeRoom.id}/members/${member.id}`, { method: 'DELETE' });
      await loadBootstrap();
    } catch (memberError) {
      setErrorText(memberError instanceof Error ? memberError.message : 'Unable to remove member.');
    }
  };

  const leaveConversation = async () => {
    if (!activeRoom || !window.confirm(`Leave ${activeRoom.title}?`)) return;
    try {
      await api(`/api/college-connect/conversations/${activeRoom.id}/members/${currentUserId}`, { method: 'DELETE' });
      setActiveRoomId(null);
      setSection('chats');
      await loadBootstrap();
      setNotice(`You left ${activeRoom.title}.`);
    } catch (leaveError) {
      setErrorText(leaveError instanceof Error ? leaveError.message : 'Unable to leave conversation.');
    }
  };

  const deleteMessage = async (message: ConnectMessage) => {
    try {
      await api(`/api/college-connect/messages/${message.id}`, { method: 'DELETE' });
      if (activeRoomId) await loadMessages(activeRoomId, historyQuery);
    } catch (deleteError) {
      setErrorText(deleteError instanceof Error ? deleteError.message : 'Unable to delete message.');
    }
  };

  const toggleMessagePin = async (message: ConnectMessage) => {
    try {
      await api(`/api/college-connect/messages/${message.id}/pin`, {
        method: 'PATCH',
        body: JSON.stringify({ pinned: !message.pinnedAt }),
      });
      if (activeRoomId) await loadMessages(activeRoomId, historyQuery);
    } catch (pinError) {
      setErrorText(pinError instanceof Error ? pinError.message : 'Unable to pin message.');
    }
  };

  const toggleAcceptedAnswer = async (message: ConnectMessage) => {
    if (!activeRoom) return;
    try {
      await api(`/api/college-connect/conversations/${activeRoom.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          acceptedAnswerMessageId: activeRoom.acceptedAnswerMessageId === message.id ? null : message.id,
        }),
      });
      await Promise.all([loadBootstrap(), loadMessages(activeRoom.id, historyQuery)]);
    } catch (answerError) {
      setErrorText(answerError instanceof Error ? answerError.message : 'Unable to update the accepted answer.');
    }
  };

  const reactToMessage = async (message: ConnectMessage, emoji: string) => {
    try {
      await api(`/api/college-connect/messages/${message.id}/reactions`, {
        method: 'POST',
        body: JSON.stringify({ emoji }),
      });
      if (activeRoomId) await loadMessages(activeRoomId, historyQuery);
    } catch (reactionError) {
      setErrorText(reactionError instanceof Error ? reactionError.message : 'Unable to react.');
    }
  };

  const downloadAttachment = async (attachment: Attachment) => {
    try {
      const response = await fetch(
        `/api/college-connect/attachments/${encodeURIComponent(attachment.id)}/download`,
        { credentials: 'include' }
      );
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.error || 'Download failed.');
      }
      const blob = await response.blob();
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = attachment.fileName;
      link.click();
      URL.revokeObjectURL(link.href);
    } catch (downloadError) {
      setErrorText(downloadError instanceof Error ? downloadError.message : 'Unable to download attachment.');
    }
  };

  const togglePresence = async () => {
    const next = profilePresence === 'ONLINE' ? 'BUSY' : 'ONLINE';
    try {
      await api('/api/college-connect/profile', {
        method: 'PATCH',
        body: JSON.stringify({ presence: next }),
      });
      setProfilePresence(next);
    } catch (profileError) {
      setErrorText(profileError instanceof Error ? profileError.message : 'Unable to update presence.');
    }
  };

  const markNotificationRead = async (notification: Notice) => {
    if (notification.readAt) return;
    try {
      await api(`/api/notifications/${notification.id}/read`, { method: 'POST', body: '{}' });
      setNotifications((items) => items.map((item) =>
        item.id === notification.id ? { ...item, readAt: new Date().toISOString() } : item
      ));
    } catch (notificationError) {
      setErrorText(notificationError instanceof Error ? notificationError.message : 'Unable to mark notification read.');
    }
  };

  const label = displayName?.trim() || 'College Connect';

  return (
    <div className="min-h-[calc(100vh-7rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800 sm:px-5">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#102D50] text-[#F2B84B]">
            <MessageCircle size={20} />
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-900 dark:text-white">College Connect</h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Academic conversations · {label}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={togglePresence} className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200">
            <span className={`h-2 w-2 rounded-full ${profilePresence === 'ONLINE' ? 'bg-emerald-500' : 'bg-amber-500'}`} />
            {profilePresence === 'ONLINE' ? 'Online' : 'Busy'}
          </button>
          <button type="button" onClick={() => { setCreateKind('GROUP'); setShowCreate(true); }} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#1769AA] px-3.5 text-xs font-bold text-white hover:bg-[#12588f]">
            <Plus size={15} /> New conversation
          </button>
        </div>
      </header>

      {notice && <div role="status" className="border-b border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">{notice}</div>}
      {error && <div role="alert" className="border-b border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">{error}</div>}

      <div className="grid min-h-[calc(100vh-12rem)] lg:grid-cols-[220px_minmax(260px,340px)_minmax(0,1fr)]">
        <nav aria-label="College Connect sections" className="flex gap-1 overflow-x-auto border-b border-slate-200 p-2 dark:border-slate-800 lg:block lg:border-b-0 lg:border-r lg:p-3">
          <p className="hidden px-3 pb-2 pt-1 text-[10px] font-bold uppercase tracking-widest text-slate-400 lg:block">Workspace</p>
          {sectionLabels.map(({ id, label: itemLabel, icon: Icon }) => {
            const unread = id === 'chats' || id === 'private' || id === 'groups'
              ? conversations.filter((item) => item.isMember && (id === 'chats' || (id === 'private' ? item.kind === 'DIRECT' : item.kind === 'GROUP'))).reduce((sum, item) => sum + item.unreadCount, 0)
              : id === 'notifications' ? notifications.filter((item) => !item.readAt).length : 0;
            return (
              <button key={id} type="button" onClick={() => { setSection(id); setActiveRoomId(null); }} className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition-colors lg:mb-1 lg:w-full ${section === id ? 'bg-blue-50 text-[#1769AA] dark:bg-blue-950/40 dark:text-blue-300' : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-900'}`}>
                <Icon size={16} />
                <span className="whitespace-nowrap lg:flex-1">{itemLabel}</span>
                {unread > 0 && <span className="rounded-full bg-[#1769AA] px-1.5 py-0.5 text-[10px] text-white">{unread}</span>}
              </button>
            );
          })}
          <div className="hidden border-t border-slate-200 pt-3 dark:border-slate-800 lg:block">
            <button type="button" onClick={() => setSection('notifications')} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-900"><Settings size={16} /> Preferences</button>
          </div>
        </nav>

        <section className={`${activeRoom ? 'hidden lg:flex' : 'flex'} min-h-[420px] flex-col border-b border-slate-200 dark:border-slate-800 lg:border-b-0 lg:border-r`}>
          <div className="space-y-3 border-b border-slate-100 p-3 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">{sectionLabels.find((item) => item.id === section)?.label}</h2>
              {!['archived', 'files', 'calls', 'notifications'].includes(section) && <button type="button" onClick={() => { const forumSection = ['forum', 'my-discussions', 'course-discussions', 'saved-discussions', 'trending'].includes(section); setCreateKind(forumSection ? 'FORUM' : 'GROUP'); setNewGroupType(forumSection ? 'ACADEMIC' : 'CLASS'); setShowCreate(true); }} aria-label="Create new" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"><Plus size={16} /></button>}
            </div>
            <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-900">
              <Search size={14} className="text-slate-400" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search conversations..." aria-label="Search conversations" className="min-w-0 flex-1 bg-transparent text-xs outline-none dark:text-white" />
            </label>
            {section === 'forum' && <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">Browse academic questions and public course discussions. Join a topic to participate.</p>}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {loading ? <p className="p-5 text-xs text-slate-500">Loading College Connect...</p> : null}
            {section === 'calls' ? (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {calls.length ? calls.map(({ call, conversation }) => (
                  <div key={call.id} className="flex items-center gap-3 p-4">
                    <span className="grid h-10 w-10 place-items-center rounded-full bg-blue-50 text-[#1769AA] dark:bg-blue-950/50 dark:text-blue-300"><Video size={17} /></span>
                    <div className="min-w-0 flex-1"><p className="truncate text-xs font-bold text-slate-900 dark:text-white">{conversation.title}</p><p className="text-[10px] text-slate-500">{call.callType} · {formatTime(call.startedAt)} · {call.status}</p></div>
                    {call.status !== 'ENDED' && <button type="button" onClick={() => void joinCall(call.id)} className="rounded-lg bg-blue-50 px-2.5 py-1.5 text-[10px] font-bold text-blue-700 dark:bg-blue-950/50 dark:text-blue-200">Join</button>}
                  </div>
                )) : <p className="p-5 text-xs text-slate-500">Your call history will appear here.</p>}
              </div>
            ) : section === 'notifications' ? (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {notifications.map((item) => <button key={item.id} type="button" onClick={() => void markNotificationRead(item)} className="block w-full p-4 text-left hover:bg-slate-50 dark:hover:bg-slate-900"><span className="flex items-center justify-between gap-2"><strong className="text-xs text-slate-900 dark:text-white">{item.title}</strong>{!item.readAt && <span className="h-2 w-2 rounded-full bg-blue-600" />}</span><span className="mt-1 block text-[11px] text-slate-600 dark:text-slate-300">{item.message}</span><span className="mt-1 block text-[10px] text-slate-400">{new Date(item.createdAt).toLocaleString()}</span></button>)}
                {!notifications.length && <p className="p-5 text-xs text-slate-500">No recent notifications.</p>}
              </div>
            ) : section === 'files' ? (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {sharedFiles.map(({ attachment, conversation }) => {
                  const Icon = fileIcon(attachment.mimeType);
                  return <button key={attachment.id} type="button" onClick={() => void downloadAttachment(attachment)} className="flex w-full items-center gap-3 p-4 text-left hover:bg-slate-50 dark:hover:bg-slate-900"><Icon size={18} className="text-blue-600" /><span className="min-w-0 flex-1"><strong className="block truncate text-xs text-slate-900 dark:text-white">{attachment.fileName}</strong><span className="text-[10px] text-slate-500">{conversation.title} · {attachment.createdAt.slice(0, 10)}</span></span><ArrowDownToLine size={15} className="text-slate-400" /></button>;
                })}
                {!sharedFiles.length && <p className="p-4 text-xs text-slate-500">No shared files in your conversations yet.</p>}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {section !== 'forum' && invitations.length > 0 && <div className="border-b border-amber-100 bg-amber-50/70 p-3 dark:border-amber-950 dark:bg-amber-950/20"><p className="mb-2 text-[10px] font-bold text-amber-900 dark:text-amber-200">Group invitations ({invitations.length})</p>{invitations.slice(0, 3).map((invitation) => <div key={invitation.request.id} className="mb-2 flex items-center gap-2 last:mb-0"><span className="min-w-0 flex-1 truncate text-[10px] text-amber-900 dark:text-amber-100">{invitation.conversation.title}</span><button type="button" onClick={() => void acceptInvitation(invitation)} className="rounded-md bg-amber-600 px-2 py-1 text-[9px] font-bold text-white">Accept</button></div>)}</div>}
                {visibleConversations.map((room) => {
                  const isActive = room.id === activeRoomId;
                  return (
                    <button key={room.id} type="button" onClick={() => setActiveRoomId(room.id)} className={`flex w-full items-start gap-3 p-3 text-left hover:bg-slate-50 dark:hover:bg-slate-900 ${isActive ? 'bg-blue-50/70 dark:bg-blue-950/20' : ''}`}>
                      <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-bold text-[#1769AA] dark:bg-slate-800 dark:text-blue-300">{room.kind === 'DIRECT' ? initials(selectedContact(room)) : room.kind === 'FORUM' ? <CircleHelp size={17} /> : <Group size={17} />}{room.kind === 'DIRECT' && room.members.some((item) => item.id !== currentUserId && item.presence === 'ONLINE') && <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500 dark:border-slate-950" />}</span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2"><strong className="truncate text-xs text-slate-900 dark:text-white">{selectedContact(room)}</strong>{room.latestMessage && <time className="shrink-0 text-[9px] text-slate-400">{formatTime(room.latestMessage.createdAt)}</time>}</span>
                        <span className="mt-1 block truncate text-[10px] text-slate-500 dark:text-slate-400">{room.latestMessage?.body || room.description || (room.kind === 'FORUM' ? 'Start an academic discussion' : 'No messages yet')}</span>
                        <span className="mt-1 flex items-center gap-1">{room.membership?.pinnedAt && <Pin size={11} className="text-blue-500" />}{room.membership?.starredAt && <Star size={11} className="fill-amber-400 text-amber-400" />}{room.unreadCount > 0 && <span className="ml-auto rounded-full bg-blue-600 px-1.5 text-[9px] font-bold text-white">{room.unreadCount}</span>}</span>
                      </span>
                    </button>
                  );
                })}
                {!visibleConversations.length && !loading && <div className="p-6 text-center"><MessageCircle size={22} className="mx-auto text-slate-300" /><p className="mt-2 text-xs text-slate-500">{section === 'forum' ? 'No topics found. Start a discussion.' : 'No conversations yet. Start one with a classmate or lecturer.'}</p></div>}
              </div>
            )}
          </div>
        </section>

        <section className={`${activeRoom ? 'flex' : 'hidden lg:flex'} relative min-w-0 flex-col ${activeRoom && showInfo ? 'lg:pr-64' : ''}`}>
          {activeRoom ? activeRoom.isMember ? (
            <>
              <header className="flex items-center gap-3 border-b border-slate-200 px-3 py-3 dark:border-slate-800 sm:px-5">
                <button type="button" aria-label="Back to conversations" onClick={() => setActiveRoomId(null)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden"><ChevronLeft size={18} /></button>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-sm font-bold text-slate-900 dark:text-white">{selectedContact(activeRoom)}</h2>
                  <p className="truncate text-[10px] text-slate-500">{activeRoom.members.length} participants{activeRoom.courseCode ? ` · ${activeRoom.courseCode}` : ''}{activeRoom.topicStatus === 'ANSWERED' ? ' · Answered' : ''}</p>
                </div>
                <button type="button" onClick={() => void createCall('AUDIO')} title="Start audio call" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"><Phone size={16} /></button>
                <button type="button" onClick={() => void createCall('VIDEO')} title="Start video call" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"><Video size={17} /></button>
                <button type="button" onClick={() => setShowInfo((value) => !value)} title="Conversation details" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"><Info size={17} /></button>
                <button type="button" onClick={() => void togglePreference(activeRoom, 'starred', !activeRoom.membership?.starredAt)} title="Star conversation" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"><Star size={16} className={activeRoom.membership?.starredAt ? 'fill-amber-400 text-amber-400' : ''} /></button>
              </header>

              {activeCallId && <div className="border-b border-blue-100 bg-blue-50 px-4 py-3 dark:border-blue-900 dark:bg-blue-950/40">
                <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-semibold text-blue-900 dark:text-blue-200">{activeCallType === 'AUDIO' ? 'Audio call' : 'Video meeting'} · {remoteParticipants.length + 1} participant(s)</p><div className="flex items-center gap-2"><button type="button" onClick={() => { localStream?.getAudioTracks().forEach((track) => { track.enabled = !track.enabled; setMicrophoneEnabled(track.enabled); }); }} className="rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 text-[10px] font-semibold text-blue-800 dark:border-blue-800 dark:bg-slate-900 dark:text-blue-200">{microphoneEnabled ? 'Mute mic' : 'Unmute mic'}</button>{activeCallType !== 'AUDIO' && <button type="button" onClick={() => { localStream?.getVideoTracks().forEach((track) => { track.enabled = !track.enabled; setCameraEnabled(track.enabled); }); }} className="rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 text-[10px] font-semibold text-blue-800 dark:border-blue-800 dark:bg-slate-900 dark:text-blue-200">{cameraEnabled ? 'Turn camera off' : 'Turn camera on'}</button>}<button type="button" onClick={() => void leaveCall()} className="rounded-lg bg-red-600 px-3 py-1.5 text-[10px] font-bold text-white">Leave call</button></div></div>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {activeCallType !== 'AUDIO' && <div className="relative aspect-video overflow-hidden rounded-xl bg-slate-900"><video ref={localVideoRef} autoPlay muted playsInline className="h-full w-full object-cover" /><span className="absolute bottom-1 left-2 text-[9px] text-white">You</span></div>}
                  {remoteParticipants.map((participant) => <div key={participant.userId} className="relative aspect-video overflow-hidden rounded-xl bg-slate-900"><video autoPlay playsInline ref={(element) => { if (element && element.srcObject !== participant.stream) element.srcObject = participant.stream; }} className={`h-full w-full object-cover ${activeCallType === 'AUDIO' ? 'hidden' : ''}`} /><audio autoPlay ref={(element) => { if (element && element.srcObject !== participant.stream) element.srcObject = participant.stream; }} /><span className="absolute bottom-1 left-2 text-[9px] text-white">{participant.userName}</span></div>)}
                  {remoteParticipants.length === 0 && <p className="self-center text-[10px] text-blue-700 dark:text-blue-300">Waiting for others to join…</p>}
                </div>
                <p className="mt-2 text-[9px] text-blue-700/80 dark:text-blue-300/80">Peer-to-peer media is used. Network restrictions may require an institution-provided STUN/TURN relay.</p>
              </div>}

              <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-2 dark:border-slate-800">
                <Search size={13} className="text-slate-400" /><input value={historyQuery} onChange={(event) => setHistoryQuery(event.target.value)} placeholder="Search conversation history..." aria-label="Search conversation history" className="min-w-0 flex-1 bg-transparent text-[11px] outline-none dark:text-slate-100" />
                <button type="button" title="Pin conversation" onClick={() => void togglePreference(activeRoom, 'pinned', !activeRoom.membership?.pinnedAt)} className="rounded p-1 text-slate-500 hover:text-blue-600"><Pin size={14} /></button>
                <button type="button" title="Mute conversation" onClick={() => void togglePreference(activeRoom, 'muted', !activeRoom.membership?.mutedUntil)} className="rounded p-1 text-slate-500 hover:text-blue-600"><Bell size={14} /></button>
                <button type="button" title={activeRoom.membership?.archivedAt ? 'Restore conversation' : 'Archive conversation'} onClick={() => void togglePreference(activeRoom, 'archived', !activeRoom.membership?.archivedAt)} className="rounded p-1 text-slate-500 hover:text-blue-600"><Archive size={14} /></button>
              </div>

              <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-[#F8FAFC] px-3 py-4 dark:bg-slate-950 sm:px-5">
                {messages.map((message, index) => {
                  const own = message.senderUserId === currentUserId;
                  const previous = messages[index - 1];
                  const beginsGroup = !previous || previous.senderUserId !== message.senderUserId;
                  return (
                    <div key={message.id} className={`group relative mb-2 flex ${own ? 'justify-end' : 'justify-start'}`}>
                      {!own && beginsGroup && <span className="mr-2 mt-4 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-slate-200 text-[9px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">{initials(message.sender.senderName)}</span>}
                      {!own && !beginsGroup && <span className="mr-2 w-7 shrink-0" />}
                      <article className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 shadow-sm sm:max-w-[75%] ${own ? 'rounded-br-md bg-[#1769AA] text-white' : 'rounded-bl-md border border-slate-200 bg-white text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100'}`}>
                        {!own && beginsGroup && <p className="mb-1 text-[10px] font-bold text-[#1769AA] dark:text-blue-300">{message.sender.senderName} · {message.sender.senderRole}</p>}
                        {message.replyToId && <p className="mb-1 border-l-2 border-current/40 pl-2 text-[10px] opacity-70">Reply to a previous message</p>}
                        {message.forwardedFromId && <p className="mb-1 inline-flex items-center gap-1 text-[10px] opacity-70"><Forward size={11} /> Forwarded</p>}
                        {message.messageType === 'ANNOUNCEMENT' && <p className="mb-1 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide"><Flag size={11} /> Announcement</p>}
                        {activeRoom.kind === 'FORUM' && activeRoom.acceptedAnswerMessageId === message.id && <p className="mb-1 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-emerald-500"><CheckCheck size={11} /> Best answer</p>}
                        {message.body && <p className="whitespace-pre-wrap break-words text-xs leading-relaxed">{message.body}</p>}
                        {message.attachments.map((attachment) => {
                          const Icon = fileIcon(attachment.mimeType);
                          return <button key={attachment.id} type="button" onClick={() => void downloadAttachment(attachment)} className="mt-2 flex max-w-full items-center gap-2 rounded-lg border border-current/20 px-2.5 py-2 text-left"><Icon size={15} /><span className="truncate text-[10px] underline">{attachment.fileName}</span><ArrowDownToLine size={13} /></button>;
                        })}
                        {message.reactions.length > 0 && <div className="mt-2 flex flex-wrap gap-1">{Array.from(new Set(message.reactions.map((reaction) => reaction.emoji))).map((emoji) => <button key={emoji} type="button" onClick={() => void reactToMessage(message, emoji)} className="rounded-full border border-current/20 px-2 py-0.5 text-[10px]">{emoji} {message.reactions.filter((reaction) => reaction.emoji === emoji).length}</button>)}</div>}
                        <footer className={`mt-1.5 flex items-center justify-end gap-1.5 text-[9px] ${own ? 'text-blue-100' : 'text-slate-400'}`}>
                          {message.editedAt && <span>edited</span>}
                          {message.pinnedAt && <Pin size={10} />}
                          <time>{formatTime(message.createdAt)}</time>
                          {own && (message.readByOthers ? <CheckCheck size={12} /> : <Check size={12} />)}
                        </footer>
                      </article>
                      <div className={`invisible absolute mt-2 flex -translate-y-full gap-0.5 rounded-lg border border-slate-200 bg-white p-1 shadow group-hover:visible dark:border-slate-700 dark:bg-slate-900 ${own ? 'mr-2' : 'ml-9'}`}>
                        <button type="button" title="Reply" onClick={() => { setReplyTo(message); setEditMessage(null); setForwardMessage(null); }} className="rounded p-1 text-slate-500 hover:bg-slate-100"><MessageCircle size={12} /></button>
                        <button type="button" title="React" onClick={() => void reactToMessage(message, '👍')} className="rounded p-1 text-slate-500 hover:bg-slate-100"><Smile size={12} /></button>
                        <button type="button" title="Forward" onClick={() => { setForwardMessage(message); setReplyTo(null); setDraft(message.body); }} className="rounded p-1 text-slate-500 hover:bg-slate-100"><Forward size={12} /></button>
                        {(activeRoom.membership?.role === 'OWNER' || activeRoom.membership?.role === 'ADMIN') && <button type="button" title={message.pinnedAt ? 'Unpin message' : 'Pin message'} onClick={() => void toggleMessagePin(message)} className="rounded p-1 text-slate-500 hover:bg-slate-100"><Pin size={12} /></button>}
                        {activeRoom.kind === 'FORUM' && ['OWNER', 'ADMIN'].includes(activeRoom.membership?.role ?? '') && <button type="button" title={activeRoom.acceptedAnswerMessageId === message.id ? 'Unmark best answer' : 'Mark best answer'} onClick={() => void toggleAcceptedAnswer(message)} className={`rounded p-1 hover:bg-slate-100 ${activeRoom.acceptedAnswerMessageId === message.id ? 'text-emerald-600' : 'text-slate-500'}`}><CheckCheck size={12} /></button>}
                        {own && <button type="button" title="Edit" onClick={() => { setEditMessage(message); setForwardMessage(null); setReplyTo(null); setDraft(message.body); }} className="rounded p-1 text-slate-500 hover:bg-slate-100"><MoreHorizontal size={12} /></button>}
                        {(own || activeRoom.membership?.role === 'OWNER' || activeRoom.membership?.role === 'ADMIN') && <button type="button" title="Delete message" onClick={() => { if (window.confirm('Delete this message for everyone in the conversation?')) void deleteMessage(message); }} className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-600"><X size={12} /></button>}
                      </div>
                    </div>
                  );
                })}
                {!messages.length && <div className="m-auto max-w-xs text-center"><span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-white text-blue-600 shadow-sm dark:bg-slate-900"><MessageCircle size={22} /></span><h3 className="mt-3 text-sm font-bold text-slate-800 dark:text-white">{activeRoom.kind === 'FORUM' ? 'Start the discussion' : 'Say hello'}</h3><p className="mt-1 text-xs text-slate-500">Messages and files shared here are visible to conversation members.</p></div>}
                <div ref={messageEndRef} />
              </div>

              <form onSubmit={sendMessage} className="border-t border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950 sm:p-4">
                {replyTo && <div className="mb-2 flex items-center justify-between rounded-lg bg-blue-50 px-3 py-2 text-[10px] text-blue-800 dark:bg-blue-950/40 dark:text-blue-200"><span>Replying to {replyTo.sender.senderName}: {replyTo.body.slice(0, 90)}</span><button type="button" onClick={() => setReplyTo(null)} aria-label="Cancel reply"><X size={14} /></button></div>}
                {forwardMessage && <div className="mb-2 flex items-center justify-between rounded-lg bg-slate-100 px-3 py-2 text-[10px] text-slate-700 dark:bg-slate-800 dark:text-slate-200"><span>Forwarding a message</span><button type="button" onClick={() => { setForwardMessage(null); setDraft(''); }} aria-label="Cancel forward"><X size={14} /></button></div>}
                {editMessage && <div className="mb-2 flex items-center justify-between text-[10px] text-amber-700 dark:text-amber-300"><span>Editing message</span><button type="button" onClick={() => { setEditMessage(null); setDraft(''); }}><X size={14} /></button></div>}
                {(activeRoom.membership?.role === 'OWNER' || activeRoom.membership?.role === 'ADMIN') && <label className="mb-2 inline-flex items-center gap-2 text-[10px] font-semibold text-slate-600 dark:text-slate-300"><input type="checkbox" checked={announcementMode} onChange={(event) => setAnnouncementMode(event.target.checked)} /> Post this message as a group announcement</label>}
                {shareFiles.length > 0 && <div className="mb-2 flex flex-wrap gap-2">{shareFiles.map((file) => <span key={`${file.name}-${file.size}`} className="flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] dark:bg-slate-800">{file.name}<button type="button" onClick={() => setShareFiles((items) => items.filter((item) => item !== file))} aria-label={`Remove ${file.name}`}><X size={11} /></button></span>)}</div>}
                <div className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-900">
                  <input ref={uploadRef} type="file" multiple accept=".jpg,.jpeg,.png,.webp,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.csv,.mp4,.mp3,.wav,.zip,.txt" className="hidden" onChange={(event) => { const files = Array.from(event.target.files ?? []); if (files.some((file) => file.size > 20 * 1024 * 1024)) setErrorText('Each attachment must be 20 MB or smaller.'); else setShareFiles((current) => [...current, ...files].slice(0, 10)); event.target.value = ''; }} />
                  <button type="button" title="Attach file" onClick={() => uploadRef.current?.click()} className="rounded-xl p-2 text-slate-500 hover:bg-white dark:hover:bg-slate-800"><Paperclip size={17} /></button>
                  <button type="button" title="Add emoji" onClick={() => setDraft((value) => `${value} 😊`)} className="rounded-xl p-2 text-slate-500 hover:bg-white dark:hover:bg-slate-800"><Smile size={17} /></button>
                  <textarea rows={1} value={draft} onChange={(event) => { setDraft(event.target.value); const socket = wsRef.current; if (activeRoomId && socket?.readyState === WebSocket.OPEN && Date.now() - lastTypingAtRef.current > 900) { socket.send(JSON.stringify({ type: 'typing', conversationId: activeRoomId })); lastTypingAtRef.current = Date.now(); } }} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void sendMessage(); } }} placeholder="Write a message..." aria-label="Write a message" className="max-h-28 min-h-10 flex-1 resize-y bg-transparent px-2 py-2 text-xs outline-none dark:text-white" />
                  <button type="submit" disabled={sending || (!draft.trim() && !shareFiles.length)} aria-label="Send message" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#1769AA] text-white disabled:opacity-40"><Send size={16} /></button>
                </div>
                <p className="mt-1.5 text-right text-[9px] text-slate-400">Enter to send · Shift + Enter for a new line · files up to 20 MB</p>
                {typingUser && <p className="mt-1 text-[10px] text-slate-500">{typingUser} is typing…</p>}
              </form>

              {showInfo && <aside className="fixed inset-y-0 right-0 z-30 w-72 overflow-y-auto border-l border-slate-200 bg-white p-4 shadow-xl dark:border-slate-800 dark:bg-slate-950 lg:absolute lg:inset-y-0 lg:right-0 lg:z-10 lg:block lg:w-64 lg:shadow-lg">
                <div className="mb-4 flex items-center justify-between"><h3 className="text-xs font-bold text-slate-900 dark:text-white">Conversation details</h3><button type="button" onClick={() => setShowInfo(false)} aria-label="Close details" className="rounded p-1 text-slate-500 hover:bg-slate-100 lg:hidden"><X size={15} /></button></div>
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900"><p className="text-xs font-bold text-slate-800 dark:text-white">{selectedContact(activeRoom)}</p><p className="mt-1 text-[10px] leading-relaxed text-slate-500">{activeRoom.description || 'College Connect academic conversation'}</p>{activeRoom.courseCode && <p className="mt-2 inline-flex items-center gap-1 text-[10px] text-blue-700 dark:text-blue-300"><Hash size={11} />{activeRoom.courseCode}</p>}</div>
                {['OWNER', 'ADMIN'].includes(activeRoom.membership?.role ?? '') && (
                  <div className="mt-4">
                    <div className="mb-2 flex items-center justify-between">
                      <h4 className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Membership requests ({membershipRequests.length})</h4>
                    </div>
                    {membershipRequests.map((request) => <div key={request.id} className="mb-2 rounded-lg border border-slate-200 p-2 dark:border-slate-700">
                      <p className="truncate text-[10px] font-semibold text-slate-800 dark:text-slate-100">{request.fullName}</p>
                      <p className="text-[9px] text-slate-500">{request.role.replaceAll('_', ' ')}</p>
                      <div className="mt-2 flex gap-2">
                        <button type="button" onClick={() => void decideMembershipRequest(request, 'APPROVE')} className="rounded-md bg-emerald-600 px-2 py-1 text-[9px] font-bold text-white">Approve</button>
                        <button type="button" onClick={() => void decideMembershipRequest(request, 'REJECT')} className="rounded-md bg-slate-100 px-2 py-1 text-[9px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">Decline</button>
                      </div>
                    </div>)}
                    <button type="button" onClick={() => { setShowInvite((open) => !open); setSelectedUsers([]); setUserQuery(''); }} className="mt-2 inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[10px] font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"><UserPlus size={12} /> Invite members</button>
                    {showInvite && <div className="mt-2 rounded-lg border border-slate-200 p-2 dark:border-slate-700">
                      <input value={userQuery} onChange={(event) => setUserQuery(event.target.value)} placeholder="Search people to invite..." aria-label="Search people to invite" className="w-full bg-transparent py-1.5 text-[10px] outline-none dark:text-white" />
                      <div className="max-h-28 overflow-y-auto">{contacts.filter((person) => !selectedUsers.some((selected) => selected.id === person.id)).map((person) => <button key={person.id} type="button" onClick={() => setSelectedUsers((items) => [...items, person])} className="block w-full truncate py-1 text-left text-[10px] text-slate-700 hover:text-blue-700 dark:text-slate-200">{person.fullName}</button>)}</div>
                      {selectedUsers.length > 0 && <p className="mt-1 text-[9px] text-slate-500">Selected: {selectedUsers.map((person) => person.fullName).join(', ')}</p>}
                      <button type="button" disabled={!selectedUsers.length} onClick={() => void inviteSelectedUsers()} className="mt-2 w-full rounded-md bg-blue-600 px-2 py-1.5 text-[9px] font-bold text-white disabled:opacity-40">Send invitations</button>
                    </div>}
                  </div>
                )}
                <h4 className="mb-2 mt-5 text-[10px] font-bold uppercase tracking-wide text-slate-500">Participants ({activeRoom.members.length})</h4>
                <div className="space-y-2">{activeRoom.members.map((member) => <div key={member.id} className="flex items-center gap-2"><span className="grid h-7 w-7 place-items-center rounded-full bg-slate-100 text-[9px] font-bold dark:bg-slate-800">{initials(member.fullName)}</span><span className="min-w-0 flex-1"><span className="block truncate text-[10px] font-semibold text-slate-800 dark:text-slate-100">{member.fullName}</span><span className="block truncate text-[9px] text-slate-500">{member.role.replaceAll('_', ' ')}{member.presence === 'ONLINE' ? ' · online' : ''}{member.membershipRole === 'OWNER' ? ' · owner' : member.membershipRole === 'ADMIN' ? ' · admin' : ''}</span></span>{['OWNER', 'ADMIN'].includes(activeRoom.membership?.role ?? '') && member.id !== currentUserId && member.membershipRole !== 'OWNER' && <div className="flex shrink-0 gap-1"><button type="button" title={member.membershipRole === 'ADMIN' ? 'Make member' : 'Make admin'} onClick={() => void updateMemberRole(member)} className="rounded p-1 text-[9px] text-blue-600 hover:bg-blue-50">{member.membershipRole === 'ADMIN' ? 'Member' : 'Admin'}</button><button type="button" title="Remove member" onClick={() => void removeMember(member)} className="rounded p-1 text-[9px] text-red-600 hover:bg-red-50">Remove</button></div>}</div>)}</div>
                {activeRoom.membership?.role !== 'OWNER' && <button type="button" onClick={() => void leaveConversation()} className="mt-4 rounded-lg border border-red-200 px-3 py-2 text-[10px] font-semibold text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300">Leave conversation</button>}
                <h4 className="mb-2 mt-5 text-[10px] font-bold uppercase tracking-wide text-slate-500">Shared media & files</h4>
                <div className="space-y-1">{messages.flatMap((message) => message.attachments).slice(-8).map((file) => { const Icon = fileIcon(file.mimeType); return <button key={file.id} type="button" onClick={() => void downloadAttachment(file)} className="flex w-full items-center gap-2 rounded-lg p-2 text-left hover:bg-slate-50 dark:hover:bg-slate-900"><Icon size={13} className="text-blue-600" /><span className="truncate text-[10px] text-slate-700 dark:text-slate-200">{file.fileName}</span></button>; })}</div>
              </aside>}
            </>
          ) : (
            <div className="m-auto max-w-md p-8 text-center">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300"><CircleHelp size={25} /></span>
              <h2 className="mt-4 text-base font-bold text-slate-900 dark:text-white">{activeRoom.title}</h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-500">{activeRoom.description || 'Join this academic discussion to ask questions, reply to classmates, and share useful resources.'}</p>
              <p className="mt-2 text-[10px] text-slate-400">{activeRoom.members.length} participants · {activeRoom.courseCode || 'College discussion'}</p>
              <button type="button" onClick={() => void requestMembership(activeRoom)} className="mt-5 rounded-xl bg-[#1769AA] px-4 py-2.5 text-xs font-bold text-white">Request to join</button>
            </div>
          ) : section === 'calls' ? (
            <div className="m-auto max-w-sm p-8 text-center"><Video size={32} className="mx-auto text-blue-600" /><h2 className="mt-3 text-base font-bold text-slate-900 dark:text-white">Calls & meetings</h2><p className="mt-2 text-xs leading-relaxed text-slate-500">Open a direct or group conversation to start an audio call, video call, or class meeting.</p></div>
          ) : section === 'notifications' ? (
            <div className="m-auto max-w-sm p-8 text-center"><Bell size={32} className="mx-auto text-blue-600" /><h2 className="mt-3 text-base font-bold text-slate-900 dark:text-white">Notification history</h2><p className="mt-2 text-xs leading-relaxed text-slate-500">Message, invitation, and academic alerts from your conversations appear in your notifications list.</p></div>
          ) : section === 'files' ? (
            <div className="m-auto max-w-sm p-8 text-center"><FileImage size={32} className="mx-auto text-blue-600" /><h2 className="mt-3 text-base font-bold text-slate-900 dark:text-white">Shared files</h2><p className="mt-2 text-xs leading-relaxed text-slate-500">Choose a conversation to view and download its shared documents, images, and media.</p></div>
          ) : (
            <div className="m-auto max-w-sm p-8 text-center"><MessageCircle size={32} className="mx-auto text-blue-600" /><h2 className="mt-3 text-base font-bold text-slate-900 dark:text-white">Your academic workspace</h2><p className="mt-2 text-xs leading-relaxed text-slate-500">Select a conversation to message classmates and lecturers, share materials, or join a discussion.</p><button type="button" onClick={() => { const forumSection = ['forum', 'my-discussions', 'course-discussions', 'saved-discussions', 'trending'].includes(section); setCreateKind(forumSection ? 'FORUM' : 'GROUP'); setNewGroupType(forumSection ? 'ACADEMIC' : 'CLASS'); setShowCreate(true); }} className="mt-4 rounded-xl bg-[#1769AA] px-4 py-2.5 text-xs font-bold text-white">Start a conversation</button></div>
          )}
        </section>
      </div>

      {showCreate && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowCreate(false); }}>
        <form onSubmit={createConversation} className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl bg-white p-5 shadow-xl dark:bg-slate-900">
          <div className="flex items-start justify-between gap-3"><div><h2 className="text-base font-bold text-slate-900 dark:text-white">{createKind === 'DIRECT' ? 'New private message' : createKind === 'FORUM' ? 'Start a discussion' : createKind === 'ANNOUNCEMENT' ? 'Create an announcement room' : 'Create a group'}</h2><p className="mt-1 text-[11px] text-slate-500">Connect students, lecturers, and academic teams.</p></div><button type="button" onClick={() => setShowCreate(false)} aria-label="Close" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"><X size={16} /></button></div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">Conversation type<select value={createKind} onChange={(event) => { const kind = event.target.value as typeof createKind; setCreateKind(kind); setNewGroupType(kind === 'FORUM' ? 'ACADEMIC' : 'CLASS'); setSelectedUsers([]); }} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"><option value="DIRECT">Private message</option><option value="GROUP">Group chat</option><option value="ANNOUNCEMENT">Announcement room</option><option value="FORUM">Public discussion topic</option></select></label>
          {createKind !== 'DIRECT' && <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">Title<input required value={newTitle} onChange={(event) => setNewTitle(event.target.value)} maxLength={120} placeholder={createKind === 'FORUM' ? 'e.g. How do I prepare for the database exam?' : 'e.g. CSC 301 Study Group'} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white" /></label>}
          {createKind !== 'DIRECT' && <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">Description<input value={newDescription} onChange={(event) => setNewDescription(event.target.value)} maxLength={1000} placeholder="What is this conversation for?" className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white" /></label>}
          {['GROUP', 'ANNOUNCEMENT', 'FORUM'].includes(createKind) && <div className="grid gap-3 sm:grid-cols-2"><label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">{createKind === 'FORUM' ? 'Discussion category' : 'Group category'}<select value={newGroupType} onChange={(event) => setNewGroupType(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white">{createKind === 'FORUM' ? <><option value="ACADEMIC">Academic discussion</option><option value="COURSE">Course discussion</option><option value="ASSIGNMENT">Assignment</option><option value="EXAMINATION">Examination</option><option value="GENERAL">General</option><option value="TECHNICAL_SUPPORT">Technical support</option><option value="QUESTION">Student question</option></> : <><option value="CLASS">Class</option><option value="DEPARTMENT">Department</option><option value="COURSE">Course</option><option value="ASSIGNMENT">Assignment</option><option value="PROJECT">Project</option><option value="STUDY">Study group</option></>}</select></label><label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">Course code (optional)<input value={newCourseCode} onChange={(event) => setNewCourseCode(event.target.value)} maxLength={80} placeholder="e.g. CSC 301" className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white" /></label></div>}
          {createKind === 'GROUP' && <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">Group access<select value={newVisibility} onChange={(event) => setNewVisibility(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"><option value="PRIVATE">Private · invitation only</option><option value="PUBLIC">Public · membership request</option></select></label>}
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">{createKind === 'DIRECT' ? 'Person' : createKind === 'FORUM' ? 'Participants (optional)' : 'Add students or lecturers'}<div className="mt-1.5 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 dark:border-slate-700 dark:bg-slate-800"><Search size={14} className="text-slate-400" /><input value={userQuery} onChange={(event) => setUserQuery(event.target.value)} placeholder="Search name, registration no., department..." className="min-w-0 flex-1 bg-transparent py-2.5 text-xs outline-none dark:text-white" /></div></label>
          {selectedUsers.length > 0 && <div className="flex flex-wrap gap-1.5">{selectedUsers.map((person) => <button key={person.id} type="button" onClick={() => setSelectedUsers((items) => items.filter((item) => item.id !== person.id))} className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-semibold text-blue-800 dark:bg-blue-950/50 dark:text-blue-200">{person.fullName} <X size={10} className="inline" /></button>)}</div>}
          {contacts.length > 0 && <div className="max-h-40 overflow-auto rounded-xl border border-slate-200 dark:border-slate-700">{contacts.filter((person) => !selectedUsers.some((item) => item.id === person.id)).map((person) => <button key={person.id} type="button" onClick={() => { setSelectedUsers((items) => createKind === 'DIRECT' ? [person] : [...items, person]); setUserQuery(''); }} className="flex w-full items-center gap-2 border-b border-slate-100 px-3 py-2 text-left last:border-0 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"><span className="grid h-7 w-7 place-items-center rounded-full bg-slate-100 text-[9px] font-bold dark:bg-slate-800">{initials(person.fullName)}</span><span className="min-w-0 flex-1"><strong className="block truncate text-[11px] text-slate-800 dark:text-white">{person.fullName}</strong><small className="text-[9px] text-slate-500">{person.role.replaceAll('_', ' ')}{person.department ? ` · ${person.department}` : ''}{person.registrationNumber ? ` · ${person.registrationNumber}` : ''}</small></span><Plus size={14} className="text-blue-600" /></button>)}</div>}
          <div className="flex items-center justify-end gap-2 pt-1"><button type="button" onClick={() => setShowCreate(false)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-200">Cancel</button><button type="submit" className="rounded-xl bg-[#1769AA] px-4 py-2.5 text-xs font-bold text-white">Create</button></div>
        </form>
      </div>}
    </div>
  );
}
