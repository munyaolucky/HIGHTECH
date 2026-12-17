import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Globe,
  Layers,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';

interface MultiBodyCertificationWorkspaceProps {
  onRefreshParent?: () => void;
  onNotify?: (type: 'ok' | 'err', text: string) => void;
}

type SubView = 'bodies' | 'qualifications' | 'reviews' | 'pathways';

const BODY_CATEGORIES = [
  'INTERNAL',
  'INTERNATIONAL',
  'PROFESSIONAL',
  'REGULATORY',
  'INDUSTRY',
  'OTHER',
] as const;

const REQUIREMENT_TYPES = [
  'COURSE_UNIT',
  'CREDIT_TOTAL',
  'EXTERNAL_EXAM',
  'PRACTICAL_ASSESSMENT',
  'PROJECT',
  'ATTENDANCE',
  'WORK_EXPERIENCE',
  'DOCUMENT',
  'COMPETENCY',
  'APPROVAL',
] as const;

async function mbApi<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  const body = await res.json().catch(() => ({ success: false, error: 'Invalid response.' }));
  if (!res.ok || !body.success) {
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return body.data as T;
}

export default function MultiBodyCertificationWorkspace({
  onRefreshParent,
  onNotify,
}: MultiBodyCertificationWorkspaceProps) {
  const [subView, setSubView] = useState<SubView>('bodies');
  const [loading, setLoading] = useState(true);
  const [localBanner, setLocalBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [bodies, setBodies] = useState<any[]>([]);
  const [qualifications, setQualifications] = useState<any[]>([]);
  const [selectedQualId, setSelectedQualId] = useState<string>('');
  const [studentQuals, setStudentQuals] = useState<any[]>([]);
  const [selectedSqId, setSelectedSqId] = useState<string>('');
  const [eligibilityEval, setEligibilityEval] = useState<any>(null);
  const [pathways, setPathways] = useState<any[]>([]);
  const [selectedPathwayDetail, setSelectedPathwayDetail] = useState<any>(null);

  // Forms
  const [newBody, setNewBody] = useState({
    code: '',
    name: '',
    shortName: '',
    category: 'INDUSTRY' as (typeof BODY_CATEGORIES)[number],
    country: 'Kenya',
    description: '',
    isInternal: false,
  });

  const [newQual, setNewQual] = useState({
    awardingBodyId: '',
    code: '',
    title: '',
    level: 'Certificate',
    category: 'Digital Literacy & Tech',
    totalCredits: 12,
    minimumPassMark: 65,
    requiresHumanApproval: true,
    certificateTitle: '',
  });

  const [newReq, setNewReq] = useState({
    code: '',
    title: '',
    requirementType: 'PRACTICAL_ASSESSMENT' as (typeof REQUIREMENT_TYPES)[number],
    isMandatory: true,
    minimumScore: 70,
    credits: 3,
  });

  const [enrollForm, setEnrollForm] = useState({
    studentRegNo: 'HCA/STU/2026/001',
    qualificationId: '',
  });

  const [waiveReasonMap, setWaiveReasonMap] = useState<Record<string, string>>({});
  const [reviewNoteMap, setReviewNoteMap] = useState<Record<string, string>>({});
  const [reviewScoreMap, setReviewScoreMap] = useState<Record<string, string>>({});

  const [newPathway, setNewPathway] = useState({
    awardingBodyId: '',
    qualificationId: '',
    code: '',
    title: '',
    level: 'Intermediate',
    estimatedHours: 10,
    status: 'PUBLISHED' as 'DRAFT' | 'PUBLISHED',
    description: '',
  });

  const [newModule, setNewModule] = useState({
    pathwayId: '',
    code: '',
    title: '',
    unlockXpRequired: 0,
    estimatedMinutes: 35,
  });

  const [newLesson, setNewLesson] = useState({
    moduleId: '',
    code: '',
    title: '',
    xpReward: 25,
    estimatedMinutes: 15,
    summary: '',
    isPublished: true,
  });

  const notify = (type: 'ok' | 'err', text: string) => {
    setLocalBanner({ type, text });
    onNotify?.(type, text);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [bData, qData, sqData, pData] = await Promise.all([
        mbApi<any[]>('/api/awarding-bodies'),
        mbApi<any[]>('/api/qualifications'),
        mbApi<any[]>('/api/student-qualifications').catch(() => []),
        mbApi<any[]>('/api/learning/pathways?includeDrafts=true').catch(() => []),
      ]);
      setBodies(bData);
      setQualifications(qData);
      setStudentQuals(sqData);
      setPathways(pData);

      if (!selectedQualId && qData.length > 0) {
        setSelectedQualId(qData[0].id);
      }
      if (!newQual.awardingBodyId && bData.length > 0) {
        setNewQual((prev) => ({ ...prev, awardingBodyId: bData[0].id }));
      }
      if (!newPathway.awardingBodyId && bData.length > 0) {
        setNewPathway((prev) => ({ ...prev, awardingBodyId: bData[0].id }));
      }
      if (!enrollForm.qualificationId && qData.length > 0) {
        const activeQ = qData.find((q) => q.status === 'ACTIVE') || qData[0];
        setEnrollForm((prev) => ({ ...prev, qualificationId: activeQ.id }));
      }
      if (!selectedSqId && sqData.length > 0) {
        setSelectedSqId(sqData[0].id);
      }
    } catch (err) {
      setLocalBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to load multi-body certification data.',
      });
    } finally {
      setLoading(false);
    }
  }, [selectedQualId, selectedSqId, newQual.awardingBodyId, newPathway.awardingBodyId, enrollForm.qualificationId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const loadPathwayDetail = async (pathwayId: string) => {
    try {
      const detail = await mbApi<any>(`/api/learning/pathways/${encodeURIComponent(pathwayId)}`);
      setSelectedPathwayDetail(detail);
      setNewModule((prev) => ({ ...prev, pathwayId: detail.id }));
      if (detail.modules?.[0]) {
        setNewLesson((prev) => ({ ...prev, moduleId: detail.modules[0].id }));
      }
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Unable to load pathway modules.');
    }
  };

  const handleEvaluateStudentQualification = async (sqId: string) => {
    setSelectedSqId(sqId);
    try {
      const res = await mbApi<any>(`/api/student-qualifications/${encodeURIComponent(sqId)}/eligibility`);
      setEligibilityEval(res);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Eligibility evaluation failed.');
    }
  };

  const selectedQual = qualifications.find((q) => q.id === selectedQualId) || qualifications[0] || null;
  const selectedSq = studentQuals.find((s) => s.id === selectedSqId) || studentQuals[0] || null;

  return (
    <div className="space-y-6">
      {/* Header Strip & Sub-navigation */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#1769AA] dark:text-blue-400">
              Configurable Multi-Body Certification &amp; Adaptive Learning Engine
            </p>
            <h2 className="text-lg font-bold text-[#102D50] dark:text-white">
              Awarding Bodies, Qualifications, Evidence Review &amp; Learning Pathways
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Configure internal and external awarding frameworks (HIGHTECH, ICDL, KASNEB, TVET CDACC, NITA),
              manage typed qualification requirements, audit candidate evidence, and author interactive pathways.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start"
          >
            <RefreshCw size={14} /> Refresh Framework
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Awarding Bodies', val: bodies.length, sub: `${bodies.filter((b) => b.status === 'ACTIVE').length} active` },
            { label: 'Qualifications', val: qualifications.length, sub: `${qualifications.filter((q) => q.status === 'ACTIVE').length} published` },
            { label: 'Candidate Enrollments', val: studentQuals.length, sub: `${studentQuals.filter((s) => s.status === 'CERTIFIED').length} certified` },
            { label: 'Learning Pathways', val: pathways.length, sub: `${pathways.filter((p) => p.status === 'PUBLISHED').length} published` },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3.5"
            >
              <span className="text-xs text-slate-500 dark:text-slate-400 block">{stat.label}</span>
              <strong className="text-xl font-bold font-mono tabular-nums text-[#102D50] dark:text-white">
                {stat.val}
              </strong>
              <span className="block text-[11px] text-slate-600 dark:text-slate-400">{stat.sub}</span>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5 pt-3 border-t border-slate-200 dark:border-slate-800">
          {[
            { id: 'bodies' as SubView, label: 'Awarding Bodies', icon: Globe },
            { id: 'qualifications' as SubView, label: 'Qualifications & Requirements', icon: Layers },
            { id: 'reviews' as SubView, label: 'Evidence Review & Issuance', icon: ClipboardCheck },
            { id: 'pathways' as SubView, label: 'Learning Pathways Authoring', icon: Compass },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubView(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition ${
                  active
                    ? 'bg-[#102D50] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Icon size={14} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {localBanner && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium flex items-center justify-between gap-4 ${
            localBanner.type === 'ok'
              ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
              : 'border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-200'
          }`}
        >
          <span>{localBanner.text}</span>
          <button type="button" onClick={() => setLocalBanner(null)} className="underline shrink-0">
            Dismiss
          </button>
        </div>
      )}

      {loading && bodies.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
          Loading awarding body registry and qualification definitions...
        </div>
      ) : null}

      {/* ====================================================================
          1. AWARDING BODIES
          ==================================================================== */}
      {subView === 'bodies' && (
        <div className="grid grid-cols-1 xl:grid-cols-[1.4fr_1fr] gap-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
              <Globe size={16} /> Registered Awarding &amp; Certification Bodies ({bodies.length})
            </h3>
            <div className="space-y-3 text-xs">
              {bodies.map((b) => (
                <div
                  key={b.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-[#1769AA] dark:text-blue-400">
                        {b.code}
                      </span>
                      <strong className="text-sm text-slate-900 dark:text-white">{b.name}</strong>
                      <span className="px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                        {b.category}
                      </span>
                      {b.isInternal && (
                        <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300 font-semibold text-[11px]">
                          Internal Institutional
                        </span>
                      )}
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">{b.description}</p>
                    <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      Country: {b.country} · Ref: {b.accreditationRef || 'Configured'} · Status:{' '}
                      <strong
                        className={
                          b.status === 'ACTIVE'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }
                      >
                        {b.status}
                      </strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {b.status !== 'ACTIVE' ? (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await mbApi(`/api/awarding-bodies/${encodeURIComponent(b.id)}/status`, {
                              method: 'PATCH',
                              body: JSON.stringify({ status: 'ACTIVE' }),
                            });
                            notify('ok', `Activated ${b.name}.`);
                            await loadData();
                          } catch (err) {
                            notify('err', err instanceof Error ? err.message : 'Status update failed.');
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold whitespace-nowrap shrink-0"
                      >
                        Activate
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await mbApi(`/api/awarding-bodies/${encodeURIComponent(b.id)}/status`, {
                              method: 'PATCH',
                              body: JSON.stringify({ status: 'SUSPENDED' }),
                            });
                            notify('ok', `Suspended ${b.name}.`);
                            await loadData();
                          } catch (err) {
                            notify('err', err instanceof Error ? err.message : 'Status update failed.');
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 font-semibold whitespace-nowrap shrink-0"
                      >
                        Suspend
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await mbApi('/api/awarding-bodies', {
                  method: 'POST',
                  body: JSON.stringify(newBody),
                });
                notify('ok', `Registered awarding body ${newBody.code.toUpperCase()}.`);
                setNewBody({
                  code: '',
                  name: '',
                  shortName: '',
                  category: 'INDUSTRY',
                  country: 'Kenya',
                  description: '',
                  isInternal: false,
                });
                await loadData();
              } catch (err) {
                notify('err', err instanceof Error ? err.message : 'Failed to create awarding body.');
              }
            }}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs self-start"
          >
            <h3 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
              <Plus size={16} /> Register New Awarding Body
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-slate-600 dark:text-slate-300 mb-1">Code</label>
                <input
                  required
                  value={newBody.code}
                  onChange={(e) => setNewBody({ ...newBody, code: e.target.value })}
                  placeholder="e.g. CISCO_NETACAD"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-600 dark:text-slate-300 mb-1">Category</label>
                <select
                  value={newBody.category}
                  onChange={(e) =>
                    setNewBody({
                      ...newBody,
                      category: e.target.value as (typeof BODY_CATEGORIES)[number],
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  {BODY_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-slate-600 dark:text-slate-300 mb-1">Official Name</label>
              <input
                required
                value={newBody.name}
                onChange={(e) => setNewBody({ ...newBody, name: e.target.value })}
                placeholder="e.g. Cisco Networking Academy"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-slate-600 dark:text-slate-300 mb-1">Short Name</label>
                <input
                  value={newBody.shortName}
                  onChange={(e) => setNewBody({ ...newBody, shortName: e.target.value })}
                  placeholder="e.g. Cisco NetAcad"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-slate-600 dark:text-slate-300 mb-1">Country</label>
                <input
                  value={newBody.country}
                  onChange={(e) => setNewBody({ ...newBody, country: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
            </div>
            <div>
              <label className="block text-slate-600 dark:text-slate-300 mb-1">Framework Scope</label>
              <textarea
                rows={3}
                value={newBody.description}
                onChange={(e) => setNewBody({ ...newBody, description: e.target.value })}
                placeholder="Describe certification rules, verification scope, and pathways..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={newBody.isInternal}
                onChange={(e) => setNewBody({ ...newBody, isInternal: e.target.checked })}
              />
              <span>Internal HIGHTECH COLLEGE issuing framework</span>
            </label>
            <button
              type="submit"
              className="w-full px-4 py-2.5 rounded-xl bg-[#102D50] hover:bg-[#173f6e] text-white font-semibold whitespace-nowrap shrink-0"
            >
              Register Awarding Body
            </button>
          </form>
        </div>
      )}

      {/* ====================================================================
          2. QUALIFICATIONS & REQUIREMENT BUILDER
          ==================================================================== */}
      {subView === 'qualifications' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 xl:grid-cols-[1.2fr_1fr] gap-6">
            {/* Catalogue List */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <h3 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
                <Layers size={16} /> Multi-Body Qualification Catalogue ({qualifications.length})
              </h3>
              <div className="space-y-2.5 text-xs max-h-96 overflow-y-auto">
                {qualifications.map((q) => (
                  <div
                    key={q.id}
                    className={`rounded-xl border p-3.5 flex items-start justify-between gap-3 cursor-pointer ${
                      selectedQual?.id === q.id
                        ? 'border-[#1769AA] bg-blue-50/60 dark:bg-slate-800/80'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                    onClick={() => setSelectedQualId(q.id)}
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-[#1769AA] dark:text-blue-400">
                          {q.code}
                        </span>
                        <strong className="text-slate-900 dark:text-white">{q.title}</strong>
                      </div>
                      <p className="text-slate-600 dark:text-slate-300">
                        {q.awardingBody?.name || 'Awarding Body'} · {q.level} · Pass {q.minimumPassMark}% ·{' '}
                        <span className="font-mono tabular-nums">{q.totalCredits} cr</span>
                      </p>
                      <p className="font-mono text-[11px] text-slate-500">
                        {(q.requirements || []).length} requirement(s) · Status: {q.status}
                      </p>
                    </div>
                    {q.status === 'DRAFT' && (
                      <button
                        type="button"
                        onClick={async (e) => {
                          e.stopPropagation();
                          try {
                            await mbApi(`/api/qualifications/${encodeURIComponent(q.id)}/publish`, {
                              method: 'POST',
                            });
                            notify('ok', `Published ${q.code} (${q.title}).`);
                            await loadData();
                          } catch (err) {
                            notify('err', err instanceof Error ? err.message : 'Unable to publish.');
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold whitespace-nowrap shrink-0"
                      >
                        Publish
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Create Qualification Form */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  const created = await mbApi<any>('/api/qualifications', {
                    method: 'POST',
                    body: JSON.stringify(newQual),
                  });
                  notify('ok', `Created draft qualification ${created.code}. Add requirements before publishing.`);
                  setSelectedQualId(created.id);
                  setNewQual((prev) => ({ ...prev, code: '', title: '', certificateTitle: '' }));
                  await loadData();
                } catch (err) {
                  notify('err', err instanceof Error ? err.message : 'Failed to create qualification.');
                }
              }}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs self-start"
            >
              <h3 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
                <Plus size={16} /> Create Qualification Definition
              </h3>
              <div>
                <label className="block text-slate-600 dark:text-slate-300 mb-1">Awarding Body</label>
                <select
                  required
                  value={newQual.awardingBodyId}
                  onChange={(e) => setNewQual({ ...newQual, awardingBodyId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  {bodies.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.code} — {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-600 dark:text-slate-300 mb-1">Code</label>
                  <input
                    required
                    value={newQual.code}
                    onChange={(e) => setNewQual({ ...newQual, code: e.target.value })}
                    placeholder="e.g. HTECH-AI-L5"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 dark:text-slate-300 mb-1">Level</label>
                  <input
                    value={newQual.level}
                    onChange={(e) => setNewQual({ ...newQual, level: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-600 dark:text-slate-300 mb-1">Qualification Title</label>
                <input
                  required
                  value={newQual.title}
                  onChange={(e) => setNewQual({ ...newQual, title: e.target.value })}
                  placeholder="e.g. Applied AI & Automation Certificate"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-600 dark:text-slate-300 mb-1">Min Pass Mark (%)</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={newQual.minimumPassMark}
                    onChange={(e) =>
                      setNewQual({ ...newQual, minimumPassMark: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 dark:text-slate-300 mb-1">Total Credits</label>
                  <input
                    type="number"
                    min={0}
                    value={newQual.totalCredits}
                    onChange={(e) => setNewQual({ ...newQual, totalCredits: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newQual.requiresHumanApproval}
                  onChange={(e) =>
                    setNewQual({ ...newQual, requiresHumanApproval: e.target.checked })
                  }
                />
                <span>Require authorised staff approval before digital certificate issuance</span>
              </label>
              <button
                type="submit"
                className="w-full px-4 py-2.5 rounded-xl bg-[#102D50] hover:bg-[#173f6e] text-white font-semibold whitespace-nowrap shrink-0"
              >
                Create Draft Qualification
              </button>
            </form>
          </div>

          {/* Selected Qualification Requirements Builder */}
          {selectedQual && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-[#102D50] dark:text-white">
                    Requirements Matrix: {selectedQual.code} — {selectedQual.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Awarded by {selectedQual.awardingBody?.name} · Certificate Title:{' '}
                    {selectedQual.certificateTitle}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-5 text-xs">
                <div className="space-y-2">
                  {(selectedQual.requirements || []).length === 0 ? (
                    <p className="text-slate-500">No requirements configured yet.</p>
                  ) : (
                    (selectedQual.requirements || []).map((req: any) => (
                      <div
                        key={req.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-[#1769AA] dark:text-blue-400">
                              {req.code}
                            </span>
                            <strong className="text-slate-900 dark:text-white">{req.title}</strong>
                            <span className="font-mono text-[11px] text-slate-500">
                              [{req.requirementType}]
                            </span>
                            <span
                              className={`font-semibold text-[11px] ${
                                req.isMandatory
                                  ? 'text-red-700 dark:text-red-400'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {req.isMandatory ? 'Mandatory' : 'Optional'}
                            </span>
                          </div>
                          <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                            {req.description}{' '}
                            {req.minimumScore !== null && `· Min score ${req.minimumScore}%`}{' '}
                            {req.credits > 0 && `· ${req.credits} credits`}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await mbApi(
                                `/api/qualifications/${encodeURIComponent(selectedQual.id)}/requirements/${encodeURIComponent(req.id)}`,
                                { method: 'DELETE' }
                              );
                              notify('ok', `Removed requirement ${req.code}.`);
                              await loadData();
                            } catch (err) {
                              notify('err', err instanceof Error ? err.message : 'Delete blocked.');
                            }
                          }}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-red-700 shrink-0"
                          title="Delete requirement"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))
                  )}
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      await mbApi(`/api/qualifications/${encodeURIComponent(selectedQual.id)}/requirements`, {
                        method: 'POST',
                        body: JSON.stringify(newReq),
                      });
                      notify('ok', `Added requirement ${newReq.title}.`);
                      setNewReq((prev) => ({ ...prev, code: '', title: '' }));
                      await loadData();
                    } catch (err) {
                      notify('err', err instanceof Error ? err.message : 'Unable to add requirement.');
                    }
                  }}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4 space-y-2.5 self-start"
                >
                  <h4 className="font-bold text-slate-900 dark:text-white">Add Typed Requirement</h4>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      placeholder="Code (e.g. PRACT-01)"
                      value={newReq.code}
                      onChange={(e) => setNewReq({ ...newReq, code: e.target.value })}
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                    />
                    <select
                      value={newReq.requirementType}
                      onChange={(e) =>
                        setNewReq({
                          ...newReq,
                          requirementType: e.target.value as (typeof REQUIREMENT_TYPES)[number],
                        })
                      }
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    >
                      {REQUIREMENT_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    required
                    placeholder="Requirement Title"
                    value={newReq.title}
                    onChange={(e) => setNewReq({ ...newReq, title: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={newReq.minimumScore}
                      onChange={(e) => setNewReq({ ...newReq, minimumScore: Number(e.target.value) })}
                      placeholder="Min Score %"
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                    />
                    <input
                      type="number"
                      min={0}
                      value={newReq.credits}
                      onChange={(e) => setNewReq({ ...newReq, credits: Number(e.target.value) })}
                      placeholder="Credits"
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newReq.isMandatory}
                      onChange={(e) => setNewReq({ ...newReq, isMandatory: e.target.checked })}
                    />
                    <span>Mandatory for eligibility</span>
                  </label>
                  <button
                    type="submit"
                    className="w-full px-3 py-2 rounded-lg bg-[#1769AA] text-white font-semibold whitespace-nowrap shrink-0"
                  >
                    Add Requirement
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ====================================================================
          3. CANDIDATE EVIDENCE REVIEW, ELIGIBILITY & ISSUANCE
          ==================================================================== */}
      {subView === 'reviews' && (
        <div className="grid grid-cols-1 xl:grid-cols-[1.1fr_1.3fr] gap-6">
          <div className="space-y-4">
            {/* Enroll student into qualification */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  const sq = await mbApi<any>('/api/student-qualifications', {
                    method: 'POST',
                    body: JSON.stringify(enrollForm),
                  });
                  notify('ok', `Enrolled ${sq.studentRegNo} into qualification.`);
                  setSelectedSqId(sq.id);
                  await loadData();
                } catch (err) {
                  notify('err', err instanceof Error ? err.message : 'Enrollment failed.');
                }
              }}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs"
            >
              <h3 className="text-sm font-bold text-[#102D50] dark:text-white">
                Enrol Student in Multi-Body Qualification
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  required
                  value={enrollForm.studentRegNo}
                  onChange={(e) => setEnrollForm({ ...enrollForm, studentRegNo: e.target.value })}
                  placeholder="Student Reg No"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                />
                <select
                  value={enrollForm.qualificationId}
                  onChange={(e) =>
                    setEnrollForm({ ...enrollForm, qualificationId: e.target.value })
                  }
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  {qualifications
                    .filter((q) => q.status === 'ACTIVE')
                    .map((q) => (
                      <option key={q.id} value={q.id}>
                        {q.code} — {q.title}
                      </option>
                    ))}
                </select>
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#102D50] text-white font-semibold whitespace-nowrap shrink-0"
              >
                Enrol Candidate
              </button>
            </form>

            {/* Student Qualification Records List */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-[#102D50] dark:text-white">
                Active Candidate Qualifications ({studentQuals.length})
              </h3>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {studentQuals.map((sq) => (
                  <div
                    key={sq.id}
                    onClick={() => void handleEvaluateStudentQualification(sq.id)}
                    className={`rounded-xl border p-3.5 cursor-pointer space-y-1 ${
                      selectedSq?.id === sq.id
                        ? 'border-[#1769AA] bg-blue-50/60 dark:bg-slate-800/80'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-slate-900 dark:text-white">
                        {sq.studentName} ({sq.studentRegNo})
                      </strong>
                      <span className="font-mono font-bold text-[#1769AA] dark:text-blue-400">
                        {sq.status}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">
                      {sq.awardingBody?.shortName || sq.awardingBody?.code} · {sq.qualification?.title}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500">
                      Evidence submitted: {sq.evidence?.length || 0} / {sq.requirements?.length || 0}{' '}
                      requirements
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Selected Candidate Evidence & Eligibility Gate */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 text-xs">
            {!selectedSq ? (
              <p className="py-10 text-center text-slate-500">
                Select a candidate qualification record on the left to review evidence and run eligibility checks.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
                  <div>
                    <h3 className="text-base font-bold text-[#102D50] dark:text-white">
                      {selectedSq.studentName} — {selectedSq.qualification?.title}
                    </h3>
                    <p className="font-mono text-slate-500 dark:text-slate-400">
                      {selectedSq.studentRegNo} · {selectedSq.awardingBody?.name} · Status: {selectedSq.status}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleEvaluateStudentQualification(selectedSq.id)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold whitespace-nowrap shrink-0"
                    >
                      Run Eligibility Engine
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const res = await mbApi<any>(
                            `/api/student-qualifications/${encodeURIComponent(selectedSq.id)}/approve`,
                            {
                              method: 'POST',
                              body: JSON.stringify({ issueCertificate: true }),
                            }
                          );
                          notify(
                            'ok',
                            res.certificate
                              ? `Approved and issued QR certificate ${res.certificate.serialNumber}.`
                              : 'Qualification approved.'
                          );
                          await loadData();
                          onRefreshParent?.();
                          await handleEvaluateStudentQualification(selectedSq.id);
                        } catch (err) {
                          notify('err', err instanceof Error ? err.message : 'Approval blocked.');
                        }
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Award size={14} /> Approve &amp; Issue QR Certificate
                    </button>
                  </div>
                </div>

                {eligibilityEval && eligibilityEval.studentQualificationId === selectedSq.id && (
                  <div
                    className={`rounded-xl border p-4 space-y-2 ${
                      eligibilityEval.eligible
                        ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30'
                        : 'border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30'
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span className="flex items-center gap-1.5">
                        {eligibilityEval.eligible ? (
                          <ShieldCheck size={15} className="text-emerald-700" />
                        ) : (
                          <ShieldAlert size={15} className="text-amber-700" />
                        )}
                        Eligibility Status: {eligibilityEval.status}
                      </span>
                      <span className="font-mono tabular-nums">
                        Passed {eligibilityEval.requirementsPassed} · Waived{' '}
                        {eligibilityEval.requirementsWaived} · Pending{' '}
                        {eligibilityEval.requirementsPending} · Failed{' '}
                        {eligibilityEval.requirementsFailed}
                      </span>
                    </div>
                    {eligibilityEval.blockers?.length > 0 && (
                      <ul className="list-disc pl-5 space-y-0.5 text-amber-900 dark:text-amber-200">
                        {eligibilityEval.blockers.map((b: string) => (
                          <li key={b}>{b}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                <div className="space-y-3">
                  <h4 className="font-bold text-slate-900 dark:text-white">
                    Requirement Evidence &amp; Verification Queue
                  </h4>
                  {(selectedSq.evidence || []).length === 0 ? (
                    <p className="text-slate-500">
                      No evidence records uploaded by candidate yet. Official exam marks and attendance
                      also contribute automatically during eligibility evaluation.
                    </p>
                  ) : (
                    (selectedSq.evidence || []).map((ev: any) => {
                      const req = (selectedSq.requirements || []).find(
                        (r: any) => r.id === ev.requirementId
                      );
                      return (
                        <div
                          key={ev.id}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span className="font-mono font-bold text-[#1769AA] dark:text-blue-400">
                                {req?.code || ev.requirementId}
                              </span>{' '}
                              <strong className="text-slate-900 dark:text-white">
                                {req?.title || 'Requirement Evidence'}
                              </strong>
                            </div>
                            <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                              {ev.status}
                              {ev.score !== null && ev.score !== undefined ? ` (${ev.score}%)` : ''}
                            </span>
                          </div>
                          {ev.textValue && (
                            <p className="text-slate-700 dark:text-slate-300">{ev.textValue}</p>
                          )}
                          <div className="flex flex-wrap gap-3 font-mono text-[11px] text-slate-500">
                            {ev.fileUrl && <span>File: {ev.fileUrl}</span>}
                            {ev.externalExamRef && <span>Exam Ref: {ev.externalExamRef}</span>}
                            {ev.reviewedByName && <span>Reviewed by: {ev.reviewedByName}</span>}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              placeholder="Score %"
                              value={reviewScoreMap[ev.id] ?? (ev.score ?? '')}
                              onChange={(e) =>
                                setReviewScoreMap({ ...reviewScoreMap, [ev.id]: e.target.value })
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                            />
                            <input
                              placeholder="Reviewer notes..."
                              value={reviewNoteMap[ev.id] ?? ''}
                              onChange={(e) =>
                                setReviewNoteMap({ ...reviewNoteMap, [ev.id]: e.target.value })
                              }
                              className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                            />
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await mbApi(
                                    `/api/student-qualifications/evidence/${encodeURIComponent(ev.id)}/review`,
                                    {
                                      method: 'POST',
                                      body: JSON.stringify({
                                        decision: 'ACCEPTED',
                                        score: reviewScoreMap[ev.id]
                                          ? Number(reviewScoreMap[ev.id])
                                          : ev.score ?? undefined,
                                        reviewNotes: reviewNoteMap[ev.id] || 'Verified by assessor.',
                                      }),
                                    }
                                  );
                                  notify('ok', 'Evidence marked ACCEPTED.');
                                  await loadData();
                                  await handleEvaluateStudentQualification(selectedSq.id);
                                } catch (err) {
                                  notify('err', err instanceof Error ? err.message : 'Review failed.');
                                }
                              }}
                              className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold whitespace-nowrap shrink-0"
                            >
                              Accept Evidence
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await mbApi(
                                    `/api/student-qualifications/evidence/${encodeURIComponent(ev.id)}/review`,
                                    {
                                      method: 'POST',
                                      body: JSON.stringify({
                                        decision: 'REJECTED',
                                        reviewNotes:
                                          reviewNoteMap[ev.id] ||
                                          'Insufficient verification details; resubmit.',
                                      }),
                                    }
                                  );
                                  notify('ok', 'Evidence marked REJECTED.');
                                  await loadData();
                                  await handleEvaluateStudentQualification(selectedSq.id);
                                } catch (err) {
                                  notify('err', err instanceof Error ? err.message : 'Reject failed.');
                                }
                              }}
                              className="px-3 py-1.5 rounded-lg bg-red-700 text-white font-semibold whitespace-nowrap shrink-0"
                            >
                              Reject
                            </button>
                            <div className="flex items-center gap-1.5 ml-auto">
                              <input
                                placeholder="Waiver reason (min 5 chars)"
                                value={waiveReasonMap[ev.id] ?? ''}
                                onChange={(e) =>
                                  setWaiveReasonMap({ ...waiveReasonMap, [ev.id]: e.target.value })
                                }
                                className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                              />
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await mbApi(
                                      `/api/student-qualifications/evidence/${encodeURIComponent(ev.id)}/waive`,
                                      {
                                        method: 'POST',
                                        body: JSON.stringify({
                                          reason: waiveReasonMap[ev.id] || '',
                                        }),
                                      }
                                    );
                                    notify('ok', 'Authorised requirement waiver recorded.');
                                    await loadData();
                                    await handleEvaluateStudentQualification(selectedSq.id);
                                  } catch (err) {
                                    notify('err', err instanceof Error ? err.message : 'Waiver failed.');
                                  }
                                }}
                                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold whitespace-nowrap shrink-0"
                              >
                                Waive
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ====================================================================
          4. LEARNING PATHWAYS AUTHORING
          ==================================================================== */}
      {subView === 'pathways' && (
        <div className="grid grid-cols-1 xl:grid-cols-[1.2fr_1fr] gap-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 text-xs">
            <h3 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
              <BookOpen size={16} /> Adaptive Learning Pathways ({pathways.length})
            </h3>
            <div className="space-y-2.5">
              {pathways.map((p) => (
                <div
                  key={p.id}
                  onClick={() => void loadPathwayDetail(p.id)}
                  className={`rounded-xl border p-3.5 cursor-pointer flex items-center justify-between gap-3 ${
                    selectedPathwayDetail?.id === p.id
                      ? 'border-[#1769AA] bg-blue-50/60 dark:bg-slate-800/80'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div>
                    <span className="font-mono font-bold text-[#1769AA] dark:text-blue-400">
                      {p.code}
                    </span>{' '}
                    <strong className="text-sm text-slate-900 dark:text-white">{p.title}</strong>
                    <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                      {p.awardingBody?.shortName} · {p.level} · {p.moduleCount} module(s) ·{' '}
                      {p.lessonCount} lesson(s)
                    </p>
                  </div>
                  <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                    {p.status}
                  </span>
                </div>
              ))}
            </div>

            {selectedPathwayDetail && (
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <h4 className="font-bold text-slate-900 dark:text-white">
                  Structure: {selectedPathwayDetail.title}
                </h4>
                {(selectedPathwayDetail.modules || []).map((mod: any) => (
                  <div
                    key={mod.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2"
                  >
                    <div className="flex justify-between font-semibold">
                      <span>
                        {mod.code} — {mod.title}
                      </span>
                      <span className="font-mono text-slate-500">
                        Unlock: {mod.unlockXpRequired} XP
                      </span>
                    </div>
                    <div className="space-y-1 pl-3 border-l border-slate-200 dark:border-slate-700">
                      {(mod.lessons || []).map((les: any) => (
                        <div key={les.id} className="flex items-center justify-between gap-2">
                          <span>
                            {les.code}: {les.title} ({les.xpReward} XP · {les.exercises?.length || 0} ex)
                          </span>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await mbApi(
                                  `/api/learning/lessons/${encodeURIComponent(les.id)}/publish`,
                                  {
                                    method: 'POST',
                                    body: JSON.stringify({ isPublished: !les.isPublished }),
                                  }
                                );
                                notify(
                                  'ok',
                                  `${les.code} ${!les.isPublished ? 'published' : 'unpublished'}.`
                                );
                                await loadPathwayDetail(selectedPathwayDetail.id);
                              } catch (err) {
                                notify('err', err instanceof Error ? err.message : 'Update failed.');
                              }
                            }}
                            className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 font-mono text-[11px]"
                          >
                            {les.isPublished ? 'Published' : 'Publish'}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4 text-xs">
            {/* Create Pathway */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  const created = await mbApi<any>('/api/learning/pathways', {
                    method: 'POST',
                    body: JSON.stringify(newPathway),
                  });
                  notify('ok', `Created pathway ${created.code}.`);
                  setNewPathway((prev) => ({ ...prev, code: '', title: '', description: '' }));
                  await loadData();
                  await loadPathwayDetail(created.id);
                } catch (err) {
                  notify('err', err instanceof Error ? err.message : 'Pathway creation failed.');
                }
              }}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2.5"
            >
              <h3 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
                <CheckCircle2 size={15} /> Create Learning Pathway
              </h3>
              <select
                required
                value={newPathway.awardingBodyId}
                onChange={(e) => setNewPathway({ ...newPathway, awardingBodyId: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                {bodies.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.code} — {b.name}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  placeholder="Code (e.g. PATH-CLOUD-01)"
                  value={newPathway.code}
                  onChange={(e) => setNewPathway({ ...newPathway, code: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                />
                <select
                  value={newPathway.status}
                  onChange={(e) =>
                    setNewPathway({
                      ...newPathway,
                      status: e.target.value as 'DRAFT' | 'PUBLISHED',
                    })
                  }
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="PUBLISHED">PUBLISHED</option>
                  <option value="DRAFT">DRAFT</option>
                </select>
              </div>
              <input
                required
                placeholder="Pathway Title"
                value={newPathway.title}
                onChange={(e) => setNewPathway({ ...newPathway, title: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
              <button
                type="submit"
                className="w-full px-3 py-2 rounded-lg bg-[#102D50] text-white font-semibold"
              >
                Create Pathway
              </button>
            </form>

            {/* Add Module & Lesson when pathway selected */}
            {selectedPathwayDetail && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    const mod = await mbApi<any>('/api/learning/modules', {
                      method: 'POST',
                      body: JSON.stringify({
                        ...newModule,
                        pathwayId: selectedPathwayDetail.id,
                      }),
                    });
                    notify('ok', `Added module ${mod.code}.`);
                    setNewModule((prev) => ({ ...prev, code: '', title: '' }));
                    await loadPathwayDetail(selectedPathwayDetail.id);
                    await loadData();
                  } catch (err) {
                    notify('err', err instanceof Error ? err.message : 'Module creation failed.');
                  }
                }}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2.5"
              >
                <h4 className="font-bold text-slate-900 dark:text-white">
                  Add Module to {selectedPathwayDetail.code}
                </h4>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    placeholder="Code (e.g. MOD-03)"
                    value={newModule.code}
                    onChange={(e) => setNewModule({ ...newModule, code: e.target.value })}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder="Unlock XP"
                    value={newModule.unlockXpRequired}
                    onChange={(e) =>
                      setNewModule({ ...newModule, unlockXpRequired: Number(e.target.value) })
                    }
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                  />
                </div>
                <input
                  required
                  placeholder="Module Title"
                  value={newModule.title}
                  onChange={(e) => setNewModule({ ...newModule, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
                <button
                  type="submit"
                  className="w-full px-3 py-2 rounded-lg bg-[#1769AA] text-white font-semibold"
                >
                  Add Learning Module
                </button>
              </form>
            )}

            {selectedPathwayDetail?.modules?.length > 0 && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    const les = await mbApi<any>('/api/learning/lessons', {
                      method: 'POST',
                      body: JSON.stringify({
                        moduleId: newLesson.moduleId || selectedPathwayDetail.modules[0].id,
                        code: newLesson.code,
                        title: newLesson.title,
                        xpReward: newLesson.xpReward,
                        estimatedMinutes: newLesson.estimatedMinutes,
                        isPublished: newLesson.isPublished,
                        content: {
                          summary: newLesson.summary || newLesson.title,
                          keyConcepts: ['Core competency drill', 'Practical readiness check'],
                        },
                      }),
                    });
                    notify('ok', `Added lesson ${les.code}.`);
                    setNewLesson((prev) => ({ ...prev, code: '', title: '', summary: '' }));
                    await loadPathwayDetail(selectedPathwayDetail.id);
                    await loadData();
                  } catch (err) {
                    notify('err', err instanceof Error ? err.message : 'Lesson creation failed.');
                  }
                }}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2.5"
              >
                <h4 className="font-bold text-slate-900 dark:text-white">Add Interactive Lesson</h4>
                <select
                  value={newLesson.moduleId || selectedPathwayDetail.modules[0].id}
                  onChange={(e) => setNewLesson({ ...newLesson, moduleId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  {selectedPathwayDetail.modules.map((m: any) => (
                    <option key={m.id} value={m.id}>
                      {m.code} — {m.title}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    placeholder="Lesson Code"
                    value={newLesson.code}
                    onChange={(e) => setNewLesson({ ...newLesson, code: e.target.value })}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                  />
                  <input
                    type="number"
                    min={5}
                    placeholder="XP Reward"
                    value={newLesson.xpReward}
                    onChange={(e) =>
                      setNewLesson({ ...newLesson, xpReward: Number(e.target.value) })
                    }
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                  />
                </div>
                <input
                  required
                  placeholder="Lesson Title"
                  value={newLesson.title}
                  onChange={(e) => setNewLesson({ ...newLesson, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
                <button
                  type="submit"
                  className="w-full px-3 py-2 rounded-lg bg-[#102D50] text-white font-semibold"
                >
                  Create Lesson
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
