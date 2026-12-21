import { useEffect, useMemo, useState } from 'react';
import type { PublicEventSummary } from '../events/eventsApi';
import { publicEventsApi } from '../events/eventsApi';
import {
  getActiveCelebration,
  getTimeGreeting,
  type Celebration,
  type TimeGreeting,
} from './celebrations';

interface CollegeCelebrationState {
  celebration: Celebration | null;
  greeting: TimeGreeting;
  todayEvents: PublicEventSummary[];
  loading: boolean;
}

function getTodayKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

export function useCollegeCelebration(): CollegeCelebrationState {
  const [now, setNow] = useState(() => new Date());
  const [events, setEvents] = useState<PublicEventSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 60_000);

    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;

    publicEventsApi
      .list()
      .then((rows) => {
        if (!cancelled) {
          setEvents(rows);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setEvents([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const todayEvents = useMemo(() => {
    const today = getTodayKey(now);

    return events.filter((event) => {
      return (
        event.eventDate <= today &&
        event.endDate >= today &&
        !event.isPast
      );
    });
  }, [events, now]);

  const customCelebrations = useMemo<Celebration[]>(
    () =>
      todayEvents.map((event) => ({
        id: `college-event-${event.id}`,
        title: event.title,
        message:
          event.shortDescription ||
          `Today, HI-TECH College is hosting ${event.title}.`,
        emoji: '🎓',
        category: 'COLLEGE',
        startDate: event.eventDate,
        endDate: event.endDate,
        priority: event.featured ? 30 : 25,
      })),
    [todayEvents],
  );

  const celebration = useMemo(
    () => getActiveCelebration(now, customCelebrations),
    [now, customCelebrations],
  );

  const greeting = useMemo(
    () => getTimeGreeting(now),
    [now],
  );

  return {
    celebration,
    greeting,
    todayEvents,
    loading,
  };
}
