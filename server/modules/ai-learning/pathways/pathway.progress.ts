export interface PathwayProgressRepository {
  findOwnedStep(input: { stepId: string; studentId: string }): Promise<{ id: string; pathwayId: string; status: string; estimatedMinutes: number } | null>;
  updateStep(input: { stepId: string; status: 'in_progress' | 'completed'; completedAt?: Date }): Promise<void>;
  getPathwaySteps(pathwayId: string): Promise<Array<{ status: string }>>;
}
export class PathwayProgressService {
  constructor(private repository: PathwayProgressRepository) {}
  async start(studentId: string, stepId: string) {
    const step = await this.repository.findOwnedStep({ stepId, studentId });
    if (!step) throw new Error('Learning step not found');
    if (step.status === 'completed') throw new Error('This learning step is already completed');
    await this.repository.updateStep({ stepId, status: 'in_progress' });
    return { success: true, status: 'in_progress' };
  }
  async complete(studentId: string, stepId: string) {
    const step = await this.repository.findOwnedStep({ stepId, studentId });
    if (!step) throw new Error('Learning step not found');
    if (step.status !== 'in_progress') throw new Error('Start this learning step first');
    await this.repository.updateStep({ stepId, status: 'completed', completedAt: new Date() });
    const steps = await this.repository.getPathwaySteps(step.pathwayId);
    const completed = steps.filter((i) => i.status === 'completed').length;
    return { success: true, completedSteps: completed, totalSteps: steps.length, progressPercentage: steps.length ? Math.round(completed / steps.length * 100) : 0 };
  }
}
