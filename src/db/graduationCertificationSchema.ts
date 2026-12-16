import { relations, sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

// ============================================================================
// PART 6 — LIVE COUNTDOWNS
// ============================================================================

export const collegeCountdowns = pgTable(
  'college_countdowns',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    title: varchar('title', { length: 200 }).notNull(),
    description: text('description'),
    category: varchar('category', { length: 40 }).notNull().default('CUSTOM'),
    targetDate: timestamp('target_date', { withTimezone: true }).notNull(),
    endDate: timestamp('end_date', { withTimezone: true }),
    timezone: varchar('timezone', { length: 64 }).notNull().default('Africa/Nairobi'),
    location: varchar('location', { length: 240 }),
    isPublished: boolean('is_published').notNull().default(false),
    isFeatured: boolean('is_featured').notNull().default(false),
    showOnWebsite: boolean('show_on_website').notNull().default(true),
    showOnPortal: boolean('show_on_portal').notNull().default(true),
    showOnMobile: boolean('show_on_mobile').notNull().default(true),
    showOnDashboard: boolean('show_on_dashboard').notNull().default(true),
    priority: integer('priority').notNull().default(50),
    imageUrl: text('image_url'),
    registrationUrl: text('registration_url'),
    createdBy: varchar('created_by', { length: 120 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('college_countdowns_published_idx').on(table.isPublished),
    index('college_countdowns_category_idx').on(table.category),
    index('college_countdowns_target_idx').on(table.targetDate),
    index('college_countdowns_priority_idx').on(table.priority),
  ]
);

// ============================================================================
// PART 7 — GRADUATION MANAGEMENT, ELIGIBILITY, REGISTRATION & CLEARANCE
// ============================================================================

export const graduationStatusEnum = pgEnum('graduation_status', [
  'DRAFT',
  'PUBLISHED',
  'REGISTRATION_OPEN',
  'REGISTRATION_CLOSED',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
]);

export const graduateEligibilityEnum = pgEnum('graduate_eligibility_status', [
  'PENDING_REVIEW',
  'ELIGIBLE',
  'NOT_ELIGIBLE',
  'CONDITIONALLY_ELIGIBLE',
  'APPROVED',
]);

export const graduationRegistrationStatusEnum = pgEnum('graduation_registration_status', [
  'NOT_REGISTERED',
  'SUBMITTED',
  'UNDER_REVIEW',
  'APPROVED',
  'REJECTED',
  'WITHDRAWN',
]);

export const graduationClearanceStatusEnum = pgEnum('graduation_clearance_status', [
  'PENDING',
  'CLEARED',
  'NOT_CLEARED',
  'WAIVED',
]);

export const graduationDepartmentEnum = pgEnum('graduation_clearance_department', [
  'ACADEMIC',
  'FINANCE',
  'LIBRARY',
  'ADMINISTRATION',
]);

export const graduationEvents = pgTable(
  'graduation_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    title: varchar('title', { length: 200 }).notNull(),
    academicYear: varchar('academic_year', { length: 30 }).notNull(),
    description: text('description'),
    ceremonyDate: timestamp('ceremony_date', { withTimezone: true }).notNull(),
    registrationOpeningDate: timestamp('registration_opening_date', { withTimezone: true }),
    registrationClosingDate: timestamp('registration_closing_date', { withTimezone: true }),
    venue: varchar('venue', { length: 300 }).notNull(),
    status: graduationStatusEnum('status').default('DRAFT').notNull(),
    registrationEnabled: boolean('registration_enabled').default(false).notNull(),
    maximumGuests: integer('maximum_guests').default(2).notNull(),
    graduateListPublished: boolean('graduate_list_published').default(false).notNull(),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    createdBy: varchar('created_by', { length: 120 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('graduation_events_status_idx').on(table.status),
    index('graduation_events_date_idx').on(table.ceremonyDate),
  ]
);

export const graduationProgrammeItems = pgTable(
  'graduation_programme_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    graduationEventId: uuid('graduation_event_id')
      .notNull()
      .references(() => graduationEvents.id, { onDelete: 'cascade' }),
    sortOrder: integer('sort_order').notNull().default(1),
    timeLabel: varchar('time_label', { length: 40 }).notNull(),
    title: varchar('title', { length: 200 }).notNull(),
    speakerOrLead: varchar('speaker_or_lead', { length: 160 }),
    itemType: varchar('item_type', { length: 40 }).notNull().default('CEREMONY'), // CEREMONY | AWARD | ANNOUNCEMENT
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('graduation_programme_event_idx').on(table.graduationEventId, table.sortOrder),
  ]
);

export const graduateEligibility = pgTable(
  'graduate_eligibility',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    graduationEventId: uuid('graduation_event_id')
      .notNull()
      .references(() => graduationEvents.id, { onDelete: 'cascade' }),
    studentId: varchar('student_id', { length: 100 }).notNull(),
    studentName: varchar('student_name', { length: 220 }),
    programmeId: varchar('programme_id', { length: 100 }).notNull(),
    programmeName: varchar('programme_name', { length: 220 }),
    status: graduateEligibilityEnum('status').default('PENDING_REVIEW').notNull(),
    completedUnits: integer('completed_units').default(0).notNull(),
    requiredUnits: integer('required_units').default(0).notNull(),
    outstandingUnits: integer('outstanding_units').default(0).notNull(),
    outstandingAssessments: integer('outstanding_assessments').default(0).notNull(),
    outstandingExaminations: integer('outstanding_examinations').default(0).notNull(),
    finalResultsApproved: boolean('final_results_approved').default(false).notNull(),
    programmeCompletionConfirmed: boolean('programme_completion_confirmed').default(false).notNull(),
    awardClassification: varchar('award_classification', { length: 100 }),
    reasons: jsonb('reasons').$type<string[]>().default(sql`'[]'::jsonb`).notNull(),
    reviewNotes: text('review_notes'),
    approvedBy: varchar('approved_by', { length: 100 }),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('graduate_eligibility_event_student_uq').on(
      table.graduationEventId,
      table.studentId
    ),
    index('graduate_eligibility_status_idx').on(table.status),
    index('graduate_eligibility_student_idx').on(table.studentId),
  ]
);

export const graduationRegistrations = pgTable(
  'graduation_registrations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    graduationEventId: uuid('graduation_event_id')
      .notNull()
      .references(() => graduationEvents.id, { onDelete: 'restrict' }),
    studentId: varchar('student_id', { length: 100 }).notNull(),
    studentName: varchar('student_name', { length: 220 }),
    status: graduationRegistrationStatusEnum('status').default('SUBMITTED').notNull(),
    attendanceConfirmed: boolean('attendance_confirmed').default(false).notNull(),
    guestCount: integer('guest_count').default(0).notNull(),
    gownSize: varchar('gown_size', { length: 20 }),
    seatNumber: varchar('seat_number', { length: 40 }),
    submittedAt: timestamp('submitted_at', { withTimezone: true }).defaultNow().notNull(),
    reviewedBy: varchar('reviewed_by', { length: 100 }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    remarks: text('remarks'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('graduation_registration_event_student_uq').on(
      table.graduationEventId,
      table.studentId
    ),
    index('graduation_registration_status_idx').on(table.status),
    index('graduation_registration_student_idx').on(table.studentId),
  ]
);

export const graduationClearances = pgTable(
  'graduation_clearances',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    registrationId: uuid('registration_id')
      .notNull()
      .references(() => graduationRegistrations.id, { onDelete: 'cascade' }),
    department: graduationDepartmentEnum('department').notNull(),
    status: graduationClearanceStatusEnum('status').default('PENDING').notNull(),
    reviewedBy: varchar('reviewed_by', { length: 100 }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    remarks: text('remarks'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('graduation_clearance_registration_department_uq').on(
      table.registrationId,
      table.department
    ),
    index('graduation_clearance_status_idx').on(table.status),
  ]
);

// ============================================================================
// PART 8 — CERTIFICATES, NUMBERING SEQUENCES & AUDIT LOGS
// ============================================================================

export const certificateStatusEnum = pgEnum('certificate_status', [
  'DRAFT',
  'PENDING_APPROVAL',
  'APPROVED',
  'GENERATED',
  'ISSUED',
  'REVOKED',
  'SUPERSEDED',
  'REPLACED',
]);

export const certificateTypeEnum = pgEnum('certificate_type', [
  'ACADEMIC_CERTIFICATE',
  'DIPLOMA',
  'HIGHER_DIPLOMA',
  'PROFESSIONAL_CERTIFICATE',
  'TECHNICAL_CERTIFICATE',
  'SHORT_COURSE_CERTIFICATE',
  'ACHIEVEMENT_AWARD',
  'PARTICIPATION_CERTIFICATE',
]);

export const certificateRecords = pgTable(
  'certificate_records',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    certificateNumber: varchar('certificate_number', { length: 100 }).notNull(),
    studentId: varchar('student_id', { length: 100 }).notNull(),
    qualificationId: varchar('qualification_id', { length: 100 }).notNull(),
    awardingBodyId: varchar('awarding_body_id', { length: 100 }),
    graduationEventId: uuid('graduation_event_id'),
    replacedFromId: uuid('replaced_from_id'),
    templateId: varchar('template_id', { length: 100 }).default('tpl-hitech-diploma-a4').notNull(),
    certificateType: certificateTypeEnum('certificate_type').notNull(),
    status: certificateStatusEnum('status').default('DRAFT').notNull(),
    studentName: varchar('student_name', { length: 250 }).notNull(),
    qualificationName: varchar('qualification_name', { length: 250 }).notNull(),
    awardingBodyName: varchar('awarding_body_name', { length: 200 }),
    awardClassification: varchar('award_classification', { length: 100 }),
    programmeCode: varchar('programme_code', { length: 20 }).default('GEN').notNull(),
    issueDate: timestamp('issue_date', { withTimezone: true }),
    completionDate: timestamp('completion_date', { withTimezone: true }),
    documentStorageKey: text('document_storage_key'),
    verificationTokenHash: varchar('verification_token_hash', { length: 128 }),
    documentHash: varchar('document_hash', { length: 128 }),
    approvedBy: varchar('approved_by', { length: 100 }),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    issuedBy: varchar('issued_by', { length: 100 }),
    issuedAt: timestamp('issued_at', { withTimezone: true }),
    revokedBy: varchar('revoked_by', { length: 100 }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    revocationReason: text('revocation_reason'),
    correctionNote: text('correction_note'),
    createdBy: varchar('created_by', { length: 100 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('certificate_number_uq').on(table.certificateNumber),
    uniqueIndex('certificate_verification_token_uq').on(table.verificationTokenHash),
    index('certificate_student_idx').on(table.studentId),
    index('certificate_status_idx').on(table.status),
    index('certificate_qualification_idx').on(table.qualificationId),
  ]
);

export const certificateNumberSequences = pgTable(
  'certificate_number_sequences',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    institutionCode: varchar('institution_code', { length: 10 }).notNull(),
    academicYear: integer('academic_year').notNull(),
    programmeCode: varchar('programme_code', { length: 15 }).notNull(),
    lastSequence: bigint('last_sequence', { mode: 'number' }).default(0).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('certificate_sequence_scope_uq').on(
      table.institutionCode,
      table.academicYear,
      table.programmeCode
    ),
  ]
);

export const certificateAuditLogs = pgTable(
  'certificate_audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    certificateId: uuid('certificate_id')
      .notNull()
      .references(() => certificateRecords.id, { onDelete: 'cascade' }),
    action: varchar('action', { length: 80 }).notNull(),
    previousStatus: varchar('previous_status', { length: 40 }),
    newStatus: varchar('new_status', { length: 40 }),
    actorUid: varchar('actor_uid', { length: 120 }),
    reason: text('reason'),
    documentHash: varchar('document_hash', { length: 128 }),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().default(sql`'{}'::jsonb`).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('certificate_audit_cert_idx').on(table.certificateId, table.createdAt),
    index('certificate_audit_actor_idx').on(table.actorUid),
  ]
);

// ============================================================================
// PART 9 — GRADING SCHEMES & ACADEMIC TRANSCRIPTS
// ============================================================================

export const transcriptStatusEnum = pgEnum('transcript_status', [
  'DRAFT',
  'PENDING_APPROVAL',
  'APPROVED',
  'ISSUED',
  'REVOKED',
  'SUPERSEDED',
]);

export const gradingMethodEnum = pgEnum('grading_method', [
  'PERCENTAGE',
  'LETTER_GRADE',
  'GPA',
  'COMPETENCY',
  'PASS_FAIL',
  'CLASSIFICATION',
]);

export const gradingSchemes = pgTable(
  'grading_schemes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('name', { length: 150 }).notNull(),
    code: varchar('code', { length: 50 }).notNull(),
    programmeId: varchar('programme_id', { length: 100 }),
    qualificationId: varchar('qualification_id', { length: 100 }),
    method: gradingMethodEnum('method').notNull(),
    maximumScore: numeric('maximum_score', { precision: 7, scale: 2 }).default('100').notNull(),
    passingScore: numeric('passing_score', { precision: 7, scale: 2 }).default('40').notNull(),
    maximumGradePoints: numeric('maximum_grade_points', { precision: 5, scale: 2 }),
    active: boolean('active').default(true).notNull(),
    createdBy: varchar('created_by', { length: 120 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('grading_scheme_code_uq').on(table.code),
    index('grading_scheme_programme_idx').on(table.programmeId),
  ]
);

export const gradingSchemeBands = pgTable(
  'grading_scheme_bands',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    gradingSchemeId: uuid('grading_scheme_id')
      .notNull()
      .references(() => gradingSchemes.id, { onDelete: 'cascade' }),
    grade: varchar('grade', { length: 10 }).notNull(),
    minimumScore: numeric('minimum_score', { precision: 7, scale: 2 }).notNull(),
    maximumScore: numeric('maximum_score', { precision: 7, scale: 2 }).notNull(),
    gradePoints: numeric('grade_points', { precision: 5, scale: 2 }),
    description: varchar('description', { length: 200 }),
    passing: boolean('passing').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('grading_scheme_band_grade_uq').on(table.gradingSchemeId, table.grade),
  ]
);

export const academicTranscripts = pgTable(
  'academic_transcripts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    transcriptNumber: varchar('transcript_number', { length: 100 }).notNull(),
    studentId: varchar('student_id', { length: 100 }).notNull(),
    studentName: varchar('student_name', { length: 220 }).default('Student').notNull(),
    admissionNumber: varchar('admission_number', { length: 100 }).default('').notNull(),
    programmeId: varchar('programme_id', { length: 100 }).notNull(),
    qualificationName: varchar('qualification_name', { length: 250 }).notNull(),
    programmeName: varchar('programme_name', { length: 250 }).notNull(),
    transcriptType: varchar('transcript_type', { length: 20 }).default('INTERIM').notNull(), // INTERIM | FINAL
    gradingSchemeId: uuid('grading_scheme_id'),
    status: transcriptStatusEnum('status').default('DRAFT').notNull(),
    cumulativeGpa: numeric('cumulative_gpa', { precision: 6, scale: 3 }),
    cumulativeAverage: numeric('cumulative_average', { precision: 7, scale: 2 }),
    classification: varchar('classification', { length: 100 }),
    purpose: text('purpose'),
    version: integer('version').default(1).notNull(),
    supersededById: uuid('superseded_by_id'),
    documentStorageKey: text('document_storage_key'),
    documentHash: varchar('document_hash', { length: 128 }),
    verificationTokenHash: varchar('verification_token_hash', { length: 128 }),
    requestedBy: varchar('requested_by', { length: 120 }),
    preparedBy: varchar('prepared_by', { length: 120 }),
    approvedBy: varchar('approved_by', { length: 100 }),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    issuedBy: varchar('issued_by', { length: 120 }),
    issuedAt: timestamp('issued_at', { withTimezone: true }),
    correctionRequestNote: text('correction_request_note'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('transcript_number_uq').on(table.transcriptNumber),
    uniqueIndex('transcript_verification_hash_uq').on(table.verificationTokenHash),
    index('transcript_student_idx').on(table.studentId),
    index('transcript_status_idx').on(table.status),
  ]
);

export const transcriptSemesterRecords = pgTable(
  'transcript_semester_records',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    transcriptId: uuid('transcript_id')
      .notNull()
      .references(() => academicTranscripts.id, { onDelete: 'cascade' }),
    academicYear: varchar('academic_year', { length: 30 }).notNull(),
    semester: varchar('semester', { length: 50 }).notNull(),
    creditsAttempted: numeric('credits_attempted', { precision: 8, scale: 2 }).notNull(),
    creditsEarned: numeric('credits_earned', { precision: 8, scale: 2 }).notNull(),
    semesterGpa: numeric('semester_gpa', { precision: 6, scale: 3 }),
    averageScore: numeric('average_score', { precision: 7, scale: 2 }),
    approved: boolean('approved').default(false).notNull(),
  },
  (table) => [
    uniqueIndex('transcript_semester_uq').on(
      table.transcriptId,
      table.academicYear,
      table.semester
    ),
  ]
);

export const transcriptUnitSnapshots = pgTable(
  'transcript_unit_snapshots',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    transcriptId: uuid('transcript_id')
      .notNull()
      .references(() => academicTranscripts.id, { onDelete: 'cascade' }),
    sourceResultId: varchar('source_result_id', { length: 120 }),
    sourceResultVersion: integer('source_result_version').default(1).notNull(),
    unitId: varchar('unit_id', { length: 100 }).notNull(),
    unitCode: varchar('unit_code', { length: 40 }).notNull(),
    unitName: varchar('unit_name', { length: 220 }).notNull(),
    academicYear: varchar('academic_year', { length: 30 }).notNull(),
    semester: varchar('semester', { length: 50 }).notNull(),
    creditUnits: numeric('credit_units', { precision: 6, scale: 2 }).notNull(),
    courseworkScore: numeric('coursework_score', { precision: 7, scale: 2 }),
    examinationScore: numeric('examination_score', { precision: 7, scale: 2 }),
    finalScore: numeric('final_score', { precision: 7, scale: 2 }),
    grade: varchar('grade', { length: 20 }),
    gradePoints: numeric('grade_points', { precision: 5, scale: 2 }),
    resultStatus: varchar('result_status', { length: 30 }).notNull(),
    attemptType: varchar('attempt_type', { length: 30 }).default('REGULAR').notNull(), // REGULAR | SUPPLEMENTARY | REPEAT | EXEMPT | TRANSFER
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('transcript_units_transcript_idx').on(table.transcriptId, table.academicYear, table.semester),
  ]
);

export const transcriptAuditLogs = pgTable(
  'transcript_audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    transcriptId: uuid('transcript_id')
      .notNull()
      .references(() => academicTranscripts.id, { onDelete: 'cascade' }),
    action: varchar('action', { length: 80 }).notNull(),
    previousStatus: varchar('previous_status', { length: 40 }),
    newStatus: varchar('new_status', { length: 40 }),
    actorUid: varchar('actor_uid', { length: 120 }),
    reason: text('reason'),
    documentHash: varchar('document_hash', { length: 128 }),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().default(sql`'{}'::jsonb`).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('transcript_audit_transcript_idx').on(table.transcriptId, table.createdAt),
    index('transcript_audit_actor_idx').on(table.actorUid),
  ]
);

// ============================================================================
// RELATIONS
// ============================================================================

export const graduationEventsRelations = relations(graduationEvents, ({ many }) => ({
  programmeItems: many(graduationProgrammeItems),
  eligibilities: many(graduateEligibility),
  registrations: many(graduationRegistrations),
}));

export const graduationRegistrationsRelations = relations(graduationRegistrations, ({ one, many }) => ({
  event: one(graduationEvents, {
    fields: [graduationRegistrations.graduationEventId],
    references: [graduationEvents.id],
  }),
  clearances: many(graduationClearances),
}));

export const gradingSchemesRelations = relations(gradingSchemes, ({ many }) => ({
  bands: many(gradingSchemeBands),
}));

export const academicTranscriptsRelations = relations(academicTranscripts, ({ many }) => ({
  semesters: many(transcriptSemesterRecords),
  units: many(transcriptUnitSnapshots),
  audits: many(transcriptAuditLogs),
}));
