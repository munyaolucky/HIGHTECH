export interface PracticalActivityInput { programmeId: string; unitId: string; topic: string; availableEquipment: string[]; deliveryMode: 'laboratory' | 'workshop' | 'classroom' | 'simulation'; }
export interface PracticalActivityDraft { title: string; purpose: string; learningOutcomes: string[]; equipment: string[]; prerequisites: string[]; safetyInstructions: string[]; steps: Array<{ number: number; instruction: string; verification: string }>; submissionRequirements: string[]; assessmentCriteria: string[]; requiresSupervision: boolean; }
export class PracticalLearningService {
  constructor(private ai: { generateStructured<T>(input: { userId: string; taskType: 'tutoring'; module: string; prompt: string; schemaName: string }): Promise<T> }) {}
  async generate(lecturerId: string, input: PracticalActivityInput): Promise<PracticalActivityDraft> {
    const result = await this.ai.generateStructured<PracticalActivityDraft>({ userId: lecturerId, taskType: 'tutoring', module: 'ai-learning', schemaName: 'practical_activity', prompt: ['Create a practical learning activity.', `Topic: ${input.topic}`, `Delivery: ${input.deliveryMode}`, `Available equipment: ${input.availableEquipment.join(', ')}`].join('\n') });
    if (!result.title || !result.steps?.length || !result.safetyInstructions) throw new Error('Incomplete practical activity draft');
    if (result.steps.length > 50) throw new Error('Practical activity is too long');
    return result;
  }
}
