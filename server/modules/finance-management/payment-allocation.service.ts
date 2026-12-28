import { FinanceHttpError } from '../finance/mpesa/mpesa.validation.ts';
import type {
  InvoiceAllocationTarget,
  PaymentAllocationResultItem,
} from './finance-management.types.ts';
import { fromMinorUnits, toMinorUnits } from './finance-management.validation.ts';

/**
 * Allocates a VERIFIED payment amount across invoices oldest-first by dueDate.
 * Never over-allocates beyond an invoice's outstanding balance and preserves any unapplied surplus.
 */
export function allocatePaymentOldestFirst(input: {
  paymentStatus: string;
  amount: number;
  invoices: InvoiceAllocationTarget[];
  preferredInvoiceIds?: string[];
}): {
  allocations: PaymentAllocationResultItem[];
  allocatedTotal: number;
  unappliedAmount: number;
} {
  if (input.paymentStatus !== 'CONFIRMED' && input.paymentStatus !== 'VERIFIED') {
    throw new FinanceHttpError(
      400,
      'Only verified or confirmed payments may be allocated to student invoices.'
    );
  }

  let remainingMinor = toMinorUnits(input.amount);
  if (remainingMinor <= 0) {
    throw new FinanceHttpError(400, 'Allocation amount must be greater than zero.');
  }

  const preferredSet =
    input.preferredInvoiceIds && input.preferredInvoiceIds.length > 0
      ? new Set(input.preferredInvoiceIds)
      : null;

  const eligible = input.invoices
    .filter((inv) => toMinorUnits(inv.balanceDue) > 0 && inv.status !== 'PAID')
    .filter((inv) => (!preferredSet ? true : preferredSet.has(inv.id)))
    .sort((a, b) => {
      const dueDiff = Date.parse(a.dueDate) - Date.parse(b.dueDate);
      if (Number.isFinite(dueDiff) && dueDiff !== 0) return dueDiff;
      return a.invoiceNumber.localeCompare(b.invoiceNumber);
    });

  const allocations: PaymentAllocationResultItem[] = [];
  let allocatedMinor = 0;

  for (const inv of eligible) {
    if (remainingMinor <= 0) break;
    const dueMinor = toMinorUnits(inv.balanceDue);
    const applyMinor = Math.min(remainingMinor, dueMinor);
    const newDueMinor = dueMinor - applyMinor;

    allocations.push({
      invoiceId: inv.id,
      invoiceNumber: inv.invoiceNumber,
      allocatedAmount: fromMinorUnits(applyMinor),
      remainingInvoiceBalance: fromMinorUnits(newDueMinor),
      newStatus: newDueMinor === 0 ? 'PAID' : 'PARTIAL',
    });

    remainingMinor -= applyMinor;
    allocatedMinor += applyMinor;
  }

  return {
    allocations,
    allocatedTotal: fromMinorUnits(allocatedMinor),
    unappliedAmount: fromMinorUnits(remainingMinor),
  };
}
