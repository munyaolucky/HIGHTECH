export interface PayrollInput {
  staffId: string;
  basicSalary: string;
  allowances: { code: string; amount: string }[];
  deductions: { code: string; amount: string }[];
  taxRate: string;
  nssfRate: string;
  nhifAmount: string;
}

export interface PayrollResult {
  staffId: string;
  grossPay: string;
  totalAllowances: string;
  totalDeductions: string;
  paye: string;
  nssf: string;
  nhif: string;
  netPay: string;
}

function toDec(value: string): number {
  return parseFloat(value || '0');
}

function fmt(value: number): string {
  return value.toFixed(2);
}

export function calculatePayroll(input: PayrollInput): PayrollResult {
  const basic = toDec(input.basicSalary);
  const allowances = input.allowances.reduce((sum, a) => sum + toDec(a.amount), 0);
  const gross = basic + allowances;
  const taxRate = toDec(input.taxRate);
  const paye = gross * (taxRate / 100);
  const nssf = gross * (toDec(input.nssfRate) / 100);
  const nhif = toDec(input.nhifAmount);
  const otherDeductions = input.deductions.reduce((sum, d) => sum + toDec(d.amount), 0);
  const totalDeductions = paye + nssf + nhif + otherDeductions;
  const net = gross - totalDeductions;
  return {
    staffId: input.staffId,
    grossPay: fmt(gross),
    totalAllowances: fmt(allowances),
    totalDeductions: fmt(totalDeductions),
    paye: fmt(paye),
    nssf: fmt(nssf),
    nhif: fmt(nhif),
    netPay: fmt(net),
  };
}
