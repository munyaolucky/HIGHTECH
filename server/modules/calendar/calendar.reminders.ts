export interface CalendarReminderJob {
  id: string;
  eventId: string;
  recipientUserId: number;
  eventStartsAt: Date;
  reminderMinutesBefore: number;
  idempotencyKey: string;
  status: 'PENDING' | 'PROCESSING' | 'SENT' | 'FAILED' | 'CANCELLED';
}

export interface CalendarReminderRepository {
  createIfNotExists(job: Omit<CalendarReminderJob, 'id' | 'status'>): Promise<boolean>;
  listDue(now: Date, limit: number): Promise<CalendarReminderJob[]>;
  markProcessing(id: string): Promise<void>;
  markSent(id: string): Promise<void>;
  markFailed(id: string, error: string): Promise<void>;
  cancelForEvent(eventId: string): Promise<void>;
}

export interface CalendarReminderDispatcher {
  send(input: { recipientUserId: number; title: string; message: string; actionUrl: string; category: string }): Promise<void>;
}

export class CalendarReminderService {
  constructor(private readonly repository: CalendarReminderRepository, private readonly dispatcher: CalendarReminderDispatcher) {}

  async schedule(event: { id: string; title: string; startsAt: Date; reminderMinutes: number[] }, recipients: number[]): Promise<void> {
    for (const userId of new Set(recipients)) {
      for (const minutes of event.reminderMinutes) {
        const idempotencyKey = `calendar:${event.id}:user:${userId}:before:${minutes}`;
        await this.repository.createIfNotExists({ eventId: event.id, recipientUserId: userId, eventStartsAt: event.startsAt, reminderMinutesBefore: minutes, idempotencyKey });
      }
    }
  }

  async dispatchDue(now = new Date()): Promise<number> {
    const due = await this.repository.listDue(now, 100);
    let sent = 0;
    for (const job of due) {
      await this.repository.markProcessing(job.id);
      try {
        await this.dispatcher.send({ recipientUserId: job.recipientUserId, title: 'Upcoming college event', message: `Reminder: your event begins in ${job.reminderMinutesBefore} minutes.`, actionUrl: `/portal/calendar/${encodeURIComponent(job.eventId)}`, category: 'ACADEMIC' });
        await this.repository.markSent(job.id);
        sent += 1;
      } catch (error) {
        await this.repository.markFailed(job.id, error instanceof Error ? error.message.slice(0, 500) : 'Reminder delivery failed.');
      }
    }
    return sent;
  }

  async cancelEventReminders(eventId: string): Promise<void> {
    await this.repository.cancelForEvent(eventId);
  }
}
