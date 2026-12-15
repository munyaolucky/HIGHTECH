import { useEffect, useState } from 'react';
import '../student-attendance.css';

type AttendanceSummary = { totalSessions: number; present: number; late: number; absent: number; excused: number; percentage: number | null; warning: 'NONE' | 'WARNING' | 'CRITICAL'; };
type AttendanceSession = { sessionId: string; sessionDate: string; title: string; startTime: string | null; endTime?: string | null; status: string; lecturerName: string | null; recordedAt?: string | null; };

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
        setSummary(summaryData.data ?? summaryData);
        setSessions(sessionsData.data?.sessions ?? sessionsData.sessions ?? []);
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
            <tbody>{sessions.map((session) => (<tr key={`${session.sessionId}-${session.sessionDate}-${session.recordedAt ?? ''}`}><td>{session.title}</td><td>{session.sessionDate}</td><td>{session.startTime ?? '—'}</td><td>{session.lecturerName ?? '—'}</td><td>{session.status}</td></tr>))}</tbody>
          </table>
        )}
      </section>
      <LeaveRequestForm onNotify={() => undefined} />
    </main>
  );
}

function LeaveRequestForm({ onNotify }: { onNotify: () => void }) {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setMessage(''); setError('');
    try {
      const response = await fetch('/api/attendance/leave', {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ startDate, endDate, reason }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not submit leave request.');
      setMessage('Leave request submitted for review.');
      setReason(''); onNotify();
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not submit leave request.'); }
  }

  return (
    <section className="attendance-leave">
      <h2>Request leave</h2>
      <form onSubmit={submit}>
        <label>Start date<input type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} /></label>
        <label>End date<input type="date" required value={endDate} onChange={(e) => setEndDate(e.target.value)} /></label>
        <label>Reason<textarea required value={reason} onChange={(e) => setReason(e.target.value)} /></label>
        <button type="submit">Submit leave request</button>
      </form>
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
