import React, { useEffect, useState } from "react";

interface PublicJob { id: string; title?: string; employer?: string; description?: string; location?: string; type?: string; closesAt?: string; }
interface PublicPathway { id: string; name?: string; description?: string; targetRoles?: string[]; }
interface PublicPlacement { id: string; companyName?: string; roleTitle?: string; slotsOpen?: number; }

export default function Careers() {
  const [jobs, setJobs] = useState<PublicJob[]>([]);
  const [pathways, setPathways] = useState<PublicPathway[]>([]);
  const [placements, setPlacements] = useState<PublicPlacement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/public/careers")
      .then(async (r) => {
        const payload = await r.json();
        if (!r.ok) throw new Error(payload.error || "Could not load careers.");
        return payload.data ?? payload;
      })
      .then((data) => {
        if (!active) return;
        setJobs(Array.isArray(data.jobs) ? data.jobs : []);
        setPathways(Array.isArray(data.pathways) ? data.pathways : []);
        setPlacements(Array.isArray(data.placements) ? data.placements : []);
      })
      .catch((err) => { if (active) setError(err instanceof Error ? err.message : "Could not load careers."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-bold text-[#0B2C4A]">Careers &amp; Placements</h1>
      <p className="mt-2 max-w-2xl text-slate-600">Open vacancies, career pathways and employer placements for HI-TECH College students and alumni.</p>
      {error && <p role="alert" className="mt-4 rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {loading ? <p role="status" className="mt-6">Loading careers…</p> : (
        <>
          <section className="mt-8">
            <h2 className="text-xl font-bold">Open vacancies</h2>
            {jobs.length === 0 ? <p className="mt-3 text-slate-500">No open vacancies at the moment.</p> : (
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {jobs.map((job) => (
                  <article key={job.id} className="rounded-xl border border-slate-200 bg-white p-5">
                    <h3 className="font-bold">{job.title || "Vacancy"}</h3>
                    <p className="text-sm text-slate-500">{[job.employer, job.location, job.type].filter(Boolean).join(" · ")}</p>
                    {job.description && <p className="mt-2 text-sm text-slate-600">{job.description}</p>}
                    {job.closesAt && <p className="mt-2 text-xs text-slate-400">Closes {new Date(job.closesAt).toLocaleDateString("en-KE")}</p>}
                  </article>
                ))}
              </div>
            )}
          </section>
          <section className="mt-10">
            <h2 className="text-xl font-bold">Career pathways</h2>
            {pathways.length === 0 ? <p className="mt-3 text-slate-500">No career pathways published yet.</p> : (
              <ul className="mt-4 space-y-3">
                {pathways.map((p) => (
                  <li key={p.id} className="rounded-xl border border-slate-200 bg-white p-4">
                    <strong>{p.name}</strong>
                    {p.description && <p className="text-sm text-slate-600">{p.description}</p>}
                    {p.targetRoles?.length ? <p className="text-xs text-slate-500">Target roles: {p.targetRoles.join(", ")}</p> : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="mt-10">
            <h2 className="text-xl font-bold">Employer placements</h2>
            {placements.length === 0 ? <p className="mt-3 text-slate-500">No active employer placements.</p> : (
              <ul className="mt-4 space-y-3">
                {placements.map((p) => (
                  <li key={p.id} className="rounded-xl border border-slate-200 bg-white p-4">
                    <strong>{p.roleTitle || "Placement"}</strong> — {p.companyName || "Employer"}
                    {typeof p.slotsOpen === "number" && <span className="text-sm text-slate-500"> · {p.slotsOpen} slot(s) open</span>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </main>
  );
}
