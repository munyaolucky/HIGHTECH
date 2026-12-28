import type { PortalDatabase } from '../../data/store.ts';
import { resolveStudentDirectory } from '../student-information/student-information.search.ts';
import {
  ensureParentPortalSlice,
  type ParentLinkRequestRecord,
} from './parent-portal.types.ts';

export interface LinkedChildSummary {
  linkId: string;
  studentRegistrationNumber: string;
  relationship: ParentLinkRequestRecord['relationship'];
  status: ParentLinkRequestRecord['status'];
  permissions: ParentLinkRequestRecord['permissions'];
  studentName: string | null;
  programmeName: string | null;
  campusName: string | null;
  studentStatus: string | null;
  feeSummary: {
    totalFeesKes: number;
    totalPaidKes: number;
    balanceKes: number;
  } | null;
}

export function buildParentDashboard(
  store: PortalDatabase,
  parentUserId: string
): {
  approvedChildren: LinkedChildSummary[];
  pendingRequests: Array<{
    id: string;
    studentRegistrationNumber: string;
    relationship: ParentLinkRequestRecord['relationship'];
    status: ParentLinkRequestRecord['status'];
    requestedAt: string;
    reviewNotes?: string;
  }>;
} {
  const slice = ensureParentPortalSlice(store);
  const myLinks = slice.linkRequests.filter((r) => r.parentUserId === parentUserId);
  const students = resolveStudentDirectory(store);

  const approvedChildren: LinkedChildSummary[] = myLinks
    .filter((l) => l.status === 'APPROVED')
    .map((link) => {
      const student = students.find(
        (s) => s.registrationNumber.toUpperCase() === link.studentRegistrationNumber.toUpperCase()
      );
      let feeSummary: LinkedChildSummary['feeSummary'] = null;
      if (link.permissions.viewFees) {
        const account = store.financeStudentAccounts.find(
          (a) => a.studentRegNo.toUpperCase() === link.studentRegistrationNumber.toUpperCase()
        );
        if (account) {
          const totalPaid = store.financePayments
            .filter(
              (p) =>
                p.status === 'CONFIRMED' &&
                p.studentRegNo.toUpperCase() === account.studentRegNo.toUpperCase()
            )
            .reduce((sum, p) => sum + Number(p.amount ?? 0), 0);
          feeSummary = {
            totalFeesKes: Number(account.totalFees ?? 0),
            totalPaidKes: totalPaid,
            balanceKes: Math.max(0, Number(account.totalFees ?? 0) - totalPaid),
          };
        }
      }

      return {
        linkId: link.id,
        studentRegistrationNumber: link.studentRegistrationNumber,
        relationship: link.relationship,
        status: link.status,
        permissions: link.permissions,
        studentName: link.permissions.viewProfile ? student?.fullName ?? link.studentName : null,
        programmeName: link.permissions.viewProfile ? student?.programmeName ?? null : null,
        campusName: link.permissions.viewProfile ? student?.campusName ?? null : null,
        studentStatus: link.permissions.viewAcademicProgress ? student?.status ?? null : null,
        feeSummary,
      };
    });

  // Never expose whether an unapproved registration number actually exists!
  const pendingRequests = myLinks
    .filter((l) => l.status !== 'APPROVED')
    .map((l) => ({
      id: l.id,
      studentRegistrationNumber: l.studentRegistrationNumber,
      relationship: l.relationship,
      status: l.status,
      requestedAt: l.requestedAt,
      reviewNotes: l.reviewNotes,
    }));

  return { approvedChildren, pendingRequests };
}
