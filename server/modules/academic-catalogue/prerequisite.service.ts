export interface UnitResult { unitId: string; grade: string; passed: boolean; source: 'EXAM' | 'CREDIT_TRANSFER'; }

export interface PrerequisiteRepository {
  getPrerequisites(unitId: string): Promise<Array<{ prerequisiteUnitId: string; minimumGrade: string | null }>>;
  getStudentResults(studentId: string): Promise<UnitResult[]>;
}

export interface PrerequisiteDecision { eligible: boolean; missingUnits: string[]; failedUnits: string[]; }

const gradeRank: Record<string, number> = { 'A': 12, 'A-': 11, 'B+': 10, 'B': 9, 'B-': 8, 'C+': 7, 'C': 6, 'C-': 5, 'D+': 4, 'D': 3, 'D-': 2, 'E': 1, 'F': 0 };

export class PrerequisiteService {
  constructor(private readonly repository: PrerequisiteRepository) {}
  async check(studentId: string, unitId: string): Promise<PrerequisiteDecision> {
    const prerequisites = await this.repository.getPrerequisites(unitId);
    const results = await this.repository.getStudentResults(studentId);
    const missingUnits: string[] = [];
    const failedUnits: string[] = [];
    for (const prerequisite of prerequisites) {
      const result = results.find((item) => item.unitId === prerequisite.prerequisiteUnitId);
      if (!result) { missingUnits.push(prerequisite.prerequisiteUnitId); continue; }
      if (!result.passed) { failedUnits.push(prerequisite.prerequisiteUnitId); continue; }
      if (prerequisite.minimumGrade) {
        const actual = gradeRank[result.grade];
        const required = gradeRank[prerequisite.minimumGrade];
        if (actual === undefined || required === undefined || actual < required) failedUnits.push(prerequisite.prerequisiteUnitId);
      }
    }
    return { eligible: missingUnits.length === 0 && failedUnits.length === 0, missingUnits, failedUnits };
  }
}
