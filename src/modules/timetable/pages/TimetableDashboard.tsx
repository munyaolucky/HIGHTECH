import { useEffect, useState } from 'react';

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
        setSessions(result.sessions ?? []);
      } catch (err) {
        if (err instanceof Error && err.name !== 'AbortError') setError(err.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [from, to]);

  return (
    <main className="timetable-dashboard">
      <header className="timetable-header">
        <div><h1>College Timetable</h1><p>Manage teaching sessions and class schedules.</p></div>
        <a href="/portal/timetable/new">Schedule session</a>
      </header>
      <section className="timetable-filters">
        <label>From<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
        <label>To<input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label>
        <a href="/portal/timetable/rooms">Manage rooms</a>
        <a href="/portal/timetable/conflicts">View conflicts</a>
      </section>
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
              <div className="session-actions"><span>{session.status}</span><a href={`/portal/timetable/sessions/${session.id}`}>View</a></div>
            </article>
          ))}
        </section>
      )}
    </main>
  );
}
