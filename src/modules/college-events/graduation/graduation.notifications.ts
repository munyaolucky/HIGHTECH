import type {
  GraduateEligibilityStatus,
  GraduationClearanceDepartment,
  GraduationClearanceStatus,
  GraduationRegistrationStatus,
} from './graduation.types';

export interface GraduationNotificationPayload {
  category: 'ACADEMIC' | 'FINANCE' | 'GENERAL';
  priority: 'NORMAL' | 'HIGH';
  title: string;
  message: string;
  actionUrl: string;
  senderName: string;
}

const DEPARTMENT_LABELS: Record<GraduationClearanceDepartment, string> = {
  ACADEMIC: 'Academic Registry',
  FINANCE: 'Finance Office',
  LIBRARY: 'College Library',
  ADMINISTRATION: 'Administration',
};

export function buildEligibilityNotification(
  eventTitle: string,
  status: GraduateEligibilityStatus
): GraduationNotificationPayload {
  const titleMap: Record<GraduateEligibilityStatus, string> = {
    PENDING_REVIEW: 'Graduation Eligibility Under Review',
    ELIGIBLE: 'Graduation Eligibility Confirmed',
    CONDITIONALLY_ELIGIBLE: 'Conditional Graduation Eligibility',
    NOT_ELIGIBLE: 'Graduation Eligibility Update',
    APPROVED: 'Graduation Eligibility Approved by Registrar',
  };
  const bodyMap: Record<GraduateEligibilityStatus, string> = {
    PENDING_REVIEW: `Your academic eligibility for ${eventTitle} is pending final verification.`,
    ELIGIBLE: `You have been evaluated as eligible for ${eventTitle}. Open the Graduation Portal to review next steps and register when open.`,
    CONDITIONALLY_ELIGIBLE: `You are conditionally eligible for ${eventTitle}. Review outstanding academic items in your Graduation Portal.`,
    NOT_ELIGIBLE: `Your eligibility review for ${eventTitle} recorded unresolved requirements. View details inside the Graduation Portal.`,
    APPROVED: `Your graduation eligibility for ${eventTitle} has been formally approved. Complete your registration and departmental clearance to participate.`,
  };
  return {
    category: 'ACADEMIC',
    priority: status === 'APPROVED' || status === 'ELIGIBLE' ? 'HIGH' : 'NORMAL',
    title: titleMap[status],
    message: bodyMap[status],
    actionUrl: '/portal/student/graduation',
    senderName: 'HIGHTECH Academic Registry',
  };
}

export function buildRegistrationNotification(
  eventTitle: string,
  status: GraduationRegistrationStatus
): GraduationNotificationPayload {
  if (status === 'SUBMITTED') {
    return {
      category: 'ACADEMIC',
      priority: 'NORMAL',
      title: 'Graduation Registration Received',
      message: `Your graduation registration for ${eventTitle} was submitted. Departmental clearances (Academic, Finance, Library, Administration) are now queued for review.`,
      actionUrl: '/portal/student/graduation',
      senderName: 'HIGHTECH Academic Registry',
    };
  }
  if (status === 'APPROVED') {
    return {
      category: 'ACADEMIC',
      priority: 'HIGH',
      title: 'Graduation Registration Approved',
      message: `Your registration for ${eventTitle} has been approved by the Registrar. Check your seat and ceremony schedule in the Graduation Portal.`,
      actionUrl: '/portal/student/graduation',
      senderName: 'HIGHTECH Academic Registry',
    };
  }
  return {
    category: 'ACADEMIC',
    priority: 'HIGH',
    title: `Graduation Registration ${status === 'REJECTED' ? 'Requires Attention' : 'Updated'}`,
    message: `Your registration status for ${eventTitle} is now ${status.replace('_', ' ')}. Open the Graduation Portal for remarks.`,
    actionUrl: '/portal/student/graduation',
    senderName: 'HIGHTECH Academic Registry',
  };
}

export function buildClearanceNotification(
  eventTitle: string,
  department: GraduationClearanceDepartment,
  status: GraduationClearanceStatus
): GraduationNotificationPayload {
  const deptLabel = DEPARTMENT_LABELS[department];
  return {
    category: department === 'FINANCE' ? 'FINANCE' : 'ACADEMIC',
    priority: status === 'NOT_CLEARED' ? 'HIGH' : 'NORMAL',
    title: `${deptLabel} Clearance: ${status.replace('_', ' ')}`,
    message: `${deptLabel} updated your graduation clearance for ${eventTitle} to ${status.replace('_', ' ')}.`,
    actionUrl: '/portal/student/graduation',
    senderName: `HIGHTECH ${deptLabel}`,
  };
}
