import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Briefcase,
  Building2,
  CheckCircle2,
  FileText,
  GraduationCap,
  HeartHandshake,
  Lock,
  LogOut,
  MessageCircle,
  Plus,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { PortalCapabilities } from './CollegeRoleDashboard';
import LearningCommunicationHub from '../learning-communication/LearningCommunicationHub';
import ParentDashboard from '../parent-portal/ParentDashboard';

export type StakeholderPortalRole = 'parent' | 'alumni' | 'employer' | 'contractor' | 'partner';

interface ParentLinkItem {
  id: string;
  studentRegNo: string;
  studentName: string;
  programme: string;
  campus: string;
  relationship: string;
  consentStatus: 'GRANTED' | 'PENDING_STUDENT_CONSENT' | 'REVOKED';
  consentGrantedAt: string | null;
  attendanceSummaryPct: number | null;
  feeBalanceKes: number | null;
  academicStanding: string | null;
}

interface AlumniRequestItem {
  id: string;
  reference: string;
  registrationNumber: string;
  requestType: 'OFFICIAL_TRANSCRIPT' | 'CERTIFICATE_REPLACEMENT' | 'MENTORSHIP_OFFER';
  destinationEmail: string;
  notes: string;
  status: 'SUBMITTED' | 'PROCESSING' | 'READY';
  createdAt: string;
}

interface EmployerPlacementItem {
  id: string;
  companyName: string;
  roleTitle: string;
  departmentScope: string;
  campusScope: string;
  slotsOpen: number;
  sharedApplicantsCount: number;
  stipendMonthlyKes: number;
  status: 'ACTIVE' | 'CLOSED';
  createdAt: string;
}

interface ContractorDeliverableItem {
  id: string;
  contractRef: string;
  projectTitle: string;
  campusName: string;
  milestoneTitle: string;
  complianceStatus: 'PENDING_SUBMISSION' | 'SUBMITTED' | 'VERIFIED';
  submittedNote: string;
  dueDate: string;
  updatedAt: string;
}

interface PartnerReportItem {
  id: string;
  organisationName: string;
  programmeTitle: string;
  sharedCohortCount: number;
  accreditationBody: string;
  complianceStatus: 'ON_TRACK' | 'REVIEW_DUE';
  reportNote: string;
  updatedAt: string;
}

interface StakeholderWorkspaceData {
  role: string;
  consentPolicyNotice?: string;
  links?: ParentLinkItem[];
  requests?: AlumniRequestItem[];
  placements?: EmployerPlacementItem[];
  deliverables?: ContractorDeliverableItem[];
  reports?: PartnerReportItem[];
}

const ROLE_META: Record<
  StakeholderPortalRole,
  {
    title: string;
    subtitle: string;
    icon: React.ComponentType<{ size?: number; className?: string }>;
  }
> = {
  parent: {
    title: 'Parent & Guardian Portal',
    subtitle: 'Consent-verified learner attendance, fee standing, and official college notices.',
    icon: Users,
  },
  alumni: {
    title: 'Alumni & Graduate Portal',
    subtitle: 'Official transcript dispatch requests, credential verification, and mentorship network.',
    icon: Award,
  },
  employer: {
    title: 'Verified Employer Portal',
    subtitle: 'Post industrial attachment openings and review shared graduating applicants.',
    icon: Briefcase,
  },
  contractor: {
    title: 'Contractor Deliverables Portal',
    subtitle: 'Submit campus project milestone deliverables and compliance certificates.',
    icon: Building2,
  },
  partner: {
    title: 'Institutional Partner Portal',
    subtitle: 'Shared apprenticeship cohorts, TVET/CDACC compliance updates, and joint reports.',
    icon: HeartHandshake,
  },
};

export default function StakeholderPortalWorkspace({
  role,
  onNavigate,
  onLogout,
}: {
  role: StakeholderPortalRole;
  onNavigate: (target: string) => void;
  onLogout: () => void;
}) {
  const meta = ROLE_META[role];
  const HeaderIcon = meta.icon;

  const [capabilities, setCapabilities] = useState<PortalCapabilities | null>(null);
  const [workspace, setWorkspace] = useState<StakeholderWorkspaceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [parentView, setParentView] = useState<'overview' | 'verified_links' | 'communication'>('overview');

  const [parentForm, setParentForm] = useState({
    studentRegNo: '',
    guardianPhone: '',
    relationship: 'Parent / Legal Guardian',
  });
  const [alumniForm, setAlumniForm] = useState({
    requestType: 'OFFICIAL_TRANSCRIPT' as AlumniRequestItem['requestType'],
    destinationEmail: '',
    notes: '',
  });
  const [employerForm, setEmployerForm] = useState({
    companyName: '',
    roleTitle: '',
    campusScope: 'Nairobi Main Campus',
    slotsOpen: 4,
    stipendMonthlyKes: 22000,
  });
  const [contractorForm, setContractorForm] = useState({
    contractRef: 'HCA/PROC/2026/CTR-19',
    milestoneTitle: '',
    submittedNote: '',
  });
  const [partnerForm, setPartnerForm] = useState({
    organisationName: '',
    programmeTitle: '',
    sharedCohortCount: 25,
    reportNote: '',
  });

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [capsRes, wsRes] = await Promise.all([
        fetch('/api/portal/my-capabilities', { credentials: 'include' }),
        fetch(`/api/portal/stakeholder/workspace?role=${role.toUpperCase()}`, {
          credentials: 'include',
        }),
      ]);
      const capsJson = await capsRes.json();
      const wsJson = await wsRes.json();
      if (!capsRes.ok || !capsJson.success) {
        throw new Error(capsJson.error || 'Unable to verify account capabilities.');
      }
      if (!wsRes.ok || !wsJson.success) {
        throw new Error(wsJson.error || `Access restricted for ${meta.title}.`);
      }
      setCapabilities(capsJson.data as PortalCapabilities);
      setWorkspace(wsJson.data as StakeholderWorkspaceData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load stakeholder portal.');
    } finally {
      setLoading(false);
    }
  }, [meta.title, role]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const submitForm = async (url: string, body: Record<string, unknown>, okMessage: string) => {
    setBanner(null);
    try {
      const res = await fetch(url, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Unable to submit record.');
      }
      setBanner({ type: 'ok', text: okMessage });
      await loadWorkspace();
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Submission failed.',
      });
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7FB] dark:bg-[#0b1424] text-slate-900 dark:text-slate-100 p-4 sm:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-[#1769AA] dark:text-blue-400">
              <HeaderIcon size={15} />
              <span>HI-TECH College Stakeholder Portal</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#092c60] dark:text-white">
              {meta.title}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">{meta.subtitle}</p>
            {capabilities && (
              <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                Signed in as <strong>{capabilities.accountProperties.fullName}</strong> (
                <span className="font-mono">{capabilities.accountProperties.registrationNumber}</span>
                ) · Scope: {capabilities.dataScopeSummary}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('/portal/role-dashboard')}
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <span>Role Overview</span>
              <ArrowRight size={14} />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/portal/security')}
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <ShieldCheck size={14} />
              <span>Account Security</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="px-3.5 py-2 rounded-xl bg-[#092c60] hover:bg-[#0d3a7d] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <LogOut size={14} />
              <span>Sign Out</span>
            </button>
          </div>
        </header>

        {banner && (
          <div
            className={`px-4 py-3 rounded-xl border text-xs font-medium flex items-center gap-2 ${
              banner.type === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800 text-red-900 dark:text-red-200'
            }`}
          >
            {banner.type === 'ok' ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
            <span>{banner.text}</span>
          </div>
        )}

        {loading && !workspace ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-xs text-slate-600 dark:text-slate-300">
            Verifying stakeholder authorization and loading scoped records...
          </div>
        ) : error ? (
          <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-amber-900 dark:text-amber-200">
              <Lock size={17} />
              <span>Access Restricted</span>
            </div>
            <p className="text-xs text-amber-800 dark:text-amber-200">{error}</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void loadWorkspace()}
                className="px-3.5 py-2 rounded-lg border border-amber-300 dark:border-amber-700 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <RefreshCw size={14} /> Retry
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/portal/dashboard')}
                className="px-3.5 py-2 rounded-lg bg-[#092c60] text-white text-xs font-semibold"
              >
                Return to Assigned Portal
              </button>
            </div>
          </div>
        ) : (
          workspace && (
            <>
              {role === 'parent' && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setParentView('overview')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 ${
                      parentView === 'overview'
                        ? 'bg-[#092c60] text-white border-[#092c60]'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    Student Progress &amp; Consent
                  </button>
                  <button
                    type="button"
                    onClick={() => setParentView('verified_links')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      parentView === 'verified_links'
                        ? 'bg-[#092c60] text-white border-[#092c60]'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <ShieldCheck size={14} />
                    <span>Verified Student Links</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setParentView('communication')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      parentView === 'communication'
                        ? 'bg-[#092c60] text-white border-[#092c60]'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <MessageCircle size={14} />
                    <span>Learning &amp; Communication</span>
                  </button>
                </div>
              )}

              {role === 'parent' && parentView === 'verified_links' ? (
                <ParentDashboard />
              ) : role === 'parent' && parentView === 'communication' ? (
                <LearningCommunicationHub
                  initialTab="chat"
                  title="Parent & Guardian Communication Centre"
                />
              ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* LEFT: ACTION FORM */}
              <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 text-xs">
                {role === 'parent' && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void submitForm(
                        '/api/portal/stakeholder/parent/link-request',
                        parentForm,
                        `Submitted consent verification link request for ${parentForm.studentRegNo}.`
                      ).then(() => setParentForm({ studentRegNo: '', guardianPhone: '', relationship: 'Parent / Legal Guardian' }));
                    }}
                    className="space-y-3"
                  >
                    <h2 className="text-sm font-bold text-[#092c60] dark:text-white">
                      Link Student Account (Consent-Gated)
                    </h2>
                    <p className="text-slate-500 dark:text-slate-400">
                      Student progress and fee balances remain withheld until learner consent is
                      explicitly granted.
                    </p>
                    <div>
                      <label className="block font-medium mb-1">Student Registration Number</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. HCA/STU/2026/001"
                        value={parentForm.studentRegNo}
                        onChange={(e) =>
                          setParentForm({ ...parentForm, studentRegNo: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-medium mb-1">
                        Guardian phone registered with the college
                      </label>
                      <input
                        type="tel"
                        required
                        inputMode="tel"
                        autoComplete="tel"
                        placeholder="e.g. 0712 345 678"
                        value={parentForm.guardianPhone}
                        onChange={(e) =>
                          setParentForm({ ...parentForm, guardianPhone: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg font-mono"
                      />
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        Must match the guardian number on your learner&apos;s admission record.
                      </p>
                    </div>
                    <div>
                      <label className="block font-medium mb-1">Relationship</label>
                      <input
                        type="text"
                        required
                        value={parentForm.relationship}
                        onChange={(e) =>
                          setParentForm({ ...parentForm, relationship: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2.5 bg-[#092c60] hover:bg-[#0d3a7d] text-white font-semibold rounded-xl inline-flex items-center justify-center gap-1.5"
                    >
                      <Plus size={14} /> Request Learner Consent Link
                    </button>
                  </form>
                )}

                {role === 'alumni' && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void submitForm(
                        '/api/portal/stakeholder/alumni/requests',
                        alumniForm,
                        'Alumni credential / transcript request submitted to Academic Registry.'
                      ).then(() =>
                        setAlumniForm({
                          requestType: 'OFFICIAL_TRANSCRIPT',
                          destinationEmail: '',
                          notes: '',
                        })
                      );
                    }}
                    className="space-y-3"
                  >
                    <h2 className="text-sm font-bold text-[#092c60] dark:text-white">
                      Request Transcript or Credential Verification
                    </h2>
                    <div>
                      <label className="block font-medium mb-1">Request Type</label>
                      <select
                        value={alumniForm.requestType}
                        onChange={(e) =>
                          setAlumniForm({
                            ...alumniForm,
                            requestType: e.target.value as AlumniRequestItem['requestType'],
                          })
                        }
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                      >
                        <option value="OFFICIAL_TRANSCRIPT">Official Certified Transcript</option>
                        <option value="CERTIFICATE_REPLACEMENT">Certificate Re-Issuance</option>
                        <option value="MENTORSHIP_OFFER">Register as Industry Mentor</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-medium mb-1">Recipient / Employer Email</label>
                      <input
                        type="email"
                        required
                        placeholder="hr@organization.co.ke"
                        value={alumniForm.destinationEmail}
                        onChange={(e) =>
                          setAlumniForm({ ...alumniForm, destinationEmail: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block font-medium mb-1">Purpose &amp; Notes</label>
                      <textarea
                        rows={3}
                        required
                        value={alumniForm.notes}
                        onChange={(e) => setAlumniForm({ ...alumniForm, notes: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2.5 bg-[#092c60] hover:bg-[#0d3a7d] text-white font-semibold rounded-xl inline-flex items-center justify-center gap-1.5"
                    >
                      <Plus size={14} /> Submit Registry Request
                    </button>
                  </form>
                )}

                {role === 'employer' && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void submitForm(
                        '/api/portal/stakeholder/employer/placements',
                        employerForm,
                        `Published attachment opening: ${employerForm.roleTitle}.`
                      ).then(() =>
                        setEmployerForm({
                          companyName: '',
                          roleTitle: '',
                          campusScope: 'Nairobi Main Campus',
                          slotsOpen: 4,
                          stipendMonthlyKes: 22000,
                        })
                      );
                    }}
                    className="space-y-3"
                  >
                    <h2 className="text-sm font-bold text-[#092c60] dark:text-white">
                      Post Attachment or Graduate Placement
                    </h2>
                    <div>
                      <label className="block font-medium mb-1">Employer Organisation</label>
                      <input
                        type="text"
                        required
                        value={employerForm.companyName}
                        onChange={(e) =>
                          setEmployerForm({ ...employerForm, companyName: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block font-medium mb-1">Opportunity Title</label>
                      <input
                        type="text"
                        required
                        value={employerForm.roleTitle}
                        onChange={(e) =>
                          setEmployerForm({ ...employerForm, roleTitle: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block font-medium mb-1">Open Slots</label>
                        <input
                          type="number"
                          min={1}
                          value={employerForm.slotsOpen}
                          onChange={(e) =>
                            setEmployerForm({ ...employerForm, slotsOpen: Number(e.target.value) })
                          }
                          className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-medium mb-1">Monthly Stipend (KES)</label>
                        <input
                          type="number"
                          min={0}
                          value={employerForm.stipendMonthlyKes}
                          onChange={(e) =>
                            setEmployerForm({
                              ...employerForm,
                              stipendMonthlyKes: Number(e.target.value),
                            })
                          }
                          className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg font-mono"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2.5 bg-[#092c60] hover:bg-[#0d3a7d] text-white font-semibold rounded-xl inline-flex items-center justify-center gap-1.5"
                    >
                      <Plus size={14} /> Publish Employer Opening
                    </button>
                  </form>
                )}

                {role === 'contractor' && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void submitForm(
                        '/api/portal/stakeholder/contractor/deliverables',
                        contractorForm,
                        `Submitted milestone deliverable for ${contractorForm.contractRef}.`
                      ).then(() =>
                        setContractorForm({
                          contractRef: 'HCA/PROC/2026/CTR-19',
                          milestoneTitle: '',
                          submittedNote: '',
                        })
                      );
                    }}
                    className="space-y-3"
                  >
                    <h2 className="text-sm font-bold text-[#092c60] dark:text-white">
                      Submit Contract Milestone Deliverable
                    </h2>
                    <div>
                      <label className="block font-medium mb-1">Contract Reference</label>
                      <input
                        type="text"
                        required
                        value={contractorForm.contractRef}
                        onChange={(e) =>
                          setContractorForm({ ...contractorForm, contractRef: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-medium mb-1">Milestone Title</label>
                      <input
                        type="text"
                        required
                        value={contractorForm.milestoneTitle}
                        onChange={(e) =>
                          setContractorForm({ ...contractorForm, milestoneTitle: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block font-medium mb-1">Compliance Verification Notes</label>
                      <textarea
                        rows={3}
                        required
                        value={contractorForm.submittedNote}
                        onChange={(e) =>
                          setContractorForm({ ...contractorForm, submittedNote: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2.5 bg-[#092c60] hover:bg-[#0d3a7d] text-white font-semibold rounded-xl inline-flex items-center justify-center gap-1.5"
                    >
                      <Plus size={14} /> Submit Deliverable Evidence
                    </button>
                  </form>
                )}

                {role === 'partner' && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void submitForm(
                        '/api/portal/stakeholder/partner/reports',
                        partnerForm,
                        `Submitted partnership compliance update for ${partnerForm.programmeTitle}.`
                      ).then(() =>
                        setPartnerForm({
                          organisationName: '',
                          programmeTitle: '',
                          sharedCohortCount: 25,
                          reportNote: '',
                        })
                      );
                    }}
                    className="space-y-3"
                  >
                    <h2 className="text-sm font-bold text-[#092c60] dark:text-white">
                      Submit Partnership Cohort Report
                    </h2>
                    <div>
                      <label className="block font-medium mb-1">Partner Organisation</label>
                      <input
                        type="text"
                        required
                        value={partnerForm.organisationName}
                        onChange={(e) =>
                          setPartnerForm({ ...partnerForm, organisationName: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block font-medium mb-1">Shared Programme Title</label>
                      <input
                        type="text"
                        required
                        value={partnerForm.programmeTitle}
                        onChange={(e) =>
                          setPartnerForm({ ...partnerForm, programmeTitle: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block font-medium mb-1">Cohort Size</label>
                      <input
                        type="number"
                        min={1}
                        value={partnerForm.sharedCohortCount}
                        onChange={(e) =>
                          setPartnerForm({
                            ...partnerForm,
                            sharedCohortCount: Number(e.target.value),
                          })
                        }
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-medium mb-1">Activity Summary</label>
                      <textarea
                        rows={3}
                        required
                        value={partnerForm.reportNote}
                        onChange={(e) =>
                          setPartnerForm({ ...partnerForm, reportNote: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2.5 bg-[#092c60] hover:bg-[#0d3a7d] text-white font-semibold rounded-xl inline-flex items-center justify-center gap-1.5"
                    >
                      <Plus size={14} /> Log Partner Progress Report
                    </button>
                  </form>
                )}
              </div>

              {/* RIGHT: SCOPED DATA RECORDS */}
              <div className="lg:col-span-7 space-y-6">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 text-xs">
                  {role === 'parent' && (
                    <>
                      <div className="p-3 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/30 text-blue-900 dark:text-blue-200 flex items-start gap-2">
                        <ShieldCheck size={16} className="shrink-0 mt-0.5" />
                        <span>{workspace.consentPolicyNotice}</span>
                      </div>
                      <div className="divide-y divide-slate-200 dark:divide-slate-800">
                        {(workspace.links ?? []).map((link) => (
                          <div key={link.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <strong className="text-sm text-[#092c60] dark:text-white">
                                  {link.studentName}
                                </strong>
                                <span className="ml-2 font-mono text-slate-500">
                                  {link.studentRegNo}
                                </span>
                                <span className="block text-slate-500 dark:text-slate-400">
                                  {link.programme} · {link.campus}
                                </span>
                              </div>
                              <span
                                className={`font-mono text-[11px] font-semibold px-2 py-0.5 rounded border ${
                                  link.consentStatus === 'GRANTED'
                                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                                    : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300'
                                }`}
                              >
                                {link.consentStatus}
                              </span>
                            </div>
                            {link.consentStatus === 'GRANTED' ? (
                              <div className="grid grid-cols-3 gap-2.5 pt-1 font-mono tabular-nums">
                                <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-2">
                                  <span className="text-slate-500 block font-sans">Attendance</span>
                                  <strong>{link.attendanceSummaryPct ?? 0}%</strong>
                                </div>
                                <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-2">
                                  <span className="text-slate-500 block font-sans">Fee Balance</span>
                                  <strong>
                                    KES {(link.feeBalanceKes ?? 0).toLocaleString()}
                                  </strong>
                                </div>
                                <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-2">
                                  <span className="text-slate-500 block font-sans">Standing</span>
                                  <strong className="font-sans">{link.academicStanding}</strong>
                                </div>
                              </div>
                            ) : (
                              <p className="text-slate-500 dark:text-slate-400 italic">
                                Attendance and financial metrics are locked pending active learner consent.
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  {role === 'alumni' && (
                    <div className="divide-y divide-slate-200 dark:divide-slate-800">
                      <h2 className="text-sm font-bold text-[#092c60] dark:text-white pb-2 flex items-center gap-2">
                        <FileText size={16} className="text-[#1769AA]" />
                        <span>Transcript &amp; Graduate Credential Requests</span>
                      </h2>
                      {(workspace.requests ?? []).map((req) => (
                        <div key={req.id} className="py-3 flex items-start justify-between gap-3">
                          <div>
                            <strong className="font-mono text-[#092c60] dark:text-blue-400">
                              {req.reference}
                            </strong>{' '}
                            · <span className="font-semibold">{req.requestType}</span>
                            <p className="text-slate-600 dark:text-slate-300 mt-0.5">{req.notes}</p>
                            <span className="text-[11px] text-slate-500">
                              Recipient: {req.destinationEmail}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                            {req.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {role === 'employer' && (
                    <div className="divide-y divide-slate-200 dark:divide-slate-800">
                      <h2 className="text-sm font-bold text-[#092c60] dark:text-white pb-2 flex items-center gap-2">
                        <GraduationCap size={16} className="text-[#1769AA]" />
                        <span>Shared Placement Opportunities &amp; Applicants</span>
                      </h2>
                      {(workspace.placements ?? []).map((p) => (
                        <div key={p.id} className="py-3 flex items-start justify-between gap-3">
                          <div>
                            <strong className="text-slate-900 dark:text-white">{p.roleTitle}</strong>
                            <span className="block text-slate-500 dark:text-slate-400">
                              {p.companyName} · {p.campusScope} · Stipend KES{' '}
                              <span className="font-mono">{p.stipendMonthlyKes.toLocaleString()}</span>
                            </span>
                          </div>
                          <div className="text-right font-mono tabular-nums">
                            <strong>{p.slotsOpen} slots</strong>
                            <span className="block text-[11px] text-slate-500">
                              {p.sharedApplicantsCount} applicants shared
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {role === 'contractor' && (
                    <div className="divide-y divide-slate-200 dark:divide-slate-800">
                      <h2 className="text-sm font-bold text-[#092c60] dark:text-white pb-2">
                        Assigned Contract Deliverables
                      </h2>
                      {(workspace.deliverables ?? []).map((d) => (
                        <div key={d.id} className="py-3 flex items-start justify-between gap-3">
                          <div>
                            <strong className="font-mono text-[#092c60] dark:text-blue-400">
                              {d.contractRef}
                            </strong>{' '}
                            — <span className="font-semibold">{d.milestoneTitle}</span>
                            <p className="text-slate-600 dark:text-slate-300 mt-0.5">{d.submittedNote}</p>
                            <span className="text-[11px] text-slate-500 font-mono">
                              Due {d.dueDate} · {d.campusName}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                            {d.complianceStatus}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {role === 'partner' && (
                    <div className="divide-y divide-slate-200 dark:divide-slate-800">
                      <h2 className="text-sm font-bold text-[#092c60] dark:text-white pb-2">
                        Authorized Partnership Programme Reports
                      </h2>
                      {(workspace.reports ?? []).map((r) => (
                        <div key={r.id} className="py-3 flex items-start justify-between gap-3">
                          <div>
                            <strong className="text-slate-900 dark:text-white">
                              {r.programmeTitle}
                            </strong>
                            <span className="block text-slate-500 dark:text-slate-400">
                              {r.organisationName} · {r.accreditationBody} ·{' '}
                              <span className="font-mono">{r.sharedCohortCount}</span> trainees
                            </span>
                            <p className="text-slate-600 dark:text-slate-300 mt-0.5">{r.reportNote}</p>
                          </div>
                          <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                            {r.complianceStatus}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {capabilities && (
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-2 text-xs">
                    <h3 className="font-bold text-slate-800 dark:text-slate-200">
                      Enforced Access Boundaries
                    </h3>
                    <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-300">
                      {capabilities.restrictedFrom.map((rule) => (
                        <li key={rule}>{rule}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
              </div>
              )}
            </>
          )
        )}
      </div>
    </div>
  );
}
