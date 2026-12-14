import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  Building2,
  Calendar,
  Download,
  ExternalLink,
  Plus,
  QrCode,
  UserCheck,
  Video,
} from 'lucide-react';
import {
  learningCommunicationApi,
  type CourseItem,
  type CourseWorkspaceData,
} from '../services/learningCommunicationApi';

interface LearningCentreProps {
  courses: CourseItem[];
  actorRole: string;
  permissions: string[];
  onCoursesUpdated: () => void;
}

export default function LearningCentre({
  courses,
  actorRole,
  permissions,
  onCoursesUpdated,
}: LearningCentreProps) {
  const [selectedCourseId, setSelectedCourseId] = useState<string>(courses[0]?.id ?? '');
  const [workspace, setWorkspace] = useState<CourseWorkspaceData | null>(null);
  const [subMode, setSubMode] = useState<'overview' | 'online' | 'physical' | 'attendance'>('overview');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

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

  useEffect(() => {
    if (!selectedCourseId && courses[0]?.id) {
      setSelectedCourseId(courses[0].id);
    }
  }, [courses, selectedCourseId]);

  const loadWorkspace = useCallback(async (cId: string) => {
    if (!cId) {
      setWorkspace(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await learningCommunicationApi.getCourseWorkspace(cId);
      setWorkspace(data);
      if (data.classrooms.length > 0 && !physicalClassroomId) {
        setPhysicalClassroomId(data.classrooms[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load course workspace.');
    } finally {
      setLoading(false);
    }
  }, [physicalClassroomId]);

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

  return (
    <div className="space-y-4">
      {/* Course selector & mode tabs */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
          <select
            value={selectedCourseId}
            onChange={(e) => setSelectedCourseId(e.target.value)}
            aria-label="Select course"
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100 min-w-[240px]"
          >
            {courses.length === 0 ? (
              <option value="">No active courses available</option>
            ) : (
              courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.title} ({c.deliveryMode})
                </option>
              ))
            )}
          </select>

          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
            {(
              [
                ['overview', 'Lessons & Materials'],
                ['online', 'Online Virtual Class'],
                ['physical', 'Physical & Labs'],
                ['attendance', 'Hybrid Attendance'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSubMode(key)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  subMode === key
                    ? 'bg-white dark:bg-slate-900 text-[#102D50] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {canManageCourse && (
          <button
            type="button"
            onClick={() => setShowCourseForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1769AA] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#102D50] whitespace-nowrap shrink-0"
          >
            <Plus size={14} />
            <span>{showCourseForm ? 'Close' : 'New Course'}</span>
          </button>
        )}
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-xs text-red-800 dark:text-red-200">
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
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Unit / Course Code</label>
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
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Course Title</label>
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
          Loading course workspace...
        </div>
      ) : !workspace ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
          {canManageCourse
            ? 'Create a course above to manage online classes, physical labs, notes, and hybrid attendance.'
            : 'No enrolled courses are currently listed for your account.'}
        </div>
      ) : (
        <>
          {subMode === 'overview' && (
            <div className="grid gap-4 lg:grid-cols-2">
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

              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                <h3 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
                  <Download size={16} className="text-[#1769AA]" />
                  Notes &amp; Downloadable Materials ({workspace.materials.length})
                </h3>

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
                      <option value="VIDEO">Video</option>
                      <option value="DOCX">Word</option>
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
                    {workspace.materials.map((m) => (
                      <div key={m.id} className="py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{m.title}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {m.materialType} · Uploaded by {m.uploadedByName}
                          </div>
                        </div>
                        <a
                          href={m.fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-[#1769AA] dark:text-blue-400 hover:bg-slate-50 whitespace-nowrap shrink-0"
                        >
                          <ExternalLink size={12} />
                          <span>Open</span>
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {subMode === 'online' && (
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
                        <span className="font-semibold text-[#1769AA]">{vs.status} · {vs.meetingProvider}</span>
                        <span className="tabular-nums">{new Date(vs.startsAt).toLocaleString()}</span>
                      </div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">{vs.title}</div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300">Host: {vs.hostName}</div>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await learningCommunicationApi.joinVirtualSession(vs.id);
                            setNotice(`Joined virtual class and recorded online attendance. Meeting URL: ${res.session.meetingUrl}`);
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

          {subMode === 'physical' && (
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
                <p className="text-xs text-slate-500">No physical classroom or laboratory sessions scheduled yet.</p>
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

          {subMode === 'attendance' && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
                  <UserCheck size={16} className="text-[#1769AA]" />
                  Unified Hybrid Attendance Log ({workspace.attendance.length})
                </h3>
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
                <p className="text-xs text-slate-500">No attendance entries logged yet for this course.</p>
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
        </>
      )}
    </div>
  );
}
