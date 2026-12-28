import React, { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, Check, X, Ban, RefreshCw } from 'lucide-react';
import { portalApiJson } from '../../lib/portalApi';

interface AdminParentLink {
  id: string;
  parentName: string;
  parentEmail: string;
  studentRegistrationNumber: string;
  studentName: string | null;
  relationship: string;
  status: string;
  permissions: {
    viewProfile: boolean;
    viewAttendance: boolean;
    viewAcademicProgress: boolean;
    viewResults: boolean;
    viewFees: boolean;
    makePayments: boolean;
    receiveNotifications: boolean;
  };
  requestedAt: string;
}

export default function ParentLinkApprovalPanel() {
  const [items, setItems] = useState<AdminParentLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadLinks = useCallback(async () => {
    setLoading(true);
    const res = await portalApiJson<AdminParentLink[]>('/api/parent-portal/admin/link-requests');
    if (res.ok && Array.isArray(res.data)) {
      setItems(res.data);
    } else if (res.error) {
      setNotice(res.error);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadLinks();
  }, [loadLinks]);

  const act = async (
    requestId: string,
    decision: 'APPROVED' | 'REJECTED' | 'REVOKED',
    includeResults = false
  ) => {
    setBusyId(requestId);
    setNotice(null);
    const res = await portalApiJson(`/api/parent-portal/admin/link-requests/${requestId}/review`, {
      method: 'POST',
      body: {
        decision,
        permissions: decision === 'APPROVED' ? { viewResults: includeResults } : undefined,
      },
    });
    setBusyId(null);
    if (!res.ok) {
      setNotice(res.error || 'Action could not be completed.');
      return;
    }
    setNotice(`Parent link request marked ${decision}.`);
    void loadLinks();
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="p-4 sm:p-5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck size={17} className="text-[#153B70]" />
            Parent &amp; Guardian Link Approvals
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Verify guardian identity before approving access. Sponsors default to finance-only
            visibility.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadLinks()}
          className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1"
        >
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      {notice && (
        <div className="m-4 rounded-xl bg-blue-50 border border-blue-200 px-3 py-2 text-xs text-blue-900 font-medium">
          {notice}
        </div>
      )}

      {loading ? (
        <div className="p-8 text-center text-xs text-slate-500">Loading parent link requests...</div>
      ) : items.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-500">
          No parent or sponsor link requests found.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="p-3 font-bold">Guardian / Sponsor</th>
                <th className="p-3 font-bold">Student Reg No</th>
                <th className="p-3 font-bold">Relationship</th>
                <th className="p-3 font-bold">Status</th>
                <th className="p-3 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="p-3">
                    <div className="font-bold text-slate-900">{item.parentName}</div>
                    <div className="text-[11px] text-slate-500">{item.parentEmail}</div>
                  </td>
                  <td className="p-3 font-mono">
                    <div className="font-semibold text-slate-800">
                      {item.studentRegistrationNumber}
                    </div>
                    {item.studentName && (
                      <div className="font-sans text-[11px] text-slate-500">{item.studentName}</div>
                    )}
                  </td>
                  <td className="p-3">{item.relationship}</td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold text-[10px]">
                      {item.status}
                    </span>
                  </td>
                  <td className="p-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {item.status !== 'APPROVED' && item.status !== 'REVOKED' && (
                        <>
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => void act(item.id, 'APPROVED', false)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1"
                          >
                            <Check size={12} /> Approve
                          </button>
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => void act(item.id, 'REJECTED')}
                            className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold inline-flex items-center gap-1"
                          >
                            <X size={12} /> Reject
                          </button>
                        </>
                      )}
                      {item.status === 'APPROVED' && (
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => void act(item.id, 'REVOKED')}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-900 text-white font-bold inline-flex items-center gap-1"
                        >
                          <Ban size={12} /> Revoke
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
