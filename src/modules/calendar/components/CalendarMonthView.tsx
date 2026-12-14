import { useMemo } from 'react';
import type { CollegeCalendarEvent } from '../types/calendar.types';

interface Props { month: Date; events: CollegeCalendarEvent[]; onSelectEvent: (event: CollegeCalendarEvent) => void; }

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function startOfMondayWeek(date: Date): Date {
  const result = new Date(date.getFullYear(), date.getMonth(), 1);
  const weekday = (result.getDay() + 6) % 7;
  result.setDate(result.getDate() - weekday);
  result.setHours(0, 0, 0, 0);
  return result;
}

function eventDateKey(date: Date): string {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

function eventLabel(event: CollegeCalendarEvent): string {
  const date = new Date(event.startsAt);
  return `${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} ${event.title}`;
}

export function CalendarMonthView({ month, events, onSelectEvent }: Props) {
  const days = useMemo(() => {
    const first = startOfMondayWeek(month);
    const result: Date[] = [];
    for (let index = 0; index < 42; index += 1) {
      const day = new Date(first);
      day.setDate(first.getDate() + index);
      result.push(day);
    }
    return result;
  }, [month]);

  const groupedEvents = useMemo(() => {
    const grouped = new Map<string, CollegeCalendarEvent[]>();
    for (const event of events) {
      const date = new Date(event.startsAt);
      const key = eventDateKey(date);
      const current = grouped.get(key) ?? [];
      current.push(event);
      grouped.set(key, current);
    }
    return grouped;
  }, [events]);

  const monthIndex = month.getMonth();

  return (
    <section className="calendar-month" aria-label="College calendar month view">
      <div className="calendar-month__weekdays">
        {WEEKDAYS.map((weekday) => <div key={weekday} className="calendar-month__weekday">{weekday}</div>)}
      </div>
      <div className="calendar-month__grid">
        {days.map((day) => {
          const key = eventDateKey(day);
          const dayEvents = groupedEvents.get(key) ?? [];
          const isCurrentMonth = day.getMonth() === monthIndex;
          const isToday = eventDateKey(day) === eventDateKey(new Date());
          return (
            <div key={key} className={['calendar-month__day', isCurrentMonth ? '' : 'is-outside-month', isToday ? 'is-today' : ''].filter(Boolean).join(' ')}>
              <div className="calendar-month__day-number">{day.getDate()}</div>
              <div className="calendar-month__events">
                {dayEvents.slice(0, 3).map((event) => (
                  <button key={event.id} type="button" className="calendar-month__event" onClick={() => onSelectEvent(event)} title={event.title}>{eventLabel(event)}</button>
                ))}
                {dayEvents.length > 3 && <span className="calendar-month__more">+{dayEvents.length - 3} more</span>}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
