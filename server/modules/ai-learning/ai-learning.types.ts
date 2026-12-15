export type LearningMode = 'teach' | 'explain' | 'practice' | 'revise' | 'quiz' | 'practical' | 'summarise';
export type LearningLanguage = 'en' | 'sw' | 'en-sw';

export interface StudentLearningContext {
  studentId: string;
  programmeId: string;
  programmeName: string;
  unitId?: string;
  unitName?: string;
  curriculumVersion?: string;
  learningObjectives: string[];
  permittedResourceIds: string[];
}

export interface TutorRequest {
  sessionId?: string;
  programmeId: string;
  unitId?: string;
  mode: LearningMode;
  language: LearningLanguage;
  message: string;
}

export interface TutorSource {
  documentId: string;
  title: string;
  page?: number;
  chunkId?: string;
}

export interface TutorResponse {
  sessionId: string;
  messageId: string;
  answer: string;
  sources: TutorSource[];
  suggestedActivities: string[];
  needsLecturerSupport: boolean;
}

export interface LearningPathwayInput {
  programmeId: string;
  unitId?: string;
  goal: string;
  availableMinutesPerDay: number;
  targetDate?: string;
}

export interface LearningPathwayStepInput {
  title: string;
  description: string;
  objective: string;
  estimatedMinutes: number;
  resourceIds: string[];
}
