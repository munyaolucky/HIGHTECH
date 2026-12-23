import { sql } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';

export interface ReferralAndRecruitmentPgStatus {
  referralsPgReady: boolean;
  recruitmentPgReady: boolean;
}

const RECHECK_FALSE_MS = 60_000;
let cachedStatus: ReferralAndRecruitmentPgStatus | null = null;
let cachedAt = 0;

function extractRows(result: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(result)) return result as Array<Record<string, unknown>>;
  if (
    result &&
    typeof result === 'object' &&
    'rows' in result &&
    Array.isArray((result as { rows: unknown }).rows)
  ) {
    return (result as { rows: Array<Record<string, unknown>> }).rows;
  }
  return [];
}

/**
 * Checks whether the Refer & Grow and Recruitment CRM PostgreSQL tables and
 * columns exist in the connected Cloud SQL database.
 *
 * The runtime DB role (`ai_studio_app_user`) is DML-only and cannot run DDL.
 * When tables are not yet provisioned by the schema owner, services fall back
 * cleanly to the persistent local JSON store instead of returning HTTP 500.
 */
export async function getReferralAndRecruitmentPgStatus(): Promise<ReferralAndRecruitmentPgStatus> {
  if (!isPostgresConfigured()) {
    return { referralsPgReady: false, recruitmentPgReady: false };
  }

  const now = Date.now();
  if (
    cachedStatus &&
    ((cachedStatus.referralsPgReady && cachedStatus.recruitmentPgReady) ||
      now - cachedAt < RECHECK_FALSE_MS)
  ) {
    return cachedStatus;
  }

  try {
    const [tablesRes, colRes] = await Promise.all([
      db.execute(sql`
        SELECT table_name
        FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_name IN (
            'student_referral_codes',
            'student_referral_visits',
            'recruitment_campaigns',
            'recruitment_leads',
            'recruitment_interactions',
            'recruitment_followups',
            'recruitment_audit_logs'
          )
      `),
      db.execute(sql`
        SELECT column_name
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'admissions_applications'
          AND column_name = 'referral_code'
      `),
    ]);

    const tableNames = new Set(extractRows(tablesRes).map((r) => String(r.table_name)));
    const hasReferralCol = extractRows(colRes).length > 0;

    cachedStatus = {
      referralsPgReady:
        hasReferralCol &&
        tableNames.has('student_referral_codes') &&
        tableNames.has('student_referral_visits'),
      recruitmentPgReady:
        tableNames.has('recruitment_campaigns') &&
        tableNames.has('recruitment_leads') &&
        tableNames.has('recruitment_interactions') &&
        tableNames.has('recruitment_followups') &&
        tableNames.has('recruitment_audit_logs'),
    };
    cachedAt = now;
    return cachedStatus;
  } catch {
    cachedStatus = { referralsPgReady: false, recruitmentPgReady: false };
    cachedAt = now;
    return cachedStatus;
  }
}

export async function isReferralsPgReady(): Promise<boolean> {
  return (await getReferralAndRecruitmentPgStatus()).referralsPgReady;
}

export async function isRecruitmentPgReady(): Promise<boolean> {
  return (await getReferralAndRecruitmentPgStatus()).recruitmentPgReady;
}
