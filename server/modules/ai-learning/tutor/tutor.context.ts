import type { StudentLearningContext } from '../ai-learning.types.js';

export interface StudentAcademicRepository {
  getActiveStudentProgramme(studentId: string): Promise<{ programmeId: string; programmeName: string; curriculumVersion?: string } | null>;
  getRegisteredUnit(studentId: string, programmeId: string, unitId: string): Promise<{ unitId: string; unitName: string; learningObjectives: string[] } | null>;
  getPermittedResourceIds(input: { studentId: string; programmeId: string; unitId?: string }): Promise<string[]>;
}

export class TutorContextService {
  constructor(private repository: StudentAcademicRepository) {}
  async build(studentId: string, programmeId: string, unitId?: string): Promise<StudentLearningContext> {
    const programme = await this.repository.getActiveStudentProgramme(studentId);
    if (!programme) throw new Error('Student has no active academic registration');
    if (programme.programmeId !== programmeId) throw new Error('Programme is not registered to this student');
    let unitName: string | undefined;
    let learningObjectives: string[] = [];
    if (unitId) {
      const unit = await this.repository.getRegisteredUnit(studentId, programmeId, unitId);
      if (!unit) throw new Error('Student is not registered for this unit');
      unitName = unit.unitName;
      learningObjectives = unit.learningObjectives;
    }
    const permittedResourceIds = await this.repository.getPermittedResourceIds({ studentId, programmeId, unitId });
    return { studentId, programmeId, programmeName: programme.programmeName, unitId, unitName, curriculumVersion: programme.curriculumVersion, learningObjectives, permittedResourceIds };
  }
}
