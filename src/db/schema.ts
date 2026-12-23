import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

// ============================================================================
// 1. CENTRAL IDENTITY, SESSIONS, PASSWORD RECOVERY & MFA SECURITY
// ============================================================================

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Firebase Auth UID or institutional UID
  email: text('email').notNull().unique(),
  registrationNumber: text('registration_number').unique(),
  fullName: text('full_name').notNull().default('Portal User'),
  primaryRole: text('primary_role').notNull().default('STUDENT'),
  accountStatus: text('account_status').notNull().default('ACTIVE'), // ACTIVE | INVITED | SUSPENDED | DISABLED
  passwordHash: text('password_hash'),
  mustChangePassword: boolean('must_change_password').notNull().default(false),
  passwordChangedAt: timestamp('password_changed_at'),
  emailVerifiedAt: timestamp('email_verified_at'),
  emailVerificationRequired: boolean('email_verification_required').notNull().default(true),
  requiresProfileCompletion: boolean('requires_profile_completion').notNull().default(false),
  mfaEnabled: boolean('mfa_enabled').notNull().default(false),
  campusId: text('campus_id'),
  departmentId: text('department_id'),
  lastLoginAt: timestamp('last_login_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userSessions = pgTable('user_sessions', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  deviceLabel: text('device_label').notNull().default('Web Browser'),
  ipAddress: text('ip_address').notNull().default('127.0.0.1'),
  userAgent: text('user_agent').notNull().default(''),
  rememberMe: boolean('remember_me').notNull().default(false),
  expiresAt: timestamp('expires_at').notNull(),
  lastActiveAt: timestamp('last_active_at').defaultNow().notNull(),
  revokedAt: timestamp('revoked_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const passwordRecoveryTokens = pgTable('password_recovery_tokens', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at').notNull(),
  usedAt: timestamp('used_at'),
  requestedIp: text('requested_ip').notNull().default('127.0.0.1'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const emailVerificationTokens = pgTable('email_verification_tokens', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  email: text('email').notNull(),
  codeHash: text('code_hash').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  usedAt: timestamp('used_at'),
  attempts: integer('attempts').notNull().default(0),
  resendCount: integer('resend_count').notNull().default(0),
  requestedIp: text('requested_ip').notNull().default('127.0.0.1'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const authSecurityAuditLogs = pgTable('auth_security_audit_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  actorUid: text('actor_uid'),
  email: text('email').notNull(),
  eventType: text('event_type').notNull(),
  detail: text('detail').notNull(),
  ipAddress: text('ip_address').notNull().default('127.0.0.1'),
  userAgent: text('user_agent').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const loginEvents = pgTable('login_events', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  identifier: text('identifier').notNull(),
  authMethod: text('auth_method').notNull().default('PASSWORD'), // PASSWORD | GOOGLE | MICROSOFT | MFA_TOTP | MFA_BACKUP
  outcome: text('outcome').notNull(), // SUCCESS | MFA_CHALLENGE | FAILED | BLOCKED
  failureReason: text('failure_reason'),
  ipAddress: text('ip_address').notNull().default('127.0.0.1'),
  deviceLabel: text('device_label').notNull().default('Web Browser'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const mfaSettings = pgTable('mfa_settings', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  method: text('method').notNull().default('TOTP'), // TOTP | EMAIL_OTP
  encryptedSecret: text('encrypted_secret').notNull(),
  pendingSecret: text('pending_secret'),
  verifiedAt: timestamp('verified_at'),
  enforcedByPolicy: boolean('enforced_by_policy').notNull().default(false),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const mfaBackupCodes = pgTable('mfa_backup_codes', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  codeHash: text('code_hash').notNull(),
  usedAt: timestamp('used_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const mfaChallenges = pgTable('mfa_challenges', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  challengeTokenHash: text('challenge_token_hash').notNull().unique(),
  emailOtpHash: text('email_otp_hash'),
  rememberMe: boolean('remember_me').notNull().default(false),
  expiresAt: timestamp('expires_at').notNull(),
  consumedAt: timestamp('consumed_at'),
  attempts: integer('attempts').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const trustedDevices = pgTable('trusted_devices', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  deviceTokenHash: text('device_token_hash').notNull().unique(),
  deviceLabel: text('device_label').notNull(),
  ipAddress: text('ip_address').notNull().default('127.0.0.1'),
  expiresAt: timestamp('expires_at').notNull(),
  lastUsedAt: timestamp('last_used_at').defaultNow().notNull(),
  revokedAt: timestamp('revoked_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ============================================================================
// 2. STUDENT INFORMATION SYSTEM (SIS)
// ============================================================================

export const registrationNumberSequences = pgTable(
  'registration_number_sequences',
  {
    id: serial('id').primaryKey(),
    category: text('category').notNull(), // STU | STAFF | PAR | ALU
    academicYear: integer('academic_year').notNull(),
    lastSequence: integer('last_sequence').notNull().default(0),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('reg_seq_cat_year_idx').on(table.category, table.academicYear)]
);

export const studentProfiles = pgTable('student_profiles', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'restrict' })
    .notNull()
    .unique(),
  admissionId: text('admission_id').unique(),
  registrationNumber: text('registration_number').notNull().unique(),
  fullName: text('full_name').notNull(),
  email: text('email').notNull(),
  dateOfBirth: timestamp('date_of_birth'),
  gender: text('gender').notNull().default('NOT_SPECIFIED'),
  nationality: text('nationality').default('Kenyan'),
  nationalIdHash: text('national_id_hash'),
  phoneNumber: text('phone_number'),
  alternatePhone: text('alternate_phone'),
  address: text('address'),
  campusId: text('campus_id'),
  campusName: text('campus_name'),
  departmentId: text('department_id'),
  departmentName: text('department_name'),
  programmeId: text('programme_id'),
  programmeName: text('programme_name'),
  intakeName: text('intake_name'),
  studyMode: text('study_mode').default('FULL_TIME'),
  feeCategory: text('fee_category').default('SELF_SPONSORED'),
  feeBalanceKes: integer('fee_balance_kes').notNull().default(0),
  attendanceRatePct: integer('attendance_rate_pct').notNull().default(92),
  meanGradeLabel: text('mean_grade_label').default('Credit (74%)'),
  admissionDate: timestamp('admission_date'),
  completionDate: timestamp('completion_date'),
  graduationDate: timestamp('graduation_date'),
  status: text('status').notNull().default('ADMITTED'),
  profileCompleted: boolean('profile_completed').notNull().default(false),
  welfareFlag: text('welfare_flag'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const studentGuardians = pgTable('student_guardians', {
  id: text('id').primaryKey(),
  studentId: text('student_id')
    .references(() => studentProfiles.id, { onDelete: 'restrict' })
    .notNull(),
  guardianUserId: integer('guardian_user_id').references(() => users.id, { onDelete: 'set null' }),
  fullName: text('full_name').notNull(),
  relationship: text('relationship').notNull(),
  phoneNumber: text('phone_number'),
  email: text('email'),
  isPrimary: boolean('is_primary').notNull().default(false),
  portalAccess: boolean('portal_access').notNull().default(false),
  consentRecordedAt: timestamp('consent_recorded_at'),
  revokedAt: timestamp('revoked_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const studentEmergencyContacts = pgTable('student_emergency_contacts', {
  id: text('id').primaryKey(),
  studentId: text('student_id')
    .references(() => studentProfiles.id, { onDelete: 'restrict' })
    .notNull(),
  fullName: text('full_name').notNull(),
  relationship: text('relationship').notNull(),
  phoneNumber: text('phone_number').notNull(),
  alternativePhone: text('alternative_phone'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const studentStatusHistory = pgTable('student_status_history', {
  id: text('id').primaryKey(),
  studentId: text('student_id')
    .references(() => studentProfiles.id, { onDelete: 'restrict' })
    .notNull(),
  previousStatus: text('previous_status'),
  newStatus: text('new_status').notNull(),
  reason: text('reason'),
  changedById: text('changed_by_id').notNull(),
  changedByName: text('changed_by_name').notNull().default('Authorized Officer'),
  effectiveAt: timestamp('effective_at').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const studentChangeRequests = pgTable('student_change_requests', {
  id: text('id').primaryKey(),
  studentId: text('student_id')
    .references(() => studentProfiles.id, { onDelete: 'restrict' })
    .notNull(),
  changeType: text('change_type').notNull(), // PROGRAMME_TRANSFER | CAMPUS_TRANSFER | DEFERMENT | RESUMPTION | WITHDRAWAL | STATUS_CHANGE | PERSONAL_DETAILS | GRADUATION
  status: text('status').notNull().default('REQUESTED'), // REQUESTED | UNDER_REVIEW | APPROVED | REJECTED | CANCELLED | COMPLETED
  reason: text('reason').notNull(),
  requestedById: text('requested_by_id').notNull(),
  requestedByName: text('requested_by_name').notNull().default('Portal User'),
  reviewedById: text('reviewed_by_id'),
  reviewedByName: text('reviewed_by_name'),
  reviewComment: text('review_comment'),
  effectiveDate: timestamp('effective_date'),
  reviewedAt: timestamp('reviewed_at'),
  completedAt: timestamp('completed_at'),
  metadata: jsonb('metadata').$type<Record<string, unknown>>(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ============================================================================
// 3. CENTRAL NOTIFICATIONS & COMMUNICATIONS
// ============================================================================

export const notificationTemplates = pgTable('notification_templates', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  category: text('category').notNull(), // SECURITY | ACADEMIC | FINANCE | ADMISSIONS | DOCUMENT | SYSTEM | GENERAL
  titleTemplate: text('title_template').notNull(),
  bodyTemplate: text('body_template').notNull(),
  channels: jsonb('channels').$type<string[]>().notNull().default(['IN_APP']),
  mandatory: boolean('mandatory').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: text('id').primaryKey(),
  recipientUserId: integer('recipient_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  category: text('category').notNull().default('GENERAL'),
  priority: text('priority').notNull().default('NORMAL'), // LOW | NORMAL | HIGH | CRITICAL
  title: text('title').notNull(),
  message: text('message').notNull(),
  actionUrl: text('action_url'),
  senderName: text('sender_name').notNull().default('HI-TECH College System'),
  readAt: timestamp('read_at'),
  archivedAt: timestamp('archived_at'),
  metadata: jsonb('metadata').$type<Record<string, unknown>>(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notificationDeliveries = pgTable('notification_deliveries', {
  id: text('id').primaryKey(),
  notificationId: text('notification_id')
    .references(() => notifications.id, { onDelete: 'cascade' })
    .notNull(),
  channel: text('channel').notNull(), // IN_APP | EMAIL | SMS | PUSH
  status: text('status').notNull().default('DELIVERED'), // QUEUED | SENT | DELIVERED | FAILED
  attemptCount: integer('attempt_count').notNull().default(1),
  providerMessageId: text('provider_message_id'),
  errorMessage: text('error_message'),
  sentAt: timestamp('sent_at').defaultNow(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notificationPreferences = pgTable(
  'notification_preferences',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    category: text('category').notNull(),
    inAppEnabled: boolean('in_app_enabled').notNull().default(true),
    emailEnabled: boolean('email_enabled').notNull().default(true),
    smsEnabled: boolean('sms_enabled').notNull().default(false),
    pushEnabled: boolean('push_enabled').notNull().default(true),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('notif_pref_user_cat_idx').on(table.userId, table.category)]
);

export const chatProfiles = pgTable('chat_profiles', {
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .primaryKey(),
  avatarUrl: text('avatar_url'),
  presence: text('presence').notNull().default('OFFLINE'),
  lastSeenAt: timestamp('last_seen_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const chatConversations = pgTable(
  'chat_conversations',
  {
    id: text('id').primaryKey(),
    kind: text('kind').notNull(), // DIRECT | GROUP | ANNOUNCEMENT | FORUM
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    createdByUserId: integer('created_by_user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    departmentId: text('department_id'),
    courseCode: text('course_code'),
    visibility: text('visibility').notNull().default('PRIVATE'),
    topicStatus: text('topic_status').notNull().default('OPEN'),
    acceptedAnswerMessageId: text('accepted_answer_message_id'),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('chat_conversations_kind_updated_idx').on(table.kind, table.updatedAt),
    index('chat_conversations_department_idx').on(table.departmentId),
    index('chat_conversations_course_idx').on(table.courseCode),
  ]
);

export const chatMembers = pgTable(
  'chat_members',
  {
    id: text('id').primaryKey(),
    conversationId: text('conversation_id')
      .references(() => chatConversations.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    role: text('role').notNull().default('MEMBER'), // OWNER | ADMIN | MEMBER
    status: text('status').notNull().default('ACTIVE'), // ACTIVE | INVITED | REQUESTED | LEFT
    lastReadAt: timestamp('last_read_at'),
    pinnedAt: timestamp('pinned_at'),
    starredAt: timestamp('starred_at'),
    archivedAt: timestamp('archived_at'),
    mutedUntil: timestamp('muted_until'),
    joinedAt: timestamp('joined_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('chat_members_conversation_user_idx').on(table.conversationId, table.userId),
    index('chat_members_user_status_idx').on(table.userId, table.status),
  ]
);

export const chatMessages = pgTable(
  'chat_messages',
  {
    id: text('id').primaryKey(),
    conversationId: text('conversation_id')
      .references(() => chatConversations.id, { onDelete: 'cascade' })
      .notNull(),
    senderUserId: integer('sender_user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    body: text('body').notNull().default(''),
    replyToId: text('reply_to_id'),
    forwardedFromId: text('forwarded_from_id'),
    messageType: text('message_type').notNull().default('TEXT'),
    editedAt: timestamp('edited_at'),
    deletedAt: timestamp('deleted_at'),
    pinnedAt: timestamp('pinned_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('chat_messages_conversation_created_idx').on(table.conversationId, table.createdAt),
    index('chat_messages_sender_created_idx').on(table.senderUserId, table.createdAt),
  ]
);

export const chatMessageReactions = pgTable(
  'chat_message_reactions',
  {
    id: text('id').primaryKey(),
    messageId: text('message_id')
      .references(() => chatMessages.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    emoji: text('emoji').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('chat_message_reactions_unique_idx').on(table.messageId, table.userId, table.emoji),
    index('chat_message_reactions_message_idx').on(table.messageId),
  ]
);

export const chatAttachments = pgTable(
  'chat_attachments',
  {
    id: text('id').primaryKey(),
    conversationId: text('conversation_id')
      .references(() => chatConversations.id, { onDelete: 'cascade' })
      .notNull(),
    messageId: text('message_id')
      .references(() => chatMessages.id, { onDelete: 'cascade' }),
    uploadedByUserId: integer('uploaded_by_user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    fileName: text('file_name').notNull(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    storagePath: text('storage_path').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('chat_attachments_conversation_idx').on(table.conversationId)]
);

export const chatMembershipRequests = pgTable(
  'chat_membership_requests',
  {
    id: text('id').primaryKey(),
    conversationId: text('conversation_id')
      .references(() => chatConversations.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    invitedByUserId: integer('invited_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    status: text('status').notNull().default('REQUESTED'), // REQUESTED | INVITED | APPROVED | REJECTED
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('chat_membership_requests_unique_idx').on(table.conversationId, table.userId),
    index('chat_membership_requests_user_status_idx').on(table.userId, table.status),
  ]
);

export const chatCalls = pgTable(
  'chat_calls',
  {
    id: text('id').primaryKey(),
    conversationId: text('conversation_id')
      .references(() => chatConversations.id, { onDelete: 'cascade' })
      .notNull(),
    startedByUserId: integer('started_by_user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    callType: text('call_type').notNull(), // AUDIO | VIDEO | MEETING
    status: text('status').notNull().default('RINGING'), // RINGING | ACTIVE | ENDED | MISSED
    startedAt: timestamp('started_at').defaultNow().notNull(),
    endedAt: timestamp('ended_at'),
  },
  (table) => [index('chat_calls_conversation_started_idx').on(table.conversationId, table.startedAt)]
);

export const chatCallParticipants = pgTable(
  'chat_call_participants',
  {
    id: text('id').primaryKey(),
    callId: text('call_id')
      .references(() => chatCalls.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    joinedAt: timestamp('joined_at'),
    leftAt: timestamp('left_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('chat_call_participants_unique_idx').on(table.callId, table.userId),
    index('chat_call_participants_user_idx').on(table.userId),
  ]
);

export const pushSubscriptions = pgTable('push_subscriptions', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  endpoint: text('endpoint').notNull(),
  deviceLabel: text('device_label').notNull().default('Web Push Client'),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const broadcastCampaigns = pgTable('broadcast_campaigns', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  targetAudience: text('target_audience').notNull(), // ALL_USERS | ALL_STUDENTS | ALL_STAFF | CAMPUS | ROLE
  targetScopeValue: text('target_scope_value'),
  channels: jsonb('channels').$type<string[]>().notNull().default(['IN_APP']),
  message: text('message').notNull(),
  recipientCount: integer('recipient_count').notNull().default(0),
  sentByUserId: integer('sent_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  sentByName: text('sent_by_name').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ============================================================================
// 4. DIGITAL SIGNATURES & INSTITUTIONAL APPROVALS
// ============================================================================

export const signingAuthorities = pgTable('signing_authorities', {
  id: text('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  staffId: text('staff_id').notNull(),
  fullName: text('full_name').notNull(),
  roleTitle: text('role_title').notNull(),
  departmentName: text('department_name').notNull(),
  authorizedCategories: jsonb('authorized_categories').$type<string[]>().notNull().default([]),
  maxApprovalLevel: text('max_approval_level').notNull().default('INSTITUTIONAL'),
  active: boolean('active').notNull().default(true),
  delegatedToStaffId: text('delegated_to_staff_id'),
  delegatedToName: text('delegated_to_name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const signingCertificates = pgTable('signing_certificates', {
  id: text('id').primaryKey(),
  serialNumber: text('serial_number').notNull().unique(),
  subjectName: text('subject_name').notNull(),
  issuerName: text('issuer_name').notNull().default('HI-TECH College Institutional Root CA'),
  fingerprintSha256: text('fingerprint_sha256').notNull(),
  status: text('status').notNull().default('ACTIVE'), // ACTIVE | REVOKED | EXPIRED
  revokedReason: text('revoked_reason'),
  issuedAt: timestamp('issued_at').defaultNow().notNull(),
  expiresAt: timestamp('expires_at').notNull(),
});

export const signatureRequests = pgTable('signature_requests', {
  id: text('id').primaryKey(),
  documentId: text('document_id').notNull(),
  documentTitle: text('document_title').notNull(),
  documentReference: text('document_reference'),
  versionNumber: integer('version_number').notNull().default(1),
  versionChecksumSha256: text('version_checksum_sha256').notNull(),
  signingMode: text('signing_mode').notNull().default('SEQUENTIAL'), // SEQUENTIAL | PARALLEL
  status: text('status').notNull().default('PENDING'), // PENDING | IN_PROGRESS | COMPLETED | REJECTED | CANCELLED
  verificationCode: text('verification_code').notNull().unique(),
  requestedById: text('requested_by_id').notNull(),
  requestedByName: text('requested_by_name').notNull(),
  notes: text('notes'),
  completedAt: timestamp('completed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const documentSigners = pgTable('document_signers', {
  id: text('id').primaryKey(),
  requestId: text('request_id')
    .references(() => signatureRequests.id, { onDelete: 'cascade' })
    .notNull(),
  stepOrder: integer('step_order').notNull().default(1),
  signerStaffId: text('signer_staff_id').notNull(),
  signerName: text('signer_name').notNull(),
  signerRole: text('signer_role').notNull(),
  signerTitle: text('signer_title').notNull(),
  status: text('status').notNull().default('PENDING'), // PENDING | SIGNED | DECLINED | DELEGATED
  declineReason: text('decline_reason'),
  signedAt: timestamp('signed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const signatureRecords = pgTable('signature_records', {
  id: text('id').primaryKey(),
  requestId: text('request_id')
    .references(() => signatureRequests.id, { onDelete: 'cascade' })
    .notNull(),
  signerRowId: text('signer_row_id')
    .references(() => documentSigners.id, { onDelete: 'cascade' })
    .notNull(),
  documentId: text('document_id').notNull(),
  signerStaffId: text('signer_staff_id').notNull(),
  signerName: text('signer_name').notNull(),
  signerTitle: text('signer_title').notNull(),
  signatureType: text('signature_type').notNull().default('TYPED'), // TYPED | DRAWN | INSTITUTIONAL_CERT
  signaturePayload: text('signature_payload').notNull(), // Typed name or drawn data URI / hash reference
  certificateId: text('certificate_id').references(() => signingCertificates.id, { onDelete: 'set null' }),
  documentChecksumSha256: text('document_checksum_sha256').notNull(),
  signatureDigest: text('signature_digest').notNull().unique(),
  ipAddress: text('ip_address').notNull().default('127.0.0.1'),
  signedAt: timestamp('signed_at').defaultNow().notNull(),
});

export const signatureAuditEvents = pgTable('signature_audit_events', {
  id: text('id').primaryKey(),
  requestId: text('request_id')
    .references(() => signatureRequests.id, { onDelete: 'cascade' })
    .notNull(),
  actorId: text('actor_id').notNull(),
  actorName: text('actor_name').notNull(),
  eventType: text('event_type').notNull(),
  detail: text('detail').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ============================================================================
// 5. INSTITUTIONAL ACADEMIC STRUCTURE & ACADEMIC REGISTRATION (PRIORITY 1)
// ============================================================================

export const campuses = pgTable('campuses', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  address: text('address').notNull(),
  phone: text('phone').notNull(),
  email: text('email'),
  isMain: boolean('is_main').notNull().default(false),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const departments = pgTable('departments', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  facultyName: text('faculty_name').notNull().default('School of Computing & Technology'),
  campusId: text('campus_id')
    .references(() => campuses.id, { onDelete: 'restrict' })
    .notNull(),
  hodName: text('hod_name'),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const programmes = pgTable('programmes', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  title: text('title').notNull(),
  level: text('level').notNull().default('DIPLOMA'), // DIPLOMA | CERTIFICATE | ARTISAN | SHORT_COURSE
  examBody: text('exam_body').notNull().default('CDACC'), // TVETA | CDACC | KNEC | KASNEB | NITA
  departmentId: text('department_id')
    .references(() => departments.id, { onDelete: 'restrict' })
    .notNull(),
  durationSemesters: integer('duration_semesters').notNull().default(6),
  tuitionPerSemesterKes: integer('tuition_per_semester_kes').notNull().default(28500),
  minimumPassMark: integer('minimum_pass_mark').notNull().default(50),
  requiredCredits: integer('required_credits').notNull().default(0),
  tvetaApproved: boolean('tveta_approved').notNull().default(true),
  active: boolean('active').notNull().default(true),
  // Admission requirements
  minimumKcseGrade: text('minimum_kcse_grade'), // e.g., 'C+', 'C-'
  subjectRequirements: jsonb('subject_requirements').$type<Array<{ subject: string; minimumGrade: string }>>().default([]),
  additionalRequirements: text('additional_requirements'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const academicPeriods = pgTable('academic_periods', {
  id: text('id').primaryKey(),
  academicYear: text('academic_year').notNull(), // e.g. 2026
  semesterName: text('semester_name').notNull(), // Trimester 1 | Trimester 2 | Trimester 3
  intakeCode: text('intake_code').notNull().unique(), // e.g. 2026-MAY
  startDate: timestamp('start_date').notNull(),
  endDate: timestamp('end_date').notNull(),
  registrationOpen: boolean('registration_open').notNull().default(true),
  isCurrent: boolean('is_current').notNull().default(false),
  status: text('status').notNull().default('ACTIVE'), // UPCOMING | ACTIVE | CLOSED
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const academicRegistrations = pgTable('academic_registrations', {
  id: text('id').primaryKey(),
  studentProfileId: text('student_profile_id')
    .references(() => studentProfiles.id, { onDelete: 'restrict' })
    .notNull(),
  academicPeriodId: text('academic_period_id')
    .references(() => academicPeriods.id, { onDelete: 'restrict' })
    .notNull(),
  unitsJson: jsonb('units_json').$type<Array<{ code: string; title: string; credits: number }>>().notNull().default([]),
  totalCredits: integer('total_credits').notNull().default(0),
  feeThresholdCleared: boolean('fee_threshold_cleared').notNull().default(true),
  approvalStatus: text('approval_status').notNull().default('APPROVED'), // PENDING | APPROVED | REJECTED
  approvedByName: text('approved_by_name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ============================================================================
// 6. CENTRAL FEATURE REGISTER & SPRINT BASELINE TRACKER
// ============================================================================

export const platformFeatures = pgTable('platform_features', {
  featureId: text('feature_id').primaryKey(), // e.g. FEAT-001..FEAT-084
  moduleNumber: integer('module_number').notNull().unique(),
  systemCode: text('system_code').notNull(), // A..L
  systemName: text('system_name').notNull(),
  moduleName: text('module_name').notNull(),
  description: text('description').notNull(),
  priority: integer('priority').notNull().default(1), // 1..4
  status: text('status').notNull().default('Prototype'), // Planned | Existing | Prototype | In progress | Blocked | Testing | Verified | Released
  backendStatus: text('backend_status').notNull().default('Not started'),
  databaseStatus: text('database_status').notNull().default('Planned'),
  frontendStatus: text('frontend_status').notNull().default('Prototype'),
  testStatus: text('test_status').notNull().default('Pending'),
  dependencies: jsonb('dependencies').$type<string[]>().notNull().default([]),
  assignedOwner: text('assigned_owner').notNull().default('Platform Team'),
  acceptanceCriteria: text('acceptance_criteria').notNull(),
  releaseVersion: text('release_version').notNull().default('v1.0-baseline'),
  portalPath: text('portal_path'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const sprintBaselineTasks = pgTable('sprint_baseline_tasks', {
  id: text('id').primaryKey(),
  sprintCode: text('sprint_code').notNull().default('SPRINT-1'),
  orderIndex: integer('order_index').notNull(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  completed: boolean('completed').notNull().default(false),
  evidenceSummary: text('evidence_summary').notNull().default(''),
  verifiedBy: text('verified_by'),
  completedAt: timestamp('completed_at'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ============================================================================
// RELATIONS
// ============================================================================

export const usersRelations = relations(users, ({ many, one }) => ({
  sessions: many(userSessions),
  notifications: many(notifications),
  studentProfile: one(studentProfiles, {
    fields: [users.id],
    references: [studentProfiles.userId],
  }),
  mfaSettings: one(mfaSettings, {
    fields: [users.id],
    references: [mfaSettings.userId],
  }),
}));

export const studentProfilesRelations = relations(studentProfiles, ({ one, many }) => ({
  user: one(users, {
    fields: [studentProfiles.userId],
    references: [users.id],
  }),
  guardians: many(studentGuardians),
  emergencyContacts: many(studentEmergencyContacts),
  statusHistory: many(studentStatusHistory),
  changeRequests: many(studentChangeRequests),
  academicRegistrations: many(academicRegistrations),
  admissionsApplications: many(admissionsApplications),
}));

export const signatureRequestsRelations = relations(signatureRequests, ({ many }) => ({
  signers: many(documentSigners),
  records: many(signatureRecords),
  auditEvents: many(signatureAuditEvents),
}));

export const campusesRelations = relations(campuses, ({ many }) => ({
  departments: many(departments),
}));

export const departmentsRelations = relations(departments, ({ one, many }) => ({
  campus: one(campuses, {
    fields: [departments.campusId],
    references: [campuses.id],
  }),
  programmes: many(programmes),
}));

export const programmesRelations = relations(programmes, ({ one, many }) => ({
  department: one(departments, {
    fields: [programmes.departmentId],
    references: [departments.id],
  }),
  admissionRequirements: many(admissionRequirements),
}));

export const academicPeriodsRelations = relations(academicPeriods, ({ many }) => ({
  registrations: many(academicRegistrations),
}));

export const academicRegistrationsRelations = relations(academicRegistrations, ({ one }) => ({
  studentProfile: one(studentProfiles, {
    fields: [academicRegistrations.studentProfileId],
    references: [studentProfiles.id],
  }),
  academicPeriod: one(academicPeriods, {
    fields: [academicRegistrations.academicPeriodId],
    references: [academicPeriods.id],
  }),
}));

// ============================================================================
// 7. TEACHING, LESSON DELIVERY & STUDENT ATTENDANCE MANAGEMENT MODULE
// ============================================================================

export const teachingDocuments = pgTable('teaching_documents', {
  id: text('id').primaryKey(),
  assignmentId: text('assignment_id').notNull(),
  departmentId: text('department_id').notNull(),
  departmentName: text('department_name').notNull(),
  courseName: text('course_name').notNull(),
  classGroupId: text('class_group_id').notNull(),
  unitCode: text('unit_code').notNull(),
  unitTitle: text('unit_title').notNull(),
  academicYear: text('academic_year').notNull(),
  term: text('term').notNull(),
  category: text('category').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  status: text('status').notNull().default('DRAFT'), // DRAFT | SUBMITTED | APPROVED | RETURNED | ARCHIVED
  currentVersion: integer('current_version').notNull().default(1),
  uploadedById: text('uploaded_by_id').notNull(),
  uploadedByName: text('uploaded_by_name').notNull(),
  approvedById: text('approved_by_id'),
  approvedByName: text('approved_by_name'),
  approvalComments: text('approval_comments'),
  expiresAt: timestamp('expires_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const teachingDocumentVersions = pgTable('teaching_document_versions', {
  id: text('id').primaryKey(),
  documentId: text('document_id')
    .references(() => teachingDocuments.id, { onDelete: 'cascade' })
    .notNull(),
  versionNumber: integer('version_number').notNull(),
  fileName: text('file_name').notNull(),
  mimeType: text('mime_type').notNull(),
  fileSizeBytes: integer('file_size_bytes').notNull(),
  fileContentBase64: text('file_content_base64').notNull().default(''),
  changeSummary: text('change_summary').notNull().default('Initial upload'),
  uploadedById: text('uploaded_by_id').notNull(),
  uploadedByName: text('uploaded_by_name').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const teachingDocumentApprovals = pgTable('teaching_document_approvals', {
  id: text('id').primaryKey(),
  documentId: text('document_id')
    .references(() => teachingDocuments.id, { onDelete: 'cascade' })
    .notNull(),
  reviewerId: text('reviewer_id').notNull(),
  reviewerName: text('reviewer_name').notNull(),
  reviewerRole: text('reviewer_role').notNull(),
  decision: text('decision').notNull(), // APPROVED | RETURNED | SUBMITTED | ARCHIVED
  comment: text('comment'),
  decidedAt: timestamp('decided_at').defaultNow().notNull(),
});

export const schemesOfWork = pgTable('schemes_of_work', {
  id: text('id').primaryKey(),
  assignmentId: text('assignment_id').notNull(),
  departmentId: text('department_id').notNull(),
  unitCode: text('unit_code').notNull(),
  unitTitle: text('unit_title').notNull(),
  classGroupId: text('class_group_id').notNull(),
  academicYear: text('academic_year').notNull(),
  term: text('term').notNull(),
  title: text('title').notNull(),
  lecturerId: text('lecturer_id').notNull(),
  lecturerName: text('lecturer_name').notNull(),
  status: text('status').notNull().default('DRAFT'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const schemeOfWorkTopics = pgTable('scheme_of_work_topics', {
  id: text('id').primaryKey(),
  schemeId: text('scheme_id')
    .references(() => schemesOfWork.id, { onDelete: 'cascade' })
    .notNull(),
  weekNumber: integer('week_number').notNull(),
  plannedDate: text('planned_date').notNull(),
  topicTitle: text('topic_title').notNull(),
  subtopics: text('subtopics').notNull().default(''),
  learningOutcomes: text('learning_outcomes').notNull().default(''),
  activities: text('activities').notNull().default(''),
  resources: text('resources').notNull().default(''),
  covered: boolean('covered').notNull().default(false),
  actualCoveredDate: text('actual_covered_date'),
  lessonDeliveryId: text('lesson_delivery_id'),
  remarks: text('remarks'),
});

export const attendanceSessions = pgTable('attendance_sessions', {
  id: text('id').primaryKey(),
  assignmentId: text('assignment_id').notNull(),
  departmentId: text('department_id').notNull(),
  unitCode: text('unit_code').notNull(),
  unitTitle: text('unit_title').notNull(),
  classGroupId: text('class_group_id').notNull(),
  timetableEntryId: text('timetable_entry_id'),
  lecturerId: text('lecturer_id').notNull(),
  lecturerName: text('lecturer_name').notNull(),
  substituteLecturerId: text('substitute_lecturer_id'),
  substituteLecturerName: text('substitute_lecturer_name'),
  sessionDate: text('session_date').notNull(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  roomName: text('room_name').notNull(),
  qrToken: text('qr_token'),
  qrExpiresAt: timestamp('qr_expires_at'),
  locked: boolean('locked').notNull().default(false),
  submittedAt: timestamp('submitted_at'),
  totalStudents: integer('total_students').notNull().default(0),
  presentCount: integer('present_count').notNull().default(0),
  lateCount: integer('late_count').notNull().default(0),
  absentCount: integer('absent_count').notNull().default(0),
  excusedCount: integer('excused_count').notNull().default(0),
  attendanceRate: integer('attendance_rate').notNull().default(100),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const attendanceRecords = pgTable('attendance_records', {
  id: text('id').primaryKey(),
  sessionId: text('session_id')
    .references(() => attendanceSessions.id, { onDelete: 'cascade' })
    .notNull(),
  studentProfileId: text('student_profile_id'),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  status: text('status').notNull().default('PRESENT'), // PRESENT | LATE | ABSENT | EXCUSED
  method: text('method').notNull().default('ROLL_CALL'), // ROLL_CALL | QR_CHECKIN
  arrivalTime: text('arrival_time'),
  departureTime: text('departure_time'),
  remarks: text('remarks'),
  markedById: text('marked_by_id').notNull(),
  markedByName: text('marked_by_name').notNull(),
  markedAt: timestamp('marked_at').defaultNow().notNull(),
});

export const attendanceCorrections = pgTable('attendance_corrections', {
  id: text('id').primaryKey(),
  sessionId: text('session_id')
    .references(() => attendanceSessions.id, { onDelete: 'cascade' })
    .notNull(),
  recordId: text('record_id').notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  previousStatus: text('previous_status').notNull(),
  requestedStatus: text('requested_status').notNull(),
  reason: text('reason').notNull(),
  requestedById: text('requested_by_id').notNull(),
  requestedByName: text('requested_by_name').notNull(),
  status: text('status').notNull().default('PENDING'), // PENDING | APPROVED | REJECTED
  reviewedById: text('reviewed_by_id'),
  reviewedByName: text('reviewed_by_name'),
  reviewNote: text('review_note'),
  reviewedAt: timestamp('reviewed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const lessonDeliveryRecords = pgTable('lesson_delivery_records', {
  id: text('id').primaryKey(),
  assignmentId: text('assignment_id').notNull(),
  attendanceSessionId: text('attendance_session_id')
    .references(() => attendanceSessions.id, { onDelete: 'restrict' })
    .notNull(),
  timetableEntryId: text('timetable_entry_id'),
  schemeTopicId: text('scheme_topic_id'),
  academicYear: text('academic_year').notNull(),
  term: text('term').notNull(),
  departmentId: text('department_id').notNull(),
  departmentName: text('department_name').notNull(),
  courseName: text('course_name').notNull(),
  classGroupId: text('class_group_id').notNull(),
  unitCode: text('unit_code').notNull(),
  unitTitle: text('unit_title').notNull(),
  lecturerId: text('lecturer_id').notNull(),
  lecturerName: text('lecturer_name').notNull(),
  actualTrainerId: text('actual_trainer_id').notNull(),
  actualTrainerName: text('actual_trainer_name').notNull(),
  isSubstitute: boolean('is_substitute').notNull().default(false),
  lessonDate: text('lesson_date').notNull(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  durationMinutes: integer('duration_minutes').notNull().default(120),
  roomName: text('room_name').notNull(),
  plannedTopic: text('planned_topic').notNull(),
  actualTopicTaught: text('actual_topic_taught').notNull().default(''),
  subtopicsCovered: text('subtopics_covered').notNull().default(''),
  learningObjectivesAchieved: text('learning_objectives_achieved').notNull().default(''),
  teachingMethods: text('teaching_methods').notNull().default(''),
  practicalsDone: text('practicals_done').notNull().default(''),
  pagesOrSectionsCovered: text('pages_or_sections_covered').notNull().default(''),
  challengesFaced: text('challenges_faced').notNull().default(''),
  homeworkAssigned: text('homework_assigned').notNull().default(''),
  nextLessonPlan: text('next_lesson_plan').notNull().default(''),
  supportingDocumentIdsJson: jsonb('supporting_document_ids_json').$type<string[]>().notNull().default([]),
  trainerRemarks: text('trainer_remarks').notNull().default(''),
  status: text('status').notNull().default('SCHEDULED'), // SCHEDULED | CONDUCTED | PARTIALLY_CONDUCTED | NOT_CONDUCTED | RESCHEDULED
  hodReviewStatus: text('hod_review_status').notNull().default('PENDING'), // PENDING | VERIFIED | FLAGGED
  hodReviewerName: text('hod_reviewer_name'),
  hodReviewComments: text('hod_review_comments'),
  hodReviewedAt: timestamp('hod_reviewed_at'),
  submittedAt: timestamp('submitted_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const lessonObservations = pgTable('lesson_observations', {
  id: text('id').primaryKey(),
  lessonDeliveryId: text('lesson_delivery_id')
    .references(() => lessonDeliveryRecords.id, { onDelete: 'cascade' })
    .notNull(),
  unitCode: text('unit_code').notNull(),
  lecturerId: text('lecturer_id').notNull(),
  lecturerName: text('lecturer_name').notNull(),
  observerId: text('observer_id').notNull(),
  observerName: text('observer_name').notNull(),
  observerRole: text('observer_role').notNull(),
  observationDate: text('observation_date').notNull(),
  pedagogyScore: integer('pedagogy_score').notNull().default(4),
  preparationScore: integer('preparation_score').notNull().default(4),
  engagementScore: integer('engagement_score').notNull().default(4),
  strengths: text('strengths').notNull(),
  recommendations: text('recommendations').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const studentAbsenceCases = pgTable('student_absence_cases', {
  id: text('id').primaryKey(),
  attendanceSessionId: text('attendance_session_id')
    .references(() => attendanceSessions.id, { onDelete: 'cascade' })
    .notNull(),
  attendanceRecordId: text('attendance_record_id').notNull(),
  lessonDeliveryId: text('lesson_delivery_id'),
  studentProfileId: text('student_profile_id'),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  departmentId: text('department_id').notNull(),
  departmentName: text('department_name').notNull(),
  courseName: text('course_name').notNull(),
  unitCode: text('unit_code').notNull(),
  unitTitle: text('unit_title').notNull(),
  classGroupId: text('class_group_id').notNull(),
  lecturerId: text('lecturer_id').notNull(),
  lecturerName: text('lecturer_name').notNull(),
  absenceDate: text('absence_date').notNull(),
  consecutiveAbsenceCount: integer('consecutive_absence_count').notNull().default(1),
  unitAbsenceCount: integer('unit_absence_count').notNull().default(1),
  termAbsenceCount: integer('term_absence_count').notNull().default(1),
  status: text('status').notNull().default('AWAITING_EXPLANATION'),
  escalationLevel: text('escalation_level').notNull().default('NONE'), // NONE | LECTURER | HOD | PRINCIPAL
  assignedReviewerRole: text('assigned_reviewer_role').notNull().default('LECTURER'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const absenceExplanations = pgTable('absence_explanations', {
  id: text('id').primaryKey(),
  absenceCaseId: text('absence_case_id')
    .references(() => studentAbsenceCases.id, { onDelete: 'cascade' })
    .notNull(),
  source: text('source').notNull(), // STUDENT_PORTAL | TRAINER_VERBAL_ENTRY
  category: text('category').notNull(), // MEDICAL | FAMILY_EMERGENCY | OFFICIAL_DUTY | TRANSPORT | FINANCIAL | OTHER
  reasonText: text('reason_text').notNull(),
  trainerRecordedNote: text('trainer_recorded_note'),
  studentConfirmedAccuracy: boolean('student_confirmed_accuracy').notNull().default(false),
  studentConfirmedAt: timestamp('student_confirmed_at'),
  submittedById: text('submitted_by_id').notNull(),
  submittedByName: text('submitted_by_name').notNull(),
  submittedByRole: text('submitted_by_role').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const absenceEvidence = pgTable('absence_evidence', {
  id: text('id').primaryKey(),
  absenceCaseId: text('absence_case_id')
    .references(() => studentAbsenceCases.id, { onDelete: 'cascade' })
    .notNull(),
  fileName: text('file_name').notNull(),
  mimeType: text('mime_type').notNull(),
  fileSizeBytes: integer('file_size_bytes').notNull(),
  fileContentBase64: text('file_content_base64').notNull().default(''),
  description: text('description').notNull(),
  isConfidentialMedical: boolean('is_confidential_medical').notNull().default(true),
  uploadedById: text('uploaded_by_id').notNull(),
  uploadedByName: text('uploaded_by_name').notNull(),
  uploadedByRole: text('uploaded_by_role').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const absenceReviews = pgTable('absence_reviews', {
  id: text('id').primaryKey(),
  absenceCaseId: text('absence_case_id')
    .references(() => studentAbsenceCases.id, { onDelete: 'cascade' })
    .notNull(),
  reviewerId: text('reviewer_id').notNull(),
  reviewerName: text('reviewer_name').notNull(),
  reviewerRole: text('reviewer_role').notNull(),
  decision: text('decision').notNull(), // UNDER_REVIEW | RECOMMENDED | APPROVED | REJECTED | ESCALATED | CLOSED
  comment: text('comment').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const absenceEscalations = pgTable('absence_escalations', {
  id: text('id').primaryKey(),
  absenceCaseId: text('absence_case_id')
    .references(() => studentAbsenceCases.id, { onDelete: 'cascade' })
    .notNull(),
  fromRole: text('from_role').notNull(),
  toRole: text('to_role').notNull(),
  triggerRule: text('trigger_rule').notNull(),
  reason: text('reason').notNull(),
  escalatedById: text('escalated_by_id').notNull(),
  escalatedByName: text('escalated_by_name').notNull(),
  resolved: boolean('resolved').notNull().default(false),
  resolvedByName: text('resolved_by_name'),
  resolvedAt: timestamp('resolved_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const catchUpLessons = pgTable('catch_up_lessons', {
  id: text('id').primaryKey(),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  absenceCaseId: text('absence_case_id'),
  unitCode: text('unit_code').notNull(),
  unitTitle: text('unit_title').notNull(),
  missedLessonDate: text('missed_lesson_date').notNull(),
  scheduledDate: text('scheduled_date').notNull(),
  scheduledTime: text('scheduled_time').notNull(),
  trainerId: text('trainer_id').notNull(),
  trainerName: text('trainer_name').notNull(),
  roomOrLink: text('room_or_link').notNull(),
  materialsAttached: text('materials_attached').notNull().default(''),
  status: text('status').notNull().default('SCHEDULED'), // SCHEDULED | COMPLETED | MISSED
  completionNotes: text('completion_notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const academicInterventions = pgTable('academic_interventions', {
  id: text('id').primaryKey(),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  unitCode: text('unit_code').notNull(),
  departmentId: text('department_id').notNull(),
  triggerReason: text('trigger_reason').notNull(),
  interventionPlan: text('intervention_plan').notNull(),
  ownerId: text('owner_id').notNull(),
  ownerName: text('owner_name').notNull(),
  status: text('status').notNull().default('OPEN'), // OPEN | IN_PROGRESS | COMPLETED
  followUpDate: text('follow_up_date').notNull(),
  outcomeNotes: text('outcome_notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const attendancePolicies = pgTable('attendance_policies', {
  id: text('id').primaryKey(),
  policyName: text('policy_name').notNull().default('HI-TECH College Official Attendance & Teaching Governance Policy'),
  minimumExamAttendancePct: integer('minimum_exam_attendance_pct').notNull().default(75),
  lateThresholdMinutes: integer('late_threshold_minutes').notNull().default(15),
  consecutiveAbsenceTrainerAlert: integer('consecutive_absence_trainer_alert').notNull().default(2),
  unitAbsenceHodAlert: integer('unit_absence_hod_alert').notNull().default(3),
  termAbsenceHodEscalation: integer('term_absence_hod_escalation').notNull().default(5),
  unresolvedPrincipalEscalation: integer('unresolved_principal_escalation').notNull().default(6),
  lessonRecordOverdueHours: integer('lesson_record_overdue_hours').notNull().default(24),
  allowQrCheckIn: boolean('allow_qr_check_in').notNull().default(true),
  qrValidityMinutes: integer('qr_validity_minutes').notNull().default(15),
  updatedByName: text('updated_by_name').notNull().default('Dr. Samuel Karanja'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const attendanceAlerts = pgTable('attendance_alerts', {
  id: text('id').primaryKey(),
  targetRole: text('target_role').notNull(), // STUDENT | LECTURER | HOD | REGISTRAR | PRINCIPAL | STUDENT_AFFAIRS
  targetUserId: text('target_user_id'),
  targetStudentRegNo: text('target_student_reg_no'),
  departmentId: text('department_id'),
  severity: text('severity').notNull().default('WARNING'), // INFO | WARNING | CRITICAL
  category: text('category').notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  relatedEntityId: text('related_entity_id'),
  read: boolean('read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const teachingAuditLogs = pgTable('teaching_audit_logs', {
  id: text('id').primaryKey(),
  actorId: text('actor_id').notNull(),
  actorName: text('actor_name').notNull(),
  actorRole: text('actor_role').notNull(),
  action: text('action').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id').notNull(),
  detail: text('detail').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ============================================================
// PUBLIC & STAFF EVENTS MANAGEMENT + REGISTRATION SYSTEM
// ============================================================

export const collegeEvents = pgTable('college_events', {
  id: text('id').primaryKey(),
  eventCode: text('event_code').notNull().unique(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  shortDescription: text('short_description').notNull(),
  fullDescription: text('full_description').notNull(),
  eventDate: text('event_date').notNull(),
  endDate: text('end_date').notNull(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  timezone: text('timezone').notNull().default('Africa/Nairobi'),
  isMultiDay: boolean('is_multi_day').notNull().default(false),
  recurrencePattern: text('recurrence_pattern').notNull().default('NONE'),
  campus: text('campus').notNull().default('Nairobi Main Campus'),
  venueId: text('venue_id'),
  venue: text('venue').notNull(),
  building: text('building').notNull().default(''),
  room: text('room').notNull().default(''),
  mapsLink: text('maps_link').notNull().default(''),
  onlinePlatform: text('online_platform').notNull().default(''),
  accessibilityInfo: text('accessibility_info').notNull().default(''),
  parkingInfo: text('parking_info').notNull().default(''),
  mode: text('mode').notNull().default('PHYSICAL'),
  meetingUrl: text('meeting_url').notNull().default(''),
  organisingDepartmentId: text('organising_department_id'),
  organisingDepartmentName: text('organising_department_name').notNull(),
  organizerName: text('organizer_name').notNull(),
  contactEmail: text('contact_email').notNull(),
  contactPhone: text('contact_phone').notNull(),
  showContactPhonePublicly: boolean('show_contact_phone_publicly').notNull().default(true),
  targetAudience: text('target_audience').notNull(),
  requirements: text('requirements').notNull().default(''),
  language: text('language').notNull().default('English'),
  tags: jsonb('tags').$type<string[]>().notNull().default([]),
  visibility: text('visibility').notNull().default('PUBLIC'),
  audienceRestriction: text('audience_restriction').notNull().default('PUBLIC'),
  capacity: integer('capacity').notNull().default(100),
  waitlistCapacity: integer('waitlist_capacity').notNull().default(25),
  registeredCount: integer('registered_count').notNull().default(0),
  waitlistCount: integer('waitlist_count').notNull().default(0),
  checkedInCount: integer('checked_in_count').notNull().default(0),
  checkedOutCount: integer('checked_out_count').notNull().default(0),
  registrationOpenDate: text('registration_open_date').notNull().default(''),
  registrationDeadline: text('registration_deadline').notNull(),
  isPaid: boolean('is_paid').notNull().default(false),
  feeAmount: integer('fee_amount').notNull().default(0),
  studentFeeAmount: integer('student_fee_amount').notNull().default(0),
  feeCurrency: text('fee_currency').notNull().default('KES'),
  requiresApproval: boolean('requires_approval').notNull().default(false),
  allowWaitlist: boolean('allow_waitlist').notNull().default(true),
  allowSelfCancel: boolean('allow_self_cancel').notNull().default(true),
  reminderHours: jsonb('reminder_hours').$type<number[]>().notNull().default([24, 2]),
  confirmationMessage: text('confirmation_message').notNull().default(''),
  certificateEnabled: boolean('certificate_enabled').notNull().default(false),
  certificateType: text('certificate_type').notNull().default('Certificate of Participation'),
  certificateMinAttendance: boolean('certificate_min_attendance').notNull().default(true),
  feedbackEnabled: boolean('feedback_enabled').notNull().default(true),
  bannerImageUrl: text('banner_image_url').notNull().default(''),
  featured: boolean('featured').notNull().default(false),
  status: text('status').notNull().default('DRAFT'),
  isPublished: boolean('is_published').notNull().default(false),
  createdById: text('created_by_id').notNull(),
  createdByName: text('created_by_name').notNull(),
  approvedById: text('approved_by_id'),
  approvedByName: text('approved_by_name'),
  approvedAt: timestamp('approved_at'),
  publishedById: text('published_by_id'),
  publishedByName: text('published_by_name'),
  publishedAt: timestamp('published_at'),
  cancelledReason: text('cancelled_reason'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const collegeEventSchedules = pgTable('college_event_schedules', {
  id: text('id').primaryKey(),
  eventId: text('event_id')
    .references(() => collegeEvents.id, { onDelete: 'cascade' })
    .notNull(),
  dayNumber: integer('day_number').notNull().default(1),
  timeRange: text('time_range').notNull(),
  title: text('title').notNull(),
  speakerName: text('speaker_name').notNull().default(''),
  location: text('location').notNull().default(''),
  description: text('description').notNull().default(''),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const collegeEventSpeakers = pgTable('college_event_speakers', {
  id: text('id').primaryKey(),
  eventId: text('event_id')
    .references(() => collegeEvents.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  roleTitle: text('role_title').notNull(),
  speakerRole: text('speaker_role').notNull().default('Guest Speaker'),
  organization: text('organization').notNull().default('HI-TECH College'),
  bio: text('bio').notNull().default(''),
  photoUrl: text('photo_url').notNull().default(''),
  confirmationStatus: text('confirmation_status').notNull().default('CONFIRMED'),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const collegeEventRegistrations = pgTable('college_event_registrations', {
  id: text('id').primaryKey(),
  eventId: text('event_id')
    .references(() => collegeEvents.id, { onDelete: 'cascade' })
    .notNull(),
  registrationNumber: text('registration_number').notNull().unique(),
  lookupTokenHash: text('lookup_token_hash').notNull(),
  qrToken: text('qr_token').notNull().unique(),
  fullName: text('full_name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  participantCategory: text('participant_category').notNull(),
  organizationOrInstitution: text('organization_or_institution').notNull().default(''),
  studentOrStaffNumber: text('student_or_staff_number').notNull().default(''),
  attendanceMode: text('attendance_mode').notNull().default('PHYSICAL'),
  ticketType: text('ticket_type').notNull().default('General Admission'),
  paymentStatus: text('payment_status').notNull().default('PAID'),
  amountDue: integer('amount_due').notNull().default(0),
  amountPaid: integer('amount_paid').notNull().default(0),
  specialRequirements: text('special_requirements').notNull().default(''),
  consentAccepted: boolean('consent_accepted').notNull().default(true),
  status: text('status').notNull().default('CONFIRMED'),
  checkedIn: boolean('checked_in').notNull().default(false),
  checkedInAt: timestamp('checked_in_at'),
  checkedInById: text('checked_in_by_id'),
  checkedInByName: text('checked_in_by_name'),
  checkedOut: boolean('checked_out').notNull().default(false),
  checkedOutAt: timestamp('checked_out_at'),
  reviewedByName: text('reviewed_by_name'),
  reviewNote: text('review_note'),
  organiserNotes: text('organiser_notes').notNull().default(''),
  certificateCode: text('certificate_code'),
  registeredAt: timestamp('registered_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const collegeEventVenues = pgTable('college_event_venues', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  campus: text('campus').notNull(),
  building: text('building').notNull(),
  venueType: text('venue_type').notNull(),
  capacity: integer('capacity').notNull().default(100),
  seatingLayout: text('seating_layout').notNull().default(''),
  resources: jsonb('resources').$type<string[]>().notNull().default([]),
  accessibilityFeatures: text('accessibility_features').notNull().default(''),
  maintenanceStatus: text('maintenance_status').notNull().default('AVAILABLE'),
});

export const collegeEventPayments = pgTable('college_event_payments', {
  id: text('id').primaryKey(),
  eventId: text('event_id')
    .references(() => collegeEvents.id, { onDelete: 'cascade' })
    .notNull(),
  registrationId: text('registration_id')
    .references(() => collegeEventRegistrations.id, { onDelete: 'cascade' })
    .notNull(),
  registrationNumber: text('registration_number').notNull(),
  participantName: text('participant_name').notNull(),
  participantEmail: text('participant_email').notNull(),
  ticketType: text('ticket_type').notNull(),
  amount: integer('amount').notNull().default(0),
  currency: text('currency').notNull().default('KES'),
  method: text('method').notNull().default('MPESA'),
  transactionRef: text('transaction_ref').notNull(),
  status: text('status').notNull().default('PENDING'),
  verifiedById: text('verified_by_id'),
  verifiedByName: text('verified_by_name'),
  verifiedAt: timestamp('verified_at'),
  refundReason: text('refund_reason'),
  refundedAt: timestamp('refunded_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const collegeEventInvitations = pgTable('college_event_invitations', {
  id: text('id').primaryKey(),
  eventId: text('event_id')
    .references(() => collegeEvents.id, { onDelete: 'cascade' })
    .notNull(),
  invitationCode: text('invitation_code').notNull().unique(),
  inviteeName: text('invitee_name').notNull(),
  inviteeEmail: text('invitee_email').notNull(),
  inviteePhone: text('invitee_phone').notNull().default(''),
  groupName: text('group_name').notNull().default(''),
  status: text('status').notNull().default('SENT'),
  expiresAt: text('expires_at').notNull(),
  convertedRegistrationId: text('converted_registration_id'),
  invitedByName: text('invited_by_name').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const collegeEventFeedbacks = pgTable('college_event_feedbacks', {
  id: text('id').primaryKey(),
  eventId: text('event_id')
    .references(() => collegeEvents.id, { onDelete: 'cascade' })
    .notNull(),
  registrationId: text('registration_id'),
  respondentName: text('respondent_name').notNull(),
  isAnonymous: boolean('is_anonymous').notNull().default(false),
  overallRating: integer('overall_rating').notNull(),
  speakerRating: integer('speaker_rating').notNull(),
  organisationRating: integer('organisation_rating').notNull(),
  venueRating: integer('venue_rating').notNull(),
  recommendNps: integer('recommend_nps').notNull(),
  comments: text('comments').notNull().default(''),
  futureTopicInterest: text('future_topic_interest').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const collegeEventCertificates = pgTable('college_event_certificates', {
  id: text('id').primaryKey(),
  eventId: text('event_id')
    .references(() => collegeEvents.id, { onDelete: 'cascade' })
    .notNull(),
  registrationId: text('registration_id')
    .references(() => collegeEventRegistrations.id, { onDelete: 'cascade' })
    .notNull(),
  certificateNumber: text('certificate_number').notNull().unique(),
  verificationCode: text('verification_code').notNull().unique(),
  participantName: text('participant_name').notNull(),
  participantEmail: text('participant_email').notNull(),
  certificateType: text('certificate_type').notNull(),
  status: text('status').notNull().default('ISSUED'),
  issuedAt: timestamp('issued_at').defaultNow().notNull(),
  issuedByName: text('issued_by_name').notNull(),
  revokedReason: text('revoked_reason'),
});

export const collegeEventMedia = pgTable('college_event_media', {
  id: text('id').primaryKey(),
  eventId: text('event_id')
    .references(() => collegeEvents.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  mediaType: text('media_type').notNull(),
  url: text('url').notNull(),
  caption: text('caption').notNull().default(''),
  altText: text('alt_text').notNull().default(''),
  visibility: text('visibility').notNull().default('PUBLIC'),
  consentVerified: boolean('consent_verified').notNull().default(true),
  uploadedByName: text('uploaded_by_name').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const collegeEventSettings = pgTable('college_event_settings', {
  id: text('id').primaryKey(),
  defaultCurrency: text('default_currency').notNull().default('KES'),
  defaultTimezone: text('default_timezone').notNull().default('Africa/Nairobi'),
  autoGenerateTickets: boolean('auto_generate_tickets').notNull().default(true),
  allowGuestRegistration: boolean('allow_guest_registration').notNull().default(true),
  requireFeedbackConsent: boolean('require_feedback_consent').notNull().default(true),
  defaultReminderHours: jsonb('default_reminder_hours').$type<number[]>().notNull().default([48, 24, 2]),
  dataRetentionDays: integer('data_retention_days').notNull().default(365),
  updatedByName: text('updated_by_name').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const collegeEventNotifications = pgTable('college_event_notifications', {
  id: text('id').primaryKey(),
  eventId: text('event_id')
    .references(() => collegeEvents.id, { onDelete: 'cascade' })
    .notNull(),
  registrationId: text('registration_id'),
  channel: text('channel').notNull().default('EMAIL'),
  recipientName: text('recipient_name').notNull(),
  recipientTarget: text('recipient_target').notNull(),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  status: text('status').notNull().default('DISPATCHED'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const collegeEventAuditLogs = pgTable('college_event_audit_logs', {
  id: text('id').primaryKey(),
  eventId: text('event_id').notNull(),
  actorId: text('actor_id').notNull(),
  actorName: text('actor_name').notNull(),
  actorRole: text('actor_role').notNull(),
  action: text('action').notNull(),
  detail: text('detail').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ============================================================================
// 9. SECURE ONLINE EXAMINATION & PROCTORING MODULE
// ============================================================================

export const secureExamDefinitions = pgTable('secure_exam_definitions', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  title: text('title').notNull(),
  subject: text('subject').notNull(),
  unitCode: text('unit_code').notNull(),
  durationMinutes: integer('duration_minutes').notNull(),
  totalMarks: integer('total_marks').notNull(),
  passMarks: integer('pass_marks').notNull().default(0),
  isPublished: boolean('is_published').notNull().default(false),
  startsAt: text('starts_at').notNull(),
  endsAt: text('ends_at').notNull(),
  maxAttempts: integer('max_attempts').notNull().default(1),
  instructions: jsonb('instructions').$type<string[]>().notNull().default([]),
  securityPolicy: jsonb('security_policy').$type<Record<string, unknown>>().notNull(),
  questions: jsonb('questions').$type<Record<string, unknown>[]>().notNull().default([]),
  deliveryMode: text('delivery_mode').notNull().default('ONLINE'),
  sourceDocumentName: text('source_document_name'),
  createdById: text('created_by_id'),
  createdByName: text('created_by_name'),
  updatedAt: text('updated_at').notNull(),
});

export const secureExamSessions = pgTable('secure_exam_sessions', {
  id: text('id').primaryKey(),
  examId: text('exam_id')
    .references(() => secureExamDefinitions.id, { onDelete: 'cascade' })
    .notNull(),
  studentId: text('student_id').notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  attemptNumber: integer('attempt_number').notNull().default(1),
  status: text('status').notNull().default('ACTIVE'),
  startedAt: text('started_at').notNull(),
  expiresAt: text('expires_at').notNull(),
  submittedAt: text('submitted_at'),
  lastSavedAt: text('last_saved_at'),
  lastHeartbeatAt: text('last_heartbeat_at'),
  connectionLost: boolean('connection_lost').notNull().default(false),
  terminationReason: text('termination_reason'),
  terminatedBy: text('terminated_by'),
  totalMarksAwarded: integer('total_marks_awarded'),
  timeAdjustments: jsonb('time_adjustments').$type<Record<string, unknown>[]>().default([]),
  answers: jsonb('answers').$type<Record<string, unknown>[]>().notNull().default([]),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const secureExamSecurityEvents = pgTable('secure_exam_security_events', {
  id: text('id').primaryKey(),
  sessionId: text('session_id')
    .references(() => secureExamSessions.id, { onDelete: 'cascade' })
    .notNull(),
  eventType: text('event_type').notNull(),
  occurredAt: text('occurred_at').notNull(),
  receivedAt: text('received_at').notNull(),
  details: text('details'),
  responseTriggered: text('response_triggered').notNull(),
});

export const secureExamIncidents = pgTable('secure_exam_incidents', {
  id: text('id').primaryKey(),
  sessionId: text('session_id')
    .references(() => secureExamSessions.id, { onDelete: 'cascade' })
    .notNull(),
  examId: text('exam_id').notNull(),
  examTitle: text('exam_title').notNull(),
  studentId: text('student_id').notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  status: text('status').notNull().default('OPEN'),
  severity: text('severity').notNull().default('MEDIUM'),
  summary: text('summary').notNull(),
  eventCount: integer('event_count').notNull().default(1),
  reviewedById: text('reviewed_by_id'),
  reviewedByName: text('reviewed_by_name'),
  reviewerNotes: text('reviewer_notes'),
  reviewedAt: text('reviewed_at'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const secureExamMessages = pgTable('secure_exam_messages', {
  id: text('id').primaryKey(),
  sessionId: text('session_id')
    .references(() => secureExamSessions.id, { onDelete: 'cascade' })
    .notNull(),
  examId: text('exam_id').notNull(),
  examTitle: text('exam_title').notNull(),
  studentId: text('student_id').notNull(),
  studentName: text('student_name').notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  senderRole: text('sender_role').notNull(),
  senderId: text('sender_id').notNull(),
  senderName: text('sender_name').notNull(),
  kind: text('kind').notNull(),
  priority: text('priority').notNull().default('NORMAL'),
  body: text('body').notNull(),
  createdAt: text('created_at').notNull(),
  readByStudent: boolean('read_by_student').notNull().default(false),
  readBySupervisor: boolean('read_by_supervisor').notNull().default(false),
});

export const secureExamAuditLogs = pgTable('secure_exam_audit_logs', {
  id: text('id').primaryKey(),
  sessionId: text('session_id'),
  examId: text('exam_id'),
  actorId: text('actor_id').notNull(),
  actorName: text('actor_name').notNull(),
  action: text('action').notNull(),
  detail: text('detail').notNull(),
  timestampIso: text('timestamp_iso').notNull(),
});

// ============================================================================
// 10. STUDENT FEES, LEDGER & M-PESA FINANCE MODULE
// ============================================================================

export const financeStudentAccounts = pgTable('finance_student_accounts', {
  studentId: text('student_id').primaryKey(),
  studentRegNo: text('student_reg_no').notNull().unique(),
  studentName: text('student_name').notNull(),
  programme: text('programme').notNull(),
  academicYear: text('academic_year').notNull(),
  termLabel: text('term_label').notNull(),
  totalFees: integer('total_fees').notNull().default(0),
  nextInstalmentAmount: integer('next_instalment_amount').notNull().default(0),
  nextInstalmentDueDate: text('next_instalment_due_date').notNull(),
  sponsorshipStatus: text('sponsorship_status').notNull().default('Self-Sponsored'),
  updatedAt: text('updated_at').notNull(),
});

export const financeLedgerCharges = pgTable('finance_ledger_charges', {
  id: text('id').primaryKey(),
  studentId: text('student_id').notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  termLabel: text('term_label').notNull(),
  academicYear: text('academic_year').notNull(),
  category: text('category').notNull(),
  description: text('description').notNull(),
  amount: integer('amount').notNull(),
  postedAt: text('posted_at').notNull(),
});

export const financePayments = pgTable('finance_payments', {
  id: text('id').primaryKey(),
  studentId: text('student_id').notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  method: text('method').notNull(),
  channelLabel: text('channel_label').notNull(),
  referenceNumber: text('reference_number').notNull(),
  idempotencyKey: text('idempotency_key'),
  phoneNumber: text('phone_number'),
  bankName: text('bank_name'),
  amount: integer('amount').notNull(),
  status: text('status').notNull().default('PENDING'),
  description: text('description').notNull(),
  receiptId: text('receipt_id'),
  receiptNumber: text('receipt_number'),
  failureReason: text('failure_reason'),
  verifiedById: text('verified_by_id'),
  verifiedByName: text('verified_by_name'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  paidAt: text('paid_at'),
});

export const mpesaTransactions = pgTable('mpesa_transactions', {
  id: text('id').primaryKey(),
  paymentId: text('payment_id').notNull(),
  studentId: text('student_id').notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  phoneNumber: text('phone_number').notNull(),
  amount: integer('amount').notNull(),
  accountReference: text('account_reference').notNull(),
  transactionDesc: text('transaction_desc').notNull(),
  merchantRequestId: text('merchant_request_id').notNull(),
  checkoutRequestId: text('checkout_request_id').notNull().unique(),
  mpesaReceiptNumber: text('mpesa_receipt_number'),
  transactionDate: text('transaction_date'),
  resultCode: integer('result_code'),
  resultDesc: text('result_desc'),
  status: text('status').notNull().default('PENDING'),
  mode: text('mode').notNull().default('SANDBOX_SIMULATOR'),
  callbackReceivedAt: text('callback_received_at'),
  rawCallback: jsonb('raw_callback').$type<unknown>(),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const financeReceipts = pgTable('finance_receipts', {
  id: text('id').primaryKey(),
  receiptNumber: text('receipt_number').notNull().unique(),
  paymentId: text('payment_id').notNull(),
  studentId: text('student_id').notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  programme: text('programme').notNull(),
  academicYear: text('academic_year').notNull(),
  termLabel: text('term_label').notNull(),
  method: text('method').notNull(),
  referenceNumber: text('reference_number').notNull(),
  amount: integer('amount').notNull(),
  description: text('description').notNull(),
  verificationCode: text('verification_code').notNull().unique(),
  issuedAt: text('issued_at').notNull(),
});

export const financeFeeStructures = pgTable('finance_fee_structures', {
  id: text('id').primaryKey(),
  programmeCode: text('programme_code').notNull(),
  programmeName: text('programme_name').notNull(),
  academicYear: text('academic_year').notNull(),
  termLabel: text('term_label').notNull(),
  items: jsonb('items').$type<{ code: string; label: string; amount: number }[]>().notNull().default([]),
  totalAmount: integer('total_amount').notNull(),
  active: boolean('active').notNull().default(true),
});

export const financePaymentPlans = pgTable('finance_payment_plans', {
  id: text('id').primaryKey(),
  studentId: text('student_id').notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  termLabel: text('term_label').notNull(),
  totalCoveredAmount: integer('total_covered_amount').notNull(),
  instalments: jsonb('instalments').$type<Record<string, unknown>[]>().notNull().default([]),
  status: text('status').notNull().default('PENDING_APPROVAL'),
  requestedNotes: text('requested_notes'),
  reviewerNotes: text('reviewer_notes'),
  reviewedByName: text('reviewed_by_name'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const financeClearances = pgTable('finance_clearances', {
  id: text('id').primaryKey(),
  studentId: text('student_id').notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  category: text('category').notNull(),
  label: text('label').notNull(),
  thresholdPercent: integer('threshold_percent').notNull(),
  status: text('status').notNull(),
  requirementNote: text('requirement_note').notNull(),
  checkedAt: text('checked_at').notNull(),
  checkedBy: text('checked_by').notNull(),
});

export const financeRefundRequests = pgTable('finance_refund_requests', {
  id: text('id').primaryKey(),
  studentId: text('student_id').notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  amount: integer('amount').notNull(),
  reason: text('reason').notNull(),
  payoutChannel: text('payout_channel').notNull(),
  payoutAccount: text('payout_account').notNull(),
  supportingReference: text('supporting_reference'),
  status: text('status').notNull().default('PENDING'),
  reviewerNotes: text('reviewer_notes'),
  reviewedByName: text('reviewed_by_name'),
  reviewedAt: text('reviewed_at'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const financeAuditLogs = pgTable('finance_audit_logs', {
  id: text('id').primaryKey(),
  actorId: text('actor_id').notNull(),
  actorName: text('actor_name').notNull(),
  actorRole: text('actor_role').notNull(),
  studentRegNo: text('student_reg_no'),
  action: text('action').notNull(),
  detail: text('detail').notNull(),
  createdAt: text('created_at').notNull(),
});

// ============================================================================
// 10B. ADMISSIONS APPLICATIONS (PRIORITY 1 — FEAT-013 / FEAT-004)
// ============================================================================

export const admissionsApplications = pgTable('admissions_applications', {
  id: text('id').primaryKey(),
  applicationNumber: text('application_number').notNull().unique(),
  applicantName: text('applicant_name').notNull(),
  firstName: text('first_name').notNull(),
  lastName: text('last_name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  nationalIdOrIndex: text('national_id_or_index').notNull(),
  programmeName: text('programme_name').notNull(),
  departmentName: text('department_name'),
  campusName: text('campus_name').notNull(),
  intakeName: text('intake_name').notNull(),
  studyMode: text('study_mode').notNull(),
  meanGrade: text('mean_grade').notNull(),
  status: text('status').notNull(), // DRAFT | SUBMITTED | UNDER_REVIEW | DOCUMENTS_REQUIRED | APPROVED | OFFER_SENT | OFFER_ACCEPTED | REJECTED | WITHDRAWN | REGISTERED
  missingDocumentsNote: text('missing_documents_note'),
  documents: jsonb('documents').$type<{ name: string; status: 'VERIFIED' | 'PENDING' | 'MISSING' }[]>().notNull().default([]),
  offerLetterRef: text('offer_letter_ref'),
  offerIssuedAt: timestamp('offer_issued_at'),
  acceptedAt: timestamp('accepted_at'),
  reviewedByName: text('reviewed_by_name'),
  approvedByName: text('approved_by_name'),
  generatedStudentRegNo: text('generated_student_reg_no'),
  linkedStudentId: text('linked_student_id').references(() => studentProfiles.id, { onDelete: 'set null' }),
  referralCode: text('referral_code'),
  submittedAt: timestamp('submitted_at').notNull(),
  updatedAt: timestamp('updated_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => [
  index('admissions_app_email_idx').on(table.email),
  index('admissions_app_referral_code_idx').on(table.referralCode),
]);

// ============================================================================
// 10C. ADMISSION REQUIREMENTS (PER PROGRAMME)
// ============================================================================

export const admissionRequirements = pgTable('admission_requirements', {
  id: text('id').primaryKey(),
  programmeId: text('programme_id')
    .references(() => programmes.id, { onDelete: 'cascade' })
    .notNull(),
  requirementType: text('requirement_type').notNull(), // ACADEMIC | DOCUMENT | OTHER
  requirementName: text('requirement_name').notNull(),
  description: text('description'),
  isMandatory: boolean('is_mandatory').notNull().default(true),
  minimumGrade: text('minimum_grade'), // e.g., 'C+' for KCSE
  subjectRequirements: jsonb('subject_requirements').$type<Array<{ subject: string; minimumGrade: string }>>().default([]),
  acceptedAlternatives: text('accepted_alternatives'),
  displayOrder: integer('display_order').notNull().default(0),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => [index('admission_req_programme_idx').on(table.programmeId)]);

// ============================================================================
// 10D. ADMISSION DOCUMENTS (PER APPLICATION)
// ============================================================================

export const admissionDocuments = pgTable('admission_documents', {
  id: text('id').primaryKey(),
  applicationId: text('application_id')
    .references(() => admissionsApplications.id, { onDelete: 'cascade' })
    .notNull(),
  requirementId: text('requirement_id')
    .references(() => admissionRequirements.id, { onDelete: 'set null' }),
  documentType: text('document_type').notNull(), // KCSE_SLIP | NATIONAL_ID | PASSPORT_PHOTO | BIRTH_CERT | TRANSCRIPT | OTHER
  fileName: text('file_name').notNull(),
  mimeType: text('mime_type').notNull(),
  fileSizeBytes: integer('file_size_bytes').notNull(),
  fileContentBase64: text('file_content_base64').notNull().default(''),
  status: text('status').notNull().default('PENDING'), // PENDING | VERIFIED | REJECTED | MISSING
  verifiedById: text('verified_by_id'),
  verifiedByName: text('verified_by_name'),
  verifiedAt: timestamp('verified_at'),
  rejectionReason: text('rejection_reason'),
  uploadedById: text('uploaded_by_id').notNull(),
  uploadedByName: text('uploaded_by_name').notNull(),
  uploadedAt: timestamp('uploaded_at').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => [
  index('admission_doc_app_idx').on(table.applicationId),
  index('admission_doc_req_idx').on(table.requirementId),
]);

// ============================================================================
// 10E. ADMISSION DECISIONS (PER APPLICATION)
// ============================================================================

export const admissionDecisions = pgTable('admission_decisions', {
  id: text('id').primaryKey(),
  applicationId: text('application_id')
    .references(() => admissionsApplications.id, { onDelete: 'cascade' })
    .notNull(),
  decision: text('decision').notNull(), // APPROVED | REJECTED | CONDITIONAL | DEFERRED | WAITLISTED
  reason: text('reason'),
  conditions: text('conditions'),
  decidedById: text('decided_by_id').notNull(),
  decidedByName: text('decided_by_name').notNull(),
  decidedByRole: text('decided_by_role').notNull(),
  effectiveAt: timestamp('effective_at'),
  offerLetterRef: text('offer_letter_ref'),
  offerExpiresAt: timestamp('offer_expires_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => [index('admission_dec_app_idx').on(table.applicationId)]);

export const admissionRequirementsRelations = relations(admissionRequirements, ({ one, many }) => ({
  programme: one(programmes, {
    fields: [admissionRequirements.programmeId],
    references: [programmes.id],
  }),
  documents: many(admissionDocuments),
}));

export const admissionDocumentsRelations = relations(admissionDocuments, ({ one }) => ({
  application: one(admissionsApplications, {
    fields: [admissionDocuments.applicationId],
    references: [admissionsApplications.id],
  }),
  requirement: one(admissionRequirements, {
    fields: [admissionDocuments.requirementId],
    references: [admissionRequirements.id],
  }),
}));

export const admissionDecisionsRelations = relations(admissionDecisions, ({ one }) => ({
  application: one(admissionsApplications, {
    fields: [admissionDecisions.applicationId],
    references: [admissionsApplications.id],
  }),
}));

export const admissionsApplicationsRelations = relations(admissionsApplications, ({ one, many }) => ({
  documents: many(admissionDocuments),
  decisions: many(admissionDecisions),
  linkedStudent: one(studentProfiles, {
    fields: [admissionsApplications.linkedStudentId],
    references: [studentProfiles.id],
  }),
}));

// ============================================================================
// 11. UNIFIED PORTAL STATE SNAPSHOTS (DURABLE CLOUD SQL BACKUP FOR STORE)
// ============================================================================

export const portalStateSnapshots = pgTable('portal_state_snapshots', {
  snapshotKey: text('snapshot_key').primaryKey(),
  payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ============================================================================
// 12. MIGRATION LEDGER & DOCUMENT SIGNATURE EVENTS
// ============================================================================

export const migrationRuns = pgTable('migration_runs', {
  id: text('id').primaryKey(),
  migrationKey: text('migration_key').notNull().unique(),
  sourceSnapshotHash: text('source_snapshot_hash').notNull(),
  status: text('status').notNull().default('RUNNING'),
  sourceCounts: jsonb('source_counts').$type<Record<string, number>>().notNull().default({}),
  destinationCounts: jsonb('destination_counts').$type<Record<string, number>>().notNull().default({}),
  conflictCount: integer('conflict_count').notNull().default(0),
  errorMessage: text('error_message'),
  startedAt: timestamp('started_at').defaultNow().notNull(),
  completedAt: timestamp('completed_at'),
});

export const documentSignatureEvents = pgTable('document_signature_events', {
  id: text('id').primaryKey(),
  documentId: text('document_id').notNull(),
  signerId: text('signer_id').notNull(),
  signerName: text('signer_name').notNull(),
  signerTitle: text('signer_title').notNull(),
  signatureTitle: text('signature_title').notNull(),
  signatureDigest: text('signature_digest').notNull().unique(),
  signedAt: text('signed_at').notNull(),
  source: text('source').notNull().default('PORTAL_STORE'),
});

// ============================================================================
// 12. CENTRALISED DOCUMENT MANAGEMENT SYSTEM (DMS) — 12 TABLES
// ============================================================================
// (remote additions below)
export const documentCategories = pgTable('document_categories', {
  code: text('code').primaryKey(),
  name: text('name').notNull(),
  moduleKey: text('module_key').notNull(), // STUDENT | LECTURER | EXAMINATION | ADMISSIONS_REGISTRAR | FINANCE | HR | ADMIN_GOVERNANCE | LIBRARY | EVENTS
  description: text('description').notNull(),
  allowedMimeTypes: jsonb('allowed_mime_types').$type<string[]>().notNull().default([]),
  maxSizeMb: integer('max_size_mb').notNull().default(10),
  defaultConfidentiality: text('default_confidentiality').notNull().default('INTERNAL'),
  approvalRequired: boolean('approval_required').notNull().default(true),
  isUnpublishedExamProtected: boolean('is_unpublished_exam_protected').notNull().default(false),
  active: boolean('active').notNull().default(true),
  createdAt: text('created_at').notNull(),
});

export const documents = pgTable('documents', {
  id: text('id').primaryKey(),
  documentNumber: text('document_number'),
  referenceNumber: text('reference_number'),
  title: text('title').notNull(),
  categoryCode: text('category_code').notNull(),
  moduleKey: text('module_key').notNull().default('ADMIN_GOVERNANCE'),
  originalFileName: text('original_file_name'),
  storagePath: text('storage_path'),
  mimeType: text('mime_type'),
  fileSizeBytes: integer('file_size_bytes').notNull().default(0),
  checksumSha256: text('checksum_sha256'),
  scanStatus: text('scan_status').notNull().default('VERIFIED_CLEAN'),
  description: text('description'),
  subjectLine: text('subject_line').notNull(),
  bodyContent: text('body_content').notNull(),
  metadataFields: jsonb('metadata_fields').$type<Record<string, string>>().notNull().default({}),
  design: jsonb('design').$type<Record<string, unknown>>().notNull().default({}),
  templateId: text('template_id'),
  uploadedById: text('uploaded_by_id').notNull(),
  uploadedByName: text('uploaded_by_name').notNull(),
  uploadedByRole: text('uploaded_by_role').notNull(),
  relatedEntityType: text('related_entity_type'), // STUDENT | STAFF | LESSON_DELIVERY | TIMETABLE | ATTENDANCE | EXAM | ADMISSION | FEE | EVENT
  relatedEntityId: text('related_entity_id'),
  relatedStudentOrStaffId: text('related_student_or_staff_id'),
  departmentId: text('department_id'),
  departmentName: text('department_name'),
  campusId: text('campus_id'),
  campusName: text('campus_name'),
  courseOrClass: text('course_or_class'),
  academicYear: text('academic_year').notNull().default('2026'),
  termLabel: text('term_label').notNull().default('Term 1'),
  recipientLabel: text('recipient_label').notNull(),
  recipientEmail: text('recipient_email'),
  uploadedAt: text('uploaded_at').notNull(),
  verificationStatus: text('verification_status').notNull().default('DRAFT'),
  approvalOfficerId: text('approval_officer_id'),
  approvalOfficerName: text('approval_officer_name'),
  approvalDate: text('approval_date'),
  confidentialityLevel: text('confidentiality_level').notNull().default('INTERNAL'),
  currentVersion: integer('current_version').notNull().default(1),
  verificationHash: text('verification_hash'),
  retentionDate: text('retention_date'),
  issuedAt: text('issued_at'),
  issuedById: text('issued_by_id'),
  issuedByName: text('issued_by_name'),
  archivedAt: text('archived_at'),
  revokedReason: text('revoked_reason'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const documentVersions = pgTable('document_versions', {
  id: text('id').primaryKey(),
  documentId: text('document_id')
    .references(() => documents.id, { onDelete: 'cascade' })
    .notNull(),
  versionNumber: integer('version_number').notNull(),
  title: text('title').notNull(),
  fileName: text('file_name'),
  storagePath: text('storage_path'),
  mimeType: text('mime_type'),
  fileSizeBytes: integer('file_size_bytes').notNull().default(0),
  checksumSha256: text('checksum_sha256'),
  subjectLine: text('subject_line').notNull(),
  bodyContent: text('body_content').notNull(),
  metadataFields: jsonb('metadata_fields').$type<Record<string, string>>().notNull().default({}),
  editedById: text('edited_by_id').notNull(),
  editedByName: text('edited_by_name').notNull(),
  changeNote: text('change_note').notNull(),
  createdAt: text('created_at').notNull(),
});

export const documentAttachments = pgTable('document_attachments', {
  id: text('id').primaryKey(),
  documentId: text('document_id')
    .references(() => documents.id, { onDelete: 'cascade' })
    .notNull(),
  versionNumber: integer('version_number').notNull().default(1),
  fileName: text('file_name').notNull(),
  storagePath: text('storage_path').notNull(),
  mimeType: text('mime_type').notNull(),
  fileSizeBytes: integer('file_size_bytes').notNull(),
  checksumSha256: text('checksum_sha256').notNull(),
  scanStatus: text('scan_status').notNull().default('VERIFIED_CLEAN'),
  uploadedById: text('uploaded_by_id').notNull(),
  uploadedByName: text('uploaded_by_name').notNull(),
  createdAt: text('created_at').notNull(),
});

export const documentPermissions = pgTable('document_permissions', {
  id: text('id').primaryKey(),
  documentId: text('document_id')
    .references(() => documents.id, { onDelete: 'cascade' })
    .notNull(),
  roleCode: text('role_code'),
  userId: text('user_id'),
  departmentId: text('department_id'),
  scopeLevel: text('scope_level').notNull().default('DEPARTMENT'),
  canView: boolean('can_view').notNull().default(true),
  canDownload: boolean('can_download').notNull().default(false),
  canApprove: boolean('can_approve').notNull().default(false),
  canEdit: boolean('can_edit').notNull().default(false),
  grantedById: text('granted_by_id').notNull(),
  createdAt: text('created_at').notNull(),
});

export const documentApprovals = pgTable('document_approvals', {
  id: text('id').primaryKey(),
  documentId: text('document_id')
    .references(() => documents.id, { onDelete: 'cascade' })
    .notNull(),
  stepOrder: integer('step_order').notNull().default(1),
  reviewerId: text('reviewer_id').notNull(),
  reviewerName: text('reviewer_name').notNull(),
  reviewerRole: text('reviewer_role').notNull(),
  status: text('status').notNull().default('PENDING'),
  comment: text('comment'),
  decidedAt: text('decided_at'),
  createdAt: text('created_at').notNull(),
});

export const documentComments = pgTable('document_comments', {
  id: text('id').primaryKey(),
  documentId: text('document_id')
    .references(() => documents.id, { onDelete: 'cascade' })
    .notNull(),
  authorId: text('author_id').notNull(),
  authorName: text('author_name').notNull(),
  authorRole: text('author_role').notNull(),
  body: text('body').notNull(),
  isInternal: boolean('is_internal').notNull().default(false),
  createdAt: text('created_at').notNull(),
});

export const documentShares = pgTable('document_shares', {
  id: text('id').primaryKey(),
  documentId: text('document_id')
    .references(() => documents.id, { onDelete: 'cascade' })
    .notNull(),
  userId: text('user_id').notNull(),
  userName: text('user_name').notNull(),
  userRole: text('user_role').notNull(),
  canView: boolean('can_view').notNull().default(true),
  canDownload: boolean('can_download').notNull().default(true),
  canPrint: boolean('can_print').notNull().default(true),
  grantedById: text('granted_by_id').notNull(),
  grantedByName: text('granted_by_name').notNull(),
  expiresAt: text('expires_at'),
  revokedAt: text('revoked_at'),
  createdAt: text('created_at').notNull(),
});

export const documentAccessLogs = pgTable('document_access_logs', {
  id: text('id').primaryKey(),
  documentId: text('document_id').notNull(),
  actorId: text('actor_id').notNull(),
  actorName: text('actor_name').notNull(),
  actorRole: text('actor_role').notNull(),
  action: text('action').notNull(),
  detail: text('detail').notNull(),
  ipAddress: text('ip_address').notNull().default('127.0.0.1'),
  createdAt: text('created_at').notNull(),
});

export const documentRetentionPolicies = pgTable('document_retention_policies', {
  id: text('id').primaryKey(),
  categoryCode: text('category_code').notNull().unique(),
  moduleKey: text('module_key').notNull(),
  retentionDays: integer('retention_days').notNull().default(2555), // 7 years default
  actionAfterExpiry: text('action_after_expiry').notNull().default('ARCHIVE'), // ARCHIVE | REVIEW | SECURE_PURGE
  odpcBasis: text('odpc_basis').notNull(),
  active: boolean('active').notNull().default(true),
  updatedById: text('updated_by_id'),
  updatedAt: text('updated_at').notNull(),
});

export const documentRequests = pgTable('document_requests', {
  id: text('id').primaryKey(),
  requestNumber: text('request_number').notNull().unique(),
  targetUserId: text('target_user_id').notNull(),
  targetUserName: text('target_user_name').notNull(),
  targetRegNo: text('target_reg_no'),
  targetRole: text('target_role').notNull().default('STUDENT'),
  requestedById: text('requested_by_id').notNull(),
  requestedByName: text('requested_by_name').notNull(),
  requestedByRole: text('requested_by_role').notNull(),
  categoryCode: text('category_code').notNull(),
  moduleKey: text('module_key').notNull(),
  title: text('title').notNull(),
  instructions: text('instructions').notNull(),
  dueDate: text('due_date'),
  status: text('status').notNull().default('OPEN'), // OPEN | SUBMITTED | FULFILLED | OVERDUE | CANCELLED
  fulfilledDocumentId: text('fulfilled_document_id'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const documentTemplates = pgTable('document_templates', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  categoryCode: text('category_code').notNull(),
  moduleKey: text('module_key').notNull().default('ADMIN_GOVERNANCE'),
  defaultConfidentiality: text('default_confidentiality').notNull().default('INTERNAL'),
  description: text('description').notNull(),
  subjectTemplate: text('subject_template').notNull(),
  bodyTemplate: text('body_template').notNull(),
  defaultFields: jsonb('default_fields').$type<Record<string, string>>().notNull().default({}),
  design: jsonb('design').$type<Record<string, unknown>>().notNull().default({}),
  createdById: text('created_by_id').notNull(),
  createdAt: text('created_at').notNull(),
});

// ============================================================================
// 11. THREE-INTERFACE DIGITAL CERTIFICATION, CREDIT LEDGER & QUESTION BANK
// ============================================================================

export const examinationWallets = pgTable('examination_wallets', {
  id: text('id').primaryKey(),
  studentRegNo: text('student_reg_no').notNull().unique(),
  studentName: text('student_name').notNull(),
  programmeName: text('programme_name').notNull(),
  availableCredits: integer('available_credits').notNull().default(0),
  reservedCredits: integer('reserved_credits').notNull().default(0),
  consumedCredits: integer('consumed_credits').notNull().default(0),
  refundedCredits: integer('refunded_credits').notNull().default(0),
  lowCreditThreshold: integer('low_credit_threshold').notNull().default(5),
  status: text('status').notNull().default('ACTIVE'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const creditTransactions = pgTable('credit_transactions', {
  id: text('id').primaryKey(),
  txRef: text('tx_ref').notNull().unique(),
  walletId: text('wallet_id')
    .references(() => examinationWallets.id, { onDelete: 'restrict' })
    .notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  type: text('type').notNull(), // ALLOCATION | RESERVATION | COMMIT | REFUND | ADJUSTMENT
  creditsDelta: integer('credits_delta').notNull(),
  balanceBefore: integer('balance_before').notNull(),
  balanceAfter: integer('balance_after').notNull(),
  referenceSessionId: text('reference_session_id'),
  reason: text('reason').notNull(),
  actorId: text('actor_id').notNull(),
  actorName: text('actor_name').notNull(),
  approvalStatus: text('approval_status').notNull().default('COMPLETED'),
  approvedByName: text('approved_by_name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const creditReservations = pgTable('credit_reservations', {
  id: text('id').primaryKey(),
  walletId: text('wallet_id')
    .references(() => examinationWallets.id, { onDelete: 'restrict' })
    .notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  examId: text('exam_id').notNull(),
  examSessionId: text('exam_session_id').notNull(),
  idempotencyKey: text('idempotency_key').notNull().unique(),
  creditsReserved: integer('credits_reserved').notNull(),
  status: text('status').notNull().default('RESERVED'), // RESERVED | COMMITTED | REFUNDED | RELEASED
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const centralQuestionBank = pgTable('central_question_bank', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  examBody: text('exam_body').notNull(),
  programmeId: text('programme_id').notNull(),
  moduleCode: text('module_code').notNull(),
  topic: text('topic').notNull(),
  questionType: text('question_type').notNull(),
  difficulty: text('difficulty').notNull(),
  marks: integer('marks').notNull(),
  prompt: text('prompt').notNull(),
  optionsJson: jsonb('options_json').$type<string[]>(),
  correctAnswerKey: text('correct_answer_key').notNull(),
  status: text('status').notNull().default('DRAFT'),
  version: integer('version').notNull().default(1),
  aiAssistedDraft: boolean('ai_assisted_draft').notNull().default(false),
  authorId: text('author_id').notNull(),
  authorName: text('author_name').notNull(),
  approvedByName: text('approved_by_name'),
  versionsJson: jsonb('versions_json').$type<Array<Record<string, unknown>>>().notNull().default([]),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const digitalCertificates = pgTable('digital_certificates', {
  id: text('id').primaryKey(),
  serialNumber: text('serial_number').notNull().unique(),
  verificationCode: text('verification_code').notNull().unique(),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  programmeId: text('programme_id').notNull(),
  programmeName: text('programme_name').notNull(),
  examBody: text('exam_body').notNull(),
  qualificationTitle: text('qualification_title').notNull(),
  issuedByName: text('issued_by_name').notNull(),
  status: text('status').notNull().default('ISSUED'),
  qrPayload: text('qr_payload').notNull(),
  issuedAt: timestamp('issued_at').defaultNow().notNull(),
});

export const qrCodes = pgTable('qr_codes', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  type: text('type').notNull(), // STUDENT_ID | STAFF_ID | CLASS_ATTENDANCE | EXAMINATION | EVENT | LIBRARY | DOCUMENT_VERIFICATION | ASSET
  status: text('status').notNull().default('ACTIVE'), // ACTIVE | REVOKED | EXPIRED
  tokenHash: text('token_hash').notNull().unique(),
  ownerUserId: text('owner_user_id'),
  ownerLabel: text('owner_label'),
  referenceId: text('reference_id'),
  referenceType: text('reference_type'),
  label: text('label').notNull(),
  metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().notNull().default({}),
  expiresAt: timestamp('expires_at'),
  revokedAt: timestamp('revoked_at'),
  revokedById: text('revoked_by_id'),
  createdById: text('created_by_id').notNull(),
  createdByName: text('created_by_name').notNull(),
  lastScannedAt: timestamp('last_scanned_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const qrScanLogs = pgTable('qr_scan_logs', {
  id: text('id').primaryKey(),
  qrCodeId: text('qr_code_id').references(() => qrCodes.id, { onDelete: 'set null' }),
  code: text('code'),
  type: text('type').notNull(),
  scannedById: text('scanned_by_id').notNull(),
  scannedByName: text('scanned_by_name').notNull(),
  scannedByRole: text('scanned_by_role').notNull(),
  purpose: text('purpose').notNull(),
  status: text('status').notNull(), // SUCCESS | DUPLICATE | INVALID | EXPIRED | REVOKED | UNAUTHORIZED
  ipAddress: text('ip_address'),
  deviceInfo: text('device_info'),
  detail: text('detail').notNull(),
  metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().notNull().default({}),
  scannedAt: timestamp('scanned_at').defaultNow().notNull(),
});

// ============================================================================
// 12. MULTI-AWARDING-BODY CERTIFICATION FRAMEWORK & INTERACTIVE LEARNING ENGINE
// ============================================================================

export const awardingBodies = pgTable('awarding_bodies', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  shortName: text('short_name').notNull(),
  category: text('category').notNull(), // INTERNAL | PROFESSIONAL | REGULATORY | INTERNATIONAL | INDUSTRY | OTHER
  country: text('country').notNull().default('Kenya'),
  website: text('website').notNull().default(''),
  accreditationRef: text('accreditation_ref').notNull().default(''),
  description: text('description').notNull(),
  isInternal: boolean('is_internal').notNull().default(false),
  status: text('status').notNull().default('ACTIVE'), // ACTIVE | SUSPENDED | ARCHIVED
  verificationUrlTemplate: text('verification_url_template').notNull().default(''),
  metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const qualifications = pgTable('qualifications', {
  id: text('id').primaryKey(),
  awardingBodyId: text('awarding_body_id')
    .references(() => awardingBodies.id, { onDelete: 'restrict' })
    .notNull(),
  code: text('code').notNull().unique(),
  title: text('title').notNull(),
  level: text('level').notNull(),
  category: text('category').notNull(),
  version: integer('version').notNull().default(1),
  programId: text('program_id'),
  totalCredits: integer('total_credits').notNull().default(0),
  minimumPassMark: integer('minimum_pass_mark').notNull().default(60),
  validityMonths: integer('validity_months'),
  description: text('description').notNull(),
  status: text('status').notNull().default('DRAFT'), // DRAFT | ACTIVE | SUSPENDED | ARCHIVED
  certificateTitle: text('certificate_title').notNull(),
  requiresHumanApproval: boolean('requires_human_approval').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const qualificationRequirements = pgTable('qualification_requirements', {
  id: text('id').primaryKey(),
  qualificationId: text('qualification_id')
    .references(() => qualifications.id, { onDelete: 'cascade' })
    .notNull(),
  code: text('code').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  requirementType: text('requirement_type').notNull(), // COURSE_UNIT | CREDIT_TOTAL | EXTERNAL_EXAM | PRACTICAL_ASSESSMENT | PROJECT | ATTENDANCE | WORK_EXPERIENCE | DOCUMENT | COMPETENCY | APPROVAL
  isMandatory: boolean('is_mandatory').notNull().default(true),
  weight: integer('weight').notNull().default(1),
  minimumScore: integer('minimum_score'),
  requiredValue: text('required_value'),
  credits: integer('credits').notNull().default(0),
  sequence: integer('sequence').notNull().default(1),
  configurationJson: jsonb('configuration_json').$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const studentQualifications = pgTable('student_qualifications', {
  id: text('id').primaryKey(),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  qualificationId: text('qualification_id')
    .references(() => qualifications.id, { onDelete: 'restrict' })
    .notNull(),
  status: text('status').notNull().default('REGISTERED'), // REGISTERED | IN_PROGRESS | REQUIREMENTS_PENDING | ELIGIBLE | APPROVED | CERTIFIED | SUSPENDED | WITHDRAWN
  enrolledAt: timestamp('enrolled_at').defaultNow().notNull(),
  targetCompletionDate: text('target_completion_date'),
  completedAt: timestamp('completed_at'),
  approvedById: text('approved_by_id'),
  approvedByName: text('approved_by_name'),
  approvedAt: timestamp('approved_at'),
  digitalCertificateId: text('digital_certificate_id'),
  eligibilitySnapshotJson: jsonb('eligibility_snapshot_json').$type<Record<string, unknown>>(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const studentQualificationEvidence = pgTable('student_qualification_evidence', {
  id: text('id').primaryKey(),
  studentQualificationId: text('student_qualification_id')
    .references(() => studentQualifications.id, { onDelete: 'cascade' })
    .notNull(),
  requirementId: text('requirement_id')
    .references(() => qualificationRequirements.id, { onDelete: 'cascade' })
    .notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  status: text('status').notNull().default('NOT_SUBMITTED'), // NOT_SUBMITTED | SUBMITTED | UNDER_REVIEW | ACCEPTED | REJECTED | WAIVED
  score: integer('score'),
  numericValue: integer('numeric_value'),
  textValue: text('text_value'),
  fileUrl: text('file_url'),
  externalExamRef: text('external_exam_ref'),
  submittedById: text('submitted_by_id'),
  submittedByName: text('submitted_by_name'),
  submittedAt: timestamp('submitted_at'),
  reviewedById: text('reviewed_by_id'),
  reviewedByName: text('reviewed_by_name'),
  reviewedAt: timestamp('reviewed_at'),
  reviewNotes: text('review_notes'),
  waiverReason: text('waiver_reason'),
  auditTrailJson: jsonb('audit_trail_json').$type<Array<Record<string, unknown>>>().notNull().default([]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const qualificationEligibilityAudit = pgTable('qualification_eligibility_audit', {
  id: text('id').primaryKey(),
  studentQualificationId: text('student_qualification_id').notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  qualificationId: text('qualification_id').notNull(),
  status: text('status').notNull(), // ELIGIBLE | NOT_ELIGIBLE | PENDING_REVIEW
  eligible: boolean('eligible').notNull().default(false),
  blockersJson: jsonb('blockers_json').$type<string[]>().notNull().default([]),
  resultsJson: jsonb('results_json').$type<Array<Record<string, unknown>>>().notNull().default([]),
  checkedById: text('checked_by_id').notNull(),
  checkedByName: text('checked_by_name').notNull(),
  checkedAt: timestamp('checked_at').defaultNow().notNull(),
});

export const learningPathways = pgTable('learning_pathways', {
  id: text('id').primaryKey(),
  awardingBodyId: text('awarding_body_id')
    .references(() => awardingBodies.id, { onDelete: 'restrict' })
    .notNull(),
  qualificationId: text('qualification_id'),
  code: text('code').notNull().unique(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  level: text('level').notNull().default('Beginner'),
  status: text('status').notNull().default('DRAFT'), // DRAFT | PUBLISHED | ARCHIVED
  isSequential: boolean('is_sequential').notNull().default(true),
  estimatedHours: integer('estimated_hours').notNull().default(12),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const learningModules = pgTable('learning_modules', {
  id: text('id').primaryKey(),
  pathwayId: text('pathway_id')
    .references(() => learningPathways.id, { onDelete: 'cascade' })
    .notNull(),
  code: text('code').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  sequence: integer('sequence').notNull().default(1),
  unlockXpRequired: integer('unlock_xp_required').notNull().default(0),
  estimatedMinutes: integer('estimated_minutes').notNull().default(45),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const learningLessons = pgTable('learning_lessons', {
  id: text('id').primaryKey(),
  moduleId: text('module_id')
    .references(() => learningModules.id, { onDelete: 'cascade' })
    .notNull(),
  code: text('code').notNull(),
  title: text('title').notNull(),
  lessonType: text('lesson_type').notNull().default('INTERACTIVE'), // CONCEPT | INTERACTIVE | PRACTICE | CHALLENGE | QUIZ
  contentJson: jsonb('content_json').$type<Record<string, unknown>>().notNull().default({}),
  sequence: integer('sequence').notNull().default(1),
  xpReward: integer('xp_reward').notNull().default(25),
  estimatedMinutes: integer('estimated_minutes').notNull().default(15),
  isPublished: boolean('is_published').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const learningExercises = pgTable('learning_exercises', {
  id: text('id').primaryKey(),
  lessonId: text('lesson_id')
    .references(() => learningLessons.id, { onDelete: 'cascade' })
    .notNull(),
  exerciseType: text('exercise_type').notNull(), // MULTIPLE_CHOICE | TRUE_FALSE | MULTIPLE_SELECT | MATCHING | ORDERING | FILL_BLANK | SHORT_ANSWER | PRACTICAL_TASK
  prompt: text('prompt').notNull(),
  optionsJson: jsonb('options_json').$type<unknown[]>().notNull().default([]),
  answerKeyJson: jsonb('answer_key_json').$type<unknown>().notNull(),
  explanation: text('explanation').notNull().default(''),
  xpValue: integer('xp_value').notNull().default(10),
  sequence: integer('sequence').notNull().default(1),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const learningEnrollments = pgTable('learning_enrollments', {
  id: text('id').primaryKey(),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  pathwayId: text('pathway_id')
    .references(() => learningPathways.id, { onDelete: 'restrict' })
    .notNull(),
  status: text('status').notNull().default('ACTIVE'), // ACTIVE | PAUSED | COMPLETED
  totalXp: integer('total_xp').notNull().default(0),
  currentLevel: integer('current_level').notNull().default(1),
  currentStreakDays: integer('current_streak_days').notNull().default(0),
  longestStreakDays: integer('longest_streak_days').notNull().default(0),
  lastActivityDate: text('last_activity_date'),
  completedLessonsCount: integer('completed_lessons_count').notNull().default(0),
  badgesJson: jsonb('badges_json').$type<Array<Record<string, unknown>>>().notNull().default([]),
  enrolledAt: timestamp('enrolled_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const learningLessonProgress = pgTable('learning_lesson_progress', {
  id: text('id').primaryKey(),
  enrollmentId: text('enrollment_id')
    .references(() => learningEnrollments.id, { onDelete: 'cascade' })
    .notNull(),
  lessonId: text('lesson_id')
    .references(() => learningLessons.id, { onDelete: 'cascade' })
    .notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  status: text('status').notNull().default('NOT_STARTED'), // NOT_STARTED | IN_PROGRESS | COMPLETED
  bestScorePct: integer('best_score_pct').notNull().default(0),
  xpAwarded: integer('xp_awarded').notNull().default(0),
  attemptsCount: integer('attempts_count').notNull().default(0),
  completedAt: timestamp('completed_at'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const learningExerciseAttempts = pgTable('learning_exercise_attempts', {
  id: text('id').primaryKey(),
  exerciseId: text('exercise_id')
    .references(() => learningExercises.id, { onDelete: 'cascade' })
    .notNull(),
  lessonId: text('lesson_id').notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  submittedAnswerJson: jsonb('submitted_answer_json').$type<unknown>().notNull(),
  isCorrect: boolean('is_correct').notNull().default(false),
  scorePct: integer('score_pct').notNull().default(0),
  feedback: text('feedback').notNull(),
  xpEarned: integer('xp_earned').notNull().default(0),
  idempotencyKey: text('idempotency_key').notNull(),
  attemptedAt: timestamp('attempted_at').defaultNow().notNull(),
});

export const learningXpTransactions = pgTable('learning_xp_transactions', {
  id: text('id').primaryKey(),
  enrollmentId: text('enrollment_id')
    .references(() => learningEnrollments.id, { onDelete: 'cascade' })
    .notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  pathwayId: text('pathway_id').notNull(),
  sourceType: text('source_type').notNull(), // EXERCISE | LESSON_COMPLETION | STREAK_BONUS | ADJUSTMENT
  sourceId: text('source_id').notNull(),
  idempotencyKey: text('idempotency_key').notNull().unique(),
  xpDelta: integer('xp_delta').notNull(),
  balanceAfter: integer('balance_after').notNull(),
  description: text('description').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ============================================================================
// 13. SKILLS & COMPETENCY MASTERY ENGINE
// ============================================================================

export const skillCategories = pgTable('skill_categories', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const skills = pgTable('skills', {
  id: text('id').primaryKey(),
  categoryId: text('category_id')
    .references(() => skillCategories.id, { onDelete: 'restrict' })
    .notNull(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  moduleCode: text('module_code'),
  targetLevel: text('target_level').notNull().default('COMPETENT'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const studentSkills = pgTable('student_skills', {
  id: text('id').primaryKey(),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  skillId: text('skill_id')
    .references(() => skills.id, { onDelete: 'restrict' })
    .notNull(),
  masteryScore: integer('mastery_score').notNull().default(0), // stored 0..10000 basis points or rounded %
  level: text('level').notNull().default('NOT_ASSESSED'), // NOT_ASSESSED | BEGINNER | DEVELOPING | COMPETENT | PROFICIENT | EXPERT
  acceptedEvidenceCount: integer('accepted_evidence_count').notNull().default(0),
  lastAssessedAt: timestamp('last_assessed_at'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const skillEvidence = pgTable('skill_evidence', {
  id: text('id').primaryKey(),
  studentRegNo: text('student_reg_no').notNull(),
  skillId: text('skill_id')
    .references(() => skills.id, { onDelete: 'restrict' })
    .notNull(),
  evidenceType: text('evidence_type').notNull(), // LESSON_EXERCISE | PRACTICAL_ASSESSMENT | PROJECT | EXAM | PORTFOLIO | LECTURER_REVIEW | EXTERNAL_CREDENTIAL | OTHER
  sourceType: text('source_type').notNull(),
  sourceId: text('source_id').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  score: integer('score').notNull(),
  maxScore: integer('max_score').notNull(),
  weight: integer('weight').notNull().default(1), // 1..10
  status: text('status').notNull().default('SUBMITTED'), // DRAFT | SUBMITTED | UNDER_REVIEW | ACCEPTED | REJECTED
  documentId: text('document_id'),
  submittedById: text('submitted_by_id').notNull(),
  submittedAt: timestamp('submitted_at').defaultNow().notNull(),
  assessorId: text('assessor_id'),
  assessorName: text('assessor_name'),
  reviewedAt: timestamp('reviewed_at'),
  reviewNote: text('review_note'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const skillEvidenceAuditLogs = pgTable('skill_evidence_audit_logs', {
  id: text('id').primaryKey(),
  evidenceId: text('evidence_id')
    .references(() => skillEvidence.id, { onDelete: 'cascade' })
    .notNull(),
  action: text('action').notNull(),
  actorId: text('actor_id').notNull(),
  actorName: text('actor_name').notNull(),
  actorRole: text('actor_role').notNull(),
  previousStatus: text('previous_status'),
  newStatus: text('new_status').notNull(),
  note: text('note').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ============================================================================
// 14. EXAM PRACTICALS, RUBRICS, MODERATION & RESULT DECISIONS
// ============================================================================

export const practicalTaskSubmissions = pgTable('practical_task_submissions', {
  id: text('id').primaryKey(),
  examSessionId: text('exam_session_id').notNull(),
  questionId: text('question_id').notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  documentId: text('document_id').notNull(),
  fileName: text('file_name').notNull(),
  fileExtension: text('file_extension').notNull(),
  fileSizeBytes: integer('file_size_bytes').notNull(),
  scanStatus: text('scan_status').notNull(),
  attemptNumber: integer('attempt_number').notNull().default(1),
  status: text('status').notNull().default('SUBMITTED'), // STARTED | SUBMITTED | UNDER_REVIEW | GRADED | REJECTED
  score: integer('score'),
  maxScore: integer('max_score').notNull(),
  reviewerId: text('reviewer_id'),
  reviewerName: text('reviewer_name'),
  reviewNotes: text('review_notes'),
  startedAt: timestamp('started_at').defaultNow().notNull(),
  submittedAt: timestamp('submitted_at').defaultNow().notNull(),
  reviewedAt: timestamp('reviewed_at'),
});

export const examMarkingRubrics = pgTable('exam_marking_rubrics', {
  id: text('id').primaryKey(),
  examId: text('exam_id').notNull(),
  questionId: text('question_id'),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  maxMarks: integer('max_marks').notNull(),
  createdById: text('created_by_id').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const examMarkingCriteria = pgTable('exam_marking_criteria', {
  id: text('id').primaryKey(),
  rubricId: text('rubric_id')
    .references(() => examMarkingRubrics.id, { onDelete: 'cascade' })
    .notNull(),
  label: text('label').notNull(),
  description: text('description').notNull().default(''),
  maxMarks: integer('max_marks').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const examMarkingRecords = pgTable('exam_marking_records', {
  id: text('id').primaryKey(),
  markingSubmissionId: text('marking_submission_id').notNull(),
  examId: text('exam_id').notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  round: text('round').notNull().default('FIRST'), // FIRST | SECOND | FINAL
  markerId: text('marker_id').notNull(),
  markerName: text('marker_name').notNull(),
  objectiveScore: integer('objective_score').notNull().default(0),
  manualScore: integer('manual_score').notNull().default(0),
  totalScore: integer('total_score').notNull().default(0),
  maxScore: integer('max_score').notNull(),
  criterionScoresJson: jsonb('criterion_scores_json').$type<Array<Record<string, unknown>>>().notNull().default([]),
  feedback: text('feedback').notNull().default(''),
  status: text('status').notNull().default('DRAFT'), // DRAFT | SUBMITTED | MODERATED | APPROVED
  approverId: text('approver_id'),
  approverName: text('approver_name'),
  approvedAt: timestamp('approved_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const examModerationRecords = pgTable('exam_moderation_records', {
  id: text('id').primaryKey(),
  markingSubmissionId: text('marking_submission_id').notNull(),
  markingRecordId: text('marking_record_id').notNull(),
  moderatorId: text('moderator_id').notNull(),
  moderatorName: text('moderator_name').notNull(),
  previousTotalScore: integer('previous_total_score').notNull(),
  adjustedTotalScore: integer('adjusted_total_score').notNull(),
  reason: text('reason').notNull(),
  outcome: text('outcome').notNull(), // CONFIRMED | ADJUSTED | REFERRED_BACK
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const examResultDecisions = pgTable('exam_result_decisions', {
  id: text('id').primaryKey(),
  markingSubmissionId: text('marking_submission_id').notNull().unique(),
  examId: text('exam_id').notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  finalScore: integer('final_score').notNull(),
  maxScore: integer('max_score').notNull(),
  passed: boolean('passed').notNull().default(false),
  status: text('status').notNull().default('PENDING'), // PENDING | APPROVED | RELEASED | WITHHELD
  approvedById: text('approved_by_id'),
  approvedByName: text('approved_by_name'),
  approvedAt: timestamp('approved_at'),
  releasedById: text('released_by_id'),
  releasedByName: text('released_by_name'),
  releasedAt: timestamp('released_at'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ============================================================================
// 15. AI-ASSISTED EXAMINATION CREATION & MARKING STUDIO
// ============================================================================

export const aiAssessmentJobs = pgTable('ai_assessment_jobs', {
  id: text('id').primaryKey(),
  jobType: text('job_type').notNull(), // GENERATE_QUESTIONS | SUGGEST_MARKING
  status: text('status').notNull().default('QUEUED'), // QUEUED | PROCESSING | COMPLETED | FAILED | CANCELLED
  providerName: text('provider_name').notNull(),
  modelName: text('model_name').notNull(),
  requestedById: text('requested_by_id').notNull(),
  requestedByName: text('requested_by_name').notNull(),
  targetEntityId: text('target_entity_id'),
  inputSummaryJson: jsonb('input_summary_json').$type<Record<string, unknown>>().notNull().default({}),
  outputSummaryJson: jsonb('output_summary_json').$type<Record<string, unknown>>().notNull().default({}),
  errorMessage: text('error_message'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  completedAt: timestamp('completed_at'),
});

export const aiAssessmentReviews = pgTable('ai_assessment_reviews', {
  id: text('id').primaryKey(),
  jobId: text('job_id')
    .references(() => aiAssessmentJobs.id, { onDelete: 'cascade' })
    .notNull(),
  targetType: text('target_type').notNull(), // QUESTION_DRAFT | MARKING_SUGGESTION
  targetId: text('target_id').notNull(),
  markingSubmissionId: text('marking_submission_id'),
  suggestedScore: integer('suggested_score'),
  suggestedFeedback: text('suggested_feedback'),
  confidenceScore: integer('confidence_score'),
  humanDecision: text('human_decision').notNull().default('PENDING'), // PENDING | ACCEPTED | EDITED | REJECTED | REFERRED_TO_HUMAN
  lecturerOverrideScore: integer('lecturer_override_score'),
  lecturerOverrideFeedback: text('lecturer_override_feedback'),
  reviewerId: text('reviewer_id'),
  reviewerName: text('reviewer_name'),
  reviewNote: text('review_note'),
  reviewedAt: timestamp('reviewed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ============================================================================
// 16. ACADEMIC INTERVENTION & STUDENT SUCCESS (CONTAINS ZERO COUNSELLING DATA)
// ============================================================================

export const academicWarningAlerts = pgTable('academic_warning_alerts', {
  id: text('id').primaryKey(),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  departmentId: text('department_id').notNull(),
  ruleCode: text('rule_code').notNull(), // LOW_ATTENDANCE | REPEATED_UNIT_FAILURE | MISSING_ASSIGNMENTS
  periodKey: text('period_key').notNull(),
  severity: text('severity').notNull().default('WARNING'), // WATCH | WARNING | CRITICAL
  metricSummary: text('metric_summary').notNull(),
  status: text('status').notNull().default('OPEN'), // OPEN | REFERRED | RESOLVED | DISMISSED
  referralId: text('referral_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const academicReferrals = pgTable('academic_referrals', {
  id: text('id').primaryKey(),
  referralRef: text('referral_ref').notNull().unique(),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  departmentId: text('department_id').notNull(),
  unitCode: text('unit_code').notNull(),
  reasonCategory: text('reason_category').notNull(),
  summary: text('summary').notNull(),
  referredById: text('referred_by_id').notNull(),
  referredByName: text('referred_by_name').notNull(),
  assignedHodId: text('assigned_hod_id'),
  assignedAdvisorId: text('assigned_advisor_id'),
  assignedAdvisorName: text('assigned_advisor_name'),
  status: text('status').notNull().default('SUBMITTED'), // SUBMITTED | UNDER_HOD_REVIEW | ASSIGNED | IN_PROGRESS | COMPLETED | CLOSED
  decisionNote: text('decision_note'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const interventionPlans = pgTable('intervention_plans', {
  id: text('id').primaryKey(),
  referralId: text('referral_id')
    .references(() => academicReferrals.id, { onDelete: 'cascade' })
    .notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  title: text('title').notNull(),
  academicGoal: text('academic_goal').notNull(),
  targetDate: text('target_date').notNull(),
  ownerAdvisorId: text('owner_advisor_id').notNull(),
  ownerAdvisorName: text('owner_advisor_name').notNull(),
  status: text('status').notNull().default('ACTIVE'), // ACTIVE | COMPLETED | ESCALATED | CANCELLED
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const interventionActivities = pgTable('intervention_activities', {
  id: text('id').primaryKey(),
  planId: text('plan_id')
    .references(() => interventionPlans.id, { onDelete: 'cascade' })
    .notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  title: text('title').notNull(),
  instructions: text('instructions').notNull(),
  dueDate: text('due_date').notNull(),
  status: text('status').notNull().default('PENDING'), // PENDING | COMPLETED | VERIFIED | OVERDUE
  documentId: text('document_id'),
  studentCompletionNote: text('student_completion_note'),
  completedAt: timestamp('completed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const interventionReviews = pgTable('intervention_reviews', {
  id: text('id').primaryKey(),
  planId: text('plan_id')
    .references(() => interventionPlans.id, { onDelete: 'cascade' })
    .notNull(),
  reviewerId: text('reviewer_id').notNull(),
  reviewerName: text('reviewer_name').notNull(),
  outcome: text('outcome').notNull(), // ON_TRACK | NEEDS_SUPPORT | COMPLETED | ESCALATED_TO_DEAN
  progressNote: text('progress_note').notNull(),
  nextReviewDate: text('next_review_date'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const workflowDefinitions = pgTable('workflow_definitions', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  category: text('category').notNull(),
  status: text('status').notNull().default('DRAFT'),
  version: integer('version').notNull().default(1),
  campusId: text('campus_id'),
  departmentId: text('department_id'),
  stages: jsonb('stages').notNull().default([]),
  metadata: jsonb('metadata').notNull().default({}),
  createdBy: text('created_by').notNull(),
  updatedBy: text('updated_by').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const workflowInstances = pgTable('workflow_instances', {
  id: serial('id').primaryKey(),
  publicId: text('public_id').notNull().unique(),
  definitionId: integer('definition_id').notNull().references(() => workflowDefinitions.id),
  definitionVersion: integer('definition_version').notNull(),
  subject: text('subject').notNull(),
  description: text('description').notNull().default(''),
  category: text('category').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id').notNull(),
  status: text('status').notNull().default('PENDING'),
  currentStageIndex: integer('current_stage_index').notNull().default(0),
  initiatedBy: text('initiated_by').notNull(),
  initiatedByName: text('initiated_by_name').notNull(),
  campusId: text('campus_id'),
  departmentId: text('department_id'),
  data: jsonb('data').notNull().default({}),
  watcherUserIds: jsonb('watcher_user_ids').notNull().default([]),
  dueAt: timestamp('due_at'),
  completedAt: timestamp('completed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const workflowTasks = pgTable('workflow_tasks', {
  id: serial('id').primaryKey(),
  publicId: text('public_id').notNull().unique(),
  instanceId: integer('instance_id')
    .notNull()
    .references(() => workflowInstances.id, { onDelete: 'cascade' }),
  stageKey: text('stage_key').notNull(),
  stageTitle: text('stage_title').notNull(),
  requiredPermission: text('required_permission').notNull(),
  assignedUserIds: jsonb('assigned_user_ids').notNull().default([]),
  assignedRole: text('assigned_role'),
  status: text('status').notNull().default('OPEN'),
  approvalMode: text('approval_mode').notNull().default('ANY'),
  quorum: integer('quorum'),
  dueAt: timestamp('due_at'),
  completedAt: timestamp('completed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const workflowActions = pgTable('workflow_actions', {
  id: serial('id').primaryKey(),
  instanceId: integer('instance_id')
    .notNull()
    .references(() => workflowInstances.id, { onDelete: 'cascade' }),
  taskId: integer('task_id').references(() => workflowTasks.id, { onDelete: 'set null' }),
  actorId: text('actor_id').notNull(),
  actorName: text('actor_name').notNull(),
  actorRole: text('actor_role').notNull(),
  action: text('action').notNull(),
  comment: text('comment').notNull().default(''),
  fromStatus: text('from_status'),
  toStatus: text('to_status'),
  metadata: jsonb('metadata').notNull().default({}),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const workflowDelegations = pgTable('workflow_delegations', {
  id: serial('id').primaryKey(),
  delegatorUserId: text('delegator_user_id').notNull(),
  delegateUserId: text('delegate_user_id').notNull(),
  permissions: jsonb('permissions').notNull().default([]),
  startsAt: timestamp('starts_at').notNull(),
  endsAt: timestamp('ends_at').notNull(),
  reason: text('reason').notNull(),
  revokedAt: timestamp('revoked_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const workflowAuditLogs = pgTable('workflow_audit_logs', {
  id: serial('id').primaryKey(),
  instanceId: integer('instance_id').references(() => workflowInstances.id, { onDelete: 'set null' }),
  taskId: integer('task_id').references(() => workflowTasks.id, { onDelete: 'set null' }),
  actorId: text('actor_id').notNull(),
  eventType: text('event_type').notNull(),
  detail: text('detail').notNull(),
  ipAddress: text('ip_address').notNull().default(''),
  userAgent: text('user_agent').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ============================================================================
// 17. COLLEGE-WIDE SECURITY, COMPLIANCE & DISASTER RECOVERY
// ============================================================================

export const securityEvents = pgTable('security_events', {
  id: text('id').primaryKey(),
  eventType: text('event_type').notNull(), // LOGIN_SUCCESS | LOGIN_FAILURE | MFA_FAILURE | PASSWORD_CHANGED | SESSION_REVOKED | PERMISSION_CHANGED | SENSITIVE_DATA_EXPORT | UNAUTHORISED_ACCESS | PAYMENT_SECURITY_EVENT | EXAM_SECURITY_EVENT | BACKUP_FAILURE | RESTORE_FAILURE | SYSTEM_CONFIGURATION_CHANGED | DEVICE_REVOKED | ACCOUNT_SUSPENDED | ACCOUNT_REACTIVATED | PRIVILEGE_ESCALATION_ATTEMPT | BRUTE_FORCE_DETECTED | ANOMALOUS_ACCESS_PATTERN
  severity: text('severity').notNull(), // INFO | LOW | MEDIUM | HIGH | CRITICAL
  actorUserId: integer('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
  targetUserId: integer('target_user_id').references(() => users.id, { onDelete: 'set null' }),
  resourceType: text('resource_type'), // USER | SESSION | DEVICE | EXAM | PAYMENT | DOCUMENT | BACKUP | CONFIGURATION
  resourceId: text('resource_id'),
  requestId: text('request_id'),
  description: text('detail').notNull(),
  metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
  ipAddress: text('ip_address').notNull().default('127.0.0.1'),
  userAgent: text('user_agent').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => [
  index('security_events_type_idx').on(table.eventType),
  index('security_events_severity_idx').on(table.severity),
  index('security_events_actor_idx').on(table.actorUserId),
  index('security_events_created_idx').on(table.createdAt),
]);

export const securityIncidents = pgTable('security_incidents', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  severity: text('severity').notNull(), // INFO | LOW | MEDIUM | HIGH | CRITICAL
  status: text('status').notNull().default('OPEN'), // OPEN | INVESTIGATING | CONTAINED | RESOLVED | CLOSED
  eventIds: jsonb('event_ids').$type<string[]>().notNull().default([]),
  assignedToId: integer('assigned_to_id').references(() => users.id, { onDelete: 'set null' }),
  assignedToName: text('assigned_to_name'),
  reportedById: integer('reported_by_id').references(() => users.id, { onDelete: 'set null' }),
  reportedByName: text('reported_by_name').notNull(),
  containmentActions: jsonb('containment_actions').$type<string[]>().notNull().default([]),
  resolutionSummary: text('resolution_summary'),
  resolvedById: integer('resolved_by_id').references(() => users.id, { onDelete: 'set null' }),
  resolvedByName: text('resolved_by_name'),
  resolvedAt: timestamp('resolved_at'),
  closedById: integer('closed_by_id').references(() => users.id, { onDelete: 'set null' }),
  closedByName: text('closed_by_name'),
  closedAt: timestamp('closed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => [
  index('security_incidents_status_idx').on(table.status),
  index('security_incidents_severity_idx').on(table.severity),
  index('security_incidents_assigned_idx').on(table.assignedToId),
  index('security_incidents_created_idx').on(table.createdAt),
]);

export const securityIncidentTimeline = pgTable('security_incident_timeline', {
  id: text('id').primaryKey(),
  incidentId: text('incident_id').references(() => securityIncidents.id, { onDelete: 'cascade' }).notNull(),
  actorId: integer('actor_id').references(() => users.id, { onDelete: 'set null' }),
  actorName: text('actor_name').notNull(),
  action: text('action').notNull(),
  detail: text('detail').notNull(),
  metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const backupRecords = pgTable('backup_records', {
  id: text('id').primaryKey(),
  backupType: text('backup_type').notNull(), // FULL | INCREMENTAL | DIFFERENTIAL | LOGICAL | CONFIG_ONLY
  status: text('status').notNull(), // PENDING | RUNNING | COMPLETED | FAILED | VERIFIED | EXPIRED
  storageLocation: text('storage_location').notNull(), // LOCAL | CLOUD_SQL | S3 | GCS | AZURE_BLOB
  filePath: text('file_path').notNull(),
  fileSizeBytes: integer('file_size_bytes').notNull().default(0),
  checksumSha256: text('checksum_sha256'),
  tablesIncluded: jsonb('tables_included').$type<string[]>().notNull().default([]),
  startedAt: timestamp('started_at').notNull(),
  completedAt: timestamp('completed_at'),
  expiresAt: timestamp('expires_at'),
  initiatedById: integer('initiated_by_id').references(() => users.id, { onDelete: 'set null' }),
  initiatedByName: text('initiated_by_name').notNull(),
  errorMessage: text('error_message'),
  verificationStatus: text('verification_status').notNull().default('PENDING'), // PENDING | VERIFIED | FAILED
  verifiedAt: timestamp('verified_at'),
  verifiedById: integer('verified_by_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => [
  index('backup_records_type_idx').on(table.backupType),
  index('backup_records_status_idx').on(table.status),
  index('backup_records_created_idx').on(table.createdAt),
]);

export const backupSchedules = pgTable('backup_schedules', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  backupType: text('backup_type').notNull(), // FULL | INCREMENTAL | DIFFERENTIAL | LOGICAL | CONFIG_ONLY
  cronExpression: text('cron_expression').notNull(), // e.g., "0 2 * * *" for daily at 2 AM
  storageLocation: text('storage_location').notNull(),
  retentionDays: integer('retention_days').notNull().default(30),
  tablesIncluded: jsonb('tables_included').$type<string[]>().notNull().default([]),
  isActive: boolean('is_active').notNull().default(true),
  lastRunAt: timestamp('last_run_at'),
  nextRunAt: timestamp('next_run_at'),
  lastRunStatus: text('last_run_status'), // COMPLETED | FAILED
  createdById: integer('created_by_id').references(() => users.id, { onDelete: 'set null' }),
  createdByName: text('created_by_name').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const restoreRecords = pgTable('restore_records', {
  id: text('id').primaryKey(),
  backupRecordId: text('backup_record_id').references(() => backupRecords.id, { onDelete: 'restrict' }).notNull(),
  status: text('status').notNull(), // PENDING | RUNNING | COMPLETED | FAILED | VALIDATED
  restoreType: text('restore_type').notNull(), // FULL | PARTIAL | POINT_IN_TIME | TABLE_LEVEL
  targetTables: jsonb('target_tables').$type<string[]>().notNull().default([]),
  pointInTime: timestamp('point_in_time'),
  startedAt: timestamp('started_at').notNull(),
  completedAt: timestamp('completed_at'),
  initiatedById: integer('initiated_by_id').references(() => users.id, { onDelete: 'set null' }),
  initiatedByName: text('initiated_by_name').notNull(),
  validatedById: integer('validated_by_id').references(() => users.id, { onDelete: 'set null' }),
  validatedByName: text('validated_by_name'),
  validatedAt: timestamp('validated_at'),
  errorMessage: text('error_message'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => [
  index('restore_records_backup_idx').on(table.backupRecordId),
  index('restore_records_status_idx').on(table.status),
]);

export const disasterRecoveryPlans = pgTable('disaster_recovery_plans', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description').notNull(),
  rpoMinutes: integer('rpo_minutes').notNull().default(60), // Recovery Point Objective
  rtoMinutes: integer('rto_minutes').notNull().default(240), // Recovery Time Objective
  triggerConditions: jsonb('trigger_conditions').$type<string[]>().notNull().default([]),
  recoverySteps: jsonb('recovery_steps').$type<Array<{ step: number; action: string; responsibleRole: string; estimatedMinutes: number }>>().notNull().default([]),
  contacts: jsonb('contacts').$type<Array<{ role: string; name: string; phone: string; email: string }>>().notNull().default([]),
  lastTestedAt: timestamp('last_tested_at'),
  lastTestedById: integer('last_tested_by_id').references(() => users.id, { onDelete: 'set null' }),
  lastTestedByName: text('last_tested_by_name'),
  testResult: text('test_result'), // PASSED | FAILED | PARTIAL
  testNotes: text('test_notes'),
  isActive: boolean('is_active').notNull().default(true),
  createdById: integer('created_by_id').references(() => users.id, { onDelete: 'set null' }),
  createdByName: text('created_by_name').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const compliancePolicies = pgTable('compliance_policies', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(), // e.g., ODPC-2019, PCI-DSS, ISO-27001, TVETA
  name: text('name').notNull(),
  description: text('description').notNull(),
  framework: text('framework').notNull(), // ODPC | PCI_DSS | ISO_27001 | TVETA | INTERNAL
  version: text('version').notNull().default('1.0'),
  status: text('status').notNull().default('DRAFT'), // DRAFT | ACTIVE | SUPERSEDED | ARCHIVED
  effectiveDate: timestamp('effective_date'),
  reviewDate: timestamp('review_date'),
  requirements: jsonb('requirements').$type<Array<{ id: string; title: string; description: string; controlType: string; mandatory: boolean }>>().notNull().default([]),
  ownerRole: text('owner_role').notNull(), // SECURITY_OFFICER | DPO | COMPLIANCE_OFFICER | PRINCIPAL
  ownerId: integer('owner_id').references(() => users.id, { onDelete: 'set null' }),
  createdById: integer('created_by_id').references(() => users.id, { onDelete: 'set null' }),
  createdByName: text('created_by_name').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const complianceAssessments = pgTable('compliance_assessments', {
  id: text('id').primaryKey(),
  policyId: text('policy_id').references(() => compliancePolicies.id, { onDelete: 'restrict' }).notNull(),
  status: text('status').notNull().default('PLANNED'), // PLANNED | IN_PROGRESS | COMPLETED | FAILED
  score: integer('score'), // 0-100
  findings: jsonb('findings').$type<Array<{ requirementId: string; status: 'COMPLIANT' | 'NON_COMPLIANT' | 'PARTIAL' | 'NOT_APPLICABLE'; evidence: string; remediation?: string }>>().notNull().default([]),
  assessedById: integer('assessed_by_id').references(() => users.id, { onDelete: 'set null' }),
  assessedByName: text('assessed_by_name').notNull(),
  assessedAt: timestamp('assessed_at').notNull(),
  nextAssessmentDue: timestamp('next_assessment_due'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const securityConfigurations = pgTable('security_configurations', {
  id: text('id').primaryKey(),
  configKey: text('config_key').notNull().unique(), // FAILED_LOGIN_THRESHOLD | SESSION_TIMEOUT | PASSWORD_MIN_LENGTH | MFA_ENFORCED_ROLES | BACKUP_RETENTION_DAYS | ENCRYPTION_ALGORITHM | API_RATE_LIMIT | DEVICE_TRUST_DURATION_DAYS
  configValue: text('config_value').notNull(),
  dataType: text('data_type').notNull().default('STRING'), // STRING | NUMBER | BOOLEAN | JSON | ARRAY
  description: text('description').notNull(),
  category: text('category').notNull(), // AUTHENTICATION | SESSION | PASSWORD | MFA | BACKUP | ENCRYPTION | API | DEVICE | AUDIT
  isEditable: boolean('is_editable').notNull().default(true),
  requiresRestart: boolean('requires_restart').notNull().default(false),
  updatedById: integer('updated_by_id').references(() => users.id, { onDelete: 'set null' }),
  updatedByName: text('updated_by_name'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
// 24. INTEGRATED LEARNING, DISCUSSION, EXAMINATION, CHAT & ALERTS SYSTEM
// ============================================================================

export const learningCourses = pgTable(
  'learning_courses',
  {
    id: text('id').primaryKey(),
    code: text('code').notNull().unique(),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    departmentId: text('department_id'),
    campusId: text('campus_id'),
    programmeName: text('programme_name').notNull().default(''),
    lecturerUserId: text('lecturer_user_id').notNull(),
    lecturerName: text('lecturer_name').notNull(),
    deliveryMode: text('delivery_mode').notNull().default('HYBRID'), // ONLINE | PHYSICAL | HYBRID
    academicTerm: text('academic_term').notNull().default('2026/2027 Trimester 1'),
    status: text('status').notNull().default('ACTIVE'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('lc_courses_dept_idx').on(table.departmentId),
    index('lc_courses_lecturer_idx').on(table.lecturerUserId),
  ]
);

export const learningCourseLessons = pgTable(
  'learning_course_lessons',
  {
    id: text('id').primaryKey(),
    courseId: text('course_id')
      .notNull()
      .references(() => learningCourses.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    deliveryMode: text('delivery_mode').notNull().default('HYBRID'),
    lessonDate: text('lesson_date').notNull().default(''),
    durationMinutes: integer('duration_minutes').notNull().default(60),
    meetingUrl: text('meeting_url'),
    recordedVideoUrl: text('recorded_video_url'),
    roomName: text('room_name'),
    topicCovered: text('topic_covered').notNull().default(''),
    sortOrder: integer('sort_order').notNull().default(1),
    isPublished: boolean('is_published').notNull().default(false),
    createdByUserId: text('created_by_user_id').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('lc_course_lessons_course_idx').on(table.courseId)]
);

export const learningMaterials = pgTable(
  'learning_materials',
  {
    id: text('id').primaryKey(),
    courseId: text('course_id')
      .notNull()
      .references(() => learningCourses.id, { onDelete: 'cascade' }),
    lessonId: text('lesson_id').references(() => learningCourseLessons.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    materialType: text('material_type').notNull().default('PDF'), // PDF | DOCX | VIDEO | SLIDES | LINK | NOTE
    fileUrl: text('file_url').notNull(),
    fileSizeBytes: integer('file_size_bytes'),
    downloadCount: integer('download_count').notNull().default(0),
    uploadedByUserId: text('uploaded_by_user_id').notNull(),
    uploadedByName: text('uploaded_by_name').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('lc_materials_course_idx').on(table.courseId)]
);

export const virtualClassSessions = pgTable(
  'virtual_class_sessions',
  {
    id: text('id').primaryKey(),
    courseId: text('course_id')
      .notNull()
      .references(() => learningCourses.id, { onDelete: 'cascade' }),
    lessonId: text('lesson_id').references(() => learningCourseLessons.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    hostUserId: text('host_user_id').notNull(),
    hostName: text('host_name').notNull(),
    meetingProvider: text('meeting_provider').notNull().default('INTERNAL'),
    meetingUrl: text('meeting_url').notNull(),
    recordedUrl: text('recorded_url'),
    whiteboardUrl: text('whiteboard_url'),
    screenShareEnabled: boolean('screen_share_enabled').notNull().default(true),
    startsAt: timestamp('starts_at').notNull(),
    endsAt: timestamp('ends_at').notNull(),
    status: text('status').notNull().default('SCHEDULED'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('lc_virtual_sessions_course_idx').on(table.courseId)]
);

export const virtualClassParticipants = pgTable(
  'virtual_class_participants',
  {
    id: text('id').primaryKey(),
    sessionId: text('session_id')
      .notNull()
      .references(() => virtualClassSessions.id, { onDelete: 'cascade' }),
    userId: text('user_id').notNull(),
    userName: text('user_name').notNull(),
    userRole: text('user_role').notNull(),
    joinedAt: timestamp('joined_at').defaultNow().notNull(),
    leftAt: timestamp('left_at'),
    durationMinutes: integer('duration_minutes').notNull().default(0),
    participated: boolean('participated').notNull().default(true),
  },
  (table) => [index('lc_virtual_participants_session_idx').on(table.sessionId)]
);

export const physicalClassrooms = pgTable('physical_classrooms', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  campusId: text('campus_id').notNull().default('cmp-nairobi'),
  roomType: text('room_type').notNull().default('LECTURE_HALL'),
  capacity: integer('capacity').notNull().default(40),
  equipmentSummary: text('equipment_summary').notNull().default(''),
  status: text('status').notNull().default('AVAILABLE'),
});

export const physicalClassSessions = pgTable(
  'physical_class_sessions',
  {
    id: text('id').primaryKey(),
    courseId: text('course_id')
      .notNull()
      .references(() => learningCourses.id, { onDelete: 'cascade' }),
    classroomId: text('classroom_id')
      .notNull()
      .references(() => physicalClassrooms.id),
    lecturerUserId: text('lecturer_user_id').notNull(),
    lecturerName: text('lecturer_name').notNull(),
    title: text('title').notNull(),
    sessionDate: text('session_date').notNull(),
    startTime: text('start_time').notNull(),
    endTime: text('end_time').notNull(),
    topicCovered: text('topic_covered').notNull().default(''),
    qrCheckinCode: text('qr_checkin_code').notNull(),
    status: text('status').notNull().default('SCHEDULED'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('lc_physical_sessions_course_idx').on(table.courseId),
    index('lc_physical_sessions_room_idx').on(table.classroomId),
  ]
);

export const learningAttendance = pgTable(
  'learning_attendance',
  {
    id: text('id').primaryKey(),
    courseId: text('course_id')
      .notNull()
      .references(() => learningCourses.id, { onDelete: 'cascade' }),
    lessonId: text('lesson_id'),
    virtualSessionId: text('virtual_session_id'),
    physicalSessionId: text('physical_session_id'),
    studentUserId: text('student_user_id').notNull(),
    studentName: text('student_name').notNull(),
    studentRegNo: text('student_reg_no').notNull().default(''),
    deliveryMode: text('delivery_mode').notNull().default('PHYSICAL'),
    attendanceMethod: text('attendance_method').notNull().default('LECTURER_ROLL'),
    status: text('status').notNull().default('PRESENT'),
    durationMinutes: integer('duration_minutes').notNull().default(60),
    markedByUserId: text('marked_by_user_id').notNull(),
    markedAt: timestamp('marked_at').defaultNow().notNull(),
  },
  (table) => [
    index('lc_attendance_course_idx').on(table.courseId),
    index('lc_attendance_student_idx').on(table.studentUserId),
  ]
);

export const academicDiscussions = pgTable(
  'academic_discussions',
  {
    id: text('id').primaryKey(),
    courseId: text('course_id').references(() => learningCourses.id, { onDelete: 'set null' }),
    departmentId: text('department_id'),
    authorUserId: text('author_user_id').notNull(),
    authorName: text('author_name').notNull(),
    authorRole: text('author_role').notNull(),
    title: text('title').notNull(),
    content: text('content').notNull(),
    category: text('category').notNull().default('COURSE'),
    isAnonymous: boolean('is_anonymous').notNull().default(false),
    isPinned: boolean('is_pinned').notNull().default(false),
    isClosed: boolean('is_closed').notNull().default(false),
    isHidden: boolean('is_hidden').notNull().default(false),
    isReported: boolean('is_reported').notNull().default(false),
    reportCount: integer('report_count').notNull().default(0),
    pollQuestion: text('poll_question'),
    pollOptions: jsonb('poll_options').notNull().default([]),
    attachments: jsonb('attachments').notNull().default([]),
    participationMarks: integer('participation_marks').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('lc_discussions_course_idx').on(table.courseId),
    index('lc_discussions_pinned_idx').on(table.isPinned),
  ]
);

export const academicDiscussionReplies = pgTable(
  'academic_discussion_replies',
  {
    id: text('id').primaryKey(),
    discussionId: text('discussion_id')
      .notNull()
      .references(() => academicDiscussions.id, { onDelete: 'cascade' }),
    parentReplyId: text('parent_reply_id'),
    authorUserId: text('author_user_id').notNull(),
    authorName: text('author_name').notNull(),
    authorRole: text('author_role').notNull(),
    content: text('content').notNull(),
    isAnonymous: boolean('is_anonymous').notNull().default(false),
    isVerifiedAnswer: boolean('is_verified_answer').notNull().default(false),
    verifiedByUserId: text('verified_by_user_id'),
    verifiedByName: text('verified_by_name'),
    attachments: jsonb('attachments').notNull().default([]),
    isHidden: boolean('is_hidden').notNull().default(false),
    isReported: boolean('is_reported').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('lc_replies_discussion_idx').on(table.discussionId)]
);

export const academicDiscussionReactions = pgTable(
  'academic_discussion_reactions',
  {
    id: text('id').primaryKey(),
    discussionId: text('discussion_id').references(() => academicDiscussions.id, { onDelete: 'cascade' }),
    replyId: text('reply_id').references(() => academicDiscussionReplies.id, { onDelete: 'cascade' }),
    userId: text('user_id').notNull(),
    reactionType: text('reaction_type').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('lc_discussion_reactions_disc_idx').on(table.discussionId)]
);

export const academicDiscussionPollVotes = pgTable(
  'academic_discussion_poll_votes',
  {
    id: text('id').primaryKey(),
    discussionId: text('discussion_id')
      .notNull()
      .references(() => academicDiscussions.id, { onDelete: 'cascade' }),
    optionId: text('option_id').notNull(),
    userId: text('user_id').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('lc_poll_vote_unique').on(table.discussionId, table.userId)]
);

export const learningAssessments = pgTable(
  'learning_assessments',
  {
    id: text('id').primaryKey(),
    courseId: text('course_id')
      .notNull()
      .references(() => learningCourses.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    assessmentType: text('assessment_type').notNull().default('CAT'),
    deliveryMode: text('delivery_mode').notNull().default('ONLINE'),
    durationMinutes: integer('duration_minutes').notNull().default(60),
    totalMarks: integer('total_marks').notNull().default(30),
    passMarks: integer('pass_marks').notNull().default(15),
    randomizeQuestions: boolean('randomize_questions').notNull().default(true),
    randomizeOptions: boolean('randomize_options').notNull().default(true),
    startsAt: timestamp('starts_at').notNull(),
    endsAt: timestamp('ends_at').notNull(),
    venueName: text('venue_name'),
    invigilatorNames: text('invigilator_names'),
    status: text('status').notNull().default('DRAFT'),
    requireHumanApproval: boolean('require_human_approval').notNull().default(true),
    moderatedByUserId: text('moderated_by_user_id'),
    moderatedByName: text('moderated_by_name'),
    moderatedAt: timestamp('moderated_at'),
    createdByUserId: text('created_by_user_id').notNull(),
    createdByName: text('created_by_name').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('lc_assessments_course_idx').on(table.courseId)]
);

export const learningAssessmentQuestions = pgTable(
  'learning_assessment_questions',
  {
    id: text('id').primaryKey(),
    assessmentId: text('assessment_id')
      .notNull()
      .references(() => learningAssessments.id, { onDelete: 'cascade' }),
    questionType: text('question_type').notNull().default('MCQ'),
    prompt: text('prompt').notNull(),
    options: jsonb('options').notNull().default([]),
    correctAnswer: text('correct_answer'),
    mediaUrl: text('media_url'),
    marks: integer('marks').notNull().default(1),
    sortOrder: integer('sort_order').notNull().default(1),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('lc_questions_assessment_idx').on(table.assessmentId)]
);

export const learningAssessmentAttempts = pgTable(
  'learning_assessment_attempts',
  {
    id: text('id').primaryKey(),
    assessmentId: text('assessment_id')
      .notNull()
      .references(() => learningAssessments.id, { onDelete: 'cascade' }),
    studentUserId: text('student_user_id').notNull(),
    studentName: text('student_name').notNull(),
    studentRegNo: text('student_reg_no').notNull().default(''),
    startedAt: timestamp('started_at').defaultNow().notNull(),
    submittedAt: timestamp('submitted_at'),
    autoSubmitted: boolean('auto_submitted').notNull().default(false),
    lastHeartbeatAt: timestamp('last_heartbeat_at').defaultNow().notNull(),
    recoveryCount: integer('recovery_count').notNull().default(0),
    activityLogs: jsonb('activity_logs').notNull().default([]),
    objectiveScore: integer('objective_score'),
    manualScore: integer('manual_score'),
    totalScore: integer('total_score'),
    status: text('status').notNull().default('IN_PROGRESS'),
    markedByUserId: text('marked_by_user_id'),
    approvedByUserId: text('approved_by_user_id'),
    appealStatus: text('appeal_status').notNull().default('NONE'),
    appealReason: text('appeal_reason'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('lc_attempts_assessment_idx').on(table.assessmentId),
    index('lc_attempts_student_idx').on(table.studentUserId),
  ]
);

export const learningAssessmentAnswers = pgTable(
  'learning_assessment_answers',
  {
    id: text('id').primaryKey(),
    attemptId: text('attempt_id')
      .notNull()
      .references(() => learningAssessmentAttempts.id, { onDelete: 'cascade' }),
    questionId: text('question_id')
      .notNull()
      .references(() => learningAssessmentQuestions.id, { onDelete: 'cascade' }),
    responseText: text('response_text'),
    selectedOption: text('selected_option'),
    marksAwarded: integer('marks_awarded'),
    lecturerFeedback: text('lecturer_feedback'),
    aiSuggestedMarks: integer('ai_suggested_marks'),
    aiDraftFeedback: text('ai_draft_feedback'),
    humanReviewed: boolean('human_reviewed').notNull().default(false),
  },
  (table) => [index('lc_answers_attempt_idx').on(table.attemptId)]
);

export const physicalExamVenues = pgTable('physical_exam_venues', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  campusId: text('campus_id').notNull().default('cmp-nairobi'),
  capacity: integer('capacity').notNull().default(60),
  invigilatorUserId: text('invigilator_user_id'),
  invigilatorName: text('invigilator_name'),
  paperTrackingCode: text('paper_tracking_code'),
  bookletCountIssued: integer('booklet_count_issued').notNull().default(0),
  bookletCountReturned: integer('booklet_count_returned').notNull().default(0),
});

export const physicalExamSeating = pgTable(
  'physical_exam_seating',
  {
    id: text('id').primaryKey(),
    assessmentId: text('assessment_id')
      .notNull()
      .references(() => learningAssessments.id, { onDelete: 'cascade' }),
    venueId: text('venue_id')
      .notNull()
      .references(() => physicalExamVenues.id, { onDelete: 'cascade' }),
    studentUserId: text('student_user_id').notNull(),
    studentName: text('student_name').notNull(),
    studentRegNo: text('student_reg_no').notNull().default(''),
    seatNumber: text('seat_number').notNull(),
    attendanceStatus: text('attendance_status').notNull().default('REGISTERED'),
    bookletSerial: text('booklet_serial'),
    specialArrangementNote: text('special_arrangement_note'),
    incidentNote: text('incident_note'),
  },
  (table) => [index('lc_seating_assessment_idx').on(table.assessmentId)]
);

export const lcChatConversations = pgTable(
  'lc_chat_conversations',
  {
    id: text('id').primaryKey(),
    type: text('type').notNull().default('DIRECT'),
    title: text('title'),
    courseId: text('course_id').references(() => learningCourses.id, { onDelete: 'set null' }),
    departmentId: text('department_id'),
    campusId: text('campus_id'),
    retentionDays: integer('retention_days').notNull().default(365),
    isArchived: boolean('is_archived').notNull().default(false),
    createdByUserId: text('created_by_user_id').notNull(),
    lastMessageAt: timestamp('last_message_at').defaultNow().notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('lc_chat_conversations_last_msg_idx').on(table.lastMessageAt)]
);

export const lcChatConversationMembers = pgTable(
  'lc_chat_conversation_members',
  {
    id: text('id').primaryKey(),
    conversationId: text('conversation_id')
      .notNull()
      .references(() => lcChatConversations.id, { onDelete: 'cascade' }),
    userId: text('user_id').notNull(),
    userName: text('user_name').notNull(),
    userRole: text('user_role').notNull(),
    memberRole: text('member_role').notNull().default('MEMBER'),
    isMuted: boolean('is_muted').notNull().default(false),
    isBlocked: boolean('is_blocked').notNull().default(false),
    isArchived: boolean('is_archived').notNull().default(false),
    lastReadAt: timestamp('last_read_at'),
    joinedAt: timestamp('joined_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('lc_chat_member_unique').on(table.conversationId, table.userId),
    index('lc_chat_member_user_idx').on(table.userId),
  ]
);

export const lcChatMessages = pgTable(
  'lc_chat_messages',
  {
    id: text('id').primaryKey(),
    conversationId: text('conversation_id')
      .notNull()
      .references(() => lcChatConversations.id, { onDelete: 'cascade' }),
    senderUserId: text('sender_user_id').notNull(),
    senderName: text('sender_name').notNull(),
    senderRole: text('sender_role').notNull(),
    messageType: text('message_type').notNull().default('TEXT'),
    content: text('content').notNull(),
    attachments: jsonb('attachments').notNull().default([]),
    replyToMessageId: text('reply_to_message_id'),
    forwardedFromId: text('forwarded_from_id'),
    isEdited: boolean('is_edited').notNull().default(false),
    editedAt: timestamp('edited_at'),
    isDeleted: boolean('is_deleted').notNull().default(false),
    deletedAt: timestamp('deleted_at'),
    isReported: boolean('is_reported').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('lc_chat_messages_conv_idx').on(table.conversationId, table.createdAt)]
);

export const lcChatMessageReactions = pgTable(
  'lc_chat_message_reactions',
  {
    id: text('id').primaryKey(),
    messageId: text('message_id')
      .notNull()
      .references(() => lcChatMessages.id, { onDelete: 'cascade' }),
    userId: text('user_id').notNull(),
    reaction: text('reaction').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('lc_chat_reaction_unique').on(table.messageId, table.userId, table.reaction)]
);

export const institutionalAlerts = pgTable(
  'institutional_alerts',
  {
    id: text('id').primaryKey(),
    title: text('title').notNull(),
    message: text('message').notNull(),
    severity: text('severity').notNull().default('NORMAL'), // NORMAL | MEDIUM | HIGH | CRITICAL
    category: text('category').notNull().default('ACADEMIC'), // EMERGENCY | EXAM | FINANCE | SAFETY | SYSTEM | ACADEMIC
    targetScope: text('target_scope').notNull().default('ALL'), // ALL | ROLE | COURSE | DEPARTMENT | USER
    targetValue: text('target_value'),
    campusId: text('campus_id'),
    isEmergency: boolean('is_emergency').notNull().default(false),
    requiresAcknowledgement: boolean('requires_acknowledgement').notNull().default(false),
    status: text('status').notNull().default('DRAFT'), // DRAFT | PUBLISHED | EXPIRED | ARCHIVED
    publishedAt: timestamp('published_at'),
    expiresAt: timestamp('expires_at'),
    createdByUserId: text('created_by_user_id').notNull(),
    createdByName: text('created_by_name').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('lc_alerts_status_severity_idx').on(table.status, table.severity)]
);

export const institutionalAlertAcknowledgements = pgTable(
  'institutional_alert_acknowledgements',
  {
    id: text('id').primaryKey(),
    alertId: text('alert_id')
      .notNull()
      .references(() => institutionalAlerts.id, { onDelete: 'cascade' }),
    userId: text('user_id').notNull(),
    userName: text('user_name').notNull(),
    userRole: text('user_role').notNull(),
    acknowledgedAt: timestamp('acknowledged_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('lc_alert_ack_unique').on(table.alertId, table.userId)]
);

export const learningCommunicationAuditLogs = pgTable(
  'learning_communication_audit_logs',
  {
    id: text('id').primaryKey(),
    actorUserId: text('actor_user_id').notNull(),
    actorName: text('actor_name').notNull(),
    actorRole: text('actor_role').notNull(),
    module: text('module').notNull(), // DISCUSSION | LEARNING | EXAMINATION | CHAT | NOTIFICATION | ALERT
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id').notNull(),
    details: jsonb('details').notNull().default({}),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('lc_audit_module_idx').on(table.module, table.createdAt)]
);

/* =========================================================================
 * REFER & GROW — STUDENT AMBASSADOR PROGRAMME
 * ========================================================================= */

export const studentReferralCodes = pgTable(
  'student_referral_codes',
  {
    id: text('id').primaryKey(),
    code: text('code').notNull(),
    referrerUid: text('referrer_uid').notNull(),
    registrationNumber: text('registration_number').notNull(),
    referrerName: text('referrer_name').notNull(),
    role: text('role').notNull().default('STUDENT'),
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('student_referral_code_unique_idx').on(table.code),
    uniqueIndex('student_referral_referrer_uid_idx').on(table.referrerUid),
    index('student_referral_code_active_idx').on(table.code, table.active),
  ]
);

export const studentReferralVisits = pgTable(
  'student_referral_visits',
  {
    id: text('id').primaryKey(),
    referralCode: text('referral_code')
      .notNull()
      .references(() => studentReferralCodes.code, { onDelete: 'cascade' }),
    visitorHash: text('visitor_hash').notNull(),
    landingPath: text('landing_path').notNull().default('/refer'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('student_referral_visit_unique_idx').on(table.referralCode, table.visitorHash),
    index('student_referral_visit_created_idx').on(table.createdAt),
  ]
);

/* =========================================================================
 * RECRUITMENT CRM (Prospective Students, Campaigns, Interactions, Follow-ups)
 * ========================================================================= */

export const recruitmentCampaigns = pgTable(
  'recruitment_campaigns',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    campaignCode: text('campaign_code').notNull().unique(),
    description: text('description'),
    source: text('source').notNull().default('OTHER'),
    medium: text('medium'),
    startDate: text('start_date'),
    endDate: text('end_date'),
    status: text('status').notNull().default('DRAFT'),
    createdBy: text('created_by'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('recruitment_campaign_source_idx').on(table.source)]
);

export const recruitmentLeads = pgTable(
  'recruitment_leads',
  {
    id: text('id').primaryKey(),
    leadNumber: text('lead_number').notNull().unique(),
    firstName: text('first_name').notNull(),
    middleName: text('middle_name'),
    lastName: text('last_name').notNull(),
    email: text('email'),
    phone: text('phone').notNull(),
    alternativePhone: text('alternative_phone'),
    county: text('county'),
    town: text('town'),
    preferredCourse: text('preferred_course'),
    preferredIntake: text('preferred_intake'),
    educationLevel: text('education_level'),
    source: text('source').notNull().default('OTHER'),
    campaignId: text('campaign_id').references(() => recruitmentCampaigns.id, { onDelete: 'set null' }),
    referralCode: text('referral_code'),
    assignedTo: text('assigned_to'),
    status: text('status').notNull().default('NEW'),
    priority: text('priority').notNull().default('NORMAL'),
    notes: text('notes'),
    consentToContact: boolean('consent_to_contact').notNull().default(false),
    consentRecordedAt: timestamp('consent_recorded_at'),
    convertedApplicationId: text('converted_application_id'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('recruitment_leads_status_idx').on(table.status),
    index('recruitment_leads_assigned_idx').on(table.assignedTo),
    index('recruitment_leads_phone_idx').on(table.phone),
    index('recruitment_leads_created_idx').on(table.createdAt),
  ]
);

export const recruitmentInteractions = pgTable(
  'recruitment_interactions',
  {
    id: text('id').primaryKey(),
    leadId: text('lead_id')
      .notNull()
      .references(() => recruitmentLeads.id, { onDelete: 'cascade' }),
    interactionType: text('interaction_type').notNull(),
    direction: text('direction').notNull().default('OUTBOUND'),
    subject: text('subject'),
    description: text('description'),
    outcome: text('outcome'),
    performedBy: text('performed_by').notNull(),
    interactionAt: timestamp('interaction_at').defaultNow().notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('recruitment_interactions_lead_idx').on(table.leadId, table.interactionAt)]
);

export const recruitmentFollowUps = pgTable(
  'recruitment_followups',
  {
    id: text('id').primaryKey(),
    leadId: text('lead_id')
      .notNull()
      .references(() => recruitmentLeads.id, { onDelete: 'cascade' }),
    assignedTo: text('assigned_to').notNull(),
    dueAt: timestamp('due_at').notNull(),
    title: text('title').notNull(),
    description: text('description'),
    status: text('status').notNull().default('PENDING'),
    completedAt: timestamp('completed_at'),
    createdBy: text('created_by').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('recruitment_followups_due_idx').on(table.dueAt, table.status)]
);

export const recruitmentAuditLogs = pgTable(
  'recruitment_audit_logs',
  {
    id: text('id').primaryKey(),
    actorId: text('actor_id'),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id'),
    metadata: jsonb('metadata'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  }
);
