import React, { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  History,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  ScanLine,
  Search,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { StaffUserAccount } from '../../config/staff-navigation';

type QrCategory =
  | 'ALL'
  | 'STUDENT_ID'
  | 'STAFF_ID'
  | 'CLASS_ATTENDANCE'
  | 'EXAMINATION'
  | 'EVENT'
  | 'LIBRARY'
  | 'DOCUMENT_VERIFICATION'
  | 'ASSET';

const QR_CATEGORIES: { id: QrCategory; label: string }[] = [
  { id: 'ALL', label: 'All QR Codes' },
  { id: 'STUDENT_ID', label: 'Student IDs' },
  { id: 'STAFF_ID', label: 'Staff IDs' },
  { id: 'CLASS_ATTENDANCE', label: 'Class Attendance' },
  { id: 'EXAMINATION', label: 'Examinations' },
  { id: 'EVENT', label: 'Events' },
  { id: 'LIBRARY', label: 'Library' },
  { id: 'DOCUMENT_VERIFICATION', label: 'Documents' },
  { id: 'ASSET', label: 'Assets' },
];

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  const body = await res
    .json()
    .catch(() => ({ success: false, error: 'Invalid server response.' }));
  if (!res.ok || !body.success) {
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return body.data as T;
}

function formatDateTime(value: string | null | undefined): string {
  if (!value) return 'No expiry';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString('en-KE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

interface QrManagementWorkspaceProps {
  user: StaffUserAccount;
  onBack?: () => void;
}

export default function QrManagementWorkspace({
  user,
  onBack,
}: QrManagementWorkspaceProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [category, setCategory] = useState<QrCategory>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [summary, setSummary] = useState<any>(null);
  const [qrCodes, setQrCodes] = useState<any[]>([]);
  const [scanLogs, setScanLogs] = useState<any[]>([]);

  // Generate QR form state
  const [createForm, setCreateForm] = useState({
    type: 'STUDENT_ID' as Exclude<QrCategory, 'ALL'>,
    label: '',
    ownerUserId: '',
    ownerLabel: '',
    referenceId: '',
    referenceType: '',
    expiresInMinutes: '',
  });
  const [mintedResult, setMintedResult] = useState<{
    qrCode: any;
    token: string;
    dataUrl: string;
  } | null>(null);

  // Scan Validator state
  const [scanToken, setScanToken] = useState('');
  const [scanPurpose, setScanPurpose] = useState('VERIFICATION');
  const [scanResult, setScanResult] = useState<any>(null);

  // History panel state
  const [historyData, setHistoryData] = useState<{ qrCode: any; scanLogs: any[] } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (category !== 'ALL') qs.set('type', category);
      if (statusFilter !== 'ALL') qs.set('status', statusFilter);
      if (searchQuery.trim()) qs.set('search', searchQuery.trim());
      const data = await apiJson<any>(`/api/qr-codes?${qs.toString()}`);
      setSummary(data.summary);
      setQrCodes(data.qrCodes || []);
      setScanLogs(data.recentScanLogs || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load QR registry.');
    } finally {
      setLoading(false);
    }
  }, [category, statusFilter, searchQuery]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const buildSafeQrImage = async (token: string): Promise<string> => {
    const dataUrl = await QRCode.toDataURL(token, {
      width: 240,
      margin: 2,
      color: { dark: '#102D50', light: '#FFFFFF' },
      errorCorrectionLevel: 'M',
    });
    return dataUrl.startsWith('data:image/png;base64,') ? dataUrl : '';
  };

  const handleGenerateQr = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const expiresNum = createForm.expiresInMinutes.trim()
        ? Number(createForm.expiresInMinutes)
        : null;
      const res = await apiJson<{ qrCode: any; token: string }>('/api/qr-codes', {
        method: 'POST',
        body: JSON.stringify({
          type: createForm.type,
          label: createForm.label,
          ownerUserId: createForm.ownerUserId || null,
          ownerLabel: createForm.ownerLabel || null,
          referenceId: createForm.referenceId || null,
          referenceType: createForm.referenceType || null,
          expiresInMinutes: Number.isFinite(expiresNum) ? expiresNum : null,
        }),
      });
      const dataUrl = await buildSafeQrImage(res.token);
      setMintedResult({ qrCode: res.qrCode, token: res.token, dataUrl });
      setScanToken(res.token);
      setCreateForm((prev) => ({
        ...prev,
        label: '',
        ownerUserId: '',
        ownerLabel: '',
        referenceId: '',
        referenceType: '',
      }));
      setBanner({
        type: 'ok',
        text: `Generated cryptographic QR ${res.qrCode.code}. Save the token or QR image now — raw tokens are never stored on the server.`,
      });
      await loadData();
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to generate QR code.',
      });
    }
  };

  const handleScanValidate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const data = await apiJson<any>('/api/qr-codes/scan', {
        method: 'POST',
        body: JSON.stringify({
          token: scanToken.trim(),
          purpose: scanPurpose,
          deviceInfo: 'HIGHTECH Central QR Validator',
        }),
      });
      setScanResult(data);
      setBanner({
        type: 'ok',
        text: `QR scan verified (${data.qrCode?.code || 'VALID'}).`,
      });
      await loadData();
    } catch (err) {
      setScanResult(null);
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'QR scan rejected.',
      });
      await loadData();
    }
  };

  const handleRevoke = async (id: string, code: string) => {
    try {
      await apiJson(`/api/qr-codes/${id}/revoke`, {
        method: 'POST',
        body: JSON.stringify({ reason: `Revoked by ${user.fullName}` }),
      });
      setBanner({ type: 'ok', text: `Revoked QR code ${code}.` });
      await loadData();
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to revoke QR code.',
      });
    }
  };

  const handleRenew = async (id: string, code: string, qrType: string) => {
    try {
      const res = await apiJson<{ qrCode: any; token: string }>(
        `/api/qr-codes/${id}/renew`,
        {
          method: 'POST',
          body: JSON.stringify({
            expiresInMinutes: qrType === 'CLASS_ATTENDANCE' ? 10 : null,
          }),
        }
      );
      const dataUrl = await buildSafeQrImage(res.token);
      setMintedResult({ qrCode: res.qrCode, token: res.token, dataUrl });
      setScanToken(res.token);
      setBanner({
        type: 'ok',
        text: `Renewed ${code} with a rotated cryptographic token.`,
      });
      await loadData();
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to renew QR code.',
      });
    }
  };

  const handleInspectHistory = async (id: string) => {
    try {
      const data = await apiJson<{ qrCode: any; scanLogs: any[] }>(
        `/api/qr-codes/${id}/history`
      );
      setHistoryData(data);
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to fetch scan history.',
      });
    }
  };

  const handleCopyToken = async (token: string) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(token);
        setBanner({ type: 'ok', text: 'Copied one-time QR token to clipboard.' });
      }
    } catch {
      setBanner({ type: 'err', text: 'Clipboard access unavailable in this context.' });
    }
  };

  if (loading && !summary) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
        <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
          Loading Central QR-Code Management Hub...
        </p>
      </div>
    );
  }

  if (error && !summary) {
    return (
      <div className="rounded-2xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-6 space-y-3">
        <h2 className="text-base font-bold text-red-900 dark:text-red-300">
          Unable to load QR-Code Management Hub
        </h2>
        <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
        <button
          type="button"
          onClick={() => void loadData()}
          className="px-4 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#1769AA] dark:text-blue-400">
              Institutional Security &amp; Verification · {user.roleTitle}
            </p>
            <h1 className="text-2xl font-bold text-[#102D50] dark:text-white tracking-tight flex items-center gap-2.5">
              <QrCode size={24} className="text-[#1769AA] dark:text-blue-400" />
              <span>HIGHTECH Central QR-Code Management System</span>
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Tokenized SHA-256 verification across Student &amp; Staff IDs, Class Attendance,
              Examinations, Events, Library Loans, Official Documents, and Assets. Zero PII stored inside QR payloads.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void loadData()}
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <RefreshCw size={14} /> Refresh
            </button>
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="px-3.5 py-2 rounded-xl bg-[#102D50] text-white text-xs font-semibold hover:bg-[#173f6e] whitespace-nowrap shrink-0"
              >
                Role Dashboard
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Strip */}
        <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-1.5">
          {QR_CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#102D50] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {banner && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium flex items-center justify-between gap-4 ${
            banner.type === 'ok'
              ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
              : 'border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-200'
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="underline shrink-0">
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Strip */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[
            { label: 'Issued QR Records', value: summary.totalCodes, sub: 'Tokenized SHA-256 hashes' },
            { label: 'Active QR Codes', value: summary.activeCodes, sub: 'Ready for live scan' },
            { label: 'Revoked / Expired', value: summary.revokedCodes + summary.expiredCodes, sub: `${summary.revokedCodes} revoked · ${summary.expiredCodes} expired` },
            { label: 'Verified Scans', value: summary.successfulScans, sub: 'Audit logged' },
            { label: 'Blocked Scans', value: summary.blockedScans, sub: 'Duplicate / Expired / Invalid' },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
            >
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{kpi.label}</p>
              <p className="mt-2 text-2xl font-bold text-[#102D50] dark:text-white font-mono tabular-nums">
                {kpi.value}
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{kpi.sub}</p>
            </div>
          ))}
        </div>
      )}

      {/* Generator + Validator Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Generate QR Form + Visual Preview */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h2 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
            <Plus size={16} /> Generate Cryptographic QR Code
          </h2>
          <form onSubmit={handleGenerateQr} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="block">
                <span className="text-slate-600 dark:text-slate-400 font-medium">QR Category</span>
                <select
                  value={createForm.type}
                  onChange={(e) =>
                    setCreateForm({
                      ...createForm,
                      type: e.target.value as Exclude<QrCategory, 'ALL'>,
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  {QR_CATEGORIES.filter((c) => c.id !== 'ALL').map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-slate-600 dark:text-slate-400 font-medium">
                  Expiry (Minutes, optional)
                </span>
                <input
                  type="number"
                  min={1}
                  placeholder={createForm.type === 'CLASS_ATTENDANCE' ? '10 (default)' : 'Permanent'}
                  value={createForm.expiresInMinutes}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, expiresInMinutes: e.target.value })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-slate-900 dark:text-white"
                />
              </label>
            </div>
            <label className="block">
              <span className="text-slate-600 dark:text-slate-400 font-medium">
                QR Display Label
              </span>
              <input
                required
                value={createForm.label}
                onChange={(e) => setCreateForm({ ...createForm, label: e.target.value })}
                placeholder="e.g. Student ID — Amina Wanjiku / ICT 2101 Attendance"
                className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="block">
                <span className="text-slate-600 dark:text-slate-400 font-medium">
                  Owner Reg / Staff ID
                </span>
                <input
                  value={createForm.ownerUserId}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, ownerUserId: e.target.value })
                  }
                  placeholder="e.g. HCA/STU/2026/001"
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-slate-900 dark:text-white"
                />
              </label>
              <label className="block">
                <span className="text-slate-600 dark:text-slate-400 font-medium">
                  Linked Record ID (Session/Doc/Event)
                </span>
                <input
                  value={createForm.referenceId}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, referenceId: e.target.value })
                  }
                  placeholder="e.g. att-ses-002 or isess-001"
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-slate-900 dark:text-white"
                />
              </label>
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-[#102D50] text-white font-semibold hover:bg-[#173f6e] whitespace-nowrap shrink-0"
            >
              Mint Secure QR Code
            </button>
          </form>

          {mintedResult && (
            <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/60 dark:bg-blue-950/30 p-4 flex flex-col sm:flex-row items-center gap-4">
              {mintedResult.dataUrl && (
                <img
                  src={mintedResult.dataUrl}
                  alt={`QR Code ${mintedResult.qrCode.code}`}
                  className="w-36 h-36 rounded-lg border border-slate-200 bg-white p-1 shrink-0"
                />
              )}
              <div className="space-y-2 text-xs min-w-0 flex-1">
                <div className="font-mono font-bold text-[#102D50] dark:text-white">
                  {mintedResult.qrCode.code} · {mintedResult.qrCode.type}
                </div>
                <p className="text-slate-700 dark:text-slate-300">
                  {mintedResult.qrCode.label}
                </p>
                <p className="text-slate-500 dark:text-slate-400">
                  Expires: {formatDateTime(mintedResult.qrCode.expiresAt)}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <code className="px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-slate-800 dark:text-slate-200 truncate max-w-full">
                    {mintedResult.token}
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleCopyToken(mintedResult.token)}
                    className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <Copy size={12} /> Copy
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Live Scan Validator */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h2 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
            <ScanLine size={16} /> Live QR Scan Validator &amp; Audit Logger
          </h2>
          <form onSubmit={handleScanValidate} className="space-y-3 text-xs">
            <label className="block">
              <span className="text-slate-600 dark:text-slate-400 font-medium">
                QR Token Payload
              </span>
              <input
                required
                value={scanToken}
                onChange={(e) => setScanToken(e.target.value)}
                placeholder="Paste scanned opaque QR token..."
                className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-slate-900 dark:text-white"
              />
            </label>
            <div className="flex flex-wrap items-end gap-2.5">
              <label className="flex-1 min-w-[180px] block">
                <span className="text-slate-600 dark:text-slate-400 font-medium">
                  Verification Purpose
                </span>
                <select
                  value={scanPurpose}
                  onChange={(e) => setScanPurpose(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  <option value="VERIFICATION">Identity / Credential Verification</option>
                  <option value="EXAM_VERIFICATION">Examination Room Check-In</option>
                  <option value="ATTENDANCE_CHECK_IN">Class Attendance Check-In</option>
                  <option value="EVENT_CHECKIN">Campus Event Check-In</option>
                  <option value="DOCUMENT_VERIFY">Document Authenticity</option>
                  <option value="ASSET_AUDIT">Library / Asset Inspection</option>
                </select>
              </label>
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-[#1769AA] text-white font-semibold hover:bg-[#12558a] whitespace-nowrap shrink-0"
              >
                Validate &amp; Record Scan
              </button>
            </div>
          </form>

          {scanResult && (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 p-4 space-y-1.5 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 size={15} /> Scan Verified ({scanResult.qrCode?.type})
              </div>
              <p className="font-mono text-emerald-900 dark:text-emerald-200">
                Code: {scanResult.qrCode?.code} · Log: {scanResult.scanLog?.detail}
              </p>
              {scanResult.verification && (
                <p className="text-slate-700 dark:text-slate-300">
                  {scanResult.verification.fullName ||
                    scanResult.verification.title ||
                    scanResult.verification.label ||
                    'Verified institutional record'}
                </p>
              )}
            </div>
          )}

          {historyData && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <strong className="text-[#102D50] dark:text-white font-mono">
                  Audit History: {historyData.qrCode.code} ({historyData.scanLogs.length} scan(s))
                </strong>
                <button
                  type="button"
                  onClick={() => setHistoryData(null)}
                  className="text-slate-500 hover:underline"
                >
                  Close
                </button>
              </div>
              {historyData.scanLogs.length === 0 ? (
                <p className="text-slate-500">No scans recorded for this QR code yet.</p>
              ) : (
                <div className="space-y-1 max-h-36 overflow-y-auto">
                  {historyData.scanLogs.map((l) => (
                    <div
                      key={l.id}
                      className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700 py-1"
                    >
                      <span className="font-mono font-semibold">{l.status}</span>
                      <span className="truncate flex-1">{l.detail}</span>
                      <span className="text-slate-500 shrink-0">{formatDateTime(l.scannedAt)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Central QR Registry Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
            <ShieldCheck size={16} /> Central QR Registry ({qrCodes.length})
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="relative">
              <Search
                size={14}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search code, owner, reference..."
                className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="REVOKED">REVOKED</option>
              <option value="EXPIRED">EXPIRED</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                <th className="py-2.5 pr-4">QR Code</th>
                <th className="py-2.5 pr-4">Type</th>
                <th className="py-2.5 pr-4">Label &amp; Owner</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5 pr-4">Expiry</th>
                <th className="py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {qrCodes.map((qr) => (
                <tr key={qr.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="py-3 pr-4 font-mono font-bold text-[#102D50] dark:text-white whitespace-nowrap">
                    {qr.code}
                  </td>
                  <td className="py-3 pr-4 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {qr.type}
                  </td>
                  <td className="py-3 pr-4">
                    <div className="font-semibold text-slate-900 dark:text-white">{qr.label}</div>
                    <div className="text-slate-500 dark:text-slate-400 font-mono">
                      {qr.ownerLabel || qr.ownerUserId || qr.referenceId || 'Institutional'}
                    </div>
                  </td>
                  <td className="py-3 pr-4 whitespace-nowrap font-mono font-bold">
                    <span
                      className={
                        qr.status === 'ACTIVE'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : qr.status === 'REVOKED'
                          ? 'text-red-700 dark:text-red-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }
                    >
                      {qr.status}
                    </span>
                  </td>
                  <td className="py-3 pr-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1">
                      <Clock size={12} /> {formatDateTime(qr.expiresAt)}
                    </span>
                  </td>
                  <td className="py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleInspectHistory(qr.id)}
                        className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold flex items-center gap-1"
                      >
                        <History size={12} /> History
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRenew(qr.id, qr.code, qr.type)}
                        className="px-2.5 py-1 rounded-lg border border-blue-300 dark:border-blue-800 text-[#1769AA] dark:text-blue-400 font-semibold flex items-center gap-1"
                      >
                        <RotateCcw size={12} /> Renew
                      </button>
                      {qr.status === 'ACTIVE' && (
                        <button
                          type="button"
                          onClick={() => void handleRevoke(qr.id, qr.code)}
                          className="px-2.5 py-1 rounded-lg border border-red-300 dark:border-red-800 text-red-700 dark:text-red-400 font-semibold flex items-center gap-1"
                        >
                          <XCircle size={12} /> Revoke
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Scan Audit Log */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <h2 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
          <ShieldAlert size={16} /> Recent QR Scan Audit Log ({scanLogs.length})
        </h2>
        <div className="space-y-2 text-xs">
          {scanLogs.slice(0, 15).map((log) => (
            <div
              key={log.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2 font-mono">
                  <span
                    className={`font-bold ${
                      log.status === 'SUCCESS'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : log.status === 'DUPLICATE'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-red-700 dark:text-red-400'
                    }`}
                  >
                    {log.status}
                  </span>
                  <span className="text-slate-700 dark:text-slate-300">{log.code || 'UNBOUND'}</span>
                  <span className="text-slate-500">· {log.type}</span>
                  <span className="text-slate-500">· {log.scannedByName} ({log.scannedByRole})</span>
                </div>
                <p className="text-slate-700 dark:text-slate-300">{log.detail}</p>
              </div>
              <div className="text-slate-500 dark:text-slate-400 font-mono shrink-0 flex items-center gap-1">
                {log.status !== 'SUCCESS' && <AlertTriangle size={12} className="text-amber-600" />}
                <span>{formatDateTime(log.scannedAt)}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
