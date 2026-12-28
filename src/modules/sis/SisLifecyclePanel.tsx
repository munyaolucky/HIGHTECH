import React, { useCallback, useEffect, useState } from 'react';
import {
  Search,
  RefreshCw,
  ArrowRightLeft,
  CreditCard,
  Upload,
  CheckCircle2,
  ShieldAlert,
} from 'lucide-react';
import { portalApiJson } from '../../lib/portalApi';

interface DirectoryStudent {
  studentKey: string;
  registrationNumber: string;
  fullName: string;
  maskedIdentifier: string;
  campusId: string;
  campusName: string;
  programmeName: string;
  intake: string;
  status: string;
}

interface LifecycleReq {
  id: string;
  registrationNumber: string;
  studentName: string;
  action: string;
  fromStatus: string;
  toStatus: string;
  reason: string;
  status: string;
  requestedByName: string;
}

interface IdCardItem {
  id: string;
  cardNumber: string;
  registrationNumber: string;
  studentName: string;
  campusName: string;
  status: string;
  expiresAt: string;
  verificationToken: string;
}

export default function SisLifecyclePanel() {
  const [subTab, setSubTab] = useState<'directory' | 'lifecycle' | 'id_cards' | 'import'>('directory');
  const [search, setSearch] = useState('');
  const [students, setStudents] = useState<DirectoryStudent[]>([]);
  const [requests, setRequests] = useState<LifecycleReq[]>([]);
  const [idCards, setIdCards] = useState<IdCardItem[]>([]);
  const [csvText, setCsvText] = useState(
    'registrationNumber,fullName,email,campusId,programmeName,intake\n'
  );
  const [importPreview, setImportPreview] = useState<{
    totalRows: number;
    validCount: number;
    duplicateCount: number;
    errorCount: number;
  } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    const res = await portalApiJson<{ items: DirectoryStudent[] }>(
      `/api/sis-management/students?${params.toString()}`
    );
    if (res.ok && res.data?.items) setStudents(res.data.items);
    else if (res.error) setNotice(res.error);
    setLoading(false);
  }, [search]);

  const loadLifecycle = useCallback(async () => {
    const res = await portalApiJson<LifecycleReq[]>('/api/sis-management/lifecycle/requests');
    if (res.ok && Array.isArray(res.data)) setRequests(res.data);
  }, []);

  const loadIdCards = useCallback(async () => {
    const res = await portalApiJson<IdCardItem[]>('/api/sis-management/id-cards');
    if (res.ok && Array.isArray(res.data)) setIdCards(res.data);
  }, []);

  useEffect(() => {
    if (subTab === 'directory') void loadDirectory();
    if (subTab === 'lifecycle') void loadLifecycle();
    if (subTab === 'id_cards') void loadIdCards();
  }, [subTab, loadDirectory, loadLifecycle, loadIdCards]);

  const reviewRequest = async (id: string, decision: 'APPROVED' | 'REJECTED') => {
    setNotice(null);
    const res = await portalApiJson(`/api/sis-management/lifecycle/requests/${id}/review`, {
      method: 'POST',
      body: { decision },
    });
    if (!res.ok) {
      setNotice(res.error || 'Could not process lifecycle decision.');
      return;
    }
    setNotice(`Lifecycle request ${decision.toLowerCase()}.`);
    void loadLifecycle();
  };

  const issueCard = async (studentKey: string) => {
    setNotice(null);
    const res = await portalApiJson<IdCardItem>('/api/sis-management/id-cards', {
      method: 'POST',
      body: { studentKey, validityMonths: 12 },
    });
    if (!res.ok) {
      setNotice(res.error || 'Unable to issue student ID card.');
      return;
    }
    setNotice(`Issued ID card ${res.data?.cardNumber ?? ''}.`);
    void loadIdCards();
  };

  const handlePreviewCsv = async () => {
    setNotice(null);
    const res = await portalApiJson<{
      totalRows: number;
      validCount: number;
      duplicateCount: number;
      errorCount: number;
    }>('/api/sis-management/import/preview', {
      method: 'POST',
      body: { csvText },
    });
    if (!res.ok) {
      setNotice(res.error || 'CSV preview failed.');
      return;
    }
    setImportPreview(res.data ?? null);
  };

  const handleConfirmCsv = async () => {
    setNotice(null);
    const batchId = `batch-${Date.now()}`;
    const res = await portalApiJson<{ batch: { createdCount: number; skippedCount: number } }>(
      '/api/sis-management/import/confirm',
      {
        method: 'POST',
        body: { importBatchId: batchId, csvText },
      }
    );
    if (!res.ok) {
      setNotice(res.error || 'CSV import failed.');
      return;
    }
    setNotice(
      `Import complete: ${res.data?.batch.createdCount ?? 0} created, ${
        res.data?.batch.skippedCount ?? 0
      } skipped.`
    );
    setImportPreview(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSubTab('directory')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold border ${
            subTab === 'directory'
              ? 'bg-[#153B70] text-white border-[#153B70]'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
        >
          Student Directory
        </button>
        <button
          type="button"
          onClick={() => setSubTab('lifecycle')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 ${
            subTab === 'lifecycle'
              ? 'bg-[#153B70] text-white border-[#153B70]'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <ArrowRightLeft size={13} /> Lifecycle Approvals
        </button>
        <button
          type="button"
          onClick={() => setSubTab('id_cards')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 ${
            subTab === 'id_cards'
              ? 'bg-[#153B70] text-white border-[#153B70]'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <CreditCard size={13} /> Student ID Cards
        </button>
        <button
          type="button"
          onClick={() => setSubTab('import')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 ${
            subTab === 'import'
              ? 'bg-[#153B70] text-white border-[#153B70]'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Upload size={13} /> Bulk CSV Import
        </button>
      </div>

      {notice && (
        <div className="rounded-xl bg-blue-50 border border-blue-200 px-3 py-2 text-xs text-blue-900 font-medium flex items-center gap-2">
          <CheckCircle2 size={14} className="shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {subTab === 'directory' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, reg no, programme, or intake..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#153B70]"
              />
            </div>
            <button
              type="button"
              onClick={() => void loadDirectory()}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
            >
              <RefreshCw size={13} /> Search
            </button>
          </div>

          {loading ? (
            <div className="p-8 text-center text-xs text-slate-500">Searching student records...</div>
          ) : students.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">No matching students found.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="p-3 font-bold">Reg No</th>
                    <th className="p-3 font-bold">Student</th>
                    <th className="p-3 font-bold">Masked ID</th>
                    <th className="p-3 font-bold">Programme</th>
                    <th className="p-3 font-bold">Campus</th>
                    <th className="p-3 font-bold">Status</th>
                    <th className="p-3 font-bold text-right">ID Card</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.map((s) => (
                    <tr key={s.studentKey} className="hover:bg-slate-50">
                      <td className="p-3 font-mono font-bold text-slate-800">{s.registrationNumber}</td>
                      <td className="p-3 font-semibold text-slate-900">{s.fullName}</td>
                      <td className="p-3 font-mono text-slate-500">{s.maskedIdentifier}</td>
                      <td className="p-3 text-slate-700">{s.programmeName}</td>
                      <td className="p-3 text-slate-600">{s.campusName}</td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold text-[10px]">
                          {s.status}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        <button
                          type="button"
                          onClick={() => void issueCard(s.studentKey)}
                          className="px-2.5 py-1 rounded-lg bg-[#153B70] hover:bg-[#0d274d] text-white font-bold text-[11px]"
                        >
                          Issue ID
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {subTab === 'lifecycle' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <h4 className="text-sm font-bold text-slate-900">Lifecycle Transition Queue</h4>
            <button
              type="button"
              onClick={() => void loadLifecycle()}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              Refresh
            </button>
          </div>
          {requests.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No lifecycle transition requests logged yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {requests.map((r) => (
                <div
                  key={r.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900">
                      {r.studentName} <span className="font-mono text-slate-500">({r.registrationNumber})</span>
                    </div>
                    <div className="text-slate-600 mt-0.5">
                      {r.action}: {r.fromStatus} &rarr; {r.toStatus} · {r.reason}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {r.status === 'PENDING' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void reviewRequest(r.id, 'APPROVED')}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => void reviewRequest(r.id, 'REJECTED')}
                          className="px-2.5 py-1 rounded-lg bg-red-600 text-white font-bold"
                        >
                          Reject
                        </button>
                      </>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-slate-100 font-bold text-slate-700">
                        {r.status}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === 'id_cards' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <h4 className="text-sm font-bold text-slate-900">Issued Digital Student ID Cards</h4>
            <button
              type="button"
              onClick={() => void loadIdCards()}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              Refresh
            </button>
          </div>
          {idCards.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No student ID cards issued yet. Issue cards from the Student Directory tab.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {idCards.map((c) => (
                <div
                  key={c.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900">
                      {c.cardNumber} — {c.studentName}
                    </div>
                    <div className="text-slate-500 font-mono text-[11px]">
                      {c.registrationNumber} · {c.campusName} · Expires{' '}
                      {new Date(c.expiresAt).toLocaleDateString()}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded font-bold text-[10px] self-start sm:self-auto ${
                      c.status === 'ACTIVE'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-red-50 text-red-700 border border-red-200'
                    }`}
                  >
                    {c.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === 'import' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div>
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <ShieldAlert size={16} className="text-[#153B70]" />
              Safe Bulk Student CSV Import (max 5,000 rows)
            </h4>
            <p className="text-xs text-slate-600 mt-1">
              Preview validates duplicates and malformed rows first. Existing student identities
              are never overwritten.
            </p>
          </div>
          <textarea
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            rows={6}
            className="w-full rounded-xl border border-slate-300 p-3 font-mono text-xs focus:outline-none focus:border-[#153B70]"
          />
          {importPreview && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Total</div>
                <div className="text-lg font-bold text-slate-900">{importPreview.totalRows}</div>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <div className="text-emerald-700">Valid</div>
                <div className="text-lg font-bold text-emerald-800">{importPreview.validCount}</div>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                <div className="text-amber-700">Duplicates</div>
                <div className="text-lg font-bold text-amber-800">{importPreview.duplicateCount}</div>
              </div>
              <div className="p-3 rounded-xl bg-red-50 border border-red-200">
                <div className="text-red-700">Errors</div>
                <div className="text-lg font-bold text-red-800">{importPreview.errorCount}</div>
              </div>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handlePreviewCsv()}
              className="px-4 py-2 rounded-xl border border-[#153B70] text-[#153B70] text-xs font-bold hover:bg-blue-50"
            >
              Preview &amp; Validate
            </button>
            <button
              type="button"
              disabled={!importPreview || importPreview.validCount === 0}
              onClick={() => void handleConfirmCsv()}
              className="px-4 py-2 rounded-xl bg-[#153B70] text-white text-xs font-bold hover:bg-[#0d274d] disabled:opacity-50"
            >
              Confirm Import
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
