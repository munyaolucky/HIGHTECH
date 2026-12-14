import type { QualificationEligibilityResult, RequirementCheck } from "./qualification-requirements.types";

export interface CertificationEvidenceProvider {
  getStudentQualification(enrolmentId: string): Promise<{ studentId: string; qualificationId: string; qualificationVersionId: string; status: string; } | null>;
  getCompulsoryUnitResults(enrolmentId: string): Promise<Array<{ unitId: string; approved: boolean; passed: boolean; grade?: string; credits?: number; }>>;
  getAttendancePercentage(enrolmentId: string): Promise<number | null>;
  getPracticalAssessmentStatus(enrolmentId: string): Promise<"APPROVED" | "PENDING" | "REJECTED" | "NOT_REQUIRED">;
  getWorkExperienceMonths(enrolmentId: string): Promise<number | null>;
  getPortfolioStatus(enrolmentId: string): Promise<"APPROVED" | "PENDING" | "REJECTED" | "NOT_REQUIRED">;
  getFeeClearance(enrolmentId: string): Promise<boolean | null>;
  getExternalResultsStatus(enrolmentId: string): Promise<"CONFIRMED" | "PENDING" | "REJECTED" | "NOT_REQUIRED">;
}
export interface EligibilityPolicy { compulsoryUnitIds: string[]; minimumCredits?: number; minimumAttendancePercentage?: number; minimumWorkExperienceMonths?: number; practicalAssessmentRequired: boolean; portfolioRequired: boolean; feeClearanceRequired: boolean; externalResultsRequired: boolean; }
export class CertificationEligibilityService {
  constructor(private readonly evidence: CertificationEvidenceProvider) {}
  async check(enrolmentId: string, policy: EligibilityPolicy): Promise<QualificationEligibilityResult> {
    const enrolment = await this.evidence.getStudentQualification(enrolmentId);
    if (!enrolment) throw new Error("QUALIFICATION_ENROLMENT_NOT_FOUND");
    if (enrolment.status !== "ACTIVE") throw new Error("QUALIFICATION_ENROLMENT_NOT_ACTIVE");
    const checks: RequirementCheck[] = [];
    const results = await this.evidence.getCompulsoryUnitResults(enrolmentId);
    for (const unitId of policy.compulsoryUnitIds) {
      const result = results.find((item) => item.unitId === unitId);
      checks.push({ requirementCode: `UNIT_${unitId}`, description: `Pass compulsory unit ${unitId}`, required: true, satisfied: Boolean(result?.approved && result?.passed), message: result ? (result.approved ? (result.passed ? "Unit passed." : "Unit not passed.") : "Result has not been approved.") : "Unit result is missing." });
    }
    if (policy.minimumCredits !== undefined) {
      const approvedCredits = results.filter((r) => r.approved && r.passed).reduce((t, r) => t + (r.credits ?? 0), 0);
      checks.push({ requirementCode: "MINIMUM_CREDITS", description: "Minimum required credits", required: true, satisfied: approvedCredits >= policy.minimumCredits, message: `${approvedCredits} of ${policy.minimumCredits} credits completed.` });
    }
    if (policy.minimumAttendancePercentage !== undefined) {
      const attendance = await this.evidence.getAttendancePercentage(enrolmentId);
      checks.push({ requirementCode: "ATTENDANCE", description: "Minimum attendance", required: true, satisfied: attendance !== null && attendance >= policy.minimumAttendancePercentage, message: attendance === null ? "Attendance evidence is unavailable." : `Attendance: ${attendance}%.` });
    }
    if (policy.practicalAssessmentRequired) {
      const practical = await this.evidence.getPracticalAssessmentStatus(enrolmentId);
      checks.push({ requirementCode: "PRACTICAL_ASSESSMENT", description: "Approved practical assessment", required: true, satisfied: practical === "APPROVED", message: `Practical assessment: ${practical}.` });
    }
    if (policy.portfolioRequired) {
      const portfolio = await this.evidence.getPortfolioStatus(enrolmentId);
      checks.push({ requirementCode: "PORTFOLIO", description: "Approved student portfolio", required: true, satisfied: portfolio === "APPROVED", message: `Portfolio: ${portfolio}.` });
    }
    if (policy.minimumWorkExperienceMonths !== undefined) {
      const months = await this.evidence.getWorkExperienceMonths(enrolmentId);
      checks.push({ requirementCode: "WORK_EXPERIENCE", description: "Minimum work experience", required: true, satisfied: months !== null && months >= policy.minimumWorkExperienceMonths, message: months === null ? "Work experience evidence is unavailable." : `${months} months recorded.` });
    }
    if (policy.feeClearanceRequired) {
      const cleared = await this.evidence.getFeeClearance(enrolmentId);
      checks.push({ requirementCode: "FEE_CLEARANCE", description: "Required fee clearance", required: true, satisfied: cleared === true, message: cleared === null ? "Fee clearance evidence is unavailable." : (cleared ? "Fee clearance confirmed." : "Fee clearance outstanding.") });
    }
    if (policy.externalResultsRequired) {
      const external = await this.evidence.getExternalResultsStatus(enrolmentId);
      checks.push({ requirementCode: "EXTERNAL_RESULTS", description: "Confirmed external awarding-body results", required: true, satisfied: external === "CONFIRMED", message: `External results: ${external}.` });
    }
    const outstandingRequirements = checks.filter((c) => c.required && !c.satisfied).map((c) => c.description);
    return { studentId: enrolment.studentId, qualificationId: enrolment.qualificationId, eligible: outstandingRequirements.length === 0, checkedAt: new Date(), checks, outstandingRequirements };
  }
}
