export interface LaboratoryManual { title: string; subject: string; objectives: string[]; equipment: string[]; materials: string[]; safetyRequirements: string[]; preparationSteps: string[]; procedure: Array<{ number: number; instruction: string; expectedObservation: string }>; troubleshooting: Array<{ problem: string; possibleCause: string; recommendedAction: string }>; evidenceRequirements: string[]; competencyChecklist: string[]; }
export class LaboratoryManualGenerator {
  constructor(private ai: { generateStructured<T>(input: { userId: string; taskType: string; module: string; prompt: string; schemaName: string }): Promise<T> }) {}
  async generate(input: { lecturerId: string; subject: string; topic: string; equipment: string[]; department: string }): Promise<LaboratoryManual> {
    const manual = await this.ai.generateStructured<LaboratoryManual>({ userId: input.lecturerId, taskType: 'content_generation', module: 'lecturer-studio', schemaName: 'laboratory_manual', prompt: ['Create a practical laboratory manual.', `Department: ${input.department}`, `Subject: ${input.subject}`, `Topic: ${input.topic}`, `Available equipment: ${input.equipment.join(', ')}`].join('\n') });
    if (!manual.title || !manual.procedure?.length || !manual.safetyRequirements?.length) throw new Error('Incomplete laboratory manual');
    return manual;
  }
}
