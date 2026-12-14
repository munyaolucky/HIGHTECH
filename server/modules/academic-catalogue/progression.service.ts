export interface ProgressionSnapshot {
  studentId: string;
  requiredCredits: number;
  earnedCredits: number;
  compulsoryUnits: Array<{ unitId: string; passed: boolean }>;
  attachmentRequired: boolean;
  attachmentCompleted: boolean;
  pendingResults: number;
}

export interface ProgressionDecision { eligible: boolean; reasons: string[]; }

export function evaluateProgression(snapshot: ProgressionSnapshot, policy: { requireAllCompulsoryUnits: boolean; blockOnPendingResults: boolean; requireAttachmentCompletion: boolean }): ProgressionDecision {
  const reasons: string[] = [];
  if (snapshot.earnedCredits < snapshot.requiredCredits) reasons.push('Required credit hours have not been achieved.');
  if (policy.requireAllCompulsoryUnits && snapshot.compulsoryUnits.some((unit) => !unit.passed)) reasons.push('One or more compulsory units have not been passed.');
  if (policy.blockOnPendingResults && snapshot.pendingResults > 0) reasons.push('Some examination results are still pending.');
  if (policy.requireAttachmentCompletion && snapshot.attachmentRequired && !snapshot.attachmentCompleted) reasons.push('Required industrial attachment is incomplete.');
  return { eligible: reasons.length === 0, reasons };
}
