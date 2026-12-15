export interface StudentLearningMetrics { studentId: string; completedActivities: number; totalActivities: number; practiceAttempts: number; averagePracticeScore: number | null; totalStudyMinutes: number; unresolvedTutorQuestions: number; lastActivityAt: Date | null; }
export interface LearningAnalyticsRepository { getStudentMetrics(studentId: string, programmeId: string): Promise<StudentLearningMetrics>; getUnitMetrics(unitId: string, classGroupId: string): Promise<Array<{ studentId: string; completedActivities: number; totalActivities: number; averagePracticeScore: number | null }>>; }
export class LearningAnalyticsService {
  constructor(private repository: LearningAnalyticsRepository) {}
  async getStudentProgress(studentId: string, programmeId: string) {
    const metrics = await this.repository.getStudentMetrics(studentId, programmeId);
    const progress = metrics.totalActivities > 0 ? Math.round(metrics.completedActivities / metrics.totalActivities * 100) : 0;
    return { progressPercentage: progress, completedActivities: metrics.completedActivities, totalActivities: metrics.totalActivities, practiceAttempts: metrics.practiceAttempts, averagePracticeScore: metrics.averagePracticeScore, totalStudyMinutes: metrics.totalStudyMinutes, unresolvedTutorQuestions: metrics.unresolvedTutorQuestions, lastActivityAt: metrics.lastActivityAt };
  }
  async getClassOverview(unitId: string, classGroupId: string) {
    const rows = await this.repository.getUnitMetrics(unitId, classGroupId);
    const totalStudents = rows.length;
    if (!totalStudents) return { totalStudents: 0, averageCompletion: 0, studentsNeedingReview: 0 };
    const averageCompletion = Math.round(rows.reduce((total, row) => total + (row.totalActivities > 0 ? row.completedActivities / row.totalActivities * 100 : 0), 0) / totalStudents);
    const studentsNeedingReview = rows.filter((row) => row.totalActivities >= 3 && row.completedActivities / row.totalActivities < 0.4).length;
    return { totalStudents, averageCompletion, studentsNeedingReview };
  }
}
