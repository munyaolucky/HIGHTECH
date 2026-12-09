import { WORKFLOW_PERMISSIONS, type WorkflowActor } from './workflow.types.ts';

/**
 * Scheduler for the workflow overdue processor. Runs in-process, only server-side
 * (never exposed as an HTTP endpoint). Interval via WORKFLOW_OVERDUE_INTERVAL_MS (min 60s).
 * Disable with WORKFLOW_SCHEDULER_ENABLED=false (e.g. on secondary replicas).
 */

export const SYSTEM_WORKFLOW_ACTOR: WorkflowActor = {
  id: 'system-workflow-scheduler',
  fullName: 'Workflow Scheduler',
  role: 'SYSTEM',
  permissions: [WORKFLOW_PERMISSIONS.TASK_ESCALATE],
};

const DEFAULT_INTERVAL_MS = 15 * 60 * 1000;
const MIN_INTERVAL_MS = 60 * 1000;

let timer: ReturnType<typeof setInterval> | null = null;
let inFlight = false;
let lastRun: { at: string; processed: number; changed: number; error?: string } | null = null;

export function resolveIntervalMs(raw: string | undefined, fallback = DEFAULT_INTERVAL_MS): number {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.max(MIN_INTERVAL_MS, Math.floor(parsed));
}

export async function runWorkflowOverdueSweep(
  run: (actor: WorkflowActor) => Promise<{ processed: number; changed: number }> = async (a) => (await import('./workflow.service.ts')).workflowService.processOverdueTasks(a),
) {
  if (inFlight) return lastRun; // never overlap sweeps
  inFlight = true;
  try {
    const result = await run(SYSTEM_WORKFLOW_ACTOR);
    lastRun = { at: new Date().toISOString(), ...result };
  } catch (err) {
    lastRun = { at: new Date().toISOString(), processed: 0, changed: 0, error: err instanceof Error ? err.message : String(err) };
    console.warn('[workflow] overdue sweep failed:', lastRun.error);
  } finally {
    inFlight = false;
  }
  return lastRun;
}

export function startWorkflowScheduler(opts: { intervalMs?: number } = {}) {
  if (process.env.WORKFLOW_SCHEDULER_ENABLED === 'false') return getWorkflowSchedulerStatus();
  if (timer) return getWorkflowSchedulerStatus();
  const ms = opts.intervalMs ?? resolveIntervalMs(process.env.WORKFLOW_OVERDUE_INTERVAL_MS);
  timer = setInterval(() => { void runWorkflowOverdueSweep(); }, ms);
  timer.unref();
  return getWorkflowSchedulerStatus();
}

export function stopWorkflowScheduler() {
  if (timer) clearInterval(timer);
  timer = null;
}

export function getWorkflowSchedulerStatus() {
  return { running: timer !== null, lastRun };
}
