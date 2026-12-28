import crypto from 'node:crypto';
import { FinanceHttpError } from '../../finance/mpesa/mpesa.validation.ts';
import type {
  FinanceManagementActor,
  InstalmentScheduleItemInput,
  ManagedInstalmentPlanRecord,
} from '../finance-management.types.ts';
import {
  assertSegregationOfDuties,
  fromMinorUnits,
  isValidIsoCalendarDate,
  toMinorUnits,
  validatePositiveAmount,
} from '../finance-management.validation.ts';

function id(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
}

export function validateInstalmentSchedule(input: {
  invoiceBalance: number;
  schedule: InstalmentScheduleItemInput[];
}): { normalized: InstalmentScheduleItemInput[]; totalCoveredAmount: number } {
  const balanceMinor = toMinorUnits(input.invoiceBalance);
  if (balanceMinor <= 0) {
    throw new FinanceHttpError(400, 'An instalment plan cannot be created for a settled invoice.');
  }

  if (!Array.isArray(input.schedule) || input.schedule.length < 2 || input.schedule.length > 24) {
    throw new FinanceHttpError(400, 'An instalment plan must contain between 2 and 24 instalments.');
  }

  let prevMs = -Infinity;
  let totalMinor = 0;
  const normalized: InstalmentScheduleItemInput[] = [];

  for (let i = 0; i < input.schedule.length; i++) {
    const item = input.schedule[i];
    const label = String(item?.label ?? '').trim() || `Instalment ${i + 1}`;
    const dueDate = String(item?.dueDate ?? '').trim();
    if (!isValidIsoCalendarDate(dueDate)) {
      throw new FinanceHttpError(400, `${label}: due date must be a valid YYYY-MM-DD calendar date.`);
    }
    const ms = Date.parse(`${dueDate}T00:00:00Z`);
    if (ms <= prevMs) {
      throw new FinanceHttpError(400, 'Instalment due dates must be strictly increasing.');
    }
    prevMs = ms;

    const amount = validatePositiveAmount(item?.amount, `${label} amount`);
    totalMinor += toMinorUnits(amount);
    normalized.push({ label, dueDate, amount });
  }

  if (totalMinor !== balanceMinor) {
    throw new FinanceHttpError(
      400,
      `Instalment schedule total (KES ${fromMinorUnits(totalMinor).toLocaleString()}) must exactly match the outstanding invoice balance (KES ${fromMinorUnits(balanceMinor).toLocaleString()}).`
    );
  }

  return {
    normalized,
    totalCoveredAmount: fromMinorUnits(totalMinor),
  };
}

export function createManagedInstalmentPlan(input: {
  existingPlans: ManagedInstalmentPlanRecord[];
  studentId: string;
  studentRegNo: string;
  studentName: string;
  invoiceId: string;
  termLabel: string;
  invoiceBalance: number;
  schedule: InstalmentScheduleItemInput[];
  actor: FinanceManagementActor;
}): ManagedInstalmentPlanRecord {
  const activeDuplicate = input.existingPlans.find(
    (p) =>
      p.invoiceId === input.invoiceId &&
      p.studentRegNo.toUpperCase() === input.studentRegNo.toUpperCase() &&
      (p.status === 'ACTIVE' || p.status === 'PENDING_APPROVAL')
  );
  if (activeDuplicate) {
    throw new FinanceHttpError(
      409,
      'An active or pending instalment plan already exists for this invoice.'
    );
  }

  const { normalized, totalCoveredAmount } = validateInstalmentSchedule({
    invoiceBalance: input.invoiceBalance,
    schedule: input.schedule,
  });

  const now = new Date().toISOString();
  return {
    id: id('IPLAN'),
    studentId: input.studentId,
    studentRegNo: input.studentRegNo.toUpperCase(),
    studentName: input.studentName,
    invoiceId: input.invoiceId,
    termLabel: input.termLabel,
    totalCoveredAmount,
    instalments: normalized.map((item, idx) => ({
      id: id(`INST${idx + 1}`),
      label: item.label,
      dueDate: item.dueDate,
      amount: item.amount,
      paidAmount: 0,
      status: idx === 0 ? 'DUE' : 'UPCOMING',
    })),
    status: 'PENDING_APPROVAL',
    createdById: input.actor.id,
    createdByName: input.actor.name,
    createdAt: now,
    updatedAt: now,
  };
}

export function decideManagedInstalmentPlan(input: {
  plan: ManagedInstalmentPlanRecord;
  decision: 'APPROVE' | 'REJECT';
  notes?: string;
  actor: FinanceManagementActor;
}): ManagedInstalmentPlanRecord {
  if (input.plan.status !== 'PENDING_APPROVAL') {
    throw new FinanceHttpError(409, `Instalment plan is already ${input.plan.status}.`);
  }
  assertSegregationOfDuties(input.plan.createdById, input.actor.id, 'instalment plan');
  if (input.decision === 'REJECT' && String(input.notes ?? '').trim().length < 5) {
    throw new FinanceHttpError(400, 'A reason is required when rejecting an instalment plan.');
  }
  const now = new Date().toISOString();
  return {
    ...input.plan,
    status: input.decision === 'APPROVE' ? 'ACTIVE' : 'REJECTED',
    approvedById: input.actor.id,
    approvedByName: input.actor.name,
    decisionNotes: input.notes?.trim() || undefined,
    updatedAt: now,
  };
}
