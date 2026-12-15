export interface LectureNotes { title: string; overview: string; objectives: string[]; sections: Array<{ heading: string; explanation: string; keyTerms: Array<{ term: string; definition: string }>; examples: string[]; practicalApplications: string[] }>; workedExamples: Array<{ title: string; problem: string; solution: string[]; answer: string }>; reviewQuestions: string[]; glossary: Array<{ term: string; definition: string }>; references: string[]; }
export class LectureNotesGenerator {
  constructor(private ai: { generateStructured<T>(input: { userId: string; taskType: string; module: string; prompt: string; schemaName: string }): Promise<T> }, private curriculum: { getApprovedUnit(input: { programmeId: string; unitId: string; lecturerId: string }): Promise<{ unitName: string; learningOutcomes: string[] }> }) {}
  async generate(lecturerId: string, input: { programmeId: string; unitId: string; topic: string; detailLevel: 'standard' | 'detailed' | 'advanced' }) {
    const unit = await this.curriculum.getApprovedUnit({ programmeId: input.programmeId, unitId: input.unitId, lecturerId });
    const notes = await this.ai.generateStructured<LectureNotes>({ userId: lecturerId, taskType: 'content_generation', module: 'lecturer-studio', schemaName: 'lecture_notes', prompt: ['Prepare comprehensive lecture notes.', `Unit: ${unit.unitName}`, `Topic: ${input.topic}`, `Detail level: ${input.detailLevel}`, `Learning outcomes: ${unit.learningOutcomes.join('; ')}`].join('\n') });
    if (!notes.title || notes.sections.length === 0) throw new Error('Lecture notes generation failed');
    return notes;
  }
}
