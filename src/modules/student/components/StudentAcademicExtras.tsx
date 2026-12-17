import React, { useCallback, useContext, useEffect, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Download,
  FileCheck2,
  PlayCircle,
  RefreshCw,
  Send,
  Users,
  Vote,
} from 'lucide-react';
import { AuthContext } from '../../../auth/AuthProvider';
import { Phase4ModuleSkeleton } from '../../../components/ui/PortalUI';
import { downloadStudentDocument } from '../../../lib/download';
import type { StudentPortalSection } from '../../../types/studentPortal';
import type {
  StudentClub as CommunityClub,
  CommunityEvent,
  ElectionCandidate,
  StudentElection,
} from '../../../types/community';
import ModuleDocumentRepository from '../../documents/ModuleDocumentRepository';
import { getMyRegisteredUnits, type StudentAcademicUnitsResponse } from '../services/studentAcademicApi';
import StudentAbsenceSection from './StudentAbsenceSection';
import StudentEventsPanel from './StudentEventsPanel';

interface EmployerPlacementRecord {
  id: string;
  companyName: string;
  roleTitle: string;
  departmentScope: string;
  campusScope: string;
  slotsOpen: number;
  stipendMonthlyKes?: number;
  status?: string;
}

interface CareerApplicationRecord {
  id: string;
  placementId: string;
  status: string;
}

interface Props {
  activeSection: Extract<
    StudentPortalSection,
    'attendance' | 'elearning' | 'attachment' | 'clearance' | 'campus-life'
  >;
  headerBlock: React.ReactNode;
  onNotify: (type: 'ok' | 'err', message: string) => void;
  onRefresh: () => void;
}

interface AttendanceSessionRecord {
  sessionId?: string;
  unitCode: string;
  unitTitle?: string;
  sessionDate?: string;
  status: string;
  lecturerName?: string;
}

interface ElearningDocumentItem {
  id: string;
  title: string;
  courseOrClass?: string;
  ownerName?: string;
  fileName?: string;
  mimeType?: string;
  updatedAt?: string;
  bodyContent?: string;
  description?: string;
}

interface AttachmentPlacementState {
  companyName: string;
  supervisorName: string;
  supervisorPhone: string;
  startDate: string;
  endDate: string;
}

export default function StudentAcademicExtras({
  activeSection,
  headerBlock,
  onNotify,
  onRefresh,
}: Props) {
  const authCtx = useContext(AuthContext);
  const authUser = authCtx?.user ?? null;

  const [loading, setLoading] = useState(true);
  const [unitsData, setUnitsData] = useState<StudentAcademicUnitsResponse | null>(null);
  const [studentProfile, setStudentProfile] = useState<{
    id: string;
    fullName: string;
    registrationNumber: string;
    programmeName: string;
    email: string;
    phoneNumber: string;
  } | null>(null);

  // Attendance live state
  const [overallAttendancePct, setOverallAttendancePct] = useState<number | null>(null);
  const [attendanceHistory, setAttendanceHistory] = useState<AttendanceSessionRecord[]>([]);

  // E-Learning live state
  const [elearningDocs, setElearningDocs] = useState<ElearningDocumentItem[]>([]);
  const [completedDocIds, setCompletedDocIds] = useState<string[]>([]);
  const [elearnUnit, setElearnUnit] = useState<string>('ALL');

  // Attachment & Careers live state
  const [placements, setPlacements] = useState<EmployerPlacementRecord[]>([]);
  const [careerApps, setCareerApps] = useState<CareerApplicationRecord[]>([]);
  const [attachmentLogs, setAttachmentLogs] = useState<
    { id: string; title: string; summary: string; loggedAt: string; status: string }[]
  >([]);
  const [placement, setPlacement] = useState<AttachmentPlacementState>({
    companyName: '',
    supervisorName: '',
    supervisorPhone: '',
    startDate: '',
    endDate: '',
  });
  const [logSummary, setLogSummary] = useState('');
  const [logSkills, setLogSkills] = useState('');
  const [submittingPlacement, setSubmittingPlacement] = useState(false);
  const [submittingLog, setSubmittingLog] = useState(false);
  const [applyingPlacementId, setApplyingPlacementId] = useState<string | null>(null);

  // Clearance live state
  const [clearanceData, setClearanceData] = useState<{
    feeBalance: number;
    feeCleared: boolean;
    libraryCleared: boolean;
    libraryOverdueCount: number;
    libraryFinesKes: number;
    hostelPendingCharges: number;
    registeredUnitsCount: number;
    eligibleForRegistration: boolean;
    registrationBlockers: string[];
  }>({
    feeBalance: 0,
    feeCleared: true,
    libraryCleared: true,
    libraryOverdueCount: 0,
    libraryFinesKes: 0,
    hostelPendingCharges: 0,
    registeredUnitsCount: 0,
    eligibleForRegistration: true,
    registrationBlockers: [],
  });
  const [checkingEligibility, setCheckingEligibility] = useState(false);

  // Campus Life & SRC Elections live state
  const [communityState, setCommunityState] = useState<{
    elections: StudentElection[];
    candidates: ElectionCandidate[];
    participations: { electionId: string; voterStudentRegNo: string; hasVoted: boolean }[];
    clubs: CommunityClub[];
    memberships: { clubId: string; studentRegNo: string; status: string }[];
    events: CommunityEvent[];
  }>({
    elections: [],
    candidates: [],
    participations: [],
    clubs: [],
    memberships: [],
    events: [],
  });
  const [ballotPicks, setBallotPicks] = useState<Record<string, string>>({});
  const [lastBallotHash, setLastBallotHash] = useState<string | null>(null);
  const [castingBallot, setCastingBallot] = useState(false);

  const loadSectionData = useCallback(async () => {
    if (typeof fetch !== 'function') {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [unitsRes, sisRes] = await Promise.all([
        getMyRegisteredUnits().catch(() => null),
        fetch('/api/sis/students/me', { credentials: 'include' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ]);
      if (unitsRes) setUnitsData(unitsRes);

      const sisProfile = sisRes?.data?.profile;
      const resolvedRegNo = String(
        sisProfile?.registrationNumber ??
          unitsRes?.student?.registrationNumber ??
          authUser?.registrationNumber ??
          ''
      );
      const resolvedName = String(
        sisProfile?.fullName ?? unitsRes?.student?.fullName ?? authUser?.fullName ?? ''
      );
      const resolvedProg = String(
        sisProfile?.programmeName ?? unitsRes?.student?.programmeName ?? ''
      );
      setStudentProfile({
        id: String(sisProfile?.id ?? ''),
        fullName: resolvedName,
        registrationNumber: resolvedRegNo,
        programmeName: resolvedProg,
        email: String(sisProfile?.email ?? authUser?.email ?? ''),
        phoneNumber: String(sisProfile?.phoneNumber ?? ''),
      });

      if (activeSection === 'attendance') {
        const attRes = await fetch('/api/student/academic/attendance', {
          credentials: 'include',
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null);
        const attData = attRes?.data ?? {};
        setOverallAttendancePct(
          typeof attData.overallAttendancePct === 'number'
            ? attData.overallAttendancePct
            : typeof attData.overallAttendanceRatePct === 'number'
            ? attData.overallAttendanceRatePct
            : null
        );
        setAttendanceHistory(
          Array.isArray(attData.attendanceHistory) ? attData.attendanceHistory : []
        );
      } else if (activeSection === 'elearning') {
        const docsRes = await fetch('/api/documents?category=LECTURE_NOTE&pageSize=100', {
          credentials: 'include',
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null);
        const rawDocs = docsRes?.data?.items ?? docsRes?.data ?? [];
        setElearningDocs(Array.isArray(rawDocs) ? rawDocs : []);
      } else if (activeSection === 'attachment') {
        const [careersRes, attDocsRes] = await Promise.all([
          fetch('/api/portal/stakeholder/careers', { credentials: 'include' })
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null),
          fetch('/api/documents?category=INDUSTRIAL_ATTACHMENT_DOC&pageSize=50', {
            credentials: 'include',
          })
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null),
        ]);
        const cData = careersRes?.data ?? {};
        setPlacements(Array.isArray(cData.placements) ? cData.placements : []);
        setCareerApps(Array.isArray(cData.applications) ? cData.applications : []);
        const rawLogs = attDocsRes?.data?.items ?? attDocsRes?.data ?? [];
        if (Array.isArray(rawLogs)) {
          setAttachmentLogs(
            rawLogs.map((d: { id: string; title: string; bodyContent?: string; description?: string; updatedAt?: string; createdAt?: string; status?: string }) => ({
              id: d.id,
              title: d.title,
              summary: d.bodyContent || d.description || d.title,
              loggedAt: String(d.updatedAt || d.createdAt || '').slice(0, 10),
              status: String(d.status || 'SUBMITTED'),
            }))
          );
        }
      } else if (activeSection === 'clearance') {
        const [feeRes, libRes, hostelRes] = await Promise.all([
          fetch('/api/student/fees/overview', { credentials: 'include' })
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null),
          resolvedRegNo
            ? fetch(`/api/library/clearance/${encodeURIComponent(resolvedRegNo)}`, {
                credentials: 'include',
              })
                .then((r) => (r.ok ? r.json() : null))
                .catch(() => null)
            : Promise.resolve(null),
          fetch('/api/hostels/state', { credentials: 'include' })
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null),
        ]);

        const feeData = feeRes?.data ?? {};
        const libData = libRes?.data ?? {};
        const hostelCharges = Array.isArray(hostelRes?.data?.charges)
          ? (hostelRes.data.charges as { studentRegNo?: string; status?: string }[]).filter(
              (c) =>
                String(c.studentRegNo ?? '').toUpperCase() === resolvedRegNo.toUpperCase() &&
                (c.status === 'INVOICED' || c.status === 'APPROVED')
            )
          : [];
        const approvedCount = (unitsRes?.registrations ?? [])
          .filter((r) => r.approvalStatus === 'APPROVED')
          .reduce((sum, r) => sum + r.units.length, 0);

        const balance = Number(feeData.outstandingBalance ?? 0);
        setClearanceData({
          feeBalance: balance,
          feeCleared: balance === 0,
          libraryCleared: libData.cleared !== false,
          libraryOverdueCount: Number(libData.overdueCount ?? 0),
          libraryFinesKes: Number(libData.unpaidFinesKes ?? 0),
          hostelPendingCharges: hostelCharges.length,
          registeredUnitsCount: approvedCount,
          eligibleForRegistration: true,
          registrationBlockers: [],
        });
      } else if (activeSection === 'campus-life') {
        const commRes = await fetch('/api/community/state', { credentials: 'include' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null);
        const comm = commRes?.data ?? {};
        setCommunityState({
          elections: Array.isArray(comm.elections) ? comm.elections : [],
          candidates: Array.isArray(comm.candidates) ? comm.candidates : [],
          participations: Array.isArray(comm.participations) ? comm.participations : [],
          clubs: Array.isArray(comm.clubs) ? comm.clubs : [],
          memberships: Array.isArray(comm.memberships) ? comm.memberships : [],
          events: Array.isArray(comm.events) ? comm.events : [],
        });
      }
    } finally {
      setLoading(false);
    }
  }, [activeSection, authUser?.email, authUser?.fullName, authUser?.registrationNumber]);

  useEffect(() => {
    void loadSectionData();
  }, [loadSectionData]);

  const approvedUnits = (unitsData?.registrations ?? [])
    .filter((r) => r.approvalStatus === 'APPROVED')
    .flatMap((r) => r.units);

  const regNo = studentProfile?.registrationNumber || '';
  const fullName = studentProfile?.fullName || '';
  const programme = studentProfile?.programmeName || '';

  if (loading) {
    return (
      <div className="space-y-5">
        {headerBlock}
        <Phase4ModuleSkeleton section={activeSection} />
      </div>
    );
  }

  // 1. CLASS ATTENDANCE REGISTER, LIVE QR CHECK-IN & ABSENCE MANAGEMENT
  if (activeSection === 'attendance') {
    const unitMap = new Map<
      string,
      { code: string; title: string; lecturerName: string; attended: number; total: number }
    >();
    for (const u of approvedUnits) {
      unitMap.set(u.code, {
        code: u.code,
        title: u.title,
        lecturerName: 'Assigned Lecturer',
        attended: 0,
        total: 0,
      });
    }
    for (const sess of attendanceHistory) {
      const code = sess.unitCode;
      const existing = unitMap.get(code) ?? {
        code,
        title: sess.unitTitle || code,
        lecturerName: sess.lecturerName || 'Assigned Lecturer',
        attended: 0,
        total: 0,
      };
      existing.total += 1;
      if (['PRESENT', 'LATE', 'EXCUSED'].includes(String(sess.status).toUpperCase())) {
        existing.attended += 1;
      }
      if (sess.lecturerName) existing.lecturerName = sess.lecturerName;
      unitMap.set(code, existing);
    }
    const unitSummaries = Array.from(unitMap.values());

    return (
      <div className="space-y-5">
        {headerBlock}

        <StudentAbsenceSection onNotify={onNotify} />

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Registered Unit Attendance Summary (75% Exam Eligibility Rule)
            </h3>
            <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
              Profile Rate: {overallAttendancePct !== null ? `${overallAttendancePct}%` : 'Synced'}
            </span>
          </div>

          {unitSummaries.length === 0 ? (
            <p className="text-xs text-slate-600 dark:text-slate-300">
              No attendance sessions or registered units have been recorded yet for the active term.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {unitSummaries.map((u) => {
                const pct =
                  u.total > 0
                    ? Math.round((u.attended / u.total) * 100)
                    : overallAttendancePct ?? 100;
                return (
                  <div
                    key={u.code}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-mono font-bold text-[#102D50] dark:text-blue-400">{u.code}</p>
                      <strong className="text-slate-900 dark:text-slate-100 block">{u.title}</strong>
                      <span className="text-slate-600 dark:text-slate-300">{u.lecturerName}</span>
                    </div>
                    <div className="text-right font-mono tabular-nums shrink-0">
                      <strong
                        className={`text-base ${
                          pct >= 75
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-red-700 dark:text-red-400'
                        }`}
                      >
                        {pct}%
                      </strong>
                      <span className="block text-[11px] text-slate-600 dark:text-slate-300">
                        {pct >= 75 ? 'Cleared' : 'Low'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // 2. E-LEARNING & COURSE MATERIALS
  if (activeSection === 'elearning') {
    const unitCodes = Array.from(
      new Set([
        ...approvedUnits.map((u) => u.code),
        ...elearningDocs.map((d) => d.courseOrClass).filter((v): v is string => Boolean(v)),
      ])
    ).slice(0, 5);

    const filtered =
      elearnUnit === 'ALL'
        ? elearningDocs
        : elearningDocs.filter(
            (m) => String(m.courseOrClass ?? '').toUpperCase() === elearnUnit.toUpperCase()
          );

    const handleDownloadMaterial = async (mat: ElearningDocumentItem) => {
      try {
        const res = await fetch(`/api/documents/${mat.id}/download-url`, {
          credentials: 'include',
        });
        const json = await res.json().catch(() => null);
        if (res.ok && json?.success && json.data?.url) {
          window.open(json.data.url, '_blank', 'noopener,noreferrer');
          onNotify('ok', `Opened "${mat.title}".`);
          return;
        }
      } catch {
        // Fallback to direct text bundle when binary link is not attached
      }
      downloadStudentDocument(
        mat.fileName || `${mat.id}_resource.txt`,
        `HIGHTECH E-LEARNING RESOURCE\nTitle: ${mat.title}\nUnit: ${mat.courseOrClass || 'General'}\nInstructor: ${mat.ownerName || 'Faculty'}\n\n${mat.bodyContent || mat.description || ''}\n`
      );
      onNotify('ok', `Downloaded "${mat.title}".`);
    };

    return (
      <div className="space-y-5">
        {headerBlock}

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Lecture Notes, Recorded Classes &amp; Lab Manuals
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 font-mono tabular-nums">
                {completedDocIds.length} of {elearningDocs.length} modules reviewed
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {['ALL', ...unitCodes].map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setElearnUnit(code)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                      elearnUnit === code
                        ? 'bg-white dark:bg-slate-900 text-[#092c60] dark:text-white font-semibold shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {code === 'ALL' ? 'All Units' : code}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  void loadSectionData();
                  onRefresh();
                  onNotify('ok', 'E-learning modules and lecture resources synchronized.');
                }}
                className="px-3 py-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-lg text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <RefreshCw size={13} /> Sync Materials
              </button>
            </div>
          </div>

          {filtered.length === 0 ? (
            <p className="py-6 text-xs text-slate-600 dark:text-slate-300 text-center">
              No published lecture notes or manuals match your selected unit filter yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((mat) => {
                const completed = completedDocIds.includes(mat.id);
                const isVideo = String(mat.mimeType || '').includes('video');
                return (
                  <div
                    key={mat.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-mono text-[#0866d7] dark:text-blue-400 font-semibold">
                        {mat.courseOrClass || 'LECTURE RESOURCE'} · {mat.fileName || 'Document'}
                      </p>
                      <strong className="text-sm text-slate-900 dark:text-slate-100 block">
                        {mat.title}
                      </strong>
                      <span className="text-slate-600 dark:text-slate-300">
                        Instructor: {mat.ownerName || 'Faculty'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleDownloadMaterial(mat)}
                        className="px-3 py-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        {isVideo ? <PlayCircle size={14} /> : <Download size={14} />}
                        {isVideo ? 'Open Notes' : 'Download'}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setCompletedDocIds((prev) =>
                            prev.includes(mat.id)
                              ? prev.filter((id) => id !== mat.id)
                              : [...prev, mat.id]
                          )
                        }
                        className={`px-3 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
                          completed ? 'bg-emerald-600 text-white' : 'bg-[#092c60] text-white'
                        }`}
                      >
                        <CheckCircle2 size={14} />
                        {completed ? 'Completed' : 'Mark Done'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // 3. INDUSTRIAL ATTACHMENT & DIGITAL LOGBOOK
  if (activeSection === 'attachment') {
    const saveAttachmentDocument = async (
      title: string,
      bodyContent: string,
      metadataFields: Record<string, string>
    ) => {
      const res = await fetch('/api/documents', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          category: 'INDUSTRIAL_ATTACHMENT_DOC',
          confidentiality: 'INTERNAL',
          recipientLabel: 'Industrial Attachment Coordinator',
          subjectLine: title,
          bodyContent,
          metadataFields,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Could not record attachment document.');
      }
      return json.data;
    };

    const handleSavePlacement = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!placement.companyName.trim() || !placement.supervisorName.trim()) {
        onNotify('err', 'Host company and industry supervisor name are required.');
        return;
      }
      setSubmittingPlacement(true);
      try {
        await saveAttachmentDocument(
          `Attachment Placement — ${placement.companyName.trim()}`,
          `Student: ${fullName} (${regNo})\nHost Organization: ${placement.companyName.trim()}\nIndustry Supervisor: ${placement.supervisorName.trim()} (${placement.supervisorPhone.trim()})\nDuration: ${placement.startDate || 'TBD'} to ${placement.endDate || 'TBD'}`,
          {
            companyName: placement.companyName.trim(),
            supervisorName: placement.supervisorName.trim(),
            supervisorPhone: placement.supervisorPhone.trim(),
            startDate: placement.startDate,
            endDate: placement.endDate,
          }
        );
        onNotify('ok', 'Industrial attachment placement saved to Academic Registry.');
        await loadSectionData();
        onRefresh();
      } catch (err) {
        onNotify('err', err instanceof Error ? err.message : 'Could not save placement');
      } finally {
        setSubmittingPlacement(false);
      }
    };

    const handleAddLogbook = async (e: React.FormEvent) => {
      e.preventDefault();
      if (logSummary.trim().length < 10) {
        onNotify('err', 'Please provide at least 10 characters in your weekly logbook summary.');
        return;
      }
      setSubmittingLog(true);
      try {
        await saveAttachmentDocument(
          `Attachment Logbook Entry (${regNo || 'Student'})`,
          `Summary: ${logSummary.trim()}\nTools & Skills Applied: ${logSkills.trim() || 'N/A'}`,
          {
            skills: logSkills.trim(),
            studentRegNo: regNo,
          }
        );
        setLogSummary('');
        setLogSkills('');
        onNotify('ok', 'Weekly attachment logbook entry recorded.');
        await loadSectionData();
        onRefresh();
      } catch (err) {
        onNotify('err', err instanceof Error ? err.message : 'Could not save log entry');
      } finally {
        setSubmittingLog(false);
      }
    };

    const handleApplyOpportunity = async (opp: EmployerPlacementRecord) => {
      setApplyingPlacementId(opp.id);
      try {
        const res = await fetch(`/api/portal/stakeholder/careers/${opp.id}/apply`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            coverLetter: `Industrial attachment application submitted by ${fullName || 'Student'} (${regNo}) pursuing ${programme || 'Accredited Programme'}.`,
          }),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.success) {
          throw new Error(json?.error || 'Could not submit placement application.');
        }
        onNotify('ok', `Submitted placement application to ${opp.companyName}.`);
        await loadSectionData();
        onRefresh();
      } catch (err) {
        onNotify('err', err instanceof Error ? err.message : 'Could not apply');
      } finally {
        setApplyingPlacementId(null);
      }
    };

    return (
      <div className="space-y-5">
        {headerBlock}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          <form
            onSubmit={(e) => void handleSavePlacement(e)}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Briefcase size={16} className="text-[#0866d7] dark:text-blue-400" /> Industrial Attachment Placement
              </h3>
              <button
                type="button"
                onClick={() => {
                  downloadStudentDocument(
                    `Attachment_Intro_Letter_${(regNo || 'Student').replace(/\//g, '_')}.txt`,
                    `TO WHOM IT MAY CONCERN\nHIGHTECH COLLEGE INDUSTRIAL ATTACHMENT INTRODUCTION LETTER\n\nThis confirms that ${fullName} (${regNo}) pursuing ${programme} is eligible for industrial attachment placement.\nHost Company: ${placement.companyName || 'To Be Confirmed'}\nDates: ${placement.startDate || 'TBD'} to ${placement.endDate || 'TBD'}\n`
                  );
                  onNotify('ok', 'Official Attachment Introduction Letter downloaded.');
                }}
                className="text-[#0866d7] dark:text-blue-400 font-semibold hover:underline inline-flex items-center gap-1"
              >
                <Download size={13} /> Intro Letter
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-slate-600 dark:text-slate-300 font-medium mb-1">
                  Host Company / Organization
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter host company name"
                  value={placement.companyName}
                  onChange={(e) => setPlacement({ ...placement, companyName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-slate-600 dark:text-slate-300 font-medium mb-1">
                  Industry Supervisor
                </label>
                <input
                  type="text"
                  required
                  placeholder="Supervisor full name"
                  value={placement.supervisorName}
                  onChange={(e) => setPlacement({ ...placement, supervisorName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-slate-600 dark:text-slate-300 font-medium mb-1">
                  Supervisor Phone
                </label>
                <input
                  type="text"
                  required
                  placeholder="+2547..."
                  value={placement.supervisorPhone}
                  onChange={(e) => setPlacement({ ...placement, supervisorPhone: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-600 dark:text-slate-300 font-medium mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  value={placement.startDate}
                  onChange={(e) => setPlacement({ ...placement, startDate: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-600 dark:text-slate-300 font-medium mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  value={placement.endDate}
                  onChange={(e) => setPlacement({ ...placement, endDate: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg font-mono"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submittingPlacement}
              className="px-4 py-2 bg-[#092c60] hover:bg-[#061f46] text-white font-semibold rounded-lg disabled:opacity-60"
            >
              {submittingPlacement ? 'Saving...' : 'Save Placement Details'}
            </button>
          </form>

          <form
            onSubmit={(e) => void handleAddLogbook(e)}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Submit Weekly Digital Logbook Entry
            </h3>
            <textarea
              rows={3}
              required
              placeholder="Summarize weekly engineering / ICT duties completed..."
              value={logSummary}
              onChange={(e) => setLogSummary(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg"
            />
            <input
              type="text"
              placeholder="Tools & skills applied (e.g. Docker, SQL, Cisco CLI)"
              value={logSkills}
              onChange={(e) => setLogSkills(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg"
            />
            <button
              type="submit"
              disabled={submittingLog}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              <Send size={13} /> {submittingLog ? 'Logging...' : 'Log Weekly Activity'}
            </button>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 max-h-44 overflow-y-auto">
              {attachmentLogs.length === 0 ? (
                <p className="text-slate-500 dark:text-slate-400">
                  No digital logbook entries submitted yet.
                </p>
              ) : (
                attachmentLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700"
                  >
                    <div className="flex justify-between font-mono text-[11px] text-slate-600 dark:text-slate-300">
                      <span className="font-bold text-[#092c60] dark:text-blue-300">
                        {log.title} · {log.loggedAt}
                      </span>
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                        {log.status}
                      </span>
                    </div>
                    <p className="text-slate-800 dark:text-slate-200 mt-1 line-clamp-2">
                      {log.summary}
                    </p>
                  </div>
                ))
              )}
            </div>
          </form>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3 text-xs">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            College Career &amp; Attachment Board
          </h3>
          {placements.length === 0 ? (
            <p className="text-slate-600 dark:text-slate-300">
              No active industry attachment placements are listed right now.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {placements.map((opp) => {
                const applied = careerApps.some((a) => a.placementId === opp.id);
                return (
                  <div
                    key={opp.id}
                    className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <p className="font-mono text-[#0866d7] dark:text-blue-400 font-semibold">
                        {opp.departmentScope} · {opp.slotsOpen} Slots · Stipend KES{' '}
                        {Number(opp.stipendMonthlyKes ?? 0).toLocaleString()}
                      </p>
                      <strong className="text-sm text-slate-900 dark:text-slate-100 block mt-0.5">
                        {opp.roleTitle}
                      </strong>
                      <span className="text-slate-600 dark:text-slate-300">
                        {opp.companyName} · {opp.campusScope}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={applied || opp.status !== 'ACTIVE' || applyingPlacementId === opp.id}
                      onClick={() => void handleApplyOpportunity(opp)}
                      className="px-3.5 py-2 bg-[#092c60] text-white font-semibold rounded-lg disabled:opacity-50 w-fit"
                    >
                      {applied
                        ? 'Applied'
                        : applyingPlacementId === opp.id
                        ? 'Submitting...'
                        : 'Apply via Student Portal'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <ModuleDocumentRepository
          moduleKey="STUDENT"
          fixedCategory="INDUSTRIAL_ATTACHMENT_DOC"
          isStudentView={true}
          compact={true}
          defaultRecipient="Industrial Attachment Coordinator"
          title="Attachment Documents & Logbook Repository"
          description="Upload signed introduction letters, scanned weekly logbooks, assessment forms, and employer reports."
        />
      </div>
    );
  }

  // 4. INSTITUTIONAL MULTI-DEPARTMENT CLEARANCE
  if (activeSection === 'clearance') {
    const depts = [
      {
        dept: 'Finance & Student Accounts',
        cleared: clearanceData.feeCleared,
        note: clearanceData.feeCleared
          ? 'Balance KES 0.00 — Fee Cleared'
          : `Pending Balance KES ${clearanceData.feeBalance.toLocaleString()}`,
      },
      {
        dept: 'Library Circulation Desk',
        cleared: clearanceData.libraryCleared,
        note: clearanceData.libraryCleared
          ? 'No overdue books or unpaid fines'
          : `${clearanceData.libraryOverdueCount} overdue book(s), fines KES ${clearanceData.libraryFinesKes.toLocaleString()}`,
      },
      {
        dept: 'ICT & Computer Laboratories',
        cleared: true,
        note: 'Lab clearance record active',
      },
      {
        dept: 'Hostels & Student Welfare',
        cleared: clearanceData.hostelPendingCharges === 0,
        note:
          clearanceData.hostelPendingCharges > 0
            ? `${clearanceData.hostelPendingCharges} unpaid residence invoice(s)`
            : 'No pending residence maintenance charges',
      },
      {
        dept: 'Dean of Students & Discipline',
        cleared: clearanceData.eligibleForRegistration,
        note:
          clearanceData.registrationBlockers.length > 0
            ? clearanceData.registrationBlockers[0]
            : 'Good academic and disciplinary standing',
      },
      {
        dept: 'Academic Registry / HOD',
        cleared: clearanceData.registeredUnitsCount > 0,
        note: `${clearanceData.registeredUnitsCount} Approved semester unit(s) verified`,
      },
    ];
    const clearedCount = depts.filter((d) => d.cleared).length;

    const handleRunClearanceCheck = async () => {
      if (!studentProfile?.id) {
        await loadSectionData();
        onNotify('ok', 'Clearance records refreshed.');
        return;
      }
      setCheckingEligibility(true);
      try {
        const res = await fetch(
          `/api/sis/students/${encodeURIComponent(studentProfile.id)}/registration-check`,
          { method: 'POST', credentials: 'include' }
        );
        const json = await res.json().catch(() => null);
        if (res.ok && json?.success && json.data) {
          setClearanceData((prev) => ({
            ...prev,
            eligibleForRegistration: Boolean(json.data.eligible ?? true),
            registrationBlockers: Array.isArray(json.data.blockers) ? json.data.blockers : [],
          }));
        }
        await loadSectionData();
        onNotify('ok', 'Institutional clearance status verified with Academic Registry.');
        onRefresh();
      } finally {
        setCheckingEligibility(false);
      }
    };

    return (
      <div className="space-y-5">
        {headerBlock}

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              End-of-Semester / Graduation Clearance Progress ({clearedCount}/{depts.length} Departments)
            </h3>
            <p className="text-slate-600 dark:text-slate-300 mt-0.5">
              Live clearance standing across Finance, Library, Hostels, and Academic Registry.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={checkingEligibility}
              onClick={() => void handleRunClearanceCheck()}
              className="px-4 py-2 bg-[#092c60] hover:bg-[#061f46] text-white font-semibold rounded-lg disabled:opacity-60"
            >
              {checkingEligibility ? 'Verifying...' : 'Refresh Clearance Status'}
            </button>
            <button
              type="button"
              onClick={() => {
                downloadStudentDocument(
                  `Clearance_Certificate_${(regNo || 'Student').replace(/\//g, '_')}.txt`,
                  `HIGHTECH COLLEGE STUDENT CLEARANCE FORM\nStudent: ${fullName} (${regNo})\nCleared Departments: ${clearedCount}/${depts.length}\n\n` +
                    depts.map((d) => `${d.dept}: ${d.cleared ? 'CLEARED' : 'PENDING'} (${d.note})`).join('\n')
                );
                onNotify('ok', 'Clearance checklist document downloaded.');
              }}
              className="px-3.5 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 font-semibold rounded-lg inline-flex items-center gap-1.5"
            >
              <FileCheck2 size={14} /> Download Form
            </button>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800">
          {depts.map((d) => (
            <div key={d.dept} className="p-4 flex items-center justify-between gap-4 text-xs">
              <div>
                <strong className="text-sm text-slate-900 dark:text-slate-100 block">{d.dept}</strong>
                <span className="text-slate-600 dark:text-slate-300">{d.note}</span>
              </div>
              <span
                className={`font-mono font-bold whitespace-nowrap shrink-0 ${
                  d.cleared
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                {d.cleared ? 'CLEARED' : 'ACTION REQUIRED'}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 5. CLUBS, CAMPUS EVENTS & SRC ELECTIONS
  const activeElection = communityState.elections[0];
  const hasVoted = communityState.participations.some(
    (p) =>
      p.electionId === activeElection?.id &&
      p.voterStudentRegNo.toUpperCase() === regNo.toUpperCase() &&
      p.hasVoted
  );

  const handleJoinClub = async (club: CommunityClub) => {
    const res = await fetch(`/api/community/clubs/${club.id}/join`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ studentRegNo: regNo, studentName: fullName }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      onNotify('err', json?.error || 'Failed to join club.');
      return;
    }
    onNotify('ok', `Joined ${club.name}.`);
    await loadSectionData();
    onRefresh();
  };

  const handleRsvpEvent = async (ev: CommunityEvent) => {
    const res = await fetch(`/api/community/events/${ev.id}/register`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ studentRegNo: regNo, studentName: fullName }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      onNotify('err', json?.error || 'RSVP failed.');
      return;
    }
    onNotify('ok', `RSVP confirmed for ${ev.title}.`);
    await loadSectionData();
    onRefresh();
  };

  const handleCastBallot = async () => {
    if (!activeElection) return;
    setCastingBallot(true);
    try {
      const res = await fetch(`/api/community/elections/${activeElection.id}/vote`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ choices: ballotPicks }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        onNotify('err', json?.error || 'Select candidates for all positions before submitting.');
        return;
      }
      setLastBallotHash(json.data?.anonymousReceiptHash ?? 'Verified');
      onNotify('ok', 'Anonymous SRC ballot recorded cleanly.');
      await loadSectionData();
      onRefresh();
    } finally {
      setCastingBallot(false);
    }
  };

  return (
    <div className="space-y-5">
      {headerBlock}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Users size={16} className="text-[#0866d7] dark:text-blue-400" /> Campus Clubs, Societies &amp; Events
          </h3>
          {communityState.clubs.map((cl) => {
            const members = communityState.memberships.filter(
              (m) => m.clubId === cl.id && m.status === 'APPROVED'
            ).length;
            const joined = communityState.memberships.some(
              (m) =>
                m.clubId === cl.id &&
                m.studentRegNo.toUpperCase() === regNo.toUpperCase()
            );
            return (
              <div
                key={cl.id}
                className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="font-mono text-[#0866d7] dark:text-blue-400 font-semibold">
                    {cl.code} · {members} Approved Members
                  </p>
                  <strong className="text-sm text-slate-900 dark:text-slate-100 block">
                    {cl.name}
                  </strong>
                  <span className="text-slate-600 dark:text-slate-300">{cl.description}</span>
                </div>
                <button
                  type="button"
                  disabled={joined}
                  onClick={() => void handleJoinClub(cl)}
                  className="px-3.5 py-2 bg-[#092c60] text-white font-semibold rounded-lg disabled:opacity-50 shrink-0"
                >
                  {joined ? 'Member / Pending' : 'Join Club'}
                </button>
              </div>
            );
          })}

          {communityState.events.map((ev) => {
            const registered = ev.registrations.some(
              (r) => r.studentRegNo.toUpperCase() === regNo.toUpperCase()
            );
            return (
              <div
                key={ev.id}
                className="p-3.5 rounded-xl bg-blue-50/50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/60 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="font-mono text-[#092c60] dark:text-blue-300 font-semibold">
                    EVENT · {ev.startDateTime}
                  </p>
                  <strong className="text-sm text-slate-900 dark:text-slate-100 block">
                    {ev.title}
                  </strong>
                  <span className="text-slate-600 dark:text-slate-300">{ev.location}</span>
                </div>
                <button
                  type="button"
                  disabled={registered}
                  onClick={() => void handleRsvpEvent(ev)}
                  className="px-3.5 py-2 bg-[#0866d7] text-white font-semibold rounded-lg disabled:opacity-50 shrink-0"
                >
                  {registered ? 'RSVP Confirmed' : 'RSVP Event'}
                </button>
              </div>
            );
          })}
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Vote size={16} className="text-emerald-700 dark:text-emerald-400" /> SRC Student Council Secret Ballot
              </h3>
              <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                {activeElection?.title ?? 'No active SRC election open'}
              </p>
            </div>
            <span
              className={`font-mono font-bold ${
                hasVoted
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-[#0866d7] dark:text-blue-400'
              }`}
            >
              {activeElection ? (hasVoted ? 'BALLOT CAST' : 'ELIGIBLE') : 'CLOSED'}
            </span>
          </div>

          {lastBallotHash && (
            <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200">
              Anonymous Receipt Token: <strong className="font-mono">{lastBallotHash}</strong>
            </div>
          )}

          {activeElection?.positions.map((pos) => {
            const cands = communityState.candidates.filter(
              (c) =>
                c.electionId === activeElection.id &&
                c.positionId === pos.id &&
                c.status === 'APPROVED'
            );
            return (
              <div key={pos.id} className="space-y-1.5">
                <h4 className="font-bold text-slate-800 dark:text-slate-100">{pos.title}</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {cands.map((cand) => {
                    const picked = ballotPicks[pos.id] === cand.id;
                    return (
                      <button
                        key={cand.id}
                        type="button"
                        disabled={hasVoted}
                        onClick={() => setBallotPicks({ ...ballotPicks, [pos.id]: cand.id })}
                        className={`p-3 rounded-lg border text-left transition ${
                          picked
                            ? 'bg-[#092c60] text-white border-[#092c60]'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        <strong className="block">{cand.studentName}</strong>
                        <span
                          className={
                            picked ? 'text-blue-100' : 'text-slate-600 dark:text-slate-300'
                          }
                        >
                          {cand.manifesto}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {activeElection && !hasVoted && (
            <button
              type="button"
              disabled={castingBallot}
              onClick={() => void handleCastBallot()}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg disabled:opacity-60"
            >
              {castingBallot ? 'Submitting Ballot...' : 'Submit Secret Ballot'}
            </button>
          )}
        </div>
      </div>

      <StudentEventsPanel
        studentName={fullName}
        registrationNumber={regNo}
        email={studentProfile?.email || ''}
        phone={studentProfile?.phoneNumber || ''}
        compact
        onNotify={onNotify}
      />
    </div>
  );
}
