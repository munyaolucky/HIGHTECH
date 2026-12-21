import net from 'node:net';
import { evaluateReadiness, summarise } from '../server/lib/readiness.ts';

/** Usage: npm run preflight   (loads .env automatically if present). Exits 1 on blockers. */
try { process.loadEnvFile?.('.env'); } catch { /* no .env file */ }

function ping(host: string, port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const s = net.connect({ host, port, timeout: 3000 });
    s.once('connect', () => { s.destroy(); resolve(true); });
    s.once('timeout', () => { s.destroy(); resolve(false); });
    s.once('error', () => resolve(false));
  });
}

const checks = evaluateReadiness(process.env);
const clam = (process.env.CLAMAV_HOST ?? '').trim();
if (clam) {
  const up = await ping(clam, Number(process.env.CLAMAV_PORT || 3310));
  checks.push({ area: 'Malware scanning', level: up ? 'OK' : 'BLOCKER', message: up ? 'ClamAV reachable.' : `ClamAV not reachable at ${clam}.` });
}
const icon = { OK: 'PASS ', WARN: 'WARN ', BLOCKER: 'FAIL ' } as const;
for (const c of checks) console.log(`${icon[c.level]} [${c.area}] ${c.message}`);
const s = summarise(checks);
console.log(`\n${s.ok} passed, ${s.warnings} warnings, ${s.blockers} blockers.`);
process.exit(s.blockers > 0 ? 1 : 0);
