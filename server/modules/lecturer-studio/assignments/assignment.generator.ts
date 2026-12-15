export interface AssignmentQuestion { number: number; question: string; instructions: string; marks: number; learningOutcome: string; }
export interface AssignmentDraft { title: string; description: string; instructions: string[]; submissionFormat: string[]; deadlineGuidance: string; totalMarks: number; questions: AssignmentQuestion[]; academicIntegrityStatement: string; }
export class AssignmentGenerator {
  constructor(private ai: { generateStructured<T>(input: { userId: string; taskType: string; module: string; prompt: string; schemaName: string }): Promise<T> }) {}
  async generate(input: { lecturerId: string; unitName: string; topic: string; outcomes: string[]; difficulty: 'basic' | 'intermediate' | 'advanced'; questionCount: number; totalMarks: number; type: 'individual' | 'group' | 'project' | 'practical' }) {
    if (input.questionCount < 1 || input.questionCount > 30) throw new Error('Invalid question count');
    if (input.totalMarks < 1 || input.totalMarks > 500) throw new Error('Invalid total marks');
    const draft = await this.ai.generateStructured<AssignmentDraft>({ userId: input.lecturerId, taskType: 'assessment_design', module: 'lecturer-studio', schemaName: 'college_assignment', prompt: ['Prepare an academic coursework draft.', `Unit: ${input.unitName}`, `Topic: ${input.topic}`, `Difficulty: ${input.difficulty}`, `Type: ${input.type}`, `Questions: ${input.questionCount}`, `Total marks: ${input.totalMarks}`, `Learning outcomes: ${input.outcomes.join('; ')}`].join('\n') });
    const actualMarks = draft.questions.reduce((sum, q) => sum + q.marks, 0);
    if (draft.questions.length !== input.questionCount || actualMarks !== input.totalMarks) throw new Error('Assignment validation failed');
    return draft;
  }
}
