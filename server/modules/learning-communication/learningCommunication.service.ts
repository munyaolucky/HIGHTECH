import { listAlerts } from './alerts.service.ts';
import { listConversations } from './chat.service.ts';
import { listDiscussions } from './discussions.service.ts';
import { listAssessments } from './examinations.service.ts';
import { listCourses } from './learning.service.ts';
import { lookupDirectoryUsers } from './learningCommunication.enrolment.adapter.ts';
import {
  getRoleLCPermissions,
  hasLCPermission,
  LC_PERMISSIONS,
  type LCActor,
} from './learningCommunication.permissions.ts';
import { lcSocketHub } from './learningCommunication.socket.ts';

export * from './discussions.service.ts';
export * from './learning.service.ts';
export * from './examinations.service.ts';
export * from './chat.service.ts';
export * from './alerts.service.ts';
export * from './learningCommunication.enrolment.adapter.ts';
export * from './learningCommunication.permissions.ts';
export * from './learningCommunication.validation.ts';

export async function getLearningCommunicationSummary(actor: LCActor) {
  const [discussions, courses, assessments, conversations, alerts] = await Promise.all([
    hasLCPermission(actor.role, LC_PERMISSIONS.DISCUSSION_VIEW)
      ? listDiscussions(actor)
      : Promise.resolve([]),
    hasLCPermission(actor.role, LC_PERMISSIONS.LEARNING_VIEW)
      ? listCourses(actor)
      : Promise.resolve([]),
    hasLCPermission(actor.role, LC_PERMISSIONS.EXAM_VIEW)
      ? listAssessments(actor)
      : Promise.resolve([]),
    hasLCPermission(actor.role, LC_PERMISSIONS.CHAT_VIEW)
      ? listConversations(actor)
      : Promise.resolve([]),
    hasLCPermission(actor.role, LC_PERMISSIONS.ALERT_VIEW)
      ? listAlerts(actor)
      : Promise.resolve([]),
  ]);

  const unreadChatCount = conversations.reduce(
    (sum, c) => sum + Number((c as { unreadCount?: number }).unreadCount ?? 0),
    0
  );
  const unacknowledgedAlertsCount = alerts.filter(
    (a) => a.status === 'PUBLISHED' && !a.isExpired && !a.acknowledgedByMe
  ).length;
  const criticalAlertsCount = alerts.filter(
    (a) => a.status === 'PUBLISHED' && !a.isExpired && (a.severity === 'CRITICAL' || a.isEmergency)
  ).length;

  return {
    actor: {
      userId: actor.userId,
      fullName: actor.fullName,
      role: actor.role,
      registrationNumber: actor.registrationNumber,
      permissions: getRoleLCPermissions(actor.role),
    },
    counts: {
      discussions: discussions.length,
      courses: courses.length,
      assessments: assessments.length,
      conversations: conversations.length,
      unreadChatCount,
      alerts: alerts.length,
      unacknowledgedAlertsCount,
      criticalAlertsCount,
      onlineUsersCount: lcSocketHub.getOnlineUserIds().length,
    },
    onlineUserIds: lcSocketHub.getOnlineUserIds(),
  };
}

export async function searchChatDirectory(actor: LCActor, query?: string) {
  return lookupDirectoryUsers(actor, query);
}
