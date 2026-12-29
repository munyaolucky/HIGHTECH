import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Plus,
  Search,
  X,
} from 'lucide-react';
import type { StaffUserAccount } from '../../../config/staff-navigation';
import { hasStaffPermission } from '../../../config/staff-navigation';
import {
  programmeCatalogueApi,
  type CmsProgrammeListResponse,
  type CmsProgrammeRecord,
  type ProgrammeLevelLabel,
  type ProgrammeVerificationStatus,
} from '../../website/programmes/programmeCatalogueApi';
import { StaffButton, StaffStatusTag } from '../components/StaffDashboardUI';

interface ProgrammeCatalogueCmsPanelProps {
  user: StaffUserAccount;
  onOpenPublicPreview?: (publicPath: string) => void;
}

const LEVELS: ProgrammeLevelLabel[] = [
  'Certificate',
  'Diploma',
  'Higher Diploma',
  'Degree',
  'Professional',
  'Short Course',
];

function splitLines(v: string): string[] {
  return v
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
}

function splitComma(v: string): string[] {
  return v
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export default function ProgrammeCatalogueCmsPanel({
  user,
  onOpenPublicPreview,
}: ProgrammeCatalogueCmsPanelProps) {
  const [data, setData] = useState<CmsProgrammeListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [verFilter, setVerFilter] = useState('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    code: '',
    title: '',
    level: 'Diploma' as ProgrammeLevelLabel,
    nqfLevel: 'Level 6',
    awardingBody: 'To be confirmed',
    departmentId: '',
    campusNamesText: 'Nairobi Main Campus',
    shortDescription: '',
    overview: '',
    duration: 'To be confirmed',
    trimesterStructure: 'To be confirmed',
    studyModesText: 'To be confirmed',
    entryRequirements: 'To be confirmed',
    tuitionAmountKes: '',
    otherFeesNote: 'Contact Admissions for current fee details.',
    learningOutcomesText: '',
    careerOpportunitiesText: '',
    brochureTitle: '',
    brochureUrl: '',
    verificationStatus: 'PENDING_REGISTRAR' as ProgrammeVerificationStatus,
    verificationNote: '',
    admissionsOpen: true,
    featured: false,
    seoTitle: '',
    seoDescription: '',
  });

  const canCreate = hasStaffPermission(user.permissions, 'website.department.create');
  const canEdit = hasStaffPermission(user.permissions, 'website.department.edit');
  const canPublish = hasStaffPermission(user.permissions, 'website.department.publish');
  const canApprove = hasStaffPermission(user.permissions, 'website.content.approve');

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await programmeCatalogueApi.listCms({
        q: search.trim() || undefined,
        status: statusFilter,
        verificationStatus: verFilter,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load programme catalogue.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, verFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      code: '',
      title: '',
      level: 'Diploma',
      nqfLevel: 'Level 6',
      awardingBody: 'To be confirmed',
      departmentId: data?.departments[0]?.id ?? '',
      campusNamesText: 'Nairobi Main Campus',
      shortDescription: '',
      overview: '',
      duration: 'To be confirmed',
      trimesterStructure: 'To be confirmed',
      studyModesText: 'To be confirmed',
      entryRequirements: 'To be confirmed',
      tuitionAmountKes: '',
      otherFeesNote: 'Contact Admissions for current fee details.',
      learningOutcomesText: '',
      careerOpportunitiesText: '',
      brochureTitle: '',
      brochureUrl: '',
      verificationStatus: 'PENDING_REGISTRAR',
      verificationNote: '',
      admissionsOpen: true,
      featured: false,
      seoTitle: '',
      seoDescription: '',
    });
    setModalOpen(true);
  };

  const openEdit = (item: CmsProgrammeRecord) => {
    setEditingId(item.id);
    const firstDoc = item.documents[0];
    setForm({
      code: item.code,
      title: item.title,
      level: item.level,
      nqfLevel: item.nqfLevel,
      awardingBody: item.awardingBody,
      departmentId: item.departmentId ?? '',
      campusNamesText: item.campusNames.join(', '),
      shortDescription: item.shortDescription,
      overview: item.overview,
      duration: item.duration,
      trimesterStructure: item.trimesterStructure,
      studyModesText: item.studyModes.join(', '),
      entryRequirements: item.entryRequirements,
      tuitionAmountKes: item.tuitionAmountKes ? String(item.tuitionAmountKes) : '',
      otherFeesNote: item.otherFeesNote,
      learningOutcomesText: item.learningOutcomes.join('\n'),
      careerOpportunitiesText: item.careerOpportunities.join('\n'),
      brochureTitle: firstDoc?.title ?? '',
      brochureUrl: firstDoc?.url ?? '',
      verificationStatus: item.verificationStatus,
      verificationNote: item.verificationNote ?? '',
      admissionsOpen: item.admissionsOpen,
      featured: item.featured,
      seoTitle: item.seoTitle ?? '',
      seoDescription: item.seoDescription ?? '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
      const documents =
        form.brochureTitle.trim() && form.brochureUrl.trim()
          ? [
              {
                id: `pdoc-${Date.now()}`,
                title: form.brochureTitle.trim(),
                category: 'Brochure' as const,
                url: form.brochureUrl.trim(),
              },
            ]
          : [];
      const payload: Partial<CmsProgrammeRecord> = {
        code: form.code.trim().toUpperCase(),
        title: form.title.trim(),
        level: form.level,
        nqfLevel: form.nqfLevel.trim(),
        awardingBody: form.awardingBody.trim() || 'To be confirmed',
        departmentId: form.departmentId || null,
        campusNames: splitComma(form.campusNamesText),
        shortDescription: form.shortDescription.trim(),
        overview: form.overview.trim() || form.shortDescription.trim(),
        duration: form.duration.trim() || 'To be confirmed',
        trimesterStructure: form.trimesterStructure.trim() || 'To be confirmed',
        studyModes: splitComma(form.studyModesText),
        entryRequirements: form.entryRequirements.trim() || 'To be confirmed',
        tuitionAmountKes: form.tuitionAmountKes.trim() ? Number(form.tuitionAmountKes) : null,
        otherFeesNote: form.otherFeesNote.trim(),
        learningOutcomes: splitLines(form.learningOutcomesText),
        careerOpportunities: splitLines(form.careerOpportunitiesText),
        documents,
        verificationStatus: form.verificationStatus,
        verificationNote: form.verificationNote.trim() || null,
        admissionsOpen: form.admissionsOpen,
        featured: form.featured,
        seoTitle: form.seoTitle.trim() || undefined,
        seoDescription: form.seoDescription.trim() || undefined,
      };
      if (editingId) {
        await programmeCatalogueApi.updateProgramme(editingId, payload);
        setNotice(`Updated programme ${payload.code}.`);
      } else {
        await programmeCatalogueApi.createProgramme(payload);
        setNotice(`Created draft programme ${payload.code}.`);
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save programme.');
    } finally {
      setSaving(false);
    }
  };

  const handleTransition = async (
    item: CmsProgrammeRecord,
    action: 'submit' | 'approve' | 'publish' | 'archive'
  ) => {
    try {
      setSaving(true);
      setError(null);
      await programmeCatalogueApi.transition(item.id, action);
      setNotice(`Programme ${item.code} updated (${action.toUpperCase()}).`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update programme status.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAdmissions = async (item: CmsProgrammeRecord) => {
    try {
      setSaving(true);
      setError(null);
      await programmeCatalogueApi.updateIntakes(item.id, !item.admissionsOpen);
      setNotice(
        `Admissions for ${item.code} ${!item.admissionsOpen ? 'opened' : 'closed'}.`
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update intake status.');
    } finally {
      setSaving(false);
    }
  };

  const summary = data?.summary;
  const items = data?.items ?? [];

  return (
    <section className="space-y-5">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#102D50] dark:text-white flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[#1769AA]" />
              <span>Central Programme Catalogue</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Manage course profiles, Registrar verification, fees, brochures, intakes, and publishing approvals across the public website and departments.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onOpenPublicPreview && (
              <StaffButton
                variant="secondary"
                onClick={() => onOpenPublicPreview('/academics')}
              >
                <ExternalLink size={14} /> Preview Public Catalogue
              </StaffButton>
            )}
            {canCreate && (
              <StaffButton onClick={openCreate}>
                <Plus size={14} /> Add Programme
              </StaffButton>
            )}
          </div>
        </div>

        {/* KPI strip */}
        {summary && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
            <div className="rounded-xl bg-[#F4F7FB] dark:bg-slate-800/50 p-3">
              <div className="text-slate-500 dark:text-slate-400">Total Programmes</div>
              <div className="mt-0.5 text-xl font-extrabold text-[#102D50] dark:text-white tabular-nums">
                {summary.total}
              </div>
            </div>
            <div className="rounded-xl bg-[#F4F7FB] dark:bg-slate-800/50 p-3">
              <div className="text-slate-500 dark:text-slate-400">Published Live</div>
              <div className="mt-0.5 text-xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {summary.published}
              </div>
            </div>
            <div className="rounded-xl bg-[#F4F7FB] dark:bg-slate-800/50 p-3">
              <div className="text-slate-500 dark:text-slate-400">Pending Registrar</div>
              <div className="mt-0.5 text-xl font-extrabold text-amber-700 dark:text-amber-400 tabular-nums">
                {summary.pendingRegistrar}
              </div>
            </div>
            <div className="rounded-xl bg-[#F4F7FB] dark:bg-slate-800/50 p-3">
              <div className="text-slate-500 dark:text-slate-400">Open for Admissions</div>
              <div className="mt-0.5 text-xl font-extrabold text-[#1769AA] dark:text-sky-400 tabular-nums">
                {summary.admissionsOpen}
              </div>
            </div>
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs font-semibold text-emerald-900 dark:text-emerald-200"
          >
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 size={14} /> {notice}
            </span>
            <button type="button" onClick={() => setNotice(null)} className="underline">
              Dismiss
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-xs font-semibold text-[#B83232] dark:text-red-300"
          >
            <span className="inline-flex items-center gap-2">
              <AlertCircle size={14} /> {error}
            </span>
            <button type="button" onClick={() => setError(null)} className="underline">
              Dismiss
            </button>
          </div>
        )}

        {/* Filters */}
        <div className="grid gap-3 md:grid-cols-4">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search code, title, department, or awarding body..."
              className="min-h-[40px] w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-9 pr-3 text-xs text-[#102D50] dark:text-slate-100"
            />
          </div>
          <select
            aria-label="Filter programmes by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-xs font-semibold text-[#102D50] dark:text-slate-100"
          >
            <option value="ALL">All Statuses</option>
            <option value="PUBLISHED">PUBLISHED</option>
            <option value="PENDING_APPROVAL">PENDING_APPROVAL</option>
            <option value="DRAFT">DRAFT</option>
            <option value="ARCHIVED">ARCHIVED</option>
          </select>
          <select
            aria-label="Filter programmes by verification"
            value={verFilter}
            onChange={(e) => setVerFilter(e.target.value)}
            className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-xs font-semibold text-[#102D50] dark:text-slate-100"
          >
            <option value="ALL">All Verification States</option>
            <option value="VERIFIED">Verified</option>
            <option value="PENDING_REGISTRAR">Pending Registrar</option>
          </select>
        </div>

        {/* Table */}
        {loading ? (
          <div className="py-10 text-center text-xs text-slate-500">Loading programmes...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-3 pr-3 font-bold">Programme</th>
                  <th className="py-3 pr-3 font-bold">Department</th>
                  <th className="py-3 pr-3 font-bold">Duration / Entry</th>
                  <th className="py-3 pr-3 font-bold">Verification</th>
                  <th className="py-3 pr-3 font-bold">Status</th>
                  <th className="py-3 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 pr-3">
                      <div className="font-mono text-[11px] font-bold text-[#B83232] dark:text-red-400">
                        {item.code} · {item.awardingBody}
                      </div>
                      <div className="font-bold text-[#102D50] dark:text-white">{item.title}</div>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        {item.tuitionDisplay} · Views {item.viewCount} · Apply clicks {item.applyClickCount}
                      </div>
                    </td>
                    <td className="py-3 pr-3 text-slate-700 dark:text-slate-300">
                      {item.departmentName}
                    </td>
                    <td className="py-3 pr-3 text-slate-600 dark:text-slate-300">
                      <div className="font-semibold">{item.duration}</div>
                      <div className="text-[11px] max-w-[200px] truncate">{item.entryRequirements}</div>
                    </td>
                    <td className="py-3 pr-3">
                      {item.verificationStatus === 'VERIFIED' ? (
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                          Verified
                        </span>
                      ) : (
                        <span className="font-semibold text-amber-700 dark:text-amber-400">
                          Pending Registrar
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-3">
                      <div className="space-y-1">
                        <StaffStatusTag status={item.status} />
                        <div className="text-[11px] text-slate-500">
                          {item.admissionsOpen ? 'Intake Open' : 'Intake Closed'}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        {canEdit && (
                          <StaffButton variant="secondary" onClick={() => openEdit(item)}>
                            Edit
                          </StaffButton>
                        )}
                        {canEdit && (
                          <StaffButton
                            variant="secondary"
                            disabled={saving}
                            onClick={() => handleToggleAdmissions(item)}
                          >
                            {item.admissionsOpen ? 'Close Intake' : 'Open Intake'}
                          </StaffButton>
                        )}
                        {item.status === 'DRAFT' && canEdit && (
                          <StaffButton
                            variant="secondary"
                            disabled={saving}
                            onClick={() => handleTransition(item, 'submit')}
                          >
                            Submit
                          </StaffButton>
                        )}
                        {item.status === 'PENDING_APPROVAL' && canApprove && (
                          <StaffButton
                            disabled={saving}
                            onClick={() => handleTransition(item, 'approve')}
                          >
                            Approve &amp; Publish
                          </StaffButton>
                        )}
                        {item.status !== 'PUBLISHED' && canPublish && (
                          <StaffButton
                            variant="secondary"
                            disabled={saving}
                            onClick={() => handleTransition(item, 'publish')}
                          >
                            Publish
                          </StaffButton>
                        )}
                        {item.status !== 'ARCHIVED' && canEdit && (
                          <StaffButton
                            variant="secondary"
                            disabled={saving}
                            onClick={() => handleTransition(item, 'archive')}
                          >
                            Archive
                          </StaffButton>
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

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingId ? 'Edit Programme' : 'Add Programme'}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <form
            onSubmit={handleSave}
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-base font-extrabold text-[#102D50] dark:text-white">
                {editingId ? `Edit Programme — ${form.code}` : 'Add New Programme'}
              </h3>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="font-bold text-slate-700 dark:text-slate-200">Programme Code *</span>
                <input
                  required
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  placeholder="e.g. DICT-L6"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono uppercase"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700 dark:text-slate-200">Department</span>
                <select
                  value={form.departmentId}
                  onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
                >
                  {(data?.departments ?? []).map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.code})
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-bold text-slate-700 dark:text-slate-200">Full Programme Title *</span>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700 dark:text-slate-200">Qualification Level</span>
                <select
                  value={form.level}
                  onChange={(e) => setForm({ ...form, level: e.target.value as ProgrammeLevelLabel })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
                >
                  {LEVELS.map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700 dark:text-slate-200">Awarding Body</span>
                <input
                  value={form.awardingBody}
                  onChange={(e) => setForm({ ...form, awardingBody: e.target.value })}
                  placeholder="TVET CDACC or To be confirmed"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700 dark:text-slate-200">Duration</span>
                <input
                  value={form.duration}
                  onChange={(e) => setForm({ ...form, duration: e.target.value })}
                  placeholder="e.g. 2 Years or To be confirmed"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700 dark:text-slate-200">Trimester Structure</span>
                <input
                  value={form.trimesterStructure}
                  onChange={(e) => setForm({ ...form, trimesterStructure: e.target.value })}
                  placeholder="e.g. 6 Trimesters or To be confirmed"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-bold text-slate-700 dark:text-slate-200">Minimum Entry Requirements</span>
                <input
                  value={form.entryRequirements}
                  onChange={(e) => setForm({ ...form, entryRequirements: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700 dark:text-slate-200">Study Modes (comma separated)</span>
                <input
                  value={form.studyModesText}
                  onChange={(e) => setForm({ ...form, studyModesText: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700 dark:text-slate-200">Tuition per Trimester (KES, blank = Contact Admissions)</span>
                <input
                  type="number"
                  min={0}
                  value={form.tuitionAmountKes}
                  onChange={(e) => setForm({ ...form, tuitionAmountKes: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-bold text-slate-700 dark:text-slate-200">Campuses (comma separated)</span>
                <input
                  value={form.campusNamesText}
                  onChange={(e) => setForm({ ...form, campusNamesText: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-bold text-slate-700 dark:text-slate-200">Short Card Description</span>
                <textarea
                  rows={2}
                  value={form.shortDescription}
                  onChange={(e) => setForm({ ...form, shortDescription: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-bold text-slate-700 dark:text-slate-200">Full Overview</span>
                <textarea
                  rows={3}
                  value={form.overview}
                  onChange={(e) => setForm({ ...form, overview: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700 dark:text-slate-200">Registrar Verification</span>
                <select
                  value={form.verificationStatus}
                  onChange={(e) =>
                    setForm({ ...form, verificationStatus: e.target.value as ProgrammeVerificationStatus })
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
                >
                  <option value="PENDING_REGISTRAR">Pending Registrar Confirmation</option>
                  <option value="VERIFIED">Verified Official Curriculum</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700 dark:text-slate-200">Brochure Title (optional)</span>
                <input
                  value={form.brochureTitle}
                  onChange={(e) => setForm({ ...form, brochureTitle: e.target.value })}
                  placeholder="e.g. DICT-L6 Prospectus PDF"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-bold text-slate-700 dark:text-slate-200">Brochure URL (optional, https:// or /api/...)</span>
                <input
                  value={form.brochureUrl}
                  onChange={(e) => setForm({ ...form, brochureUrl: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-bold text-slate-700 dark:text-slate-200">Career Opportunities (one per line)</span>
                <textarea
                  rows={2}
                  value={form.careerOpportunitiesText}
                  onChange={(e) => setForm({ ...form, careerOpportunitiesText: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
                />
              </label>
              <label className="inline-flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={form.admissionsOpen}
                  onChange={(e) => setForm({ ...form, admissionsOpen: e.target.checked })}
                />
                <span>Open for Online Admissions</span>
              </label>
              <label className="inline-flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                />
                <span>Feature at top of Catalogue</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 dark:border-slate-800 pt-4">
              <StaffButton variant="secondary" type="button" onClick={() => setModalOpen(false)}>
                Cancel
              </StaffButton>
              <StaffButton type="submit" disabled={saving}>
                {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Draft Programme'}
              </StaffButton>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
