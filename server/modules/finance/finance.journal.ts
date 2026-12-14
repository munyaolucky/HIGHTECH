export interface JournalLine {
  accountCode: string;
  debit: string;
  credit: string;
}

export interface JournalEntry {
  id: string;
  description: string;
  reference: string;
  lines: JournalLine[];
  postedAt: string;
  postedBy: string;
}

export function validateJournalBalance(lines: JournalLine[]): { balanced: boolean; totalDebit: string; totalCredit: string } {
  let totalDebit = 0;
  let totalCredit = 0;
  for (const line of lines) {
    totalDebit += parseFloat(line.debit || '0');
    totalCredit += parseFloat(line.credit || '0');
  }
  const d = totalDebit.toFixed(2);
  const c = totalCredit.toFixed(2);
  return { balanced: d === c, totalDebit: d, totalCredit: c };
}

export function validateJournalEntry(entry: JournalEntry): string[] {
  const errors: string[] = [];
  if (!entry.description.trim()) errors.push('description required');
  if (!entry.reference.trim()) errors.push('reference required');
  if (entry.lines.length < 2) errors.push('at least two lines required');
  const balance = validateJournalBalance(entry.lines);
  if (!balance.balanced) errors.push(`journal unbalanced: debit ${balance.totalDebit} != credit ${balance.totalCredit}`);
  for (const line of entry.lines) {
    if (!line.accountCode.trim()) errors.push('account code required');
    const debit = parseFloat(line.debit || '0');
    const credit = parseFloat(line.credit || '0');
    if (debit < 0 || credit < 0) errors.push('negative amounts not allowed');
    if (debit > 0 && credit > 0) errors.push('line cannot have both debit and credit');
    if (debit === 0 && credit === 0) errors.push('line must have amount');
  }
  return errors;
}

export function postJournalEntry(entry: JournalEntry): { success: boolean; errors: string[] } {
  const errors = validateJournalEntry(entry);
  if (errors.length > 0) return { success: false, errors };
  return { success: true, errors: [] };
}
