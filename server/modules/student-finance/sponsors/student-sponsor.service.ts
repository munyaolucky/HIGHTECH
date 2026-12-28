import type { StudentSponsorRepository } from './student-sponsor.types.ts';

export class StudentSponsorService {
  constructor(private readonly repository: StudentSponsorRepository) {}

  async contributions(userId: string) {
    const records = await this.repository.getAuthorizedContributions(userId);
    return records.map((record) => ({
      ...record,
      remainingContribution: Math.max(
        0,
        Math.round((record.amountAwarded - record.amountReceived) * 100) / 100
      ),
    }));
  }
}
