export type ProgressionDecision = 'ELIGIBLE' | 'REPEAT' | 'PENDING_RESULTS' | 'ACADEMIC_HOLD' | 'INCOMPLETE_REQUIREMENTS' | 'WITHDRAWN' | 'COMPLETED';

export interface RolloverCandidate {
  studentId: string;
  currentProgrammeId: string;
  currentLevelId: string;
  decision: ProgressionDecision;
  nextProgrammeId: string | null;
  nextLevelId: string | null;
  reasons: string[];
}

export interface RolloverPreview {
  fromAcademicYearId: string;
  toAcademicYearId: string;
  totalStudents: number;
  eligible: number;
  repeat: number;
  pendingResults: number;
  onHold: number;
  completed: number;
  candidates: RolloverCandidate[];
}

export interface RolloverDataSource {
  getEnrolledStudents(academicYearId: string): Promise<Array<{ studentId: string; programmeId: string; levelId: string; withdrawn: boolean }>>;
  evaluateProgression(studentId: string, academicYearId: string): Promise<{ resultsFinalized: boolean; hasAcademicHold: boolean; requirementsComplete: boolean; eligible: boolean; nextProgrammeId: string | null; nextLevelId: string | null }>;
}

export interface RolloverRepository {
  createPreview(preview: RolloverPreview, createdBy: number): Promise<{ id: string }>;
  getPreview(id: string): Promise<RolloverPreview | null>;
  executeApprovedRollover(input: { previewId: string; fromAcademicYearId: string; toAcademicYearId: string; executedBy: number }): Promise<{ registrationTasksCreated: number; studentsProcessed: number }>;
}

export class AcademicRolloverService {
  constructor(private readonly source: RolloverDataSource, private readonly repository: RolloverRepository) {}

  async preview(fromAcademicYearId: string, toAcademicYearId: string, createdBy: number): Promise<RolloverPreview & { previewId: string }> {
    if (fromAcademicYearId === toAcademicYearId) throw new Error('Source and destination years must differ.');
    const students = await this.source.getEnrolledStudents(fromAcademicYearId);
    const candidates: RolloverCandidate[] = [];
    for (const student of students) {
      if (student.withdrawn) {
        candidates.push({ studentId: student.studentId, currentProgrammeId: student.programmeId, currentLevelId: student.levelId, decision: 'WITHDRAWN', nextProgrammeId: null, nextLevelId: null, reasons: ['Student is withdrawn.'] });
        continue;
      }
      const assessment = await this.source.evaluateProgression(student.studentId, fromAcademicYearId);
      let decision: ProgressionDecision;
      const reasons: string[] = [];
      if (!assessment.resultsFinalized) { decision = 'PENDING_RESULTS'; reasons.push('Final examination results are pending.'); }
      else if (assessment.hasAcademicHold) { decision = 'ACADEMIC_HOLD'; reasons.push('Student has an academic hold.'); }
      else if (!assessment.requirementsComplete) { decision = 'INCOMPLETE_REQUIREMENTS'; reasons.push('Academic requirements are incomplete.'); }
      else if (assessment.eligible) { decision = 'ELIGIBLE'; }
      else { decision = 'REPEAT'; reasons.push('Student does not meet progression criteria.'); }
      candidates.push({ studentId: student.studentId, currentProgrammeId: student.programmeId, currentLevelId: student.levelId, decision, nextProgrammeId: decision === 'ELIGIBLE' ? assessment.nextProgrammeId : null, nextLevelId: decision === 'ELIGIBLE' ? assessment.nextLevelId : null, reasons });
    }
    const preview: RolloverPreview = {
      fromAcademicYearId, toAcademicYearId, totalStudents: candidates.length,
      eligible: candidates.filter((c) => c.decision === 'ELIGIBLE').length,
      repeat: candidates.filter((c) => c.decision === 'REPEAT').length,
      pendingResults: candidates.filter((c) => c.decision === 'PENDING_RESULTS').length,
      onHold: candidates.filter((c) => c.decision === 'ACADEMIC_HOLD').length,
      completed: candidates.filter((c) => c.decision === 'COMPLETED').length,
      candidates,
    };
    const saved = await this.repository.createPreview(preview, createdBy);
    return { ...preview, previewId: saved.id };
  }

  async execute(previewId: string, executedBy: number, approvedBy: number) {
    if (executedBy === approvedBy) throw new Error('Rollover execution must be approved by a different authorized user.');
    const preview = await this.repository.getPreview(previewId);
    if (!preview) throw new Error('Rollover preview not found.');
    if (preview.pendingResults > 0 || preview.onHold > 0) throw new Error('Resolve pending results and academic holds before rollover.');
    return this.repository.executeApprovedRollover({ previewId, fromAcademicYearId: preview.fromAcademicYearId, toAcademicYearId: preview.toAcademicYearId, executedBy });
  }
}
