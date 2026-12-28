import React, { useCallback, useEffect, useState } from 'react';
import { Users, ShieldCheck, Clock, Wallet, RefreshCw } from 'lucide-react';
import { portalApiJson } from '../../lib/portalApi';
import LinkStudentForm from './LinkStudentForm';

interface LinkedChild {
  linkId: string;
  studentRegistrationNumber: string;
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
  studentName: string | null;
  programmeName: string | null;
  campusName: string | null;
  studentStatus: string | null;
  feeSummary: {
    totalFeesKes: number;
    totalPaidKes: number;
    balanceKes: number;
  } | null;
}

interface PendingLink {
  id: string;
  studentRegistrationNumber: string;
  relationship: string;
  status: string;
  requestedAt: string;
  reviewNotes?: string;
}

interface ParentDashboardPayload {
  approvedChildren: LinkedChild[];
  pendingRequests: PendingLink[];
}

export default function ParentDashboard() {
  const [data, setData] = useState<ParentDashboardPayload>({
    approvedChildren: [],
    pendingRequests: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await portalApiJson<ParentDashboardPayload>('/api/parent-portal/dashboard');
    if (res.ok && res.data) {
      setData(res.data);
    } else if (res.error) {
      setError(res.error);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Users size={20} className="text-[#153B70]" />
            Parent &amp; Guardian Verified Links
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Only Academic Registry–approved student links display records below, scoped strictly
            to your granted permissions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadDashboard()}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 self-start sm:self-auto"
        >
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 text-amber-800 px-4 py-3 text-xs font-medium">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
          Loading approved student links...
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.approvedChildren.length === 0 ? (
              <div className="md:col-span-2 bg-slate-50 rounded-2xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-600">
                No approved student links yet. Submit a verification request below to link your
                child or sponsored student.
              </div>
            ) : (
              data.approvedChildren.map((child) => (
                <div
                  key={child.linkId}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-slate-900">
                        {child.studentName || child.studentRegistrationNumber}
                      </div>
                      <div className="text-xs font-mono text-slate-500">
                        {child.studentRegistrationNumber}
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <ShieldCheck size={12} /> {child.relationship}
                    </span>
                  </div>

                  {child.programmeName && (
                    <div className="text-xs text-slate-700">
                      <span className="font-semibold">Programme:</span> {child.programmeName}
                    </div>
                  )}
                  {child.campusName && (
                    <div className="text-xs text-slate-600">
                      <span className="font-semibold">Campus:</span> {child.campusName}
                    </div>
                  )}
                  {child.studentStatus && (
                    <div className="text-xs text-slate-600">
                      <span className="font-semibold">Academic Status:</span> {child.studentStatus}
                    </div>
                  )}

                  {child.permissions.viewFees && child.feeSummary && (
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1">
                      <div className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                        <Wallet size={13} className="text-[#153B70]" /> Fee Account Summary
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div>
                          <div className="text-[10px] text-slate-500">Billed</div>
                          <div className="font-bold text-slate-800">
                            KES {child.feeSummary.totalFeesKes.toLocaleString()}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-500">Paid</div>
                          <div className="font-bold text-emerald-700">
                            KES {child.feeSummary.totalPaidKes.toLocaleString()}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-500">Balance</div>
                          <div className="font-bold text-slate-900">
                            KES {child.feeSummary.balanceKes.toLocaleString()}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1.5 pt-1 text-[10px] font-semibold text-slate-600">
                    {child.permissions.viewAttendance && (
                      <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800">Attendance</span>
                    )}
                    {child.permissions.viewResults && (
                      <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800">Results</span>
                    )}
                    {child.permissions.viewFees && (
                      <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800">Fees</span>
                    )}
                    {child.permissions.makePayments && (
                      <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800">Payments Authorized</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {data.pendingRequests.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Clock size={16} className="text-amber-600" />
                Link Verification Requests
              </h3>
              <div className="divide-y divide-slate-100">
                {data.pendingRequests.map((req) => (
                  <div
                    key={req.id}
                    className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-mono font-bold text-slate-800">
                        {req.studentRegistrationNumber}
                      </span>{' '}
                      <span className="text-slate-500">({req.relationship})</span>
                      {req.reviewNotes && (
                        <div className="text-[11px] text-slate-500 mt-0.5">{req.reviewNotes}</div>
                      )}
                    </div>
                    <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 font-bold text-[11px] self-start sm:self-auto">
                      {req.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <LinkStudentForm onSubmitted={() => void loadDashboard()} />
    </div>
  );
}
