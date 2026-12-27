import { sql } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import { getDb, type LearningCommunicationStoreState } from '../../data/store.ts';

let schemaReadyPromise: Promise<void> | null = null;

export class LearningSchemaNotSyncedError extends Error {
  statusCode = 503;
  code = 'SCHEMA_NOT_SYNCED';

  constructor(message = 'Learning & Communication database tables have not been provisioned yet.') {
    super(message);
    this.name = 'LearningSchemaNotSyncedError';
  }
}

export async function ensureLearningCommunicationTables(): Promise<void> {
  if (!isPostgresConfigured()) return;
  if (schemaReadyPromise) return schemaReadyPromise;

  schemaReadyPromise = (async () => {
    const result = await db.execute(
      sql`SELECT to_regclass('public.learning_courses') AS tbl`
    );
    const row = (result as { rows?: Array<{ tbl?: string | null }> })?.rows?.[0];
    if (!row?.tbl) {
      throw new LearningSchemaNotSyncedError();
    }
  })().catch((err) => {
    schemaReadyPromise = null;
    throw err;
  });

  return schemaReadyPromise;
}

export function getLCStoreSlice(): LearningCommunicationStoreState {
  const db = getDb();
  if (!db.learningCommunication) {
    db.learningCommunication = {
      courses: [],
      lessons: [],
      materials: [],
      virtualSessions: [],
      virtualParticipants: [],
      physicalClassrooms: [],
      physicalSessions: [],
      attendance: [],
      discussions: [],
      discussionReplies: [],
      discussionReactions: [],
      discussionPollVotes: [],
      assessments: [],
      assessmentQuestions: [],
      assessmentAttempts: [],
      assessmentAnswers: [],
      physicalExamVenues: [],
      physicalExamSeating: [],
      conversations: [],
      conversationMembers: [],
      messages: [],
      messageReactions: [],
      alerts: [],
      alertAcknowledgements: [],
      auditLogs: [],
    };
  }
  return db.learningCommunication;
}
