import {
  STAFF_PERMISSIONS,
  type StaffRoleCode,
} from "../staff/staff.permissions.ts";

export type ProvisioningCategory =
  | "STUDENT"
  | "STAFF"
  | "PARENT"
  | "ALUMNI"
  | "CONTRACTOR"
  | "PARTNER"
  | "GUEST";

export interface ProvisioningRequest {
  fullName: string;
  email: string;
  phone?: string;
  category: ProvisioningCategory;
  role?: string;
  campusId?: string;
  departmentId?: string;
}

export interface ProvisioningActor {
  id: string;
  role: string;
  permissions: string[];
  campusId: string | null;
  departmentId: string | null;
}

export interface ProvisioningDecision {
  allowed: boolean;
  assignedRole: string | null;
  errors: string[];
}

const STAFF_ROLES = new Set<string>([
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

const CATEGORY_ROLES: Record<ProvisioningCategory, string[]> = {
  STUDENT: ["STUDENT"],
  STAFF: [...STAFF_ROLES],
  PARENT: ["PARENT"],
  ALUMNI: ["ALUMNI"],
  CONTRACTOR: ["CONTRACTOR"],
  PARTNER: ["PARTNER"],
  GUEST: ["GUEST"],
};

const PRIVILEGED_ROLES = new Set([
  "SUPER_ADMIN",
  "ADMIN",
  "PRINCIPAL",
  "DEPUTY_PRINCIPAL",
  "FINANCE_MANAGER",
  "HR",
  "REGISTRAR",
  "EXAMINATIONS_OFFICER",
  "IT_SUPPORT",
]);

function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function validateProvisioningRequest(
  actor: ProvisioningActor,
  request: ProvisioningRequest
): ProvisioningDecision {
  const errors: string[] = [];

  const fullName = request.fullName.trim();
  const email = normalizeEmail(request.email);
  const category = request.category;
  const requestedRole = (
    request.role || category
  ).trim().toUpperCase();

  if (fullName.length < 3 || fullName.length > 150) {
    errors.push("Full name must contain between 3 and 150 characters.");
  }

  if (
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    errors.push("A valid email address is required.");
  }

  if (
    request.phone &&
    !/^\+?[0-9 ()-]{7,20}$/.test(request.phone.trim())
  ) {
    errors.push("The phone number is invalid.");
  }

  if (!CATEGORY_ROLES[category]) {
    errors.push("Unsupported account category.");
  }

  if (!CATEGORY_ROLES[category]?.includes(requestedRole)) {
    errors.push(
      `Role ${requestedRole} is not permitted for ${category} accounts.`
    );
  }

  const actorRole = actor.role.toUpperCase();

  if (requestedRole === "SUPER_ADMIN") {
    errors.push(
      "Super Administrator assignment requires the separate privileged identity workflow."
    );
  }

  if (
    requestedRole === "ADMIN" &&
    actorRole !== "SUPER_ADMIN"
  ) {
    errors.push(
      "Only the authorized platform identity workflow can provision an administrator."
    );
  }

  if (
    PRIVILEGED_ROLES.has(requestedRole) &&
    !actor.permissions.includes(STAFF_PERMISSIONS.USERS_CREATE)
  ) {
    errors.push(
      "The acting user cannot provision privileged accounts."
    );
  }

  if (
    actorRole !== "SUPER_ADMIN" &&
    actor.campusId &&
    request.campusId &&
    actor.campusId !== request.campusId
  ) {
    errors.push(
      "You cannot provision accounts outside your assigned campus."
    );
  }

  if (
    actorRole !== "SUPER_ADMIN" &&
    actor.departmentId &&
    request.departmentId &&
    actor.departmentId !== request.departmentId
  ) {
    errors.push(
      "You cannot provision accounts outside your assigned department."
    );
  }

  return {
    allowed: errors.length === 0,
    assignedRole: errors.length === 0 ? requestedRole : null,
    errors,
  };
}
