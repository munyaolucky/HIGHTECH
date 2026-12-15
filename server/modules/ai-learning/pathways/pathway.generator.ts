import type { LearningPathwayInput, LearningPathwayStepInput, StudentLearningContext } from '../ai-learning.types.js';

export interface PathwayAIEngine { generateStructured<T>(input: { userId: string; taskType: 'tutoring'; module: string; prompt: string; schemaName: string }): Promise<T>; }
export interface CurriculumPrerequisiteService { validateLearningSequence(input: { programmeId: string; unitId?: string; steps: LearningPathwayStepInput[] }): Promise<{ valid: boolean; errors: string[] }>; }
export interface PathwayRepository { createPathway(input: { studentId: string; programmeId: string; unitId?: string; title: string; description: string; objectives: string[] }): Promise<{ id: string }>; createSteps(pathwayId: string, steps: LearningPathwayStepInput[]): Promise<void>; }

export class PathwayGenerator {
  constructor(private ai: PathwayAIEngine, private curriculum: CurriculumPrerequisiteService, private repository: PathwayRepository) {}
  async generate(studentId: string, context: StudentLearningContext, input: LearningPathwayInput) {
    if (context.programmeId !== input.programmeId) throw new Error('Programme access denied');
    if (input.unitId && context.unitId !== input.unitId) throw new Error('Unit access denied');
    const generated = await this.ai.generateStructured<{ title: string; description: string; objectives: string[]; steps: LearningPathwayStepInput[] }>({ userId: studentId, taskType: 'tutoring', module: 'ai-learning', schemaName: 'learning_pathway', prompt: ['Create a personalised study pathway.', `Programme: ${context.programmeName}`, `Unit: ${context.unitName ?? 'Programme level'}`, `Goal: ${input.goal}`, `Daily study time: ${input.availableMinutesPerDay} minutes`, `Target date: ${input.targetDate ?? 'Not specified'}`, `Learning objectives: ${context.learningObjectives.join('; ')}`].join('\n') });
    if (!generated.steps?.length) throw new Error('AI returned an empty learning pathway');
    if (generated.steps.length > 30) throw new Error('Learning pathway exceeds the step limit');
    const validation = await this.curriculum.validateLearningSequence({ programmeId: input.programmeId, unitId: input.unitId, steps: generated.steps });
    if (!validation.valid) throw new Error(`Pathway validation failed: ${validation.errors.join('; ')}`);
    const pathway = await this.repository.createPathway({ studentId, programmeId: input.programmeId, unitId: input.unitId, title: generated.title, description: generated.description, objectives: generated.objectives });
    await this.repository.createSteps(pathway.id, generated.steps);
    return { pathwayId: pathway.id, title: generated.title, description: generated.description, objectives: generated.objectives, steps: generated.steps };
  }
}
