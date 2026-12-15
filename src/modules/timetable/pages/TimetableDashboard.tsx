import { useEffect, useState } from 'react';
import '../timetable-dashboard.css';

type Session = { id: string; title: string; sessionDate: string; startTime: string; endTime: string; mode: 'PHYSICAL' | 'ONLINE' | 'HYBRID'; status: string; roomName?: string | null; lecturerNames: string[]; groupName: string; };

export default function TimetableDashboard() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [from, setFrom] = useState(() => {
    const date = new Date();
    const day = date.getDay();
    const monday = new Date(date);
    monday.setDate(date.getDate() - ((day + 6) % 7));
    return monday.toISOString().slice(0, 10);
  });
  const [to, setTo] = useState(() => {
    const date = new Date();
    const day = date.getDay();
    const monday = new Date(date);
    monday.setDate(date.getDate() - ((day + 6) % 7));
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    return sunday.toISOString().slice(0, 10);
  });

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        setLoading(true);
        setError('');
        const params = new URLSearchParams({ from, to });
        const response = await fetch(`/api/timetable/sessions?${params}`, { credentials: 'include', signal: controller.signal });
        if (!response.ok) throw new Error('Could not load timetable.');
        const result = await response.json();
        setSessions(result.data?.sessions ?? result.sessions ?? []);
      } catch (err) {
        if (err instanceof Error && err.name !== 'AbortError') setError(err.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [from, to]);

  const [rooms, setRooms] = useState<Array<{ id: string; name: string; capacity?: number }>>([]);
  const [conflictCount, setConflictCount] = useState<number | null>(null);
  const [toolsError, setToolsError] = useState('');

  async function loadRooms() {
    setToolsError('');
    try {
      const r = await fetch('/api/timetable/rooms', { credentials: 'include' });
      const result = await r.json();
      if (!r.ok) throw new Error(result.error || 'Could not load rooms.');
      setRooms(result.data?.rooms ?? result.rooms ?? []);
    } catch (err) { setToolsError(err instanceof Error ? err.message : 'Could not load rooms.'); }
  }

  async function loadConflicts() {
    setToolsError('');
    try {
      const params = new URLSearchParams({ from, to });
      const r = await fetch(`/api/timetable/conflicts?${params}`, { credentials: 'include' });
      const result = await r.json();
      if (!r.ok) throw new Error(result.error || 'Could not check conflicts.');
      const conflicts = result.data?.conflicts ?? result.conflicts ?? [];
      setConflictCount(Array.isArray(conflicts) ? conflicts.length : 0);
    } catch (err) { setToolsError(err instanceof Error ? err.message : 'Could not check conflicts.'); }
  }

  return (
    <main className="timetable-dashboard">
      <header className="timetable-header">
        <div><h1>College Timetable</h1><p>Manage teaching sessions and class schedules.</p></div>
      </header>
      <section className="timetable-filters">
        <label>From<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
        <label>To<input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label>
        <button type="button" onClick={() => void loadRooms()}>View rooms</button>
        <button type="button" onClick={() => void loadConflicts()}>Check conflicts</button>
      </section>
      {toolsError && <p role="alert">{toolsError}</p>}
      {rooms.length > 0 && (
        <section className="timetable-rooms"><h2>Rooms</h2><ul>{rooms.map((room) => <li key={room.id}>{room.name}{room.capacity ? ` · capacity ${room.capacity}` : ''}</li>)}</ul></section>
      )}
      {conflictCount !== null && <p role="status">{conflictCount === 0 ? 'No timetable conflicts in this period.' : `${conflictCount} conflict(s) detected in this period.`}</p>}
      {loading && <p>Loading timetable...</p>}
      {error && <p role="alert">{error}</p>}
      {!loading && !error && (
        <section className="timetable-session-list">
          {sessions.length === 0 ? <p>No sessions scheduled for this period.</p> : sessions.map((session) => (
            <article key={session.id} className="session-card">
              <div className="session-time"><strong>{session.startTime}</strong><span>to {session.endTime}</span></div>
              <div className="session-details">
                <h2>{session.title}</h2>
                <p>{session.groupName} · {session.sessionDate}</p>
                <p>{session.lecturerNames.join(', ')}</p>
                <p>{session.mode === 'ONLINE' ? 'Online' : session.mode === 'HYBRID' ? `Hybrid · ${session.roomName ?? 'Room pending'}` : session.roomName ?? 'Room pending'}</p>
              </div>
              <div className="session-actions"><span>{session.status}</span></div>
            </article>
          ))}
        </section>
      )}
    </main>
  );
}
