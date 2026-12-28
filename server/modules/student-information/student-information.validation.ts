import type {
  LifecycleActionType,
  StudentLifecycleStatus,
} from './student-information.types.ts';

export const ALLOWED_LIFECYCLE_STATUSES: ReadonlySet<StudentLifecycleStatus> = new Set([
  'ADMITTED',
  'ACTIVE',
  'DEFERRED',
  'SUSPENDED',
  'WITHDRAWN',
  'COMPLETED',
  'GRADUATED',
]);

export const LIFECYCLE_TRANSITIONS: Record<
  LifecycleActionType,
  { allowedFrom: readonly StudentLifecycleStatus[]; toStatus: StudentLifecycleStatus }
> = {
  DEFER: { allowedFrom: ['ACTIVE', 'ADMITTED'], toStatus: 'DEFERRED' },
  RESUME: { allowedFrom: ['DEFERRED'], toStatus: 'ACTIVE' },
  SUSPEND: { allowedFrom: ['ACTIVE'], toStatus: 'SUSPENDED' },
  REINSTATE: { allowedFrom: ['SUSPENDED'], toStatus: 'ACTIVE' },
  WITHDRAW: { allowedFrom: ['ACTIVE', 'ADMITTED', 'DEFERRED', 'SUSPENDED'], toStatus: 'WITHDRAWN' },
  COMPLETE: { allowedFrom: ['ACTIVE'], toStatus: 'COMPLETED' },
};

export const ALLOWED_CONTACT_FIELDS = new Set([
  'phoneNumber',
  'email',
  'address',
  'emergencyContactName',
  'emergencyContactPhone',
]);

export const IMMUTABLE_IDENTITY_FIELDS = new Set([
  'registrationNumber',
  'studentKey',
  'id',
  'nationalId',
  'passportNumber',
]);

export const MAX_BULK_IMPORT_ROWS = 5000;

export function parsePagination(query: { page?: unknown; pageSize?: unknown }): {
  page: number;
  pageSize: number;
} {
  const rawPage = Number(query.page ?? 1);
  const rawSize = Number(query.pageSize ?? 25);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const pageSize =
    Number.isFinite(rawSize) && rawSize >= 1 ? Math.min(100, Math.floor(rawSize)) : 25;
  return { page, pageSize };
}

export function isLifecycleAction(value: string): value is LifecycleActionType {
  return value in LIFECYCLE_TRANSITIONS;
}

export function isValidLifecycleTransition(
  currentStatus: StudentLifecycleStatus,
  action: LifecycleActionType
): boolean {
  const rule = LIFECYCLE_TRANSITIONS[action];
  return rule ? rule.allowedFrom.includes(currentStatus) : false;
}

export function validateContactUpdatePayload(body: Record<string, unknown>): {
  ok: true;
  updates: {
    phoneNumber?: string;
    email?: string;
    address?: string;
    emergencyContactName?: string;
    emergencyContactPhone?: string;
  };
} | {
  ok: false;
  error: string;
} {
  for (const key of Object.keys(body)) {
    if (IMMUTABLE_IDENTITY_FIELDS.has(key)) {
      return {
        ok: false,
        error: `Field "${key}" is immutable and cannot be modified via contact update.`,
      };
    }
    if (!ALLOWED_CONTACT_FIELDS.has(key)) {
      return {
        ok: false,
        error: `Field "${key}" is not allowed in student contact updates.`,
      };
    }
  }

  const updates: Record<string, string> = {};
  if (body.phoneNumber !== undefined) {
    const val = String(body.phoneNumber).trim();
    if (val.length > 32) return { ok: false, error: 'Phone number is too long.' };
    updates.phoneNumber = val;
  }
  if (body.email !== undefined) {
    const val = String(body.email).trim().toLowerCase();
    if (val && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
      return { ok: false, error: 'Provide a valid email address.' };
    }
    updates.email = val;
  }
  if (body.address !== undefined) {
    const val = String(body.address).trim();
    if (val.length > 240) return { ok: false, error: 'Address must be 240 characters or fewer.' };
    updates.address = val;
  }
  if (body.emergencyContactName !== undefined) {
    const val = String(body.emergencyContactName).trim();
    if (val.length > 120) return { ok: false, error: 'Emergency contact name is too long.' };
    updates.emergencyContactName = val;
  }
  if (body.emergencyContactPhone !== undefined) {
    const val = String(body.emergencyContactPhone).trim();
    if (val.length > 32) return { ok: false, error: 'Emergency contact phone is too long.' };
    updates.emergencyContactPhone = val;
  }

  if (Object.keys(updates).length === 0) {
    return { ok: false, error: 'Provide at least one permitted contact field to update.' };
  }

  return { ok: true, updates };
}
