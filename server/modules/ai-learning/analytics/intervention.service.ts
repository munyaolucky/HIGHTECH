export interface LearningIntervention { studentId: string; programmeId: string; unitId?: string; reason: string; recommendedAction: string; sourceMetrics: Record<string, number>; }
export interface InterventionRepository { create(input: LearningIntervention): Promise<{ id: string }>; }
export class LearningInterventionService {
  constructor(private repository: InterventionRepository) {}
  async suggest(input: { studentId: string; programmeId: string; unitId?: string; completionPercentage: number; unresolvedQuestions: number; inactiveDays: number }) {
    const reasons: string[] = [];
    if (input.completionPercentage < 40) reasons.push('Low learning activity completion');
    if (input.unresolvedQuestions >= 3) reasons.push('Multiple unresolved learning questions');
    if (input.inactiveDays >= 14) reasons.push('Extended period without recorded activity');
    if (!reasons.length) return null;
    return this.repository.create({ studentId: input.studentId, programmeId: input.programmeId, unitId: input.unitId, reason: reasons.join('; '), recommendedAction: 'Request an academic support review and contact the student.', sourceMetrics: { completionPercentage: input.completionPercentage, unresolvedQuestions: input.unresolvedQuestions, inactiveDays: input.inactiveDays } });
  }
}
