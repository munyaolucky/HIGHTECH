export interface LessonGenerationInput { programmeId: string; unitId: string; topic: string; durationMinutes: number; teachingMode: 'online' | 'physical' | 'hybrid'; language: 'en' | 'sw' | 'en-sw'; }
export interface LessonDraft { title: string; introduction: string; objectives: string[]; prerequisites: string[]; sections: Array<{ heading: string; explanation: string; examples: string[]; durationMinutes: number }>; activities: Array<{ title: string; instructions: string; type: 'individual' | 'group' | 'practical'; durationMinutes: number }>; formativeQuestions: Array<{ question: string; expectedLearningOutcome: string }>; lecturerNotes: string[]; }
export interface LessonAIEngine { generateStructured<T>(input: { userId: string; taskType: 'lesson_planning'; module: string; prompt: string; schemaName: string }): Promise<T>; }
export class AILessonGenerator {
  constructor(private ai: LessonAIEngine, private validateUnit: (programmeId: string, unitId: string) => Promise<{ name: string; outcomes: string[] }>) {}
  async generate(lecturerId: string, input: LessonGenerationInput): Promise<LessonDraft> {
    const unit = await this.validateUnit(input.programmeId, input.unitId);
    if (input.durationMinutes < 20 || input.durationMinutes > 480) throw new Error('Invalid lesson duration');
    const lesson = await this.ai.generateStructured<LessonDraft>({ userId: lecturerId, taskType: 'lesson_planning', module: 'ai-learning', schemaName: 'college_lesson_draft', prompt: ['Prepare a lesson plan for HI-TECH College.', `Unit: ${unit.name}`, `Topic: ${input.topic}`, `Duration: ${input.durationMinutes} minutes`, `Delivery: ${input.teachingMode}`, `Language: ${input.language}`, `Approved learning outcomes: ${unit.outcomes.join('; ')}`].join('\n') });
    if (!lesson.title || !lesson.objectives?.length) throw new Error('Invalid AI lesson draft');
    return lesson;
  }
}
