export type AssessmentType = "CAT" | "QUIZ" | "WRITTEN_TEST" | "ASSIGNMENT" | "PRACTICAL" | "PROJECT" | "PRESENTATION" | "PORTFOLIO" | "COMPETENCY_ASSESSMENT" | "ORAL_ASSESSMENT";
export type AssessmentMode = "ONLINE" | "PHYSICAL" | "HYBRID";
export type QuestionType = "SINGLE_CHOICE" | "MULTIPLE_CHOICE" | "TRUE_FALSE" | "SHORT_ANSWER" | "LONG_ANSWER" | "FILL_GAP" | "MATCHING" | "ORDERING" | "NUMERICAL" | "FILE_UPLOAD" | "CODE_RESPONSE" | "ORAL_RESPONSE";
export type AssessmentStatus = "DRAFT" | "PENDING_APPROVAL" | "APPROVED" | "PUBLISHED" | "OPEN" | "CLOSED" | "MARKING" | "MODERATION" | "RESULTS_APPROVED" | "ARCHIVED";
export type AssessmentAttemptStatus = "NOT_STARTED" | "IN_PROGRESS" | "SUBMITTED" | "AUTO_MARKED" | "UNDER_REVIEW" | "MARKED" | "APPROVED";

export interface AssessmentDefinition { id: string; courseOfferingId: string; title: string; instructions: string; type: AssessmentType; mode: AssessmentMode; totalMarks: number; durationMinutes?: number; availableFrom?: Date; dueAt?: Date; attemptsAllowed: number; shuffleQuestions: boolean; shuffleOptions: boolean; negativeMarking: boolean; negativeMarkValue?: number; status: AssessmentStatus; }
export interface AssessmentQuestion { id: string; assessmentId: string; type: QuestionType; questionText: string; marks: number; sequence: number; options?: Array<{ id: string; text: string; }>; explanation?: string; required: boolean; }
export interface AssessmentAttempt { id: string; assessmentId: string; studentId: string; attemptNumber: number; status: AssessmentAttemptStatus; startedAt?: Date; submittedAt?: Date; awardedMarks?: number; }
export interface AssessmentAnswer { id: string; attemptId: string; questionId: string; selectedOptionIds?: string[]; textResponse?: string; numericalResponse?: number; fileReference?: string; codeResponse?: string; awardedMarks?: number; examinerFeedback?: string; }
