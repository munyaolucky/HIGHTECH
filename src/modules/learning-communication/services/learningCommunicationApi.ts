export type LCTabKey =
  | 'discussions'
  | 'learning'
  | 'examinations'
  | 'chat'
  | 'notifications'
  | 'alerts';

export interface LCSummaryResponse {
  actor: {
    userId: string;
    fullName: string;
    role: string;
    registrationNumber: string | null;
    permissions: string[];
  };
  counts: {
    discussions: number;
    courses: number;
    assessments: number;
    conversations: number;
    unreadChatCount: number;
    alerts: number;
    unacknowledgedAlertsCount: number;
    criticalAlertsCount: number;
    onlineUsersCount: number;
  };
  onlineUserIds: string[];
}

export interface DirectoryUser {
  userId: string;
  fullName: string;
  email: string;
  role: string;
  registrationNumber: string | null;
}

export interface DiscussionItem {
  id: string;
  courseId: string | null;
  courseCode?: string | null;
  departmentId: string | null;
  authorUserId: string;
  authorName: string;
  authorRole: string;
  title: string;
  content: string;
  category: string;
  isAnonymous: boolean;
  isPinned: boolean;
  isClosed: boolean;
  isHidden: boolean;
  isReported: boolean;
  reportCount: number;
  pollQuestion: string | null;
  pollOptions: Array<{ id: string; label: string; votes: number }>;
  myPollVoteOptionId: string | null;
  attachments: Array<{ name: string; url: string; mimeType: string; sizeBytes?: number }>;
  participationMarks: number;
  repliesCount: number;
  reactionCounts: Record<string, number>;
  myReactions: string[];
  createdAt: string;
  updatedAt: string;
}

export interface DiscussionReplyItem {
  id: string;
  discussionId: string;
  parentReplyId: string | null;
  authorUserId: string;
  authorName: string;
  authorRole: string;
  content: string;
  isAnonymous: boolean;
  isVerifiedAnswer: boolean;
  verifiedByName: string | null;
  attachments: Array<{ name: string; url: string; mimeType: string; sizeBytes?: number }>;
  isHidden: boolean;
  isReported: boolean;
  reactionCounts: Record<string, number>;
  createdAt: string;
}

export interface CourseItem {
  id: string;
  code: string;
  title: string;
  description: string;
  departmentId: string | null;
  campusId: string | null;
  programmeName: string;
  lecturerUserId: string;
  lecturerName: string;
  deliveryMode: 'ONLINE' | 'PHYSICAL' | 'HYBRID';
  academicTerm: string;
  status: string;
}

export interface CourseWorkspaceData {
  course: CourseItem;
  lessons: Array<{
    id: string;
    title: string;
    description: string;
    deliveryMode: string;
    lessonDate: string;
    durationMinutes: number;
    meetingUrl?: string | null;
    recordedVideoUrl?: string | null;
    roomName?: string | null;
    topicCovered: string;
    isPublished: boolean;
  }>;
  materials: Array<{
    id: string;
    title: string;
    materialType: string;
    fileUrl: string;
    uploadedByName: string;
    createdAt: string;
    offlineEligible?: boolean;
  }>;
  virtualSessions: Array<{
    id: string;
    title: string;
    hostName: string;
    meetingProvider: string;
    meetingUrl: string;
    recordedUrl?: string | null;
    whiteboardUrl?: string | null;
    startsAt: string;
    endsAt: string;
    status: string;
  }>;
  physicalSessions: Array<{
    id: string;
    classroomId: string;
    lecturerName: string;
    title: string;
    sessionDate: string;
    startTime: string;
    endTime: string;
    topicCovered: string;
    qrCheckinCode: string;
    status: string;
  }>;
  attendance: Array<{
    id: string;
    studentName: string;
    studentRegNo: string;
    deliveryMode: string;
    attendanceMethod: string;
    status: string;
    durationMinutes: number;
    markedAt: string;
  }>;
  classrooms: Array<{
    id: string;
    code: string;
    name: string;
    roomType: string;
    capacity: number;
    equipmentSummary: string;
  }>;
}

export interface UnifiedCourseWorkspaceData extends CourseWorkspaceData {
  lecturer: {
    userId: string;
    fullName: string;
    email: string | null;
    role: string;
    departmentId: string | null;
  };
  assignments: AssessmentItem[];
  catsAndQuizzes: AssessmentItem[];
  practicals: AssessmentItem[];
  examinations: AssessmentItem[];
  discussions: DiscussionItem[];
  progress: {
    totalLessons: number;
    publishedLessons: number;
    materialsCount: number;
    offlineEligibleCount: number;
    virtualSessionsCount: number;
    physicalSessionsCount: number;
    assignmentsCount: number;
    catsAndQuizzesCount: number;
    practicalsCount: number;
    examinationsCount: number;
    discussionsCount: number;
    attendanceRecords: number;
    presentCount: number;
    attendanceRatePct: number;
  };
}

export interface AssessmentItem {
  id: string;
  courseId: string;
  title: string;
  description: string;
  assessmentType: string;
  deliveryMode: 'ONLINE' | 'PHYSICAL' | 'HYBRID';
  durationMinutes: number;
  totalMarks: number;
  passMarks: number;
  startsAt: string;
  endsAt: string;
  venueName?: string | null;
  invigilatorNames?: string | null;
  status: string;
  requireHumanApproval: boolean;
  moderatedByName?: string | null;
  createdByName: string;
}

export interface AssessmentDetailData {
  assessment: AssessmentItem;
  questions: Array<{
    id: string;
    questionType: string;
    prompt: string;
    options: string[];
    correctAnswer?: string | null;
    mediaUrl?: string | null;
    marks: number;
  }>;
  attempts: Array<{
    id: string;
    studentUserId: string;
    studentName: string;
    studentRegNo: string;
    startedAt: string;
    submittedAt?: string | null;
    autoSubmitted: boolean;
    recoveryCount: number;
    objectiveScore: number | null;
    manualScore: number | null;
    totalScore: number | null;
    status: string;
    appealStatus: string;
    appealReason?: string | null;
  }>;
  seating: Array<{
    id: string;
    venueId: string;
    studentName: string;
    studentRegNo: string;
    seatNumber: string;
    attendanceStatus: string;
    bookletSerial?: string | null;
    specialArrangementNote?: string | null;
    incidentNote?: string | null;
  }>;
}

export interface ConversationItem {
  id: string;
  type: string;
  title: string | null;
  displayTitle: string;
  unreadCount: number;
  isArchived: boolean;
  isMuted: boolean;
  members: Array<{
    userId: string;
    userName: string;
    userRole: string;
    memberRole: string;
    isOnline: boolean;
  }>;
  lastMessage: {
    id: string;
    senderName: string;
    content: string;
    messageType: string;
    createdAt: string;
  } | null;
}

export interface ChatMessageItem {
  id: string;
  conversationId: string;
  senderUserId: string;
  senderName: string;
  senderRole: string;
  messageType: string;
  content: string;
  attachments: Array<{ name: string; url: string; mimeType: string }>;
  replyToMessageId?: string | null;
  isEdited: boolean;
  isDeleted: boolean;
  reactionCounts: Record<string, number>;
  readByCount: number;
  createdAt: string;
}

export interface AlertItem {
  id: string;
  title: string;
  message: string;
  severity: 'NORMAL' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  category: string;
  targetScope: string;
  targetValue: string | null;
  isEmergency: boolean;
  requiresAcknowledgement: boolean;
  status: string;
  isExpired: boolean;
  acknowledgedByMe: boolean;
  acknowledgementCount: number;
  publishedAt: string | null;
  expiresAt: string | null;
  createdByName: string;
  createdAt: string;
}

async function apiRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });
  const json = (await res.json().catch(() => ({}))) as {
    success?: boolean;
    data?: T;
    error?: string;
  };
  if (!res.ok || json.success === false) {
    throw new Error(json.error || `Request failed (${res.status}).`);
  }
  return json.data as T;
}

export const learningCommunicationApi = {
  getSummary: () => apiRequest<LCSummaryResponse>('/api/learning-communication/summary'),
  searchDirectory: (q = '') =>
    apiRequest<DirectoryUser[]>(`/api/learning-communication/directory?q=${encodeURIComponent(q)}`),

  // Discussions
  listDiscussions: (params?: { courseId?: string; category?: string; q?: string }) => {
    const sp = new URLSearchParams();
    if (params?.courseId) sp.set('courseId', params.courseId);
    if (params?.category && params.category !== 'ALL') sp.set('category', params.category);
    if (params?.q) sp.set('q', params.q);
    return apiRequest<DiscussionItem[]>(`/api/learning-communication/discussions?${sp.toString()}`);
  },
  createDiscussion: (payload: Record<string, unknown>) =>
    apiRequest<DiscussionItem>('/api/learning-communication/discussions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getReplies: (discussionId: string) =>
    apiRequest<DiscussionReplyItem[]>(
      `/api/learning-communication/discussions/${encodeURIComponent(discussionId)}/replies`
    ),
  addReply: (discussionId: string, payload: Record<string, unknown>) =>
    apiRequest<DiscussionReplyItem>(
      `/api/learning-communication/discussions/${encodeURIComponent(discussionId)}/replies`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  toggleVerifyReply: (replyId: string) =>
    apiRequest<{ isVerifiedAnswer: boolean }>(
      `/api/learning-communication/discussions/replies/${encodeURIComponent(replyId)}/verify`,
      { method: 'POST' }
    ),
  moderateDiscussion: (discussionId: string, action: string, participationMarks?: number) =>
    apiRequest<{ ok: true }>(
      `/api/learning-communication/discussions/${encodeURIComponent(discussionId)}/moderate`,
      { method: 'POST', body: JSON.stringify({ action, participationMarks }) }
    ),
  votePoll: (discussionId: string, optionId: string) =>
    apiRequest<{ optionId: string }>(
      `/api/learning-communication/discussions/${encodeURIComponent(discussionId)}/vote`,
      { method: 'POST', body: JSON.stringify({ optionId }) }
    ),
  reactDiscussion: (discussionId: string, reactionType: string, replyId?: string) =>
    apiRequest<{ active: boolean }>(
      `/api/learning-communication/discussions/${encodeURIComponent(discussionId)}/react`,
      { method: 'POST', body: JSON.stringify({ reactionType, replyId }) }
    ),
  reportDiscussion: (discussionId: string, reason: string) =>
    apiRequest<{ reported: true }>(
      `/api/learning-communication/discussions/${encodeURIComponent(discussionId)}/report`,
      { method: 'POST', body: JSON.stringify({ reason }) }
    ),

  // Learning
  listCourses: () => apiRequest<CourseItem[]>('/api/learning-communication/learning/courses'),
  createCourse: (payload: Record<string, unknown>) =>
    apiRequest<CourseItem>('/api/learning-communication/learning/courses', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getCourseWorkspace: (courseId: string) =>
    apiRequest<CourseWorkspaceData>(
      `/api/learning-communication/learning/courses/${encodeURIComponent(courseId)}`
    ),
  getUnifiedCourseWorkspace: (courseId: string) =>
    apiRequest<UnifiedCourseWorkspaceData>(
      `/api/learning-communication/learning/courses/${encodeURIComponent(courseId)}/unified-workspace`
    ),
  createLesson: (courseId: string, payload: Record<string, unknown>) =>
    apiRequest<unknown>(
      `/api/learning-communication/learning/courses/${encodeURIComponent(courseId)}/lessons`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  addMaterial: (courseId: string, payload: Record<string, unknown>) =>
    apiRequest<unknown>(
      `/api/learning-communication/learning/courses/${encodeURIComponent(courseId)}/materials`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  createVirtualSession: (courseId: string, payload: Record<string, unknown>) =>
    apiRequest<unknown>(
      `/api/learning-communication/learning/courses/${encodeURIComponent(courseId)}/virtual-sessions`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  joinVirtualSession: (sessionId: string) =>
    apiRequest<{ session: { meetingUrl: string }; participant: unknown }>(
      `/api/learning-communication/learning/virtual-sessions/${encodeURIComponent(sessionId)}/join`,
      { method: 'POST' }
    ),
  listClassrooms: () =>
    apiRequest<CourseWorkspaceData['classrooms']>('/api/learning-communication/learning/classrooms'),
  createClassroom: (payload: Record<string, unknown>) =>
    apiRequest<unknown>('/api/learning-communication/learning/classrooms', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createPhysicalSession: (courseId: string, payload: Record<string, unknown>) =>
    apiRequest<unknown>(
      `/api/learning-communication/learning/courses/${encodeURIComponent(courseId)}/physical-sessions`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  recordAttendance: (courseId: string, payload: Record<string, unknown>) =>
    apiRequest<unknown>(
      `/api/learning-communication/learning/courses/${encodeURIComponent(courseId)}/attendance`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  // Examinations
  listAssessments: (courseId?: string) =>
    apiRequest<AssessmentItem[]>(
      `/api/learning-communication/exams${courseId ? `?courseId=${encodeURIComponent(courseId)}` : ''}`
    ),
  createAssessment: (payload: Record<string, unknown>) =>
    apiRequest<AssessmentItem>('/api/learning-communication/exams', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getAssessmentDetail: (assessmentId: string) =>
    apiRequest<AssessmentDetailData>(
      `/api/learning-communication/exams/${encodeURIComponent(assessmentId)}`
    ),
  addQuestion: (assessmentId: string, payload: Record<string, unknown>) =>
    apiRequest<unknown>(
      `/api/learning-communication/exams/${encodeURIComponent(assessmentId)}/questions`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  startAttempt: (assessmentId: string) =>
    apiRequest<{ attempt: AssessmentDetailData['attempts'][number]; savedAnswers: unknown[] }>(
      `/api/learning-communication/exams/${encodeURIComponent(assessmentId)}/start`,
      { method: 'POST' }
    ),
  submitAttempt: (attemptId: string, payload: { answers: unknown[]; autoSubmitted?: boolean }) =>
    apiRequest<AssessmentDetailData['attempts'][number]>(
      `/api/learning-communication/exams/attempts/${encodeURIComponent(attemptId)}/submit`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  markAttempt: (attemptId: string, grades: unknown[]) =>
    apiRequest<unknown>(
      `/api/learning-communication/exams/attempts/${encodeURIComponent(attemptId)}/mark`,
      { method: 'POST', body: JSON.stringify({ grades }) }
    ),
  appealAttempt: (attemptId: string, reason: string) =>
    apiRequest<unknown>(
      `/api/learning-communication/exams/attempts/${encodeURIComponent(attemptId)}/appeal`,
      { method: 'POST', body: JSON.stringify({ reason }) }
    ),
  moderateAssessment: (assessmentId: string) =>
    apiRequest<AssessmentItem>(
      `/api/learning-communication/exams/${encodeURIComponent(assessmentId)}/moderate`,
      { method: 'POST' }
    ),
  publishAssessmentResults: (assessmentId: string) =>
    apiRequest<AssessmentItem>(
      `/api/learning-communication/exams/${encodeURIComponent(assessmentId)}/publish-results`,
      { method: 'POST' }
    ),
  listExamVenues: () =>
    apiRequest<Array<{ id: string; code: string; name: string; capacity: number; invigilatorName?: string | null }>>(
      '/api/learning-communication/exams/venues'
    ),
  createExamVenue: (payload: Record<string, unknown>) =>
    apiRequest<unknown>('/api/learning-communication/exams/venues', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  assignExamSeat: (assessmentId: string, payload: Record<string, unknown>) =>
    apiRequest<unknown>(
      `/api/learning-communication/exams/${encodeURIComponent(assessmentId)}/seating`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  // Chat
  listConversations: () =>
    apiRequest<ConversationItem[]>('/api/learning-communication/chat/conversations'),
  createConversation: (payload: Record<string, unknown>) =>
    apiRequest<ConversationItem>('/api/learning-communication/chat/conversations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listMessages: (conversationId: string, q?: string) =>
    apiRequest<ChatMessageItem[]>(
      `/api/learning-communication/chat/conversations/${encodeURIComponent(conversationId)}/messages${
        q ? `?q=${encodeURIComponent(q)}` : ''
      }`
    ),
  sendMessage: (conversationId: string, payload: Record<string, unknown>) =>
    apiRequest<ChatMessageItem>(
      `/api/learning-communication/chat/conversations/${encodeURIComponent(conversationId)}/messages`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  markConversationRead: (conversationId: string) =>
    apiRequest<{ readAt: string }>(
      `/api/learning-communication/chat/conversations/${encodeURIComponent(conversationId)}/read`,
      { method: 'POST' }
    ),
  editMessage: (messageId: string, content: string) =>
    apiRequest<{ ok: true }>(
      `/api/learning-communication/chat/messages/${encodeURIComponent(messageId)}`,
      { method: 'PATCH', body: JSON.stringify({ content }) }
    ),
  deleteMessage: (messageId: string) =>
    apiRequest<{ ok: true }>(
      `/api/learning-communication/chat/messages/${encodeURIComponent(messageId)}`,
      { method: 'DELETE' }
    ),
  reactMessage: (messageId: string, reaction: string) =>
    apiRequest<{ active: boolean }>(
      `/api/learning-communication/chat/messages/${encodeURIComponent(messageId)}/react`,
      { method: 'POST', body: JSON.stringify({ reaction }) }
    ),
  updateConversationPrefs: (conversationId: string, payload: { isArchived?: boolean; isMuted?: boolean }) =>
    apiRequest<{ ok: true }>(
      `/api/learning-communication/chat/conversations/${encodeURIComponent(conversationId)}/preferences`,
      { method: 'PATCH', body: JSON.stringify(payload) }
    ),

  // Alerts
  listAlerts: () => apiRequest<AlertItem[]>('/api/learning-communication/alerts'),
  createAlert: (payload: Record<string, unknown>) =>
    apiRequest<AlertItem>('/api/learning-communication/alerts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  publishAlert: (alertId: string) =>
    apiRequest<{ id: string; status: string }>(
      `/api/learning-communication/alerts/${encodeURIComponent(alertId)}/publish`,
      { method: 'POST' }
    ),
  acknowledgeAlert: (alertId: string) =>
    apiRequest<{ acknowledged: true }>(
      `/api/learning-communication/alerts/${encodeURIComponent(alertId)}/acknowledge`,
      { method: 'POST' }
    ),
};
