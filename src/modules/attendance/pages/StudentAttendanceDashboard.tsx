import { useEffect, useState } from 'react';

type AttendanceSummary = { totalSessions: number; present: number; late: number; absent: number; excused: number; percentage: number | null; warning: 'NONE' | 'WARNING' | 'CRITICAL'; };
type AttendanceSession = { id: string; title: string; date: string; startTime: string; status: string; lecturerName: string; };

export default function StudentAttendanceDashboard() {
  const [summary, setSummary] = useState<AttendanceSummary | null>(null);
  const [sessions, setSessions] = useState<AttendanceSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        setLoading(true);
        const [summaryResponse, sessionsResponse] = await Promise.all([
          fetch('/api/attendance/me/summary', { credentials: 'include', signal: controller.signal }),
          fetch('/api/attendance/me/sessions', { credentials: 'include', signal: controller.signal }),
        ]);
        if (!summaryResponse.ok || !sessionsResponse.ok) throw new Error('Unable to retrieve attendance.');
        const summaryData = await summaryResponse.json();
        const sessionsData = await sessionsResponse.json();
        setSummary(summaryData);
        setSessions(sessionsData.sessions ?? []);
      } catch (err) {
        if (err instanceof Error && err.name !== 'AbortError') setError(err.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, []);

  if (loading) return <p>Loading attendance...</p>;
  if (error) return <p role="alert">{error}</p>;
  if (!summary) return <p>No attendance information available.</p>;

  return (
    <main className="attendance-dashboard">
      <header><h1>My Attendance</h1><p>View your lesson attendance and attendance history.</p></header>
      <section className="attendance-summary">
        <article><h2>{summary.percentage === null ? '—' : `${summary.percentage}%`}</h2><p>Attendance percentage</p></article>
        <article><h2>{summary.present}</h2><p>Present</p></article>
        <article><h2>{summary.late}</h2><p>Late</p></article>
        <article><h2>{summary.absent}</h2><p>Absent</p></article>
        <article><h2>{summary.excused}</h2><p>Excused</p></article>
      </section>
      {summary.warning !== 'NONE' && <aside role="status">{summary.warning === 'CRITICAL' ? 'Your attendance requires urgent attention. Contact your academic office.' : 'Your attendance is approaching the college warning threshold.'}</aside>}
      <section>
        <h2>Attendance history</h2>
        {sessions.length === 0 ? <p>No attendance records available.</p> : (
          <table>
            <thead><tr><th>Lesson</th><th>Date</th><th>Time</th><th>Lecturer</th><th>Status</th></tr></thead>
            <tbody>{sessions.map((session) => (<tr key={session.id}><td>{session.title}</td><td>{session.date}</td><td>{session.startTime}</td><td>{session.lecturerName}</td><td>{session.status}</td></tr>))}</tbody>
          </table>
        )}
      </section>
      <footer><a href="/portal/attendance/leave">Request leave</a> · <a href="/portal/attendance/corrections">Request attendance correction</a></footer>
    </main>
  );
}
