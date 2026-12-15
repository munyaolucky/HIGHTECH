import { useCallback, useEffect, useMemo, useState } from 'react';
import { calendarApi } from '../services/calendarApi';
import type { CollegeCalendarEvent, CalendarView } from '../types/calendar.types';
import { CalendarMonthView } from '../components/CalendarMonthView';
import '../college-calendar.css';

function monthStart(date: Date): Date { return new Date(date.getFullYear(), date.getMonth(), 1); }
function nextMonth(date: Date): Date { return new Date(date.getFullYear(), date.getMonth() + 1, 1); }

export default function CollegeCalendarPage() {
  const [month, setMonth] = useState(() => monthStart(new Date()));
  const [events, setEvents] = useState<CollegeCalendarEvent[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<CollegeCalendarEvent | null>(null);
  const [view, setView] = useState<CalendarView>('month');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ institutional: true, timetable: true, examinations: true, assignments: true, admissions: true });

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const from = monthStart(month);
      const gridStart = new Date(from);
      const weekday = (gridStart.getDay() + 6) % 7;
      gridStart.setDate(gridStart.getDate() - weekday);
      const to = new Date(nextMonth(month));
      to.setDate(to.getDate() + 7);
      const result = await calendarApi.list({ from: gridStart, to, includeLinkedEvents: true });
      setEvents(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load the college calendar.');
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => { void loadEvents(); }, [loadEvents]);

  const visibleEvents = useMemo(() => {
    return events.filter((event) => {
      switch (event.source) {
        case 'TIMETABLE': return filters.timetable;
        case 'EXAMINATION': return filters.examinations;
        case 'ASSIGNMENT': return filters.assignments;
        case 'ADMISSIONS': return filters.admissions;
        default: return filters.institutional;
      }
    });
  }, [events, filters]);

  const changeMonth = (offset: number) => { setMonth((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1)); };

  return (
    <main className="college-calendar">
      <header className="college-calendar__header">
        <div>
          <h1>College Calendar</h1>
          <p>HI-TECH College Kitengela Campus</p>
        </div>
        <div className="college-calendar__toolbar">
          <button type="button" onClick={() => setMonth(monthStart(new Date()))}>Today</button>
          <button type="button" onClick={() => changeMonth(-1)} aria-label="Previous month">Previous</button>
          <button type="button" onClick={() => changeMonth(1)} aria-label="Next month">Next</button>
          <select aria-label="Calendar view" value={view} onChange={(event) => setView(event.target.value as CalendarView)}>
            <option value="month">Month</option>
            <option value="week">Week</option>
            <option value="day">Day</option>
            <option value="agenda">Agenda</option>
          </select>
        </div>
      </header>
      <section className="college-calendar__filters">
        {Object.entries(filters).map(([key, enabled]) => (
          <label key={key}>
            <input type="checkbox" checked={enabled} onChange={(event) => setFilters((current) => ({ ...current, [key]: event.target.checked }))} />
            {key.charAt(0).toUpperCase() + key.slice(1)}
          </label>
        ))}
      </section>
      {error && (
        <div role="alert" className="calendar-error">
          {error}
          <button type="button" onClick={() => void loadEvents()}>Retry</button>
        </div>
      )}
      {loading ? (
        <div role="status" aria-live="polite">Loading calendar events...</div>
      ) : (
        <>
          <h2>{month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h2>
          {view === 'month' ? (
            <CalendarMonthView month={month} events={visibleEvents} onSelectEvent={setSelectedEvent} />
          ) : (
            <CalendarAgenda events={visibleEvents} view={view} onSelectEvent={setSelectedEvent} month={month} />
          )}
        </>
      )}
      {selectedEvent && (
        <EventDetails event={selectedEvent} onClose={() => setSelectedEvent(null)} onRefresh={() => void loadEvents()} />
      )}
    </main>
  );
}

function CalendarAgenda({ events, view, onSelectEvent, month }: { events: CollegeCalendarEvent[]; view: CalendarView; onSelectEvent: (event: CollegeCalendarEvent) => void; month: Date; }) {
  const filtered = events.filter((event) => {
    const start = new Date(event.startsAt);
    if (view === 'day') return start.toDateString() === month.toDateString();
    if (view === 'week') {
      const weekStart = new Date(month);
      weekStart.setDate(month.getDate() - ((month.getDay() + 6) % 7));
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 7);
      return start >= weekStart && start < weekEnd;
    }
    return true;
  });
  return (
    <section className="calendar-agenda">
      {filtered.length === 0 ? <p>No events scheduled for this period.</p> : filtered.map((event) => (
        <button type="button" key={event.id} className="calendar-agenda__item" onClick={() => onSelectEvent(event)}>
          <strong>{event.title}</strong>
          <span>{new Date(event.startsAt).toLocaleString()}</span>
          <span>{event.venue || 'Venue to be confirmed'}</span>
        </button>
      ))}
    </section>
  );
}

function EventDetails({ event, onClose, onRefresh }: { event: CollegeCalendarEvent; onClose: () => void; onRefresh: () => void; }) {
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  async function cancelEvent() {
    if (!event.canCancel) return;
    if (!window.confirm('Cancel this event? Its history will be preserved.')) return;
    setWorking(true);
    setError('');
    try {
      await calendarApi.cancel(event.id);
      onClose();
      onRefresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to cancel this event.');
    } finally {
      setWorking(false);
    }
  }
  return (
    <div className="calendar-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="calendar-modal" role="dialog" aria-modal="true" aria-labelledby="calendar-event-title">
        <button type="button" onClick={onClose}>Close</button>
        <h2 id="calendar-event-title">{event.title}</h2>
        <p>{event.description}</p>
        <p>Starts: {new Date(event.startsAt).toLocaleString()}</p>
        <p>Ends: {new Date(event.endsAt).toLocaleString()}</p>
        <p>Venue: {event.venue || 'Not specified'}</p>
        <p>Type: {event.eventType}</p>
        <p>Source: {event.source}</p>
        {event.onlineMeetingUrl && <a href={event.onlineMeetingUrl} target="_blank" rel="noopener noreferrer">Open online meeting</a>}
        {error && <p role="alert">{error}</p>}
        {event.canCancel && <button type="button" disabled={working} onClick={() => void cancelEvent()}>{working ? 'Cancelling...' : 'Cancel event'}</button>}
      </section>
    </div>
  );
}
