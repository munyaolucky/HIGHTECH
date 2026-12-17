import type { TranscriptStatus } from './transcript.types';

export interface TranscriptNotificationPayload {
  category: 'ACADEMIC' | 'DOCUMENT';
  priority: 'NORMAL' | 'HIGH';
  title: string;
  message: string;
  actionUrl: string;
  senderName: string;
}

export function buildTranscriptNotification(
  transcriptNumber: string,
  status: TranscriptStatus,
  transcriptType: 'INTERIM' | 'FINAL'
): TranscriptNotificationPayload {
  const kind = transcriptType === 'FINAL' ? 'Final Transcript' : 'Interim Transcript';
  switch (status) {
    case 'PENDING_APPROVAL':
      return {
        category: 'DOCUMENT',
        priority: 'NORMAL',
        title: `${kind} Prepared for Approval`,
        message: `Transcript ${transcriptNumber} has been compiled from your approved results and queued for Registrar approval.`,
        actionUrl: '/portal/student/transcripts',
        senderName: 'HIGHTECH Examinations Office',
      };
    case 'APPROVED':
      return {
        category: 'DOCUMENT',
        priority: 'NORMAL',
        title: `${kind} Approved`,
        message: `Transcript ${transcriptNumber} has been approved by the Academic Registrar and is awaiting official release.`,
        actionUrl: '/portal/student/transcripts',
        senderName: 'HIGHTECH Academic Registry',
      };
    case 'ISSUED':
      return {
        category: 'DOCUMENT',
        priority: 'HIGH',
        title: `${kind} Ready for Download`,
        message: `Your official ${kind.toLowerCase()} (${transcriptNumber}) has been issued with QR verification. Download it from your Student Portal.`,
        actionUrl: '/portal/student/transcripts',
        senderName: 'HIGHTECH Academic Registry',
      };
    case 'REVOKED':
      return {
        category: 'DOCUMENT',
        priority: 'HIGH',
        title: `${kind} Revoked`,
        message: `Transcript ${transcriptNumber} has been revoked. Contact the Academic Registrar for clarification or a reissued copy.`,
        actionUrl: '/portal/student/transcripts',
        senderName: 'HIGHTECH Academic Registry',
      };
    case 'SUPERSEDED':
      return {
        category: 'DOCUMENT',
        priority: 'NORMAL',
        title: `${kind} Superseded by New Version`,
        message: `Transcript ${transcriptNumber} has been superseded by an updated version.`,
        actionUrl: '/portal/student/transcripts',
        senderName: 'HIGHTECH Academic Registry',
      };
    default:
      return {
        category: 'DOCUMENT',
        priority: 'NORMAL',
        title: `${kind} Request Logged`,
        message: `Your request for a ${kind.toLowerCase()} (${transcriptNumber}) has been received by the Registry.`,
        actionUrl: '/portal/student/transcripts',
        senderName: 'HIGHTECH Academic Registry',
      };
  }
}
