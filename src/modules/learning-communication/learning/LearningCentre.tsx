import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Download,
  ExternalLink,
  FlaskConical,
  HardDriveDownload,
  LayoutDashboard,
  Lock,
  Mail,
  MessagesSquare,
  Plus,
  QrCode,
  Trash2,
  User,
  UserCheck,
  Video,
  WifiOff,
} from 'lucide-react';
import {
  learningCommunicationApi,
  type AssessmentItem,
  type CourseItem,
  type LCTabKey,
  type UnifiedCourseWorkspaceData,
} from '../services/learningCommunicationApi';
import {
  formatOfflineBytes,
  isCacheStorageAvailable,
  isOfflineEligibleMaterial,
  listOfflineMaterials,
  openOfflineMaterial,
  removeOfflineMaterial,
  saveMaterialOffline,
  type OfflineMaterialRecord,
} from '../../learning/services/offlineMaterials';

type ClassroomSection =
  | 'overview'
  | 'lecturer'
  | 'materials'
  | 'lessons'
  | 'assignments'
  | 'cats'
  | 'practicals'
  | 'discussions'
  | 'attendance'
  | 'progress';

interface LearningCentreProps {
  courses: CourseItem[];
  actorRole: string;
  permissions: string[];
  onCoursesUpdated: () => void;
  onOpenTab?: (tab: LCTabKey) => void;
}

const SECTION_ITEMS: Array<{
  key: ClassroomSection;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}> = [
  { key: 'overview', label: 'Unit Overview', icon: LayoutDashboard },
  { key: 'lecturer', label: 'Lecturer Info', icon: User },
  { key: 'materials', label: 'Materials', icon: Download },
  { key: 'lessons', label: 'Lessons & Topics', icon: BookOpen },
  { key: 'assignments', label: 'Assignments', icon: ClipboardList },
  { key: 'cats', label: 'CATs & Quizzes', icon: ClipboardCheck },
  { key: 'practicals', label: 'Practicals', icon: FlaskConical },
  { key: 'discussions', label: 'Discussions', icon: MessagesSquare },
  { key: 'attendance', label: 'Attendance', icon: UserCheck },
  { key: 'progress', label: 'Progress', icon: Award },
];

function AssessmentListSection({
  title,
  emptyText,
  items,
  icon: Icon,
  onOpenExams,
}: {
  title: string;
  emptyText: string;
  items: AssessmentItem[];
  icon: React.ComponentType<{ size?: number; className?: string }>;
  onOpenExams?: () => void;
}) {
  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
          <Icon size={16} className="text-[#1769AA]" />
          {title} ({items.length})
        </h3>
        {onOpenExams && (
          <button
            type="button"
            onClick={onOpenExams}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-[#1769AA] dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <span>Open Assessment Centre</span>
            <ArrowRight size={13} />
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">{emptyText}</p>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {items.map((item) => (
            <div key={item.id} className="py-3 flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <div className="text-xs font-bold text-slate-900 dark:text-white">{item.title}</div>
                {item.description && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">
                    {item.description}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  <span>{item.assessmentType}</span>
                  <span>{item.deliveryMode}</span>
                  <span>{item.durationMinutes} mins</span>
                  <span>{item.totalMarks} marks</span>
                  {item.venueName && <span>Venue: {item.venueName}</span>}
                </div>
              </div>
              <div className="text-right space-y-1 shrink-0">
                <div className="text-[11px] font-semibold text-[#1769AA] dark:text-blue-400">
                  {item.status}
                </div>
                <div className="text-[11px] font-mono tabular-nums text-slate-500">
                  {new Date(item.startsAt).toLocaleDateString()}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default function LearningCentre({
  courses,
  actorRole,
  permissions,
  onCoursesUpdated,
  onOpenTab,
}: LearningCentreProps) {
  const [selectedCourseId, setSelectedCourseId] = useState<string>(courses[0]?.id ?? '');
  const [workspace, setWorkspace] = useState<UnifiedCourseWorkspaceData | null>(null);
  const [section, setSection] = useState<ClassroomSection>('overview');
  const [sessionMode, setSessionMode] = useState<'lessons' | 'online' | 'physical'>('lessons');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Offline materials state (Phase 4)
  const [offlineRecords, setOfflineRecords] = useState<OfflineMaterialRecord[]>([]);
  const [savingMaterialId, setSavingMaterialId] = useState<string | null>(null);
  const cacheSupported = useMemo(() => isCacheStorageAvailable(), []);

  // Course creator
  const [showCourseForm, setShowCourseForm] = useState(false);
  const [courseCode, setCourseCode] = useState('');
  const [courseTitle, setCourseTitle] = useState('');
  const [courseMode, setCourseMode] = useState<'ONLINE' | 'PHYSICAL' | 'HYBRID'>('HYBRID');

  // Lesson / Material / Session composers
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonTopic, setLessonTopic] = useState('');
  const [lessonMode, setLessonMode] = useState<'ONLINE' | 'PHYSICAL' | 'HYBRID'>('HYBRID');

  const [materialTitle, setMaterialTitle] = useState('');
  const [materialType, setMaterialType] = useState('PDF');
  const [materialUrl, setMaterialUrl] = useState('');

  const [virtualTitle, setVirtualTitle] = useState('');
  const [virtualUrl, setVirtualUrl] = useState('');
  const [virtualRecordedUrl, setVirtualRecordedUrl] = useState('');

  const [classroomCode, setClassroomCode] = useState('');
  const [classroomName, setClassroomName] = useState('');
  const [physicalTitle, setPhysicalTitle] = useState('');
  const [physicalClassroomId, setPhysicalClassroomId] = useState('');
  const [physicalDate, setPhysicalDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [physicalStart, setPhysicalStart] = useState('09:00');
  const [physicalEnd, setPhysicalEnd] = useState('11:00');

  const canManageCourse =
    actorRole === 'ADMIN' ||
    actorRole === 'SUPER_ADMIN' ||
    permissions.includes('learning:course_manage');
  const canManageContent =
    actorRole === 'ADMIN' ||
    actorRole === 'SUPER_ADMIN' ||
    permissions.includes('learning:content_manage');

  const refreshOfflineList = useCallback((cId?: string) => {
    setOfflineRecords(listOfflineMaterials(cId));
  }, []);

  useEffect(() => {
    refreshOfflineList(selectedCourseId || undefined);
  }, [selectedCourseId, refreshOfflineList]);

  useEffect(() => {
    if (!selectedCourseId && courses[0]?.id) {
      setSelectedCourseId(courses[0].id);
    }
  }, [courses, selectedCourseId]);

  const loadWorkspace = useCallback(
    async (cId: string) => {
      if (!cId) {
        setWorkspace(null);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        let data: UnifiedCourseWorkspaceData;
        try {
          data = await learningCommunicationApi.getUnifiedCourseWorkspace(cId);
        } catch {
          // Graceful fallback to base course workspace if unified endpoint is unavailable
          const base = await learningCommunicationApi.getCourseWorkspace(cId);
          const presentCount = base.attendance.filter((a) => {
            const st = String(a.status ?? '').toUpperCase();
            return st === 'PRESENT' || st === 'LATE';
          }).length;
          const materialsWithFlag = base.materials.map((m) => ({
            ...m,
            offlineEligible: isOfflineEligibleMaterial(m),
          }));
          data = {
            ...base,
            materials: materialsWithFlag,
            lecturer: {
              userId: base.course.lecturerUserId,
              fullName: base.course.lecturerName,
              email: null,
              role: 'LECTURER',
              departmentId: base.course.departmentId,
            },
            assignments: [],
            catsAndQuizzes: [],
            practicals: [],
            examinations: [],
            discussions: [],
            progress: {
              totalLessons: base.lessons.length,
              publishedLessons: base.lessons.filter((l) => l.isPublished).length,
              materialsCount: materialsWithFlag.length,
              offlineEligibleCount: materialsWithFlag.filter((m) => m.offlineEligible).length,
              virtualSessionsCount: base.virtualSessions.length,
              physicalSessionsCount: base.physicalSessions.length,
              assignmentsCount: 0,
              catsAndQuizzesCount: 0,
              practicalsCount: 0,
              examinationsCount: 0,
              discussionsCount: 0,
              attendanceRecords: base.attendance.length,
              presentCount,
              attendanceRatePct:
                base.attendance.length > 0 ? Math.round((presentCount / base.attendance.length) * 100) : 0,
            },
          };
        }
        setWorkspace(data);
        if (data.classrooms.length > 0 && !physicalClassroomId) {
          setPhysicalClassroomId(data.classrooms[0].id);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load course workspace.');
      } finally {
        setLoading(false);
      }
    },
    [physicalClassroomId]
  );

  useEffect(() => {
    if (selectedCourseId) {
      void loadWorkspace(selectedCourseId);
    }
  }, [selectedCourseId, loadWorkspace]);

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const created = await learningCommunicationApi.createCourse({
        code: courseCode,
        title: courseTitle,
        deliveryMode: courseMode,
      });
      setCourseCode('');
      setCourseTitle('');
      setShowCourseForm(false);
      onCoursesUpdated();
      setSelectedCourseId(created.id);
      setNotice(`Course ${created.code} created.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create course.');
    }
  };

  const handleSaveOffline = async (material: UnifiedCourseWorkspaceData['materials'][number]) => {
    if (!workspace) return;
    setError(null);
    setNotice(null);
    setSavingMaterialId(material.id);
    try {
      const saved = await saveMaterialOffline({
        id: material.id,
        courseId: workspace.course.id,
        courseCode: workspace.course.code,
        title: material.title,
        materialType: material.materialType,
        fileUrl: material.fileUrl,
        uploadedByName: material.uploadedByName,
        offlineEligible: material.offlineEligible,
      });
      refreshOfflineList(workspace.course.id);
      setNotice(
        `Saved "${saved.title}" for offline access${saved.sizeBytes ? ` (${formatOfflineBytes(saved.sizeBytes)})` : ''}. It will be automatically cleared when you sign out.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save material offline.');
    } finally {
      setSavingMaterialId(null);
    }
  };

  const handleOpenOffline = async (materialId: string) => {
    setError(null);
    try {
      const opened = await openOfflineMaterial(materialId);
      if (!opened) {
        refreshOfflineList(selectedCourseId || undefined);
        setError('Offline copy was not found in browser storage. Please save it again when online.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open offline material.');
    }
  };

  const handleRemoveOffline = async (materialId: string) => {
    await removeOfflineMaterial(materialId);
    refreshOfflineList(selectedCourseId || undefined);
    setNotice('Removed offline copy from this device.');
  };

  const sectionCounts: Partial<Record<ClassroomSection, number>> = workspace
    ? {
        materials: workspace.materials.length,
        lessons: workspace.lessons.length,
        assignments: workspace.assignments.length,
        cats: workspace.catsAndQuizzes.length,
        practicals: workspace.practicals.length,
        discussions: workspace.discussions.length,
        attendance: workspace.attendance.length,
      }
    : {};

  return (
    <div className="space-y-4">
      {/* Unit selector bar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
          <select
            value={selectedCourseId}
            onChange={(e) => setSelectedCourseId(e.target.value)}
            aria-label="Select registered unit"
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100 min-w-[260px]"
          >
            {courses.length === 0 ? (
              <option value="">No active units available</option>
            ) : (
              courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.title} ({c.deliveryMode})
                </option>
              ))
            )}
          </select>

          {workspace && (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {workspace.course.academicTerm} · {workspace.course.deliveryMode}
            </span>
          )}
        </div>

        {canManageCourse && (
          <button
            type="button"
            onClick={() => setShowCourseForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1769AA] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#102D50] whitespace-nowrap shrink-0"
          >
            <Plus size={14} />
            <span>{showCourseForm ? 'Close' : 'New Unit'}</span>
          </button>
        )}
      </div>

      {/* Unified 10-section Digital Classroom navigation */}
      {workspace && (
        <nav
          aria-label="Digital Classroom sections"
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 flex flex-wrap gap-1"
        >
          {SECTION_ITEMS.map(({ key, label, icon: Icon }) => {
            const active = section === key;
            const count = sectionCounts[key];
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSection(key)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#102D50] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon size={13} className={active ? 'text-amber-300' : 'text-[#1769AA] dark:text-blue-400'} />
                <span>{label}</span>
                {typeof count === 'number' && (
                  <span
                    className={`font-mono text-[10px] tabular-nums ${
                      active ? 'text-blue-100' : 'text-slate-400'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-xs text-red-800 dark:text-red-200"
        >
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-200">
          {notice}
        </div>
      )}

      {showCourseForm && canManageCourse && (
        <form
          onSubmit={handleCreateCourse}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid gap-3 sm:grid-cols-4 items-end"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Unit / Course Code
            </label>
            <input
              type="text"
              required
              value={courseCode}
              onChange={(e) => setCourseCode(e.target.value)}
              placeholder="e.g. CSC 301"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Unit Title
            </label>
            <input
              type="text"
              required
              value={courseTitle}
              onChange={(e) => setCourseTitle(e.target.value)}
              placeholder="Computer Networking & Hybrid Routing"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
            />
          </div>
          <div className="flex items-center gap-2">
            <select
              value={courseMode}
              onChange={(e) => setCourseMode(e.target.value as 'ONLINE' | 'PHYSICAL' | 'HYBRID')}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs"
            >
              <option value="HYBRID">HYBRID</option>
              <option value="ONLINE">ONLINE</option>
              <option value="PHYSICAL">PHYSICAL</option>
            </select>
            <button
              type="submit"
              className="rounded-lg bg-[#1769AA] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#102D50] whitespace-nowrap"
            >
              Save
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-xs text-slate-500">
          Loading unified Digital Classroom...
        </div>
      ) : !workspace ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
          {canManageCourse
            ? 'Create a unit above to manage lessons, materials, assessments, discussions, and attendance.'
            : 'No registered units are currently listed for your account.'}
        </div>
      ) : (
        <>
          {/* 1. Unit Overview */}
          {section === 'overview' && (
            <div className="space-y-4">
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#1769AA] dark:text-blue-400">
                      {workspace.course.code} · {workspace.course.academicTerm}
                    </div>
                    <h2 className="text-lg font-extrabold text-[#102D50] dark:text-white mt-0.5">
                      {workspace.course.title}
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 max-w-3xl">
                      {workspace.course.description ||
                        'Unified Digital Classroom connecting your lessons, study materials, assessments, discussions, attendance, and learning progress for this unit.'}
                    </p>
                  </div>
                  <div className="text-right text-xs text-slate-500 dark:text-slate-400 space-y-0.5">
                    <div className="font-semibold text-slate-800 dark:text-slate-200">
                      {workspace.course.deliveryMode} Delivery
                    </div>
                    {workspace.course.programmeName && <div>{workspace.course.programmeName}</div>}
                    <div>Status: {workspace.course.status}</div>
                  </div>
                </div>
              </section>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Lessons', value: workspace.progress.totalLessons, target: 'lessons' as ClassroomSection },
                  { label: 'Materials', value: workspace.progress.materialsCount, target: 'materials' as ClassroomSection },
                  { label: 'Assignments', value: workspace.progress.assignmentsCount, target: 'assignments' as ClassroomSection },
                  { label: 'CATs & Quizzes', value: workspace.progress.catsAndQuizzesCount, target: 'cats' as ClassroomSection },
                  { label: 'Practicals', value: workspace.progress.practicalsCount, target: 'practicals' as ClassroomSection },
                  { label: 'Discussions', value: workspace.progress.discussionsCount, target: 'discussions' as ClassroomSection },
                  { label: 'Attendance Rate', value: `${workspace.progress.attendanceRatePct}%`, target: 'attendance' as ClassroomSection },
                  { label: 'Offline Ready', value: offlineRecords.length, target: 'materials' as ClassroomSection },
                ].map((stat) => (
                  <button
                    key={stat.label}
                    type="button"
                    onClick={() => setSection(stat.target)}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-left hover:border-[#1769AA] transition-colors"
                  >
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {stat.label}
                    </div>
                    <div className="text-xl font-extrabold text-[#102D50] dark:text-white font-mono tabular-nums mt-1">
                      {stat.value}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 2. Lecturer Information */}
          {section === 'lecturer' && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <h3 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
                <User size={16} className="text-[#1769AA]" />
                Assigned Unit Lecturer
              </h3>
              <div className="flex flex-wrap items-start justify-between gap-4 border border-slate-100 dark:border-slate-800 rounded-xl p-4 bg-slate-50/70 dark:bg-slate-800/40">
                <div className="space-y-1">
                  <div className="text-base font-bold text-[#102D50] dark:text-white">
                    {workspace.lecturer.fullName}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    Role: {workspace.lecturer.role}
                    {workspace.lecturer.departmentId ? ` · Dept: ${workspace.lecturer.departmentId}` : ''}
                  </div>
                  {workspace.lecturer.email && (
                    <div className="inline-flex items-center gap-1.5 text-xs text-[#1769AA] dark:text-blue-400">
                      <Mail size={13} />
                      <a href={`mailto:${workspace.lecturer.email}`} className="hover:underline">
                        {workspace.lecturer.email}
                      </a>
                    </div>
                  )}
                </div>
                {onOpenTab && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenTab('discussions')}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      Ask in Discussions
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenTab('chat')}
                      className="rounded-lg bg-[#1769AA] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#102D50] whitespace-nowrap"
                    >
                      Message Lecturer
                    </button>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* 3. Learning Materials (with Phase 4 Authorized Offline Access) */}
          {section === 'materials' && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
                    <Download size={16} className="text-[#1769AA]" />
                    Learning Materials ({workspace.materials.length})
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Authorized notes, PDFs, slides, and handouts can be saved for offline study and are cleared automatically on logout. Examination papers and answer keys are always online-only.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                  <WifiOff size={13} className="text-[#1769AA]" />
                  {offlineRecords.length} saved offline
                </span>
              </div>

              {canManageContent && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await learningCommunicationApi.addMaterial(workspace.course.id, {
                      title: materialTitle,
                      materialType,
                      fileUrl: materialUrl,
                    });
                    setMaterialTitle('');
                    setMaterialUrl('');
                    await loadWorkspace(workspace.course.id);
                  }}
                  className="grid gap-2 sm:grid-cols-4 border-b border-slate-100 dark:border-slate-800 pb-3"
                >
                  <input
                    type="text"
                    required
                    value={materialTitle}
                    onChange={(e) => setMaterialTitle(e.target.value)}
                    placeholder="Resource title"
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs"
                  />
                  <select
                    value={materialType}
                    onChange={(e) => setMaterialType(e.target.value)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs"
                  >
                    <option value="PDF">PDF</option>
                    <option value="SLIDES">Slides</option>
                    <option value="NOTES">Notes</option>
                    <option value="HANDOUT">Handout</option>
                    <option value="DOCX">Word</option>
                    <option value="VIDEO">Video</option>
                    <option value="LINK">Link</option>
                  </select>
                  <input
                    type="url"
                    required
                    value={materialUrl}
                    onChange={(e) => setMaterialUrl(e.target.value)}
                    placeholder="https://..."
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-[#1769AA] px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap"
                  >
                    Upload
                  </button>
                </form>
              )}

              {workspace.materials.length === 0 ? (
                <p className="text-xs text-slate-500">No learning resources uploaded yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {workspace.materials.map((m) => {
                    const eligible = isOfflineEligibleMaterial(m);
                    const offlineRecord = offlineRecords.find((r) => r.id === m.id);
                    const isSaving = savingMaterialId === m.id;
                    return (
                      <div key={m.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {m.title}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {m.materialType} · Uploaded by {m.uploadedByName}
                            {offlineRecord?.sizeBytes ? ` · Cached (${formatOfflineBytes(offlineRecord.sizeBytes)})` : ''}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {eligible && cacheSupported ? (
                            offlineRecord ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void handleOpenOffline(m.id)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
                                >
                                  <CheckCircle2 size={12} />
                                  <span>Offline Copy</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleRemoveOffline(m.id)}
                                  aria-label={`Remove offline copy of ${m.title}`}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1.5 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => void handleSaveOffline(m)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#1769AA] px-2.5 py-1.5 text-xs font-semibold text-[#1769AA] dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
                              >
                                <HardDriveDownload size={12} />
                                <span>{isSaving ? 'Saving...' : 'Save Offline'}</span>
                              </button>
                            )
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                              <Lock size={11} />
                              <span>Online only</span>
                            </span>
                          )}

                          <a
                            href={m.fileUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-[#1769AA] dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                          >
                            <ExternalLink size={12} />
                            <span>Open</span>
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* 4. Lessons, Topics & Live/Physical Sessions */}
          {section === 'lessons' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1 w-fit">
                {(
                  [
                    ['lessons', `Lessons (${workspace.lessons.length})`],
                    ['online', `Virtual Classes (${workspace.virtualSessions.length})`],
                    ['physical', `Physical & Labs (${workspace.physicalSessions.length})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSessionMode(key)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      sessionMode === key
                        ? 'bg-white dark:bg-slate-900 text-[#102D50] dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {sessionMode === 'lessons' && (
                <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
                      <BookOpen size={16} className="text-[#1769AA]" />
                      Lesson Plans &amp; Topic Coverage ({workspace.lessons.length})
                    </h3>
                    <span className="text-[11px] text-slate-500">{workspace.course.deliveryMode}</span>
                  </div>

                  {canManageContent && (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        await learningCommunicationApi.createLesson(workspace.course.id, {
                          title: lessonTitle,
                          topicCovered: lessonTopic,
                          deliveryMode: lessonMode,
                        });
                        setLessonTitle('');
                        setLessonTopic('');
                        await loadWorkspace(workspace.course.id);
                      }}
                      className="grid gap-2 sm:grid-cols-4 border-b border-slate-100 dark:border-slate-800 pb-3"
                    >
                      <input
                        type="text"
                        required
                        value={lessonTitle}
                        onChange={(e) => setLessonTitle(e.target.value)}
                        placeholder="Lesson title"
                        className="sm:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        value={lessonTopic}
                        onChange={(e) => setLessonTopic(e.target.value)}
                        placeholder="Topic covered"
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs"
                      />
                      <div className="flex gap-1.5">
                        <select
                          value={lessonMode}
                          onChange={(e) => setLessonMode(e.target.value as 'ONLINE' | 'PHYSICAL' | 'HYBRID')}
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1.5 text-xs"
                        >
                          <option value="HYBRID">Hybrid</option>
                          <option value="ONLINE">Online</option>
                          <option value="PHYSICAL">Physical</option>
                        </select>
                        <button
                          type="submit"
                          className="rounded-lg bg-[#1769AA] px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap"
                        >
                          Add
                        </button>
                      </div>
                    </form>
                  )}

                  {workspace.lessons.length === 0 ? (
                    <p className="text-xs text-slate-500">No published lessons for this unit yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {workspace.lessons.map((l) => (
                        <div key={l.id} className="py-3 flex items-start justify-between gap-3">
                          <div>
                            <div className="text-xs font-bold text-slate-900 dark:text-white">{l.title}</div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {l.deliveryMode} · {l.durationMinutes} mins
                              {l.topicCovered ? ` · ${l.topicCovered}` : ''}
                            </div>
                          </div>
                          <span className="text-[11px] font-mono text-slate-500 tabular-nums shrink-0">
                            {l.lessonDate}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {sessionMode === 'online' && (
                <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                  <h3 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
                    <Video size={16} className="text-[#1769AA]" />
                    Live Virtual Classrooms &amp; Recorded Lectures
                  </h3>

                  {canManageContent && (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const start = new Date();
                        const end = new Date(start.getTime() + 90 * 60000);
                        await learningCommunicationApi.createVirtualSession(workspace.course.id, {
                          title: virtualTitle,
                          meetingUrl: virtualUrl,
                          recordedUrl: virtualRecordedUrl || undefined,
                          startsAt: start.toISOString(),
                          endsAt: end.toISOString(),
                          status: 'LIVE',
                        });
                        setVirtualTitle('');
                        setVirtualUrl('');
                        setVirtualRecordedUrl('');
                        await loadWorkspace(workspace.course.id);
                      }}
                      className="grid gap-2 sm:grid-cols-4 border-b border-slate-100 dark:border-slate-800 pb-3"
                    >
                      <input
                        type="text"
                        required
                        value={virtualTitle}
                        onChange={(e) => setVirtualTitle(e.target.value)}
                        placeholder="Live webinar / lecture title"
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs"
                      />
                      <input
                        type="url"
                        required
                        value={virtualUrl}
                        onChange={(e) => setVirtualUrl(e.target.value)}
                        placeholder="Meeting link (https://...)"
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs"
                      />
                      <input
                        type="url"
                        value={virtualRecordedUrl}
                        onChange={(e) => setVirtualRecordedUrl(e.target.value)}
                        placeholder="Recording URL (optional)"
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs"
                      />
                      <button
                        type="submit"
                        className="rounded-lg bg-[#1769AA] px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap"
                      >
                        Schedule Live Class
                      </button>
                    </form>
                  )}

                  {workspace.virtualSessions.length === 0 ? (
                    <p className="text-xs text-slate-500">No live or recorded virtual sessions scheduled yet.</p>
                  ) : (
                    <div className="grid gap-3 md:grid-cols-2">
                      {workspace.virtualSessions.map((vs) => (
                        <div
                          key={vs.id}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2"
                        >
                          <div className="flex items-center justify-between text-[11px] text-slate-500">
                            <span className="font-semibold text-[#1769AA]">
                              {vs.status} · {vs.meetingProvider}
                            </span>
                            <span className="tabular-nums">{new Date(vs.startsAt).toLocaleString()}</span>
                          </div>
                          <div className="text-xs font-bold text-slate-900 dark:text-white">{vs.title}</div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-300">Host: {vs.hostName}</div>
                          <div className="flex flex-wrap gap-2 pt-1">
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await learningCommunicationApi.joinVirtualSession(vs.id);
                                setNotice(
                                  `Joined virtual class and recorded online attendance. Meeting URL: ${res.session.meetingUrl}`
                                );
                                await loadWorkspace(workspace.course.id);
                              }}
                              className="rounded-lg bg-[#1769AA] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#102D50] whitespace-nowrap"
                            >
                              Join Class &amp; Log Attendance
                            </button>
                            {vs.recordedUrl && (
                              <a
                                href={vs.recordedUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
                              >
                                Watch Recording
                              </a>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {sessionMode === 'physical' && (
                <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
                      <Building2 size={16} className="text-[#1769AA]" />
                      Physical Classrooms, Labs &amp; Timetable Sessions
                    </h3>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {workspace.classrooms.length} rooms available
                    </span>
                  </div>

                  {canManageCourse && (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        await learningCommunicationApi.createClassroom({
                          code: classroomCode,
                          name: classroomName,
                          roomType: 'COMPUTER_LAB',
                        });
                        setClassroomCode('');
                        setClassroomName('');
                        await loadWorkspace(workspace.course.id);
                      }}
                      className="grid gap-2 sm:grid-cols-3 border-b border-slate-100 dark:border-slate-800 pb-3"
                    >
                      <input
                        type="text"
                        required
                        value={classroomCode}
                        onChange={(e) => setClassroomCode(e.target.value)}
                        placeholder="Room code (e.g. LAB-3)"
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        required
                        value={classroomName}
                        onChange={(e) => setClassroomName(e.target.value)}
                        placeholder="Room name (e.g. Networking Lab 3)"
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs"
                      />
                      <button
                        type="submit"
                        className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-[#102D50] dark:text-white hover:bg-slate-50 whitespace-nowrap"
                      >
                        Register Room / Lab
                      </button>
                    </form>
                  )}

                  {canManageContent && workspace.classrooms.length > 0 && (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        await learningCommunicationApi.createPhysicalSession(workspace.course.id, {
                          classroomId: physicalClassroomId || workspace.classrooms[0].id,
                          title: physicalTitle,
                          sessionDate: physicalDate,
                          startTime: physicalStart,
                          endTime: physicalEnd,
                        });
                        setPhysicalTitle('');
                        await loadWorkspace(workspace.course.id);
                      }}
                      className="grid gap-2 sm:grid-cols-5 border-b border-slate-100 dark:border-slate-800 pb-3"
                    >
                      <input
                        type="text"
                        required
                        value={physicalTitle}
                        onChange={(e) => setPhysicalTitle(e.target.value)}
                        placeholder="Practical / Lecture session"
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs"
                      />
                      <select
                        value={physicalClassroomId}
                        onChange={(e) => setPhysicalClassroomId(e.target.value)}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs"
                      >
                        {workspace.classrooms.map((rm) => (
                          <option key={rm.id} value={rm.id}>
                            {rm.code} · {rm.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="date"
                        value={physicalDate}
                        onChange={(e) => setPhysicalDate(e.target.value)}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs"
                      />
                      <div className="flex gap-1">
                        <input
                          type="time"
                          value={physicalStart}
                          onChange={(e) => setPhysicalStart(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1.5 text-xs"
                        />
                        <input
                          type="time"
                          value={physicalEnd}
                          onChange={(e) => setPhysicalEnd(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1.5 text-xs"
                        />
                      </div>
                      <button
                        type="submit"
                        className="rounded-lg bg-[#1769AA] px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap"
                      >
                        Allocate Session
                      </button>
                    </form>
                  )}

                  {workspace.physicalSessions.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No physical classroom or laboratory sessions scheduled yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {workspace.physicalSessions.map((ps) => {
                        const room = workspace.classrooms.find((r) => r.id === ps.classroomId);
                        return (
                          <div key={ps.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <div className="text-xs font-bold text-slate-900 dark:text-white">{ps.title}</div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {room ? `${room.code} (${room.name})` : ps.classroomId} · {ps.lecturerName} ·{' '}
                                <span className="inline-flex items-center gap-1 font-mono">
                                  <QrCode size={11} /> {ps.qrCheckinCode}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 text-xs tabular-nums">
                              <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                                <Calendar size={12} /> {ps.sessionDate} {ps.startTime}-{ps.endTime}
                              </span>
                              <button
                                type="button"
                                onClick={async () => {
                                  await learningCommunicationApi.recordAttendance(workspace.course.id, {
                                    physicalSessionId: ps.id,
                                    deliveryMode: 'PHYSICAL',
                                    attendanceMethod: 'QR_CHECKIN',
                                    status: 'PRESENT',
                                  });
                                  setNotice(`QR check-in recorded for ${ps.title}.`);
                                  await loadWorkspace(workspace.course.id);
                                }}
                                className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold text-[#1769AA] hover:bg-slate-50 whitespace-nowrap"
                              >
                                QR Check-In
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}
            </div>
          )}

          {/* 5. Assignments */}
          {section === 'assignments' && (
            <AssessmentListSection
              title="Assignments"
              emptyText="No assignments have been published for this unit yet."
              items={workspace.assignments}
              icon={ClipboardList}
              onOpenExams={onOpenTab ? () => onOpenTab('examinations') : undefined}
            />
          )}

          {/* 6. CATs & Quizzes */}
          {section === 'cats' && (
            <AssessmentListSection
              title="CATs & Quizzes"
              emptyText="No CATs, tests, or quizzes are currently scheduled for this unit."
              items={workspace.catsAndQuizzes}
              icon={ClipboardCheck}
              onOpenExams={onOpenTab ? () => onOpenTab('examinations') : undefined}
            />
          )}

          {/* 7. Practical Assessments */}
          {section === 'practicals' && (
            <AssessmentListSection
              title="Practical Assessments"
              emptyText="No practical or laboratory assessments are currently listed for this unit."
              items={workspace.practicals}
              icon={FlaskConical}
              onOpenExams={onOpenTab ? () => onOpenTab('examinations') : undefined}
            />
          )}

          {/* 8. Discussions */}
          {section === 'discussions' && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
                  <MessagesSquare size={16} className="text-[#1769AA]" />
                  Unit Discussions ({workspace.discussions.length})
                </h3>
                {onOpenTab && (
                  <button
                    type="button"
                    onClick={() => onOpenTab('discussions')}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-[#1769AA] dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <span>Open Discussion Centre</span>
                    <ArrowRight size={13} />
                  </button>
                )}
              </div>

              {workspace.discussions.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No discussion threads started for this unit yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {workspace.discussions.map((d) => (
                    <div key={d.id} className="py-3 flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-xs font-bold text-slate-900 dark:text-white">{d.title}</div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">
                          {d.content}
                        </p>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {d.isAnonymous ? 'Anonymous' : d.authorName} · {d.category} · {d.repliesCount} replies
                        </div>
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">
                        {new Date(d.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* 9. Attendance */}
          {section === 'attendance' && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
                    <UserCheck size={16} className="text-[#1769AA]" />
                    Unified Hybrid Attendance Log ({workspace.attendance.length})
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    Attendance rate: {workspace.progress.attendanceRatePct}% ({workspace.progress.presentCount} of{' '}
                    {workspace.progress.attendanceRecords} recorded entries present/late)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await learningCommunicationApi.recordAttendance(workspace.course.id, {
                      deliveryMode: workspace.course.deliveryMode,
                      attendanceMethod: 'HYBRID',
                      status: 'PRESENT',
                    });
                    setNotice('Hybrid attendance record saved.');
                    await loadWorkspace(workspace.course.id);
                  }}
                  className="rounded-lg bg-[#1769AA] px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap"
                >
                  Check In Now
                </button>
              </div>
              {workspace.attendance.length === 0 ? (
                <p className="text-xs text-slate-500">No attendance entries logged yet for this unit.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <tr>
                        <th className="py-2 pr-3">Student</th>
                        <th className="py-2 pr-3">Mode</th>
                        <th className="py-2 pr-3">Method</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2 text-right">Marked At</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {workspace.attendance.map((att) => (
                        <tr key={att.id}>
                          <td className="py-2 pr-3 font-semibold text-slate-900 dark:text-slate-100">
                            {att.studentName} {att.studentRegNo ? `(${att.studentRegNo})` : ''}
                          </td>
                          <td className="py-2 pr-3">{att.deliveryMode}</td>
                          <td className="py-2 pr-3">{att.attendanceMethod}</td>
                          <td className="py-2 pr-3 font-semibold text-emerald-700 dark:text-emerald-400">
                            {att.status}
                          </td>
                          <td className="py-2 text-right font-mono tabular-nums text-slate-500">
                            {new Date(att.markedAt).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* 10. Learning Progress */}
          {section === 'progress' && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <h3 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
                <Award size={16} className="text-[#1769AA]" />
                Learning Progress Summary
              </h3>

              <div className="grid gap-4 md:grid-cols-2">
                {[
                  {
                    label: 'Lessons Published',
                    current: workspace.progress.publishedLessons,
                    total: Math.max(workspace.progress.totalLessons, 1),
                    detail: `${workspace.progress.publishedLessons} of ${workspace.progress.totalLessons} lessons`,
                  },
                  {
                    label: 'Attendance Rate',
                    current: workspace.progress.attendanceRatePct,
                    total: 100,
                    detail: `${workspace.progress.attendanceRatePct}% (${workspace.progress.presentCount}/${workspace.progress.attendanceRecords})`,
                  },
                  {
                    label: 'Offline-Eligible Materials',
                    current: workspace.progress.offlineEligibleCount,
                    total: Math.max(workspace.progress.materialsCount, 1),
                    detail: `${workspace.progress.offlineEligibleCount} of ${workspace.progress.materialsCount} materials (${offlineRecords.length} cached on this device)`,
                  },
                ].map((bar) => {
                  const pct = Math.min(100, Math.round((bar.current / bar.total) * 100));
                  return (
                    <div key={bar.label} className="rounded-xl border border-slate-100 dark:border-slate-800 p-4 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{bar.label}</span>
                        <span className="font-mono tabular-nums text-[#1769AA] dark:text-blue-400 font-bold">
                          {pct}%
                        </span>
                      </div>
                      <progress
                        value={pct}
                        max={100}
                        aria-label={bar.label}
                        className="w-full h-2 rounded-full overflow-hidden appearance-none bg-slate-100 dark:bg-slate-800 [&::-webkit-progress-bar]:bg-slate-100 dark:[&::-webkit-progress-bar]:bg-slate-800 [&::-webkit-progress-value]:bg-[#1769AA] [&::-webkit-progress-value]:rounded-full [&::-moz-progress-bar]:bg-[#1769AA] [&::-moz-progress-bar]:rounded-full"
                      />
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{bar.detail}</div>
                    </div>
                  );
                })}

                <div className="rounded-xl border border-slate-100 dark:border-slate-800 p-4 space-y-2">
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Unit Activity Breakdown
                  </div>
                  <div className="grid grid-cols-2 gap-y-1.5 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                    <span>Virtual Sessions</span>
                    <span className="text-right font-mono font-semibold">{workspace.progress.virtualSessionsCount}</span>
                    <span>Physical Sessions</span>
                    <span className="text-right font-mono font-semibold">{workspace.progress.physicalSessionsCount}</span>
                    <span>Assignments</span>
                    <span className="text-right font-mono font-semibold">{workspace.progress.assignmentsCount}</span>
                    <span>CATs &amp; Quizzes</span>
                    <span className="text-right font-mono font-semibold">{workspace.progress.catsAndQuizzesCount}</span>
                    <span>Practicals</span>
                    <span className="text-right font-mono font-semibold">{workspace.progress.practicalsCount}</span>
                    <span>Examinations</span>
                    <span className="text-right font-mono font-semibold">{workspace.progress.examinationsCount}</span>
                    <span>Discussions</span>
                    <span className="text-right font-mono font-semibold">{workspace.progress.discussionsCount}</span>
                  </div>
                </div>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
