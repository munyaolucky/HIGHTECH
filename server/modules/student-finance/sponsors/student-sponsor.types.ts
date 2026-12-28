export interface StudentSponsorContribution {
  id: string;
  displayName: string;
  relationship: 'PARENT' | 'GUARDIAN' | 'SPONSOR' | 'SCHOLARSHIP' | 'BURSARY' | 'OTHER';
  amountAwarded: number;
  amountReceived: number;
  status: 'PENDING' | 'APPROVED' | 'PARTIALLY_RECEIVED' | 'COMPLETED' | 'REJECTED';
}

export interface StudentSponsorRepository {
  getAuthorizedContributions(authenticatedUserId: string): Promise<StudentSponsorContribution[]>;
}
