import {
  celebrationAssets,
  celebrationAuditLogs,
  celebrationPublications,
  celebrationThemes,
  collegeCelebrations,
  motivationMessages,
  userCelebrationPreferences,
  welcomeMessages,
} from '../../../src/db/schema.ts';

export type CollegeEventRecord = typeof collegeCelebrations.$inferSelect;
export type NewCollegeEvent = typeof collegeCelebrations.$inferInsert;

export type EventThemeRecord = typeof celebrationThemes.$inferSelect;
export type NewEventTheme = typeof celebrationThemes.$inferInsert;

export type EventAssetRecord = typeof celebrationAssets.$inferSelect;
export type NewEventAsset = typeof celebrationAssets.$inferInsert;

export type WelcomeMessageRecord = typeof welcomeMessages.$inferSelect;
export type NewWelcomeMessage = typeof welcomeMessages.$inferInsert;

export type MotivationMessageRecord = typeof motivationMessages.$inferSelect;
export type NewMotivationMessage = typeof motivationMessages.$inferInsert;

export type UserCelebrationPreferenceRecord = typeof userCelebrationPreferences.$inferSelect;
export type EventPublicationRecord = typeof celebrationPublications.$inferSelect;
export type CollegeEventAuditRecord = typeof celebrationAuditLogs.$inferSelect;
