export interface CopyRecord { id: string; status: string; }
export interface LoanRepository { issue(input: { copyId: string; borrowerId: string; issuedBy: string; dueAt: Date }): Promise<{ id: string }>; }
export class CirculationService {
  constructor(private loans: LoanRepository) {}
  async issueCopy(copy: CopyRecord, borrowerId: string, issuedBy: string, dueAt: Date) {
    if (copy.status !== 'AVAILABLE') throw new Error('COPY_NOT_AVAILABLE');
    return this.loans.issue({ copyId: copy.id, borrowerId, issuedBy, dueAt });
  }
}
