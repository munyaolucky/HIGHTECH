export interface AccountProvisioningInput { actorRole: string; targetRole: string; email: string; campusId?: string | null; departmentId?: string | null; }
export interface AccountProvisioningResult { allowed: boolean; reason?: string; }

const PRIVILEGED_ROLES = new Set(['ADMIN','PRINCIPAL','DEPUTY_PRINCIPAL','ACADEMIC_DEAN','FINANCE_MANAGER']);
const ROLE_HIERARCHY: Record<string, number> = { CASHIER: 1, ACCOUNTANT: 2, FINANCE_MANAGER: 3, HOD: 3, ACADEMIC_DEAN: 4, DEPUTY_PRINCIPAL: 5, PRINCIPAL: 6, ADMIN: 7 };

export function canProvisionAccount(input: AccountProvisioningInput): AccountProvisioningResult {
  if (!input.email || !input.email.includes('@')) return { allowed: false, reason: 'A valid email is required.' };
  const actorLevel = ROLE_HIERARCHY[input.actorRole] ?? 0;
  const targetLevel = ROLE_HIERARCHY[input.targetRole] ?? 0;
  if (PRIVILEGED_ROLES.has(input.targetRole) && actorLevel < ROLE_HIERARCHY['PRINCIPAL']) {
    return { allowed: false, reason: 'Only a Principal or Administrator may provision privileged accounts.' };
  }
  if (targetLevel > actorLevel) {
    return { allowed: false, reason: 'An actor cannot provision an account with higher authority than their own.' };
  }
  return { allowed: true };
}