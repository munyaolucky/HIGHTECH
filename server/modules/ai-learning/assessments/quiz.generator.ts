export interface GeneratedPracticeQuestion { type: string; question: string; options?: Array<{ id: string; text: string }>; expectedAnswer?: string; explanation: string; learningObjective: string; marks: number; }
export interface PracticeAIEngine { generateStructured<T>(input: { userId: string; taskType: 'tutoring'; module: string; prompt: string; schemaName: string }): Promise<T>; }
export class PracticeQuizGenerator {
  constructor(private ai: PracticeAIEngine, private savePracticeSet: (input: { studentId: string; programmeId: string; unitId: string; title: string; difficulty: string; questions: GeneratedPracticeQuestion[] }) => Promise<{ id: string }>) {}
  async generate(input: { studentId: string; programmeId: string; unitId: string; topic: string; difficulty: 'beginner' | 'intermediate' | 'advanced'; count: number; learningObjectives: string[] }) {
    if (input.count < 1 || input.count > 30) throw new Error('Question count must be between 1 and 30');
    if (!input.learningObjectives.length) throw new Error('Approved learning objectives are required');
    const generated = await this.ai.generateStructured<{ questions: GeneratedPracticeQuestion[] }>({ userId: input.studentId, taskType: 'tutoring', module: 'ai-learning', schemaName: 'practice_question_set', prompt: ['Create formative practice questions for learning.', `Topic: ${input.topic}`, `Difficulty: ${input.difficulty}`, `Required questions: ${input.count}`, `Objectives: ${input.learningObjectives.join('; ')}`].join('\n') });
    if (generated.questions.length !== input.count) throw new Error('Generated question count does not match request');
    return this.savePracticeSet({ studentId: input.studentId, programmeId: input.programmeId, unitId: input.unitId, title: `${input.topic} — Practice`, difficulty: input.difficulty, questions: generated.questions });
  }
}
