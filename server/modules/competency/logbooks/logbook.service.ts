export interface LogbookRepository { create(input: any): Promise<{ id: string }>; }
export class LogbookService {
  constructor(private repo: LogbookRepository) {}
  async submitEntry(input: any) {
    if (!input.placementId || !input.studentId || !input.activityDescription) throw new Error('Invalid logbook entry');
    return this.repo.create(input);
  }
}
