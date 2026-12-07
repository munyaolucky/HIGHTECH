import crypto from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import {
  authSecurityAuditLogs,
  campuses,
  departments,
  studentProfiles,
  userSessions,
  users,
} from '../../../src/db/schema.ts';
import {
  getDb,
  saveDb,
  type UserRegistrationRecord,
} from '../../data/store.ts';
import { hashPasswordArgon2id, validatePasswordStrength } from '../../lib/crypto.ts';
import type { AuthenticatedSessionUser } from '../../middleware/auth.ts';
import { authService } from '../auth/auth.service.ts';
import { ROLE_DOCUMENT_PERMISSIONS } from '../documents/documents.permissions.ts';
import { ROLE_TO_STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import { STAFF_PERMISSIONS, type StaffRoleCode } from '../staff/staff.permissions.ts';
import {
  REGISTRATION_NUMBER_PREFIX,
  REGISTRATION_PERMISSIONS,
  type RegistrationCategory,
} from '../registration/registration.permissions.ts';

export type AccountCategory =
  | 'STUDENT'
  | 'STAFF'
  | 'PARENT'
  | 'ALUMNI'
  | 'CONTRACTOR'
  | 'PARTNER'
  | 'GUEST';

export type AccountStatus =
  | 'PENDING_ACTIVATION'
  | 'ACTIVE'
  | 'SUSPENDED'
  | 'DISABLED'
  | 'INVITATION_EXPIRED';

export interface PortalAccountDto {
  id: string;
  registrationNumber: string | null;
  fullName: string;
  email: string;
  phone: string | null;
  category: AccountCategory;
  status: AccountStatus;
  roleNames: string[];
  campusName: string | null;
  departmentName: string | null;
  createdAt: string;
  lastLoginAt: string | null;
  emailVerified: boolean;
  emailVerifiedAt: string | null;
  emailVerificationRequired: boolean;
  mustChangePassword: boolean;
  passwordChangedAt: string | null;
}

export interface UsersDashboardResult {
  items: PortalAccountDto[];
  total: number;
  page: number;
  pageSize: number;
  summary: {
    total: number;
    active: number;
    pendingActivation: number;
    suspended: number;
    disabled: number;
  };
  permissions: string[];
}

export interface AssignableUserDto {
  kind: 'STAFF' | 'STUDENT';
  id: string;
  fullName: string;
  email: string;
  role: string;
  roleTitle: string;
  employeeNumber: string | null;
  registrationNumber: string | null;
  departmentId: string | null;
  departmentName: string;
  campusId: string | null;
  campusName: string;
}

export class UsersHttpError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Super Administrator',
  PRINCIPAL: 'College Principal',
  REGISTRAR: 'Academic Registrar',
  FINANCE_OFFICER: 'Finance Officer / Bursar',
  HR: 'HR & People Operations',
  LECTURER: 'Lecturer / Faculty',
  LIBRARIAN: 'College Librarian',
  IT_SUPPORT: 'IT Support Lead',
  HOD: 'Head of Department',
  ADMISSIONS_OFFICER: 'Admissions Officer',
  EXAMINATIONS_OFFICER: 'Examinations Officer',
  QUALITY_ASSURANCE: 'Quality Assurance Officer',
  STUDENT_AFFAIRS: 'Student Affairs & Welfare',
  HOSTEL_OFFICER: 'Hostel Warden',
  ICT_TECHNICIAN: 'ICT Lab Technician',
  PROCUREMENT_OFFICER: 'Procurement Officer',
  STORES_OFFICER: 'Stores Officer',
  COMMUNICATIONS_OFFICER: 'Communications Officer',
  RECEPTIONIST: 'Front Office Receptionist',
  SECURITY_OFFICER: 'Security Officer',
  TRANSPORT_OFFICER: 'Transport Officer',
  STUDENT: 'Student Candidate',
  PARENT: 'Parent / Guardian',
  ALUMNI: 'Alumni Associate',
  CONTRACTOR: 'Campus Contractor',
  PARTNER: 'Industry Partner',
  GUEST: 'Guest Visitor',
};

function mapRoleToCategory(role: string): AccountCategory {
  const upper = role.toUpperCase();
  if (upper === 'STUDENT') return 'STUDENT';
  if (upper === 'PARENT') return 'PARENT';
  if (upper === 'ALUMNI') return 'ALUMNI';
  if (upper === 'CONTRACTOR') return 'CONTRACTOR';
  if (upper === 'PARTNER') return 'PARTNER';
  if (upper === 'GUEST') return 'GUEST';
  return 'STAFF';
}

function mapRawStatusToAccountStatus(rawStatus: string): AccountStatus {
  const upper = rawStatus.toUpperCase();
  if (
    upper === 'INVITED' ||
    upper === 'PENDING_ACTIVATION' ||
    upper === 'APPROVED' ||
    upper === 'SUBMITTED' ||
    upper === 'UNDER_REVIEW' ||
    upper === 'DRAFT'
  ) {
    return 'PENDING_ACTIVATION';
  }
  if (upper === 'SUSPENDED') return 'SUSPENDED';
  if (upper === 'DISABLED' || upper === 'ARCHIVED' || upper === 'REJECTED') {
    return 'DISABLED';
  }
  if (upper === 'INVITATION_EXPIRED') return 'INVITATION_EXPIRED';
  return 'ACTIVE';
}

function formatRoleLabel(role: string): string {
  const upper = role.toUpperCase();
  return ROLE_LABELS[upper] ?? upper.replace(/_/g, ' ');
}

function resolveActorUiPermissions(actor: AuthenticatedSessionUser): string[] {
  const perms = new Set<string>(['users.view', 'users.registration.view', 'users.roles.view']);
  const canCreate =
    actor.permissions.includes(STAFF_PERMISSIONS.USERS_CREATE) ||
    actor.registrationPermissions.includes(REGISTRATION_PERMISSIONS.CREATE);
  const canUpdate = actor.permissions.includes(STAFF_PERMISSIONS.USERS_UPDATE);

  if (canCreate) perms.add('users.registration.create');
  if (actor.role === 'ADMIN') perms.add('users.registration.super_admin_create');
  if (actor.registrationPermissions.includes(REGISTRATION_PERMISSIONS.APPROVE)) {
    perms.add('users.registration.approve');
  }
  if (canUpdate || actor.registrationPermissions.includes(REGISTRATION_PERMISSIONS.INVITATION_SEND)) {
    perms.add('users.registration.resend_invite');
  }
  if (canUpdate || actor.registrationPermissions.includes(REGISTRATION_PERMISSIONS.SUSPEND)) {
    perms.add('users.account.suspend');
  }
  if (canUpdate || actor.registrationPermissions.includes(REGISTRATION_PERMISSIONS.ACTIVATE)) {
    perms.add('users.account.reactivate');
  }
  if (actor.registrationPermissions.includes(REGISTRATION_PERMISSIONS.ROLES_ASSIGN)) {
    perms.add('users.roles.assign');
  }
  if (
    actor.permissions.includes(STAFF_PERMISSIONS.REPORTS_EXPORT) ||
    actor.registrationPermissions.includes(REGISTRATION_PERMISSIONS.EXPORT) ||
    actor.permissions.includes(STAFF_PERMISSIONS.USERS_VIEW)
  ) {
    perms.add('users.export');
  }
  if (actor.registrationPermissions.includes(REGISTRATION_PERMISSIONS.AUDIT_VIEW)) {
    perms.add('users.audit.view');
  }
  return Array.from(perms);
}

export function canAccessUsersModule(actor: AuthenticatedSessionUser): boolean {
  return (
    actor.permissions.includes(STAFF_PERMISSIONS.USERS_VIEW) ||
    actor.permissions.includes(STAFF_PERMISSIONS.USERS_CREATE) ||
    actor.permissions.includes(STAFF_PERMISSIONS.USERS_UPDATE) ||
    actor.registrationPermissions.includes(REGISTRATION_PERMISSIONS.VIEW)
  );
}

export function canManageUsersAction(
  actor: AuthenticatedSessionUser,
  regPermission: string
): boolean {
  return (
    actor.permissions.includes(STAFF_PERMISSIONS.USERS_UPDATE) ||
    actor.registrationPermissions.includes(regPermission)
  );
}

export function canCreateUserAccount(actor: AuthenticatedSessionUser): boolean {
  return (
    actor.permissions.includes(STAFF_PERMISSIONS.USERS_CREATE) ||
    actor.registrationPermissions.includes(REGISTRATION_PERMISSIONS.CREATE)
  );
}

function appendUserAudit(
  actor: AuthenticatedSessionUser,
  action: string,
  description: string
): void {
  const store = getDb();
  store.staffAuditLogs.unshift({
    id: `sal-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    action,
    description,
    departmentId: actor.departmentId ?? undefined,
    campusId: actor.campusId ?? undefined,
    isConfidential: false,
    createdAt: new Date().toISOString(),
  });
  saveDb(store);
}

export const usersService = {
  async listAccounts(
    actor: AuthenticatedSessionUser,
    filters: {
      page?: number;
      pageSize?: number;
      search?: string;
      category?: string;
      status?: string;
    }
  ): Promise<UsersDashboardResult> {
    if (!canAccessUsersModule(actor)) {
      throw new UsersHttpError(403, 'Access denied: requires users.view permission.');
    }

    const store = getDb();
    const byEmail = new Map<string, PortalAccountDto>();

    if (isPostgresConfigured()) {
      const [pgUsers, pgCampuses, pgDepartments, pgStudents] = await Promise.all([
        db.select().from(users).orderBy(desc(users.createdAt)),
        db.select().from(campuses),
        db.select().from(departments),
        db.select({ userId: studentProfiles.userId, phoneNumber: studentProfiles.phoneNumber }).from(studentProfiles),
      ]);

      const campusMap = new Map(pgCampuses.map((c) => [c.id, c.name]));
      const deptMap = new Map(pgDepartments.map((d) => [d.id, d.name]));
      const studentPhoneMap = new Map(pgStudents.map((s) => [s.userId, s.phoneNumber]));
      const staffByEmail = new Map(store.staffAccounts.map((s) => [s.email.toLowerCase(), s]));

      for (const row of pgUsers) {
        const emailLower = row.email.toLowerCase();
        const matchedStaff = staffByEmail.get(emailLower);
        const roleLabel = matchedStaff?.roleTitle ?? formatRoleLabel(row.primaryRole);
        byEmail.set(emailLower, {
          id: row.uid,
          registrationNumber: row.registrationNumber ?? null,
          fullName: row.fullName,
          email: row.email,
          phone: matchedStaff?.phone ?? studentPhoneMap.get(row.id) ?? null,
          category: mapRoleToCategory(row.primaryRole),
          status: mapRawStatusToAccountStatus(row.accountStatus),
          roleNames: [roleLabel],
          campusName:
            matchedStaff?.campus ?? (row.campusId ? campusMap.get(row.campusId) ?? row.campusId : null),
          departmentName:
            matchedStaff?.department ??
            (row.departmentId ? deptMap.get(row.departmentId) ?? row.departmentId : null),
          createdAt: row.createdAt.toISOString(),
          lastLoginAt: row.lastLoginAt ? row.lastLoginAt.toISOString() : null,
          emailVerified: Boolean(row.emailVerifiedAt),
          emailVerifiedAt: row.emailVerifiedAt ? row.emailVerifiedAt.toISOString() : null,
          emailVerificationRequired: row.emailVerificationRequired,
          mustChangePassword: row.mustChangePassword,
          passwordChangedAt: row.passwordChangedAt ? row.passwordChangedAt.toISOString() : null,
        });
      }
    } else {
      for (const staff of store.staffAccounts) {
        const isActive = mapRawStatusToAccountStatus(staff.status) === 'ACTIVE';
        byEmail.set(staff.email.toLowerCase(), {
          id: staff.id,
          registrationNumber: staff.employeeNumber,
          fullName: staff.fullName,
          email: staff.email,
          phone: staff.phone,
          category: 'STAFF',
          status: mapRawStatusToAccountStatus(staff.status),
          roleNames: [staff.roleTitle],
          campusName: staff.campus,
          departmentName: staff.department,
          createdAt: staff.updatedAt,
          lastLoginAt: null,
          emailVerified: isActive,
          emailVerifiedAt: isActive ? staff.updatedAt : null,
          emailVerificationRequired: !isActive,
          mustChangePassword: !isActive,
          passwordChangedAt: isActive ? staff.updatedAt : null,
        });
      }
      for (const stu of store.studentAccounts) {
        const emailLower = stu.email.toLowerCase();
        if (!byEmail.has(emailLower)) {
          const isActive = mapRawStatusToAccountStatus(stu.status) === 'ACTIVE';
          byEmail.set(emailLower, {
            id: stu.id,
            registrationNumber: stu.admissionNumber,
            fullName: stu.fullName,
            email: stu.email,
            phone: null,
            category: 'STUDENT',
            status: mapRawStatusToAccountStatus(stu.status),
            roleNames: ['Student Candidate'],
            campusName: stu.campusName,
            departmentName: stu.programme,
            createdAt: stu.createdAt,
            lastLoginAt: null,
            emailVerified: isActive,
            emailVerifiedAt: isActive ? stu.createdAt : null,
            emailVerificationRequired: !isActive,
            mustChangePassword: !isActive,
            passwordChangedAt: isActive ? stu.createdAt : null,
          });
        }
      }
    }

    // Merge registration pipeline accounts (pending invitations, unactivated records, etc.)
    for (const reg of store.registrations) {
      if (reg.status === 'ARCHIVED') continue;
      const emailLower = reg.email.toLowerCase();
      if (byEmail.has(emailLower)) {
        const existing = byEmail.get(emailLower)!;
        if (!existing.phone && reg.phone) existing.phone = reg.phone;
        if (reg.portalAccessStatus === 'SUSPENDED') {
          existing.status = 'SUSPENDED';
        } else if (reg.status === 'INVITED') {
          existing.status = 'PENDING_ACTIVATION';
        }
        continue;
      }

      const roleName = formatRoleLabel(reg.assignedRole ?? reg.proposedRole);
      let status: AccountStatus = mapRawStatusToAccountStatus(reg.status);
      if (reg.portalAccessStatus === 'SUSPENDED') status = 'SUSPENDED';
      else if (reg.status === 'ACTIVATED') status = 'ACTIVE';

      byEmail.set(emailLower, {
        id: reg.userAccountId ?? reg.id,
        registrationNumber: reg.registrationNumber ?? null,
        fullName: reg.fullName,
        email: reg.email,
        phone: reg.phone ?? null,
        category: reg.category,
        status,
        roleNames: [roleName],
        campusName: reg.campusName ?? null,
        departmentName: reg.departmentName ?? null,
        createdAt: reg.createdAt,
        lastLoginAt: reg.activatedAt ?? null,
        emailVerified: false,
        emailVerifiedAt: null,
        emailVerificationRequired: true,
        mustChangePassword: Boolean(reg.mustChangePasswordOnFirstLogin),
        passwordChangedAt: null,
      });
    }

    const allAccounts = Array.from(byEmail.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    const summary = {
      total: allAccounts.length,
      active: allAccounts.filter((u) => u.status === 'ACTIVE').length,
      pendingActivation: allAccounts.filter(
        (u) => u.status === 'PENDING_ACTIVATION' || u.status === 'INVITATION_EXPIRED'
      ).length,
      suspended: allAccounts.filter((u) => u.status === 'SUSPENDED').length,
      disabled: allAccounts.filter((u) => u.status === 'DISABLED').length,
    };

    const search = filters.search?.trim().toLowerCase() ?? '';
    const category = filters.category?.trim().toUpperCase() ?? 'ALL';
    const status = filters.status?.trim().toUpperCase() ?? 'ALL';

    const filtered = allAccounts.filter((u) => {
      if (category && category !== 'ALL' && u.category !== category) return false;
      if (status && status !== 'ALL' && u.status !== status) return false;
      if (search) {
        const hay = `${u.fullName} ${u.email} ${u.registrationNumber ?? ''} ${u.roleNames.join(' ')} ${
          u.departmentName ?? ''
        }`.toLowerCase();
        return hay.includes(search);
      }
      return true;
    });

    const pageSize = Math.min(50, Math.max(1, Number(filters.pageSize ?? 10) || 10));
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(Math.max(1, Number(filters.page ?? 1) || 1), totalPages);
    const start = (page - 1) * pageSize;

    return {
      items: filtered.slice(start, start + pageSize),
      total,
      page,
      pageSize,
      summary,
      permissions: resolveActorUiPermissions(actor),
    };
  },

  async createAccount(
    actor: AuthenticatedSessionUser,
    input: {
      fullName: string;
      email: string;
      phone?: string;
      category: RegistrationCategory;
      role?: string;
      campusId?: string;
      departmentId?: string;
      temporaryPassword?: string;
    },
    options: { superAdminWorkflow?: boolean } = {}
  ): Promise<PortalAccountDto> {
    if (!canCreateUserAccount(actor)) {
      throw new UsersHttpError(403, 'Access denied: requires users.create permission.');
    }

    const fullName = input.fullName.trim();
    const email = input.email.trim().toLowerCase();
    const phone = (input.phone ?? '').trim();
    const tempPassword = input.temporaryPassword?.trim() || '';
    const category = input.category;
    const roleUpper = (input.role?.trim() || (category === 'STAFF' ? 'LECTURER' : category)).toUpperCase();
    if (roleUpper === 'ADMIN') {
      if (!options.superAdminWorkflow || actor.role !== 'ADMIN') {
        throw new UsersHttpError(
          403,
          'Super Administrator accounts can only be created through the authorized Super Admin workflow.'
        );
      }
      if (!tempPassword) {
        throw new UsersHttpError(
          400,
          'A temporary password is required for a Super Administrator account.'
        );
      }
    } else if (options.superAdminWorkflow) {
      throw new UsersHttpError(400, 'The privileged workflow only provisions Super Administrator accounts.');
    }
    if (!fullName || fullName.length < 3) {
      throw new UsersHttpError(400, 'Full name (at least 3 characters) is required.');
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new UsersHttpError(400, 'A valid email address is required.');
    }
    if (tempPassword) {
      const strengthError = validatePasswordStrength(tempPassword);
      if (strengthError) {
        throw new UsersHttpError(400, `Temporary password policy error: ${strengthError}`);
      }
    }

    const store = getDb();
    const duplicateInStore =
      store.staffAccounts.some((s) => s.email.toLowerCase() === email) ||
      store.registrations.some(
        (r) => r.email.toLowerCase() === email && r.status !== 'REJECTED' && r.status !== 'ARCHIVED'
      );
    if (duplicateInStore) {
      throw new UsersHttpError(409, 'An account with this email already exists in the portal.');
    }

    if (isPostgresConfigured()) {
      const existingPg = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, email))
        .limit(1);
      if (existingPg[0]) {
        throw new UsersHttpError(409, 'An account with this email already exists in Cloud SQL.');
      }
    }

    const campus =
      store.campuses.find((c) => c.id === input.campusId) ??
      store.campuses.find((c) => c.active) ??
      store.campuses[0];
    const department =
      store.departments.find((d) => d.id === input.departmentId) ?? store.departments[0];

    if (!validateAccountRole(category, roleUpper)) {
      throw new UsersHttpError(
        400,
        `Role ${roleUpper} is not valid for account category ${category}.`
      );
    }
    const prefix = REGISTRATION_NUMBER_PREFIX[category] ?? 'HCA/USR';

    store.sequences.staffSeq += 1;
    const regNo = `${prefix}/2026/${String(store.sequences.staffSeq).padStart(3, '0')}`;
    const uid = `usr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const now = new Date().toISOString();
    const passwordHash = tempPassword ? await hashPasswordArgon2id(tempPassword) : null;
    const hasTempPassword = Boolean(passwordHash);

    const actorRoleCode: StaffRoleCode =
      (() => { if (actor.role === 'UNCONFIGURED') throw new Error('Actor role is not configured.'); return actor.role; })()

    const regRecord: UserRegistrationRecord = {
      id: `reg-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      registrationNumber: regNo,
      category,
      subType: roleUpper,
      status: hasTempPassword ? 'ACTIVATED' : 'INVITED',
      fullName,
      email,
      phone: phone || '+254700000000',
      gender: 'UNSPECIFIED',
      dateOfBirth: '',
      nationality: 'Kenyan',
      identificationNumberMasked: 'Pending KYC',
      identificationNumberHash: crypto.createHash('sha256').update(uid).digest('hex'),
      identificationType: 'NATIONAL_ID',
      campusId: campus?.id ?? 'cmp-nairobi',
      campusName: campus?.name ?? 'Nairobi Main Campus',
      departmentId: department?.id ?? 'dept-computing',
      departmentName: department?.name ?? 'School of Computing & Informatics',
      userAccountId: uid,
      accountStatus: 'CREATED',
      accountCreatedAt: now,
      collegeRecordId: options.superAdminWorkflow ? uid : null,
      collegeRecordStatus: options.superAdminWorkflow ? 'ENROLLED' : 'PENDING_VERIFICATION',
      portalAccessStatus: hasTempPassword ? 'ACTIVATED' : 'INVITED',
      proposedRole: roleUpper,
      assignedRole: roleUpper,
      assignedPermissions: [],
      passwordHash: passwordHash ?? undefined,
      mustChangePasswordOnFirstLogin: true,
      mustCompleteProfileOnFirstLogin: true,
      documents: [],
      odpcConsentAccepted: true,
      odpcConsentTimestamp: now,
      duplicateFlag: false,
      duplicateNotes: null,
      reviewerComment: null,
      createdById: actor.id,
      createdByName: actor.fullName,
      createdByRole: actorRoleCode,
      submittedAt: now,
      reviewedById: actor.id,
      reviewedByName: actor.fullName,
      reviewedAt: now,
      approvedById: actor.id,
      approvedByName: actor.fullName,
      approvedAt: now,
      activatedAt: hasTempPassword ? now : null,
      createdAt: now,
      updatedAt: now,
    };

    if (options.superAdminWorkflow) {
      store.staffAccounts.push({
        id: uid,
        employeeNumber: regNo,
        fullName,
        email,
        phone: phone || '+254700000000',
        officeLocation: `${campus?.name ?? 'Nairobi Main Campus'} · Administration`,
        bio: 'Platform identity administrator.',
        role: 'ADMIN',
        roleTitle: 'Super Administrator',
        departmentId: department?.id ?? 'dept-governance',
        department: department?.name ?? 'Institutional Operations & Governance',
        campusId: campus?.id ?? 'cmp-nairobi',
        campus: campus?.name ?? 'Nairobi Main Campus',
        allowedCampuses: [campus?.name ?? 'Nairobi Main Campus'],
        permissions: [...ROLE_TO_STAFF_PERMISSIONS.ADMIN],
        documentPermissions: [...ROLE_DOCUMENT_PERMISSIONS.ADMIN],
        restrictedFrom: [
          'Confidential student welfare and counselling records',
          'Restricted medical records',
          'Confidential HR compensation and personnel records',
        ],
        status: hasTempPassword ? 'ACTIVE' : 'INVITED',
        updatedAt: now,
      });
    }

    store.registrations.unshift(regRecord);
    saveDb(store);

    if (isPostgresConfigured()) {
      const [insertedUser] = await db
        .insert(users)
        .values({
          uid,
          email,
          registrationNumber: regNo,
          fullName,
          primaryRole: roleUpper,
          accountStatus: hasTempPassword ? 'ACTIVE' : 'PENDING_ACTIVATION',
          passwordHash,
          mustChangePassword: true,
          emailVerifiedAt: null,
          emailVerificationRequired: true,
          requiresProfileCompletion: true,
          mfaEnabled: false,
          campusId: regRecord.campusId,
          departmentId: regRecord.departmentId,
        })
        .returning();

      if (hasTempPassword && insertedUser) {
        await db.insert(authSecurityAuditLogs).values({
          userId: insertedUser.id,
          actorUid: actor.id,
          email,
          eventType: 'TEMP_CREDENTIALS_ISSUED',
          detail: `Administrator ${actor.fullName} provisioned temporary first-login password (mustChangePassword=true, emailVerificationRequired=true).`,
          ipAddress: '127.0.0.1',
          userAgent: 'Admin Provisioning',
        });
      }
    }

    appendUserAudit(
      actor,
      'USER_ACCOUNT_REGISTERED',
      hasTempPassword
        ? `Provisioned ${fullName} (${regNo} · ${roleUpper}) with temporary first-login password and mandatory email verification.`
        : `Registered ${fullName} (${regNo} · ${roleUpper}) and queued activation invitation.`
    );

    return {
      id: uid,
      registrationNumber: regNo,
      fullName,
      email,
      phone: phone || null,
      category,
      status: hasTempPassword ? 'ACTIVE' : 'PENDING_ACTIVATION',
      roleNames: [formatRoleLabel(roleUpper)],
      campusName: regRecord.campusName,
      departmentName: regRecord.departmentName,
      createdAt: now,
      lastLoginAt: null,
      emailVerified: false,
      emailVerifiedAt: null,
      emailVerificationRequired: true,
      mustChangePassword: true,
      passwordChangedAt: null,
    };
  },

  async resendInvitation(actor: AuthenticatedSessionUser, targetId: string): Promise<{ message: string }> {
    if (!canManageUsersAction(actor, REGISTRATION_PERMISSIONS.INVITATION_SEND)) {
      throw new UsersHttpError(403, 'Access denied: insufficient permission to resend invitations.');
    }

    const store = getDb();
    let foundEmail: string | null = null;
    let foundName: string | null = null;

    if (isPostgresConfigured()) {
      const [pgUser] = await db
        .select()
        .from(users)
        .where(eq(users.uid, targetId))
        .limit(1);
      if (pgUser) {
        if (pgUser.accountStatus === 'ACTIVE') {
          throw new UsersHttpError(400, 'This account is already activated.');
        }
        foundEmail = pgUser.email;
        foundName = pgUser.fullName;
        await db
          .update(users)
          .set({ accountStatus: 'PENDING_ACTIVATION', updatedAt: new Date() })
          .where(eq(users.id, pgUser.id));
      }
    }

    const reg = store.registrations.find(
      (r) =>
        r.id === targetId ||
        r.userAccountId === targetId ||
        (foundEmail && r.email.toLowerCase() === foundEmail.toLowerCase())
    );
    if (reg) {
      foundEmail = reg.email;
      foundName = reg.fullName;
      reg.status = 'INVITED';
      reg.updatedAt = new Date().toISOString();
      saveDb(store);
    }

    if (!foundEmail) {
      throw new UsersHttpError(404, 'Portal account not found.');
    }

    appendUserAudit(
      actor,
      'RESEND_USER_INVITATION',
      `Resent activation invitation to ${foundName ?? foundEmail} (${foundEmail}).`
    );

    return { message: `Activation invitation resent to ${foundEmail}.` };
  },

  async resendEmailVerification(
    actor: AuthenticatedSessionUser,
    targetId: string
  ): Promise<{ message: string }> {
    if (!canManageUsersAction(actor, REGISTRATION_PERMISSIONS.INVITATION_SEND)) {
      throw new UsersHttpError(
        403,
        'Access denied: insufficient permission to dispatch email verification codes.'
      );
    }
    if (!isPostgresConfigured()) {
      throw new UsersHttpError(400, 'Email verification requires Cloud SQL PostgreSQL persistence.');
    }

    const [pgUser] = await db
      .select()
      .from(users)
      .where(eq(users.uid, targetId))
      .limit(1);

    if (!pgUser) {
      throw new UsersHttpError(404, 'Portal account not found in Cloud SQL.');
    }

    if (pgUser.emailVerifiedAt && !pgUser.emailVerificationRequired) {
      return { message: `Email address for ${pgUser.fullName} (${pgUser.email}) is already verified.` };
    }

    const result = await authService.sendEmailVerification(pgUser.id, undefined, {
      isResend: true,
    });

    await db.insert(authSecurityAuditLogs).values({
      userId: pgUser.id,
      actorUid: actor.id,
      email: pgUser.email,
      eventType: 'ADMIN_RESEND_EMAIL_VERIFICATION',
      detail: `Administrator ${actor.fullName} dispatched a fresh 6-digit email verification code.`,
      ipAddress: '127.0.0.1',
      userAgent: 'Admin User Management',
    });

    appendUserAudit(
      actor,
      'RESEND_EMAIL_VERIFICATION',
      `Dispatched 6-digit email verification code to ${pgUser.fullName} (${pgUser.email}).`
    );

    return { message: result.message };
  },

  async suspendAccount(actor: AuthenticatedSessionUser, targetId: string): Promise<{ message: string }> {
    if (!canManageUsersAction(actor, REGISTRATION_PERMISSIONS.SUSPEND)) {
      throw new UsersHttpError(403, 'Access denied: insufficient permission to suspend accounts.');
    }

    if (targetId === actor.id) {
      throw new UsersHttpError(400, 'You cannot suspend your own currently signed-in account.');
    }

    const store = getDb();
    let matchedName: string | null = null;
    let matchedEmail: string | null = null;

    if (isPostgresConfigured()) {
      const [pgUser] = await db
        .select()
        .from(users)
        .where(eq(users.uid, targetId))
        .limit(1);
      if (pgUser) {
        if (pgUser.email.toLowerCase() === actor.email.toLowerCase()) {
          throw new UsersHttpError(400, 'You cannot suspend your own currently signed-in account.');
        }
        matchedName = pgUser.fullName;
        matchedEmail = pgUser.email;
        await db
          .update(users)
          .set({ accountStatus: 'SUSPENDED', updatedAt: new Date() })
          .where(eq(users.id, pgUser.id));
        await db
          .update(userSessions)
          .set({ revokedAt: new Date() })
          .where(eq(userSessions.userId, pgUser.id));
      }
    }

    const staff = store.staffAccounts.find(
      (s) => s.id === targetId || (matchedEmail && s.email.toLowerCase() === matchedEmail.toLowerCase())
    );
    if (staff) {
      if (staff.email.toLowerCase() === actor.email.toLowerCase()) {
        throw new UsersHttpError(400, 'You cannot suspend your own currently signed-in account.');
      }
      staff.status = 'SUSPENDED';
      matchedName = staff.fullName;
      matchedEmail = staff.email;
    }

    const reg = store.registrations.find(
      (r) =>
        r.id === targetId ||
        r.userAccountId === targetId ||
        (matchedEmail && r.email.toLowerCase() === matchedEmail.toLowerCase())
    );
    if (reg) {
      if (reg.portalAccessStatus !== 'SUSPENDED') {
        reg.preSuspensionPortalAccessStatus = reg.portalAccessStatus;
      }
      if (reg.status !== 'SUSPENDED') {
        reg.preSuspensionStatus = reg.status;
      }
      reg.portalAccessStatus = 'SUSPENDED';
      reg.updatedAt = new Date().toISOString();
      matchedName = matchedName ?? reg.fullName;
      matchedEmail = matchedEmail ?? reg.email;
    }

    if (!matchedEmail) {
      throw new UsersHttpError(404, 'Portal account not found.');
    }

    saveDb(store);
    appendUserAudit(
      actor,
      'SUSPEND_USER_ACCOUNT',
      `Suspended portal access for ${matchedName} (${matchedEmail}).`
    );

    return { message: `Account for ${matchedName} has been suspended.` };
  },

  async reactivateAccount(actor: AuthenticatedSessionUser, targetId: string): Promise<{ message: string }> {
    if (!canManageUsersAction(actor, REGISTRATION_PERMISSIONS.ACTIVATE)) {
      throw new UsersHttpError(403, 'Access denied: insufficient permission to reactivate accounts.');
    }

    const store = getDb();
    let matchedName: string | null = null;
    let matchedEmail: string | null = null;

    const reg = store.registrations.find(
      (r) => r.id === targetId || r.userAccountId === targetId
    );

    let pgUserRow: typeof users.$inferSelect | undefined;
    if (isPostgresConfigured()) {
      const [pgUser] = await db
        .select()
        .from(users)
        .where(eq(users.uid, targetId))
        .limit(1);
      if (pgUser) {
        pgUserRow = pgUser;
        matchedName = pgUser.fullName;
        matchedEmail = pgUser.email;
      }
    }

    const staff = store.staffAccounts.find(
      (s) => s.id === targetId || (matchedEmail && s.email.toLowerCase() === matchedEmail.toLowerCase())
    );
    if (staff) {
      staff.status = 'ACTIVE';
      matchedName = staff.fullName;
      matchedEmail = staff.email;
    }

    const matchedReg =
      reg ??
      (matchedEmail
        ? store.registrations.find((r) => r.email.toLowerCase() === matchedEmail!.toLowerCase())
        : undefined);

    let restoredPgAccountStatus: 'ACTIVE' | 'PENDING_ACTIVATION' | 'INACTIVE' = 'ACTIVE';

    if (matchedReg) {
      const priorPortal = matchedReg.preSuspensionPortalAccessStatus;
      const priorStatus = matchedReg.preSuspensionStatus;
      let restoredPortalStatus: 'ACTIVATED' | 'INVITED' | 'INACTIVE';

      if (priorPortal === 'ACTIVATED' || priorPortal === 'INVITED' || priorPortal === 'INACTIVE') {
        restoredPortalStatus = priorPortal;
      } else if (
        matchedReg.status === 'INVITED' ||
        (!matchedReg.activatedAt && matchedReg.status !== 'ACTIVATED')
      ) {
        restoredPortalStatus = 'INVITED';
      } else if (matchedReg.status === 'ACTIVATED') {
        restoredPortalStatus = 'ACTIVATED';
      } else {
        restoredPortalStatus = 'INACTIVE';
      }

      matchedReg.portalAccessStatus = restoredPortalStatus;
      if (matchedReg.status === 'SUSPENDED') {
        matchedReg.status =
          priorStatus && priorStatus !== 'SUSPENDED'
            ? priorStatus
            : restoredPortalStatus === 'ACTIVATED'
              ? 'ACTIVATED'
              : restoredPortalStatus === 'INVITED'
                ? 'INVITED'
                : 'SUBMITTED';
      }
      delete matchedReg.preSuspensionPortalAccessStatus;
      delete matchedReg.preSuspensionStatus;
      matchedReg.updatedAt = new Date().toISOString();
      matchedName = matchedName ?? matchedReg.fullName;
      matchedEmail = matchedEmail ?? matchedReg.email;

      restoredPgAccountStatus =
        restoredPortalStatus === 'ACTIVATED'
          ? 'ACTIVE'
          : restoredPortalStatus === 'INVITED'
            ? 'PENDING_ACTIVATION'
            : 'INACTIVE';
    } else if (pgUserRow && !pgUserRow.passwordHash) {
      restoredPgAccountStatus = 'PENDING_ACTIVATION';
    }

    if (pgUserRow) {
      await db
        .update(users)
        .set({ accountStatus: restoredPgAccountStatus, updatedAt: new Date() })
        .where(eq(users.id, pgUserRow.id));
    }

    if (!matchedEmail) {
      throw new UsersHttpError(404, 'Portal account not found.');
    }

    saveDb(store);
    appendUserAudit(
      actor,
      'REACTIVATE_USER_ACCOUNT',
      `Reactivated portal access for ${matchedName} (${matchedEmail}).`
    );

    return { message: `Account for ${matchedName} has been reactivated.` };
  },

  async searchAssignableUsers(
    actor: AuthenticatedSessionUser,
    opts: { search?: string; kind?: 'ALL' | 'STAFF' | 'STUDENT'; limit?: number } = {}
  ): Promise<AssignableUserDto[]> {
    const canLookup =
      actor.permissions.includes(STAFF_PERMISSIONS.TASK_UPDATE) ||
      actor.permissions.includes(STAFF_PERMISSIONS.TASK_VIEW) ||
      actor.permissions.includes(STAFF_PERMISSIONS.USERS_VIEW) ||
      actor.permissions.includes(STAFF_PERMISSIONS.INTERVENTIONS_PLAN_MANAGE) ||
      actor.permissions.includes(STAFF_PERMISSIONS.INTERVENTIONS_REFERRAL_CREATE) ||
      actor.permissions.includes(STAFF_PERMISSIONS.INTERVENTIONS_REFERRAL_REVIEW);

    if (!canLookup) {
      throw new UsersHttpError(
        403,
        'Access denied: requires staff task or directory lookup authorization.'
      );
    }

    const store = getDb();
    const query = (opts.search ?? '').trim().toLowerCase();
    const kind = opts.kind ?? 'ALL';
    const limit = Math.min(40, Math.max(1, Number(opts.limit ?? 20) || 20));

    const computingAliases = new Set(['dept-computing', 'cdept-ict']);
    const sameDept = (a?: string | null, b?: string | null) => {
      if (!a || !b) return false;
      if (a === b) return true;
      return computingAliases.has(a) && computingAliases.has(b);
    };

    const institutionWide =
      ['ADMIN', 'PRINCIPAL', 'DEPUTY_PRINCIPAL', 'ACADEMIC_DEAN'].includes(actor.role) ||
      actor.permissions.includes('tasks.assign.cross_department');
    const crossCampus =
      institutionWide || actor.permissions.includes('tasks.assign.cross_campus');

    const suspendedEmails = new Set<string>();
    for (const s of store.staffAccounts) {
      if (s.status !== 'ACTIVE' && s.email) suspendedEmails.add(s.email.toLowerCase());
    }
    for (const st of store.studentAccounts) {
      if (st.status !== 'ACTIVE' && st.email) suspendedEmails.add(st.email.toLowerCase());
    }
    for (const reg of store.registrations) {
      if (reg.portalAccessStatus === 'SUSPENDED' && reg.email) {
        suspendedEmails.add(reg.email.toLowerCase());
      }
    }

    const results: AssignableUserDto[] = [];
    const seenKeys = new Set<string>();

    if (kind !== 'STUDENT') {
      for (const s of store.staffAccounts) {
        if (s.status !== 'ACTIVE') continue;
        if (s.email && suspendedEmails.has(s.email.toLowerCase())) continue;
        if (!crossCampus && actor.campusId && s.campusId !== actor.campusId) continue;
        if (!institutionWide && actor.departmentId && !sameDept(s.departmentId, actor.departmentId)) {
          continue;
        }
        if (query) {
          const hay = `${s.fullName} ${s.email} ${s.employeeNumber} ${s.roleTitle} ${s.department}`.toLowerCase();
          if (!hay.includes(query)) continue;
        }
        const key = `STAFF:${s.email.toLowerCase()}`;
        seenKeys.add(key);
        results.push({
          kind: 'STAFF',
          id: s.id,
          fullName: s.fullName,
          email: s.email,
          role: s.role,
          roleTitle: s.roleTitle,
          employeeNumber: s.employeeNumber,
          registrationNumber: null,
          departmentId: s.departmentId,
          departmentName: s.department,
          campusId: s.campusId,
          campusName: s.campus,
        });
      }
    }

    if (kind !== 'STAFF') {
      for (const st of store.studentAccounts) {
        if (st.status !== 'ACTIVE') continue;
        if (st.email && suspendedEmails.has(st.email.toLowerCase())) continue;
        if (!crossCampus && actor.campusId && st.campusId !== actor.campusId) continue;
        const progQuery = st.programme.trim().toLowerCase();
        const prog =
          store.programmes.find(
            (p) => p.name.toLowerCase() === progQuery || p.code.toLowerCase() === progQuery
          ) ??
          store.programmes.find(
            (p) =>
              p.name.toLowerCase().includes(progQuery) ||
              progQuery.includes(p.name.toLowerCase())
          );
        if (
          !institutionWide &&
          actor.departmentId &&
          prog &&
          !sameDept(prog.departmentId, actor.departmentId)
        ) {
          continue;
        }
        if (query) {
          const hay = `${st.fullName} ${st.email} ${st.admissionNumber} ${st.programme}`.toLowerCase();
          if (!hay.includes(query)) continue;
        }
        const key = `STUDENT:${st.email.toLowerCase()}`;
        seenKeys.add(key);
        results.push({
          kind: 'STUDENT',
          id: st.id,
          fullName: st.fullName,
          email: st.email,
          role: 'STUDENT',
          roleTitle: st.programme,
          employeeNumber: null,
          registrationNumber: st.admissionNumber,
          departmentId: prog?.departmentId || null,
          departmentName: st.programme,
          campusId: st.campusId,
          campusName: st.campusName,
        });
      }
    }

    if (isPostgresConfigured()) {
      const [pgUsers, pgCampuses, pgDepartments] = await Promise.all([
        db
          .select({
            uid: users.uid,
            email: users.email,
            registrationNumber: users.registrationNumber,
            fullName: users.fullName,
            primaryRole: users.primaryRole,
            accountStatus: users.accountStatus,
            campusId: users.campusId,
            departmentId: users.departmentId,
          })
          .from(users)
          .where(eq(users.accountStatus, 'ACTIVE')),
        db.select({ id: campuses.id, name: campuses.name }).from(campuses),
        db.select({ id: departments.id, name: departments.name }).from(departments),
      ]);

      const campusMap = new Map(pgCampuses.map((c) => [c.id, c.name]));
      const deptMap = new Map(pgDepartments.map((d) => [d.id, d.name]));

      for (const row of pgUsers) {
        const emailLower = row.email.toLowerCase();
        if (suspendedEmails.has(emailLower)) continue;
        const rowKind: 'STAFF' | 'STUDENT' | null =
          row.primaryRole === 'STUDENT'
            ? 'STUDENT'
            : ['PARENT', 'ALUMNI', 'CONTRACTOR', 'PARTNER', 'GUEST'].includes(row.primaryRole)
              ? null
              : 'STAFF';
        if (!rowKind) continue;
        if (kind !== 'ALL' && kind !== rowKind) continue;

        const key = `${rowKind}:${emailLower}`;
        if (seenKeys.has(key)) continue;

        if (!crossCampus && actor.campusId && row.campusId && row.campusId !== actor.campusId) {
          continue;
        }
        if (
          !institutionWide &&
          actor.departmentId &&
          row.departmentId &&
          !sameDept(row.departmentId, actor.departmentId)
        ) {
          continue;
        }

        const deptName = row.departmentId ? deptMap.get(row.departmentId) ?? row.departmentId : 'General';
        const campusName = row.campusId ? campusMap.get(row.campusId) ?? row.campusId : 'Main Campus';
        const roleTitle = formatRoleLabel(row.primaryRole);
        if (query) {
          const hay = `${row.fullName} ${row.email} ${row.registrationNumber ?? ''} ${roleTitle} ${deptName}`.toLowerCase();
          if (!hay.includes(query)) continue;
        }

        seenKeys.add(key);
        results.push({
          kind: rowKind,
          id: row.uid,
          fullName: row.fullName,
          email: row.email,
          role: row.primaryRole,
          roleTitle,
          employeeNumber: rowKind === 'STAFF' ? row.registrationNumber : null,
          registrationNumber: rowKind === 'STUDENT' ? row.registrationNumber : null,
          departmentId: row.departmentId ?? null,
          departmentName: deptName,
          campusId: row.campusId ?? null,
          campusName,
        });
      }
    }

    return results.slice(0, limit);
  },
};

const ALLOWED_STAFF_ROLES = new Set([
  "ADMIN",
  "PRINCIPAL",
  "REGISTRAR",
  "FINANCE_OFFICER",
  "HR",
  "LECTURER",
  "LIBRARIAN",
  "IT_SUPPORT",
  "HOD",
  "ADMISSIONS_OFFICER",
  "EXAMINATIONS_OFFICER",
  "QUALITY_ASSURANCE",
  "STUDENT_AFFAIRS",
  "HOSTEL_OFFICER",
  "ICT_TECHNICIAN",
  "PROCUREMENT_OFFICER",
  "STORES_OFFICER",
  "COMMUNICATIONS_OFFICER",
  "RECEPTIONIST",
  "SECURITY_OFFICER",
  "TRANSPORT_OFFICER",
  "DEPUTY_PRINCIPAL",
  "ACADEMIC_DEAN",
  "FINANCE_MANAGER",
  "ACCOUNTANT",
  "CASHIER",
]);

const CATEGORY_ALLOWED_ROLES: Record<string, string[]> = {
  STUDENT: ["STUDENT"],
  STAFF: [...ALLOWED_STAFF_ROLES],
  PARENT: ["PARENT"],
  ALUMNI: ["ALUMNI"],
  CONTRACTOR: ["CONTRACTOR"],
  PARTNER: ["PARTNER"],
  GUEST: ["GUEST"],
};

export function validateAccountRole(
  category: string,
  requestedRole: string
): boolean {
  return (
    CATEGORY_ALLOWED_ROLES[category]?.includes(
      requestedRole.toUpperCase()
    ) ?? false
  );
}
