// Performance smoke: times key endpoints against a running server.
// Usage: BASE_URL=http://localhost:3000 npm run perf:smoke
// Authenticated endpoints return 401 without a session cookie — timing still validates reachability/latency.
const BASE = process.env.BASE_URL || "http://localhost:3000";
const COOKIE = process.env.PORTAL_COOKIE || "";
const PATHS = [
  "/api/public/careers",
  "/api/college-events/active",
  "/api/college-events/annual-calendar?year=2026",
  "/api/calendar",
  "/api/academic-calendar/overview",
  "/api/timetable/sessions",
  "/api/attendance/me/summary",
  "/api/learning/courses",
];

async function time(path) {
  const start = performance.now();
  const res = await fetch(`${BASE}${path}`, {
    headers: COOKIE ? { cookie: COOKIE } : {},
    signal: AbortSignal.timeout(10000),
  });
  await res.arrayBuffer().catch(() => {});
  return { path, status: res.status, ms: Math.round(performance.now() - start) };
}

const results = [];
for (const path of PATHS) {
  try { results.push(await time(path)); }
  catch (err) { results.push({ path, status: "ERR", ms: -1, error: String(err?.message ?? err) }); }
}
let slow = 0;
for (const r of results) {
  console.log(`${r.path.padEnd(48)} status=${r.status} ${r.ms}ms${r.error ? ` ${r.error}` : ""}`);
  if (r.ms > 2000) slow += 1;
}
console.log(`perf-smoke: ${results.length} endpoints, ${slow} over 2000ms`);
if (results.some((r) => r.status === "ERR")) process.exitCode = 1;
