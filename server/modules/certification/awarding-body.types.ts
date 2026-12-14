export type AwardingBody = 'KNEC' | 'TVETA' | 'INTERNAL';
export interface CertificationRule {
  id: string;
  courseId: string;
  awardingBody: AwardingBody;
  requiresApproval: true;
  issuedOnlyAfterQualification: true;
}
