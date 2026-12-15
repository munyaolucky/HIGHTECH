import type { LessonPlan, LessonPlanInput } from './lesson.types.js';

export interface LessonAI { generateStructured<T>(input: { userId: string; taskType: 'lesson_planning'; module: string; prompt: string; schemaName: string }): Promise<T>; }
export interface CurriculumService { getApprovedUnit(input: { programmeId: string; unitId: string; lecturerId: string }): Promise<{ unitName: string; unitCode: string; curriculumVersion: string; learningOutcomes: string[]; prerequisites: string[]; recommendedHours: number }>; }

export class LecturerLessonGenerator {
  constructor(private ai: LessonAI, private curriculum: CurriculumService) {}
  async generate(lecturerId: string, input: LessonPlanInput): Promise<LessonPlan> {
    const unit = await this.curriculum.getApprovedUnit({ programmeId: input.programmeId, unitId: input.unitId, lecturerId });
    if (input.lessonDuration < 20 || input.lessonDuration > 480) throw new Error('Lesson duration is invalid');
    const result = await this.ai.generateStructured<LessonPlan>({ userId: lecturerId, taskType: 'lesson_planning', module: 'lecturer-studio', schemaName: 'college_lesson_plan', prompt: ['Create a detailed HI-TECH College lesson plan.', `Unit: ${unit.unitName}`, `Code: ${unit.unitCode}`, `Topic: ${input.topic}`, `Duration: ${input.lessonDuration} minutes`, `Delivery: ${input.deliveryMode}`, `Language: ${input.language}`, `Difficulty: ${input.difficulty}`, `Curriculum version: ${unit.curriculumVersion}`, `Approved outcomes: ${unit.learningOutcomes.join('; ')}`].join('\n') });
    if (!result.title || !result.sections?.length || !result.learningOutcomes?.length) throw new Error('Incomplete lesson plan');
    const totalDuration = result.sections.reduce((sum, s) => sum + s.durationMinutes, 0);
    if (totalDuration > input.lessonDuration + 10) throw new Error('Lesson plan duration exceeds limit');
    return { ...result, totalDurationMinutes: totalDuration };
  }
}
