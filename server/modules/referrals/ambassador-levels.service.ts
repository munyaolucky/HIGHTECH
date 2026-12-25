/**
 * Proposed HIGHTECH INTERNATIONAL COLLEGE Student Ambassador recognition levels.
 * Levels are strictly calculated from VERIFIED ENROLMENTS (status REGISTERED),
 * never from clicks or uncompleted applications.
 *
 * Non-cash recognition only until college management formally approves rewards.
 */

export type AmbassadorTierCode = 'STARTER' | 'BRONZE' | 'SILVER' | 'GOLD' | 'PLATINUM';

export interface AmbassadorTier {
  code: AmbassadorTierCode;
  label: string;
  minEnrolments: number;
  nextTierLabel: string | null;
  nextTierMin: number | null;
  remainingForNext: number;
  progressPercent: number;
  recognitionNote: string;
}

const TIERS: ReadonlyArray<{
  code: AmbassadorTierCode;
  label: string;
  minEnrolments: number;
  recognitionNote: string;
}> = [
  {
    code: 'PLATINUM',
    label: 'Platinum Ambassador',
    minEnrolments: 20,
    recognitionNote: '20+ verified enrolments · Executive recognition & certificate',
  },
  {
    code: 'GOLD',
    label: 'Gold Ambassador',
    minEnrolments: 10,
    recognitionNote: '10+ verified enrolments · Gold ambassador certificate',
  },
  {
    code: 'SILVER',
    label: 'Silver Ambassador',
    minEnrolments: 5,
    recognitionNote: '5+ verified enrolments · Silver ambassador certificate',
  },
  {
    code: 'BRONZE',
    label: 'Bronze Ambassador',
    minEnrolments: 3,
    recognitionNote: '3+ verified enrolments · Bronze ambassador badge',
  },
  {
    code: 'STARTER',
    label: 'Ambassador',
    minEnrolments: 0,
    recognitionNote: 'Reach 3 verified enrolments to unlock Bronze recognition',
  },
];

export function computeAmbassadorTier(verifiedEnrolments: number): AmbassadorTier {
  const safeCount = Math.max(0, Math.floor(Number.isFinite(verifiedEnrolments) ? verifiedEnrolments : 0));
  const currentIndex = TIERS.findIndex((t) => safeCount >= t.minEnrolments);
  const current = TIERS[currentIndex >= 0 ? currentIndex : TIERS.length - 1];
  const next = currentIndex > 0 ? TIERS[currentIndex - 1] : null;

  if (!next) {
    return {
      ...current,
      nextTierLabel: null,
      nextTierMin: null,
      remainingForNext: 0,
      progressPercent: 100,
    };
  }

  const span = Math.max(1, next.minEnrolments - current.minEnrolments);
  const done = Math.max(0, safeCount - current.minEnrolments);
  return {
    ...current,
    nextTierLabel: next.label,
    nextTierMin: next.minEnrolments,
    remainingForNext: Math.max(0, next.minEnrolments - safeCount),
    progressPercent: Math.min(100, Math.round((done / span) * 100)),
  };
}
