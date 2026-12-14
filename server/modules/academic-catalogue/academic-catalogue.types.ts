export type ProgrammeStatus = 'DRAFT' | 'ACTIVE' | 'SUSPENDED' | 'DISCONTINUED';
export type CurriculumStatus = 'DRAFT' | 'UNDER_REVIEW' | 'APPROVED' | 'PUBLISHED' | 'RETIRED';
export type UnitType = 'CORE' | 'ELECTIVE' | 'OPTIONAL' | 'GENERAL';
export type DeliveryMode = 'PHYSICAL' | 'ONLINE' | 'HYBRID';
export type OfferingStatus = 'PLANNED' | 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type CreditTransferStatus = 'DRAFT' | 'SUBMITTED' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN';

export interface ProgrammeRecord { id: string; code: string; name: string; departmentId: string; qualificationId: string | null; description: string | null; durationMonths: number | null; status: ProgrammeStatus; }
export interface CurriculumVersionRecord { id: string; programmeId: string; version: string; effectiveFrom: string; effectiveTo: string | null; status: CurriculumStatus; approvedBy: string | null; approvedAt: string | null; }
export interface UnitRecord { id: string; code: string; title: string; description: string | null; unitType: UnitType; creditHours: number; learningOutcomes: string[]; assessmentDescription: string | null; active: boolean; }
export interface CurriculumUnitRecord { id: string; curriculumVersionId: string; unitId: string; semesterNumber: number | null; recommendedYear: number | null; unitType: UnitType; sequence: number; }
export interface UnitPrerequisiteRecord { id: string; unitId: string; prerequisiteUnitId: string; minimumGrade: string | null; }
export interface CourseOfferingRecord { id: string; curriculumUnitId: string; academicPeriodId: string; deliveryMode: DeliveryMode; capacity: number; status: OfferingStatus; }
export interface ClassGroupRecord { id: string; courseOfferingId: string; name: string; roomId: string | null; capacity: number; deliveryMode: DeliveryMode; }
export interface CreditTransferRequestRecord { id: string; studentId: string; programmeId: string; curriculumVersionId: string; status: CreditTransferStatus; submittedAt: string | null; reviewedBy: string | null; reviewedAt: string | null; }
