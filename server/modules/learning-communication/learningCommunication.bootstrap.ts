import fs from 'node:fs';
import path from 'node:path';
import { sql } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import { getDb, type LearningCommunicationStoreState } from '../../data/store.ts';

let schemaReadyPromise: Promise<void> | null = null;

export async function ensureLearningCommunicationTables(): Promise<void> {
  if (!isPostgresConfigured()) return;
  if (schemaReadyPromise) return schemaReadyPromise;

  schemaReadyPromise = (async () => {
    const migrationPath = path.resolve(process.cwd(), 'migrations/20261214_learning_communication.sql');
    if (fs.existsSync(migrationPath)) {
      const sqlText = fs.readFileSync(migrationPath, 'utf8');
      await db.execute(sql.raw(sqlText));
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
