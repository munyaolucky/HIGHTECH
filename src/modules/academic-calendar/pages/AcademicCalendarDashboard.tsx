import { useEffect, useState } from 'react';
import '../academic-calendar.css';

interface Year { id: string; name: string; startDate: string; endDate: string; status: string; isCurrent: boolean; }
interface Period { id: string; name: string; periodType: string; startDate: string; endDate: string; status: string; }
interface Overview { currentYear: Year | null; upcomingYear: Year | null; periods: Period[]; currentPeriod: Period | null; }

export default function AcademicCalendarDashboard() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const response = await fetch('/api/academic-calendar/overview', { credentials: 'include' });
        if (!response.ok) throw new Error('Unable to load academic calendar.');
        const payload = await response.json();
        if (!payload.success) throw new Error(payload.error || 'Calendar request failed.');
        if (active) setOverview(payload.data);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'Unexpected error.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  if (loading) return <div role="status">Loading academic calendar...</div>;
  if (error) return <div role="alert">{error}</div>;
  if (!overview) return <p>No academic calendar has been configured.</p>;

  return (
    <main className="academic-calendar-dashboard">
      <header><h1>Academic Calendar Management</h1><p>HI-TECH College Kitengela Campus</p></header>
      <section className="academic-calendar-summary">
        <article>
          <h2>Current Academic Year</h2>
          {overview.currentYear ? (
            <>
              <strong>{overview.currentYear.name}</strong>
              <p>{overview.currentYear.startDate} – {overview.currentYear.endDate}</p>
              <span>{overview.currentYear.status}</span>
            </>
          ) : <p>No active academic year.</p>}
        </article>
        <article>
          <h2>Current Period</h2>
          {overview.currentPeriod ? (
            <>
              <strong>{overview.currentPeriod.name}</strong>
              <p>{overview.currentPeriod.startDate} – {overview.currentPeriod.endDate}</p>
            </>
          ) : <p>No active semester or term.</p>}
        </article>
        <article>
          <h2>Upcoming Academic Year</h2>
          {overview.upcomingYear ? <strong>{overview.upcomingYear.name}</strong> : <p>Not configured.</p>}
        </article>
      </section>
      <section>
        <h2>Academic Periods</h2>
        {overview.periods.length === 0 ? <p>No academic periods configured.</p> : (
          <div className="academic-period-list">
            {overview.periods.map((period) => (
              <article key={period.id}>
                <h3>{period.name}</h3>
                <p>{period.periodType}</p>
                <p>{period.startDate} – {period.endDate}</p>
                <span>{period.status}</span>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
