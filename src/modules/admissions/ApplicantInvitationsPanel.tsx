import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  MailPlus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';

export type ApplicantInvitationStatus =
  | 'CREATED'
  | 'SENT'
  | 'OPENED'
  | 'APPLICATION_STARTED'
  | 'ACCEPTED'
  | 'EXPIRED'
  | 'CANCELLED';

export interface ApplicantInvitationItem {
  id: string;
  reference: string;
  fullName: string;
  email: string;
  phone: string;
  programmeName: string;
  intakeName: string;
  campusName: string;
  message: string | null;
  status: ApplicantInvitationStatus;
  expiresAt: string;
  createdByName: string;
  createdAt: string;
  sentAt: string | null;
  openedAt: string | null;
  acceptedAt: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  updatedAt: string;
}

export interface ApplicantInvitationSummary {
  total: number;
  sent: number;
  opened: number;
  accepted: number;
  expiredOrCancelled: number;
}

const STATUS_BADGE_CLASSES: Record<ApplicantInvitationStatus, string> = {
  CREATED: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  SENT: 'bg-blue-50 text-[#1769AA] dark:bg-blue-950/60 dark:text-blue-300',
  OPENED: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
  APPLICATION_STARTED: 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  ACCEPTED: 'bg-emerald-50 text-[#047857] dark:bg-emerald-950/60 dark:text-emerald-300',
  EXPIRED: 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
  CANCELLED: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
};

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-KE', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export interface ApplicantInvitationsPanelProps {
  initialInvitations?: ApplicantInvitationItem[] | null;
  initialSummary?: ApplicantInvitationSummary | null;
}

export default function ApplicantInvitationsPanel({
  initialInvitations = null,
  initialSummary = null,
}: ApplicantInvitationsPanelProps) {
  const [items, setItems] = useState<ApplicantInvitationItem[]>(initialInvitations ?? []);
  const [summary, setSummary] = useState<ApplicantInvitationSummary>(
    initialSummary ?? { total: 0, sent: 0, opened: 0, accepted: 0, expiredOrCancelled: 0 },
  );
  const [loading, setLoading] = useState(initialInvitations === null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  // Form state
  const [submitting, setSubmitting] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [programmeName, setProgrammeName] = useState('');
  const [intakeName, setIntakeName] = useState('January 2027');
  const [campusName, setCampusName] = useState('Main Campus');
  const [expiryHours, setExpiryHours] = useState('72');
  const [message, setMessage] = useState('');

  // Generated one-time secure link
  const [latestLink, setLatestLink] = useState<{ reference: string; url: string } | null>(null);
  const [copied, setCopied] = useState(false);

  // Inline confirm cancel
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadInvitations = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (search.trim()) params.set('search', search.trim());
      const res = await fetch(`/api/admissions/invitations?${params.toString()}`, {
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Unable to load applicant invitations.');
      }
      setItems(json.data.items);
      setSummary(json.data.summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load applicant invitations.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    if (initialInvitations !== null) return;
    void loadInvitations();
  }, [initialInvitations, loadInvitations]);

  const handleCreate = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setNotice('');
    setLatestLink(null);
    setCopied(false);

    try {
      const res = await fetch('/api/admissions/invitations', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          programmeName: programmeName.trim(),
          intakeName: intakeName.trim(),
          campusName: campusName.trim(),
          expiryHours: Number(expiryHours) || 72,
          message: message.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Unable to create applicant invitation.');
      }
      setLatestLink({
        reference: json.data.invitation.reference,
        url: json.data.invitationUrl,
      });
      setNotice(`Invitation ${json.data.invitation.reference} created with a secure one-time link.`);
      setFullName('');
      setEmail('');
      setPhone('');
      setProgrammeName('');
      setMessage('');
      await loadInvitations();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create applicant invitation.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async (id: string) => {
    setBusyId(id);
    setError('');
    setNotice('');
    setCopied(false);
    try {
      const res = await fetch(`/api/admissions/invitations/${encodeURIComponent(id)}/resend`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ expiryHours: 72 }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Unable to resend invitation.');
      }
      setLatestLink({
        reference: json.data.invitation.reference,
        url: json.data.invitationUrl,
      });
      setNotice(`New invitation link generated for ${json.data.invitation.reference}. The previous link is now invalid.`);
      await loadInvitations();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to resend invitation.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (id: string) => {
    setBusyId(id);
    setError('');
    setNotice('');
    try {
      const res = await fetch(`/api/admissions/invitations/${encodeURIComponent(id)}/cancel`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: cancelReason.trim() || 'Cancelled by admissions staff.' }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Unable to cancel invitation.');
      }
      setConfirmCancelId(null);
      setCancelReason('');
      setNotice(`Invitation ${json.data.reference} has been cancelled.`);
      await loadInvitations();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel invitation.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCopyLink = async () => {
    if (!latestLink) return;
    try {
      await navigator.clipboard.writeText(latestLink.url);
      setCopied(true);
    } catch {
      setNotice('Select and copy the invitation link above.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Lifecycle boundary note */}
      <div className="flex items-start gap-3 rounded-2xl border border-blue-200/80 bg-blue-50/70 px-4 py-3 text-xs text-[#102D50] dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200">
        <ShieldCheck size={16} className="mt-0.5 shrink-0 text-[#1769AA] dark:text-blue-400" aria-hidden="true" />
        <p className="leading-relaxed">
          <strong>Applicant invitation workflow:</strong> An invitation is not an admission letter and does not create a student account.
          Links use secure URL fragments with hashed tokens stored on the server so access logs do not expose raw invitation codes.
        </p>
      </div>

      {/* KPI summary */}
      <section aria-label="Invitation summary" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {[
          { label: 'Total invitations', value: summary.total, tone: 'text-[#102D50] dark:text-white' },
          { label: 'Sent / awaiting', value: summary.sent, tone: 'text-[#1769AA] dark:text-blue-300' },
          { label: 'Opened', value: summary.opened, tone: 'text-indigo-700 dark:text-indigo-300' },
          { label: 'Accepted', value: summary.accepted, tone: 'text-[#047857] dark:text-emerald-300' },
          { label: 'Expired / cancelled', value: summary.expiredOrCancelled, tone: 'text-slate-600 dark:text-slate-400' },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-slate-200/90 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900"
          >
            <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {card.label}
            </span>
            <strong className={`mt-1 block text-2xl font-extrabold tabular-nums ${card.tone}`}>
              {card.value}
            </strong>
          </div>
        ))}
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-[#047857] dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          {notice}
        </div>
      )}

      {latestLink && (
        <div className="rounded-2xl border border-emerald-300 bg-emerald-50/70 p-4 space-y-2 dark:border-emerald-800 dark:bg-emerald-950/30">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="text-xs font-bold text-[#047857] dark:text-emerald-300">
              One-time secure invitation link for {latestLink.reference}
            </strong>
            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#047857] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#059669]"
            >
              {copied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
              <span>{copied ? 'Copied' : 'Copy link'}</span>
            </button>
          </div>
          <p className="break-all rounded-lg bg-white px-3 py-2 font-mono text-[11px] text-slate-700 border border-emerald-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
            {latestLink.url}
          </p>
        </div>
      )}

      {/* Create invitation form */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="flex items-center gap-2 text-sm font-bold text-[#102D50] dark:text-white">
          <MailPlus size={16} aria-hidden="true" />
          <span>Invite a prospective applicant</span>
        </h3>
        <form onSubmit={handleCreate} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <span>Full name</span>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Brian Otieno"
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 focus:border-[#1769AA] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <span>Email address</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="applicant@example.com"
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 focus:border-[#1769AA] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <span>Mobile number</span>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="07XXXXXXXX"
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 focus:border-[#1769AA] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <span>Intended programme</span>
            <input
              type="text"
              required
              value={programmeName}
              onChange={(e) => setProgrammeName(e.target.value)}
              placeholder="Diploma in ICT"
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 focus:border-[#1769AA] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <span>Intake</span>
            <input
              type="text"
              required
              value={intakeName}
              onChange={(e) => setIntakeName(e.target.value)}
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 focus:border-[#1769AA] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <span>Campus</span>
            <input
              type="text"
              value={campusName}
              onChange={(e) => setCampusName(e.target.value)}
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 focus:border-[#1769AA] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <span>Expires in (hours)</span>
            <select
              value={expiryHours}
              onChange={(e) => setExpiryHours(e.target.value)}
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 focus:border-[#1769AA] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="24">24 hours</option>
              <option value="48">48 hours</option>
              <option value="72">72 hours</option>
              <option value="168">7 days</option>
            </select>
          </label>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-[#102D50] px-4 text-xs font-bold text-white transition-colors hover:bg-[#1769AA] disabled:opacity-60 dark:bg-[#047857] dark:hover:bg-[#059669]"
            >
              <Send size={13} aria-hidden="true" />
              <span>{submitting ? 'Generating...' : 'Send invitation'}</span>
            </button>
          </div>
          <label className="space-y-1 text-xs font-semibold text-slate-700 sm:col-span-2 lg:col-span-4 dark:text-slate-300">
            <span>Optional note to applicant</span>
            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Include reporting guidance or documents to prepare"
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 focus:border-[#1769AA] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </label>
        </form>
      </section>

      {/* Invitations table */}
      <section className="rounded-2xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[220px]">
            <label className="relative flex-1 max-w-xs">
              <Search size={14} className="pointer-events-none absolute left-3 top-2.5 text-slate-400" aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, email, reference..."
                className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-800 focus:border-[#1769AA] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </label>
            <select
              aria-label="Filter invitations by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800 focus:border-[#1769AA] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="ALL">All statuses</option>
              <option value="SENT">Sent</option>
              <option value="OPENED">Opened</option>
              <option value="ACCEPTED">Accepted</option>
              <option value="EXPIRED">Expired</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>
          <button
            type="button"
            onClick={() => void loadInvitations()}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-[#102D50] hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <RefreshCw size={13} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          {loading && items.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              Loading applicant invitations...
            </div>
          ) : items.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No applicant invitations found for your current filters.
            </div>
          ) : (
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3">Applicant</th>
                  <th className="px-4 py-3">Programme / Intake</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Expires</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((item) => {
                  const canManage =
                    item.status === 'CREATED' ||
                    item.status === 'SENT' ||
                    item.status === 'OPENED' ||
                    item.status === 'EXPIRED';
                  const confirming = confirmCancelId === item.id;
                  const busy = busyId === item.id;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                      <td className="px-4 py-3 font-mono font-bold text-[#102D50] dark:text-slate-100 whitespace-nowrap">
                        {item.reference}
                      </td>
                      <td className="px-4 py-3">
                        <strong className="block text-[#102D50] dark:text-slate-100">
                          {item.fullName}
                        </strong>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {item.email} · {item.phone}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="block font-medium text-slate-800 dark:text-slate-200">
                          {item.programmeName}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {item.intakeName} · {item.campusName}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide whitespace-nowrap ${STATUS_BADGE_CLASSES[item.status]}`}
                        >
                          {item.status.replaceAll('_', ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                        {formatDate(item.expiresAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {confirming ? (
                          <div className="flex flex-col items-end gap-1.5">
                            <input
                              type="text"
                              value={cancelReason}
                              onChange={(e) => setCancelReason(e.target.value)}
                              placeholder="Reason for cancellation"
                              className="h-7 w-44 rounded-lg border border-slate-200 bg-white px-2 text-[11px] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                            />
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleCancel(item.id)}
                                className="rounded-lg bg-rose-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setConfirmCancelId(null);
                                  setCancelReason('');
                                }}
                                className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                              >
                                Keep
                              </button>
                            </div>
                          </div>
                        ) : canManage ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleResend(item.id)}
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1769AA] hover:bg-blue-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-blue-300"
                            >
                              Resend
                            </button>
                            {item.status !== 'EXPIRED' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => setConfirmCancelId(item.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60 dark:border-rose-900/60 dark:bg-slate-900 dark:text-rose-300"
                              >
                                <XCircle size={12} aria-hidden="true" />
                                <span>Cancel</span>
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
