export interface PlacementRepository { create(input: any): Promise<{ id: string }>; findById(id: string): Promise<any | null>; approve(id: string): Promise<void>; }
export class PlacementService {
  constructor(private repo: PlacementRepository) {}
  async applyPlacement(input: any) {
    if (!input.studentId || !input.partnerId || !input.startDate || !input.expectedEndDate) throw new Error('Invalid placement');
    return this.repo.create(input);
  }
  async approvePlacement(id: string) {
    const p = await this.repo.findById(id);
    if (!p) throw new Error('Placement not found');
    await this.repo.approve(id);
  }
}
