import React, { useEffect, useState } from "react";
import {
  BookOpen,
  CalendarDays,
  Clock,
  GraduationCap,
  MonitorPlay,
  MapPin,
  ClipboardList,
  TrendingUp,
  LoaderCircle,
  AlertCircle,
  ArrowRight,
} from "lucide-react";

import { learningApi } from "../services/learningApi";
import type {
  LearningCourse,
  LearningLesson,
  LearningProgress,
  VirtualClassSession,
  PhysicalClassSession,
} from "../types/learning.types";

interface DashboardData {
  courses: LearningCourse[];
  progress: LearningProgress[];
  virtualClasses: VirtualClassSession[];
  physicalClasses: PhysicalClassSession[];
}

function formatDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return new Intl.DateTimeFormat("en-KE", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function ProgressBar({ value }: { value: number }) {
  const safeValue = Math.max(0, Math.min(100, value));

  return (
    <div
      className="h-2 overflow-hidden rounded-full bg-slate-100"
      role="progressbar"
      aria-valuenow={safeValue}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="h-full rounded-full bg-blue-700 transition-all"
        style={{ width: `${safeValue}%` }}
      />
    </div>
  );
}

export default function LearningDashboard() {
  const [data, setData] = useState<DashboardData>({
    courses: [],
    progress: [],
    virtualClasses: [],
    physicalClasses: [],
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [videoLessons, setVideoLessons] = useState<Array<LearningLesson & { courseName: string }>>([]);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const [
          courses,
          virtualClasses,
          physicalClasses,
        ] = await Promise.all([
          learningApi.courses.list(),
          learningApi.virtualClasses.list(),
          learningApi.physicalClasses.list(),
        ]);

        if (!active) return;

        setData({
          courses,
          virtualClasses,
          physicalClasses,
          progress: [],
        });

        const lessonResults = await Promise.allSettled(
          courses.map((course) => learningApi.courses.lessons(course.id)),
        );
        if (!active) return;
        const videos: Array<LearningLesson & { courseName: string }> = [];
        lessonResults.forEach((result, index) => {
          if (result.status !== "fulfilled") return;
          for (const lesson of result.value) {
            if (lesson.videoUrl) videos.push({ ...lesson, courseName: courses[index].courseName });
          }
        });
        setVideoLessons(videos);
      } catch (err) {
        if (!active) return;

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load learning dashboard."
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, []);

  const totalCourses = data.courses.length;
  const virtualCount = data.virtualClasses.length;
  const physicalCount = data.physicalClasses.length;

  const upcoming = [
    ...data.virtualClasses.map((session) => ({
      id: session.id,
      title: session.title,
      date: session.scheduledStart,
      mode: "ONLINE" as const,
    })),
    ...data.physicalClasses.map((session) => ({
      id: session.id,
      title: session.title,
      date: session.scheduledStart,
      mode: "PHYSICAL" as const,
    })),
  ].sort(
    (a, b) =>
      new Date(a.date).getTime() -
      new Date(b.date).getTime()
  );

  return (
    <main className="space-y-6">
      <header>
        <span className="text-xs font-bold tracking-widest text-blue-700">
          HI-TECH COLLEGE
        </span>

        <h1 className="mt-1 text-2xl font-bold text-slate-900">
          Learning Dashboard
        </h1>

        <p className="mt-1 text-sm text-slate-600">
          Your online and physical learning activities in one place.
        </p>
      </header>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center rounded-2xl border border-slate-200 bg-white py-20">
          <LoaderCircle
            className="animate-spin text-blue-700"
            size={32}
          />
        </div>
      ) : (
        <>
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {
                title: "My courses",
                value: totalCourses,
                icon: BookOpen,
              },
              {
                title: "Online classes",
                value: virtualCount,
                icon: MonitorPlay,
              },
              {
                title: "Physical classes",
                value: physicalCount,
                icon: MapPin,
              },
              {
                title: "Learning activities",
                value: upcoming.length,
                icon: ClipboardList,
              },
            ].map((item) => {
              const Icon = item.icon;

              return (
                <article
                  key={item.title}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-600">
                      {item.title}
                    </span>
                    <Icon className="text-blue-700" size={21} />
                  </div>

                  <p className="mt-3 text-3xl font-bold text-slate-900">
                    {item.value}
                  </p>
                </article>
              );
            })}
          </section>

          <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">
                  My courses
                </h2>

                <button
                  type="button"
                  className="flex items-center gap-2 text-sm font-semibold text-blue-700"
                >
                  View all
                  <ArrowRight size={15} />
                </button>
              </div>

              {data.courses.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                  <GraduationCap
                    className="mx-auto text-slate-400"
                    size={32}
                  />
                  <h3 className="mt-3 font-bold text-slate-800">
                    No courses available
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Your registered courses will appear here.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {data.courses.map((course) => (
                    <article
                      key={course.id}
                      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <span className="text-xs font-bold text-blue-700">
                            {course.courseCode}
                          </span>
                          <h3 className="mt-1 font-bold text-slate-900">
                            {course.courseName}
                          </h3>
                        </div>

                        <BookOpen
                          className="shrink-0 text-blue-700"
                          size={21}
                        />
                      </div>

                      <p className="mt-3 text-xs text-slate-500">
                        {course.term} · {course.academicYear}
                      </p>

                      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                        <span className="text-xs font-semibold text-slate-600">
                          {course.deliveryMode}
                        </span>

                        <button
                          type="button"
                          className="text-xs font-bold text-blue-700"
                        >
                          Open course
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>

            <aside>
              <h2 className="mb-4 text-lg font-bold text-slate-900">
                Upcoming classes
              </h2>

              <div className="space-y-3">
                {upcoming.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
                    No upcoming classes found.
                  </div>
                ) : (
                  upcoming.slice(0, 6).map((session) => (
                    <article
                      key={session.id}
                      className="rounded-xl border border-slate-200 bg-white p-4"
                    >
                      <div className="flex items-center gap-2">
                        {session.mode === "ONLINE" ? (
                          <MonitorPlay
                            size={16}
                            className="text-blue-700"
                          />
                        ) : (
                          <MapPin
                            size={16}
                            className="text-emerald-700"
                          />
                        )}

                        <span className="text-xs font-bold text-slate-600">
                          {session.mode === "ONLINE"
                            ? "ONLINE CLASS"
                            : "PHYSICAL CLASS"}
                        </span>
                      </div>

                      <h3 className="mt-2 text-sm font-bold text-slate-900">
                        {session.title}
                      </h3>

                      <p className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                        <CalendarDays size={14} />
                        {formatDate(session.date)}
                      </p>
                    </article>
                  ))
                )}
              </div>
            </aside>
          </section>

          <section>
            <h2 className="mb-4 text-lg font-bold text-slate-900">
              Learning progress
            </h2>

            {data.progress.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-500">
                Learning progress will be displayed after the progress API is connected.
              </div>
            ) : (
              <div className="space-y-3">
                {data.progress.map((progress) => (
                  <article
                    key={progress.courseId}
                    className="rounded-xl border border-slate-200 bg-white p-4"
                  >
                    <div className="mb-2 flex justify-between">
                      <span className="text-sm font-semibold">
                        {progress.courseId}
                      </span>
                      <span className="text-sm font-bold">
                        {progress.completionPercentage}%
                      </span>
                    </div>
                    <ProgressBar value={progress.completionPercentage} />
                  </article>
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="mb-4 text-lg font-bold text-slate-900">Video lessons</h2>
            {videoLessons.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-500">
                No video lessons have been published for your courses yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {videoLessons.map((lesson) => (
                  <article key={lesson.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                    <p className="text-xs font-bold text-blue-700">{lesson.courseName}</p>
                    <h3 className="mt-1 font-bold text-slate-900">{lesson.title}</h3>
                    <video controls preload="metadata" className="mt-3 w-full rounded-lg" src={lesson.videoUrl} />
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}
