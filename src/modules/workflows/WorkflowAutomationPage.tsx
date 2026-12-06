import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, Clock3, FilePlus2, RefreshCw, Search, ShieldCheck, Workflow } from 'lucide-react';

type WorkflowTask = { id: number; publicId: string; stageTitle: string; requiredPermission: string; status: string; dueAt: string | null; assignedUserIds: string[]; isDelegated?: boolean };
type WorkflowItem = { id: number; publicId: string; subject: string; description: string; category: string; entityType: string; entityId: string; status: string; initiatedBy: string; initiatedByName: string; createdAt: string; tasks: WorkflowTask[] };
type Props = { user: { id: string; fullName: string; role: string; permissions: string[] }; onBack?: () => void };

const API = '/api/workflows';
const can = (permissions: string[], key: string) => permissions.includes(key);
const STATUS_STYLES: Record<string, string> = { APPROVED: 'bg-emerald-50 text-emerald-700', REJECTED: 'bg-rose-50 text-rose-700', IN_PROGRESS: 'bg-blue-50 text-blue-700', RETURNED: 'bg-amber-50 text-amber-800', OVERDUE: 'bg-red-100 text-red-800', OPEN: 'bg-slate-100 text-slate-700' };
const statusClass = (status: string) => STATUS_STYLES[status] ?? 'bg-slate-100 text-slate-700';

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API}${path}`, { credentials: 'include', headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) }, ...init });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || body.success === false) throw new Error(body.error ?? `Request failed (${response.status})`);
  return (body.data ?? body) as T;
}

export default function WorkflowAutomationPage({ user, onBack }: Props) {
  const [items, setItems] = useState<WorkflowItem[]>([]);
  const [tasks, setTasks] = useState<WorkflowTask[]>([]);
  const [definitions, setDefinitions] = useState<Array<{ id: number; code: string; name: string; category: string; status: string }>>([]);
  const [tab, setTab] = useState<'inbox' | 'initiated' | 'all'>('inbox');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selected, setSelected] = useState<WorkflowItem | null>(null);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ definitionCode: '', subject: '', description: '', entityType: 'GENERAL_REQUEST', entityId: '' });

  const refresh = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [workflowRows, taskRows, definitionRows] = await Promise.all([
        api<WorkflowItem[]>('/instances?limit=100'),
        api<WorkflowTask[]>('/tasks/mine'),
        can(user.permissions, 'workflow.definitions.view') || can(user.permissions, 'workflow.definitions.manage') ? api<typeof definitions>('/definitions') : Promise.resolve([]),
      ]);
      setItems(workflowRows); setTasks(taskRows); setDefinitions(definitionRows);
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to load workflow data.'); }
    finally { setLoading(false); }
  }, [user.permissions]);

  useEffect(() => { void refresh(); }, [refresh]);

  const filtered = useMemo(() => items.filter((item) => {
    if (tab === 'inbox' && !item.tasks.some((task) => (task.assignedUserIds?.includes(user.id) || task.isDelegated) && ['OPEN', 'IN_PROGRESS', 'OVERDUE'].includes(task.status))) return false;
    if (tab === 'initiated' && item.initiatedBy !== user.id) return false;
    const text = `${item.subject} ${item.category} ${item.publicId} ${item.initiatedByName}`.toLowerCase();
    return text.includes(query.toLowerCase());
  }), [items, query, tab, user.id]);

  const runAction = async (task: WorkflowTask, action: string) => {
    setBusy(true); setError(''); setNotice('');
    try {
      await api(`/tasks/${task.publicId}/actions`, { method: 'POST', body: JSON.stringify({ action, comment }) });
      setComment(''); setNotice(`Task ${action.toLowerCase().replace('_', ' ')} successfully.`); setSelected(null); await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to complete action.'); }
    finally { setBusy(false); }
  };

  const installTemplates = async () => {
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await api<{ installedCount: number; skippedCount: number }>('/templates/install', { method: 'POST', body: JSON.stringify({}) });
      setNotice(`Installed ${result.installedCount} templates; skipped ${result.skippedCount} existing templates.`);
      await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to install workflow templates.'); }
    finally { setBusy(false); }
  };

  const activateDefinition = async (id: number, name: string) => {
    setBusy(true); setError(''); setNotice('');
    try {
      await api(`/definitions/${id}/activate`, { method: 'POST', body: JSON.stringify({}) });
      setNotice(`${name} is now active.`); await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to activate workflow definition.'); }
    finally { setBusy(false); }
  };

  const resubmitWorkflow = async (item: WorkflowItem) => {
    setBusy(true); setError(''); setNotice('');
    try {
      await api(`/instances/${item.publicId}/resubmit`, { method: 'POST', body: JSON.stringify({ data: {} }) });
      setSelected(null); setNotice('Returned request resubmitted for review.'); await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to resubmit workflow.'); }
    finally { setBusy(false); }
  };

  const createWorkflow = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError('');
    try {
      await api('/instances', { method: 'POST', body: JSON.stringify({ ...form, campusId: undefined, departmentId: undefined }) });
      setCreateOpen(false); setForm({ definitionCode: '', subject: '', description: '', entityType: 'GENERAL_REQUEST', entityId: '' });
      setNotice('Workflow request submitted.'); await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to submit workflow.'); }
    finally { setBusy(false); }
  };

  const assignedTasks = tasks.filter((task) => ['OPEN', 'IN_PROGRESS', 'OVERDUE'].includes(task.status));
  const overdueTasks = assignedTasks.filter((task) => task.dueAt && new Date(task.dueAt).getTime() < Date.now());
  const completed = items.filter((item) => item.status === 'APPROVED').length;

  return <div className="space-y-6 p-4 md:p-6">
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div><div className="mb-2 flex items-center gap-2 text-sm text-slate-500"><Workflow size={17}/> Institutional operations</div><h1 className="text-2xl font-bold text-slate-900 dark:text-white">Workflow & Approvals</h1><p className="mt-1 max-w-2xl text-sm text-slate-500">Submit requests, review assigned work, track approval stages and monitor overdue actions.</p></div>
      <div className="flex gap-2"><button type="button" onClick={() => void refresh()} className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm"><RefreshCw size={16}/> Refresh</button>{can(user.permissions, 'workflow.instances.create') && <button type="button" onClick={() => setCreateOpen(true)} className="inline-flex items-center gap-2 rounded-xl bg-[#047857] px-4 py-2 text-sm font-semibold text-white"><FilePlus2 size={16}/> New request</button>}</div>
    </header>
    {error && <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"><AlertCircle size={17}/>{error}</div>}
    {notice && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"><CheckCircle2 size={17}/>{notice}</div>}
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {[['My open tasks', assignedTasks.length, Clock3], ['Overdue tasks', overdueTasks.length, AlertCircle], ['Requests visible', items.length, Workflow], ['Approved requests', completed, CheckCircle2]].map(([label, value, Icon]: any) => <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"><div className="flex items-center justify-between text-sm text-slate-500"><span>{label}</span><Icon size={18}/></div><div className="mt-2 text-3xl font-bold tabular-nums">{value}</div></div>)}
    </section>
    {can(user.permissions, 'workflow.definitions.manage') && <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-semibold">Workflow template administration</h2><p className="text-xs text-slate-500">Review each template and activate only after confirming the college's approval authority.</p></div><button type="button" disabled={busy} onClick={() => void installTemplates()} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50">Install built-in templates</button></div><div className="max-h-72 space-y-2 overflow-y-auto">{definitions.length === 0 ? <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-500 dark:bg-slate-800">No definitions installed yet. Install the built-in catalogue to begin.</p> : definitions.map((definition) => <div key={definition.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 dark:border-slate-700"><div><p className="text-sm font-medium">{definition.name}</p><p className="text-xs text-slate-500">{definition.code} · {definition.category} · {definition.status}</p></div>{definition.status === 'DRAFT' && <button type="button" disabled={busy} onClick={() => void activateDefinition(definition.id, definition.name)} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Activate</button>}</div>)}</div></section>}
    <section className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4 dark:border-slate-800"><div className="flex gap-1">{(['inbox', 'initiated', 'all'] as const).map((value) => <button type="button" key={value} onClick={() => setTab(value)} className={`rounded-lg px-3 py-2 text-sm capitalize ${tab === value ? 'bg-emerald-50 font-semibold text-emerald-800' : 'text-slate-500'}`}>{value === 'inbox' ? 'My approval inbox' : value === 'initiated' ? 'Submitted by me' : 'All visible'}</button>)}</div><label className="flex items-center gap-2 rounded-xl border px-3 py-2"><Search size={16} className="text-slate-400"/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search requests" className="w-48 bg-transparent text-sm outline-none"/></label></div>
      {loading ? <div className="p-10 text-center text-sm text-slate-500">Loading workflow records…</div> : filtered.length === 0 ? <div className="p-10 text-center"><ShieldCheck className="mx-auto mb-2 text-slate-400"/><p className="font-medium">No workflow records found</p><p className="mt-1 text-sm text-slate-500">New requests and tasks assigned to you will appear here.</p></div> : <div className="divide-y dark:divide-slate-800">{filtered.map((item) => <button type="button" key={item.publicId} onClick={() => setSelected(item)} className="flex w-full flex-wrap items-center justify-between gap-3 p-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="font-semibold">{item.subject}</span><span className={`rounded-full px-2 py-1 text-xs font-semibold ${statusClass(item.status)}`}>{item.status.replace('_', ' ')}</span></div><div className="mt-1 text-xs text-slate-500">{item.category} · {item.publicId} · Submitted by {item.initiatedByName} · {new Date(item.createdAt).toLocaleDateString()}</div><div className="mt-2 flex flex-wrap gap-2">{item.tasks.map((task) => <span key={task.publicId} className={`rounded-md px-2 py-1 text-xs ${statusClass(task.status)}`}>{task.stageTitle}: {task.status}</span>)}</div></div><ArrowRight size={18} className="text-slate-400"/></button>)}</div>}
    </section>
    {selected && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3" role="dialog" aria-modal="true" aria-label="Workflow details"><div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl dark:bg-slate-900"><div className="flex items-start justify-between gap-3"><div><h2 className="text-xl font-bold">{selected.subject}</h2><p className="mt-1 text-xs text-slate-500">{selected.publicId} · {selected.category}</p></div><button type="button" onClick={() => setSelected(null)} className="rounded-lg border px-3 py-1 text-sm">Close</button></div><p className="my-4 text-sm text-slate-600 dark:text-slate-300">{selected.description || 'No additional description.'}</p>{selected.initiatedBy === user.id && selected.status === 'RETURNED' && <button type="button" disabled={busy} onClick={() => void resubmitWorkflow(selected)} className="mb-4 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Resubmit after changes</button>}<h3 className="mb-2 font-semibold">Approval stages</h3><div className="space-y-2">{selected.tasks.map((task) => <div key={task.publicId} className="rounded-xl border p-3 dark:border-slate-700"><div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-sm">{task.stageTitle}</strong><span className={`rounded-full px-2 py-1 text-xs ${statusClass(task.status)}`}>{task.status}</span></div><p className="mt-1 text-xs text-slate-500">Required permission: {task.requiredPermission}</p>{task.dueAt && <p className="mt-1 text-xs text-slate-500">Due: {new Date(task.dueAt).toLocaleString()}</p>}{(task.assignedUserIds?.includes(user.id) || task.isDelegated) && ['OPEN', 'IN_PROGRESS', 'OVERDUE'].includes(task.status) && <div className="mt-3 space-y-2"><textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Decision comment (required for rejection or returned changes)" className="w-full rounded-lg border p-2 text-sm dark:bg-slate-950"/><div className="flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={() => void runAction(task, 'APPROVE')} className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">Approve</button><button type="button" disabled={busy || comment.trim().length < 5} onClick={() => void runAction(task, 'REQUEST_CHANGES')} className="rounded-lg bg-amber-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">Request changes</button><button type="button" disabled={busy || comment.trim().length < 5} onClick={() => void runAction(task, 'REJECT')} className="rounded-lg bg-rose-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">Reject</button></div></div>}</div>)}</div></div></div>}
    {createOpen && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3"><form onSubmit={createWorkflow} className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-5 shadow-xl dark:bg-slate-900"><div className="flex items-center justify-between"><h2 className="text-xl font-bold">Submit a workflow request</h2><button type="button" onClick={() => setCreateOpen(false)} className="rounded-lg border px-3 py-1 text-sm">Close</button></div><label className="block text-sm">Workflow type<select required value={form.definitionCode} onChange={(e) => setForm({ ...form, definitionCode: e.target.value })} className="mt-1 w-full rounded-lg border p-2 dark:bg-slate-950"><option value="">Select workflow</option>{definitions.filter((d) => d.status === 'ACTIVE').map((d) => <option key={d.code} value={d.code}>{d.name}</option>)}</select></label><label className="block text-sm">Subject<input required maxLength={240} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="mt-1 w-full rounded-lg border p-2 dark:bg-slate-950"/></label><label className="block text-sm">Description<textarea maxLength={5000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1 w-full rounded-lg border p-2 dark:bg-slate-950"/></label><label className="block text-sm">Reference ID<input required value={form.entityId} onChange={(e) => setForm({ ...form, entityId: e.target.value })} className="mt-1 w-full rounded-lg border p-2 dark:bg-slate-950"/></label><div className="flex justify-end gap-2"><button type="button" onClick={() => setCreateOpen(false)} className="rounded-lg border px-4 py-2 text-sm">Cancel</button><button type="submit" disabled={busy} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Submitting…' : 'Submit request'}</button></div></form></div>}
  </div>;
}
