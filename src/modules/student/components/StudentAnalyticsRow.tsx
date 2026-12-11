import React, { useMemo, useState } from 'react';
import { BarChart3, TrendingUp } from 'lucide-react';
import { UnitCourse } from '../../../types';
import CumulativeGpaChart, { type CumulativeGpaPoint } from './CumulativeGpaChart';

interface AnalyticsResultPoint {
  id?: string;
  examTitle: string;
  moduleCode?: string;
  percentage: number;
  grade?: string;
  releasedAt?: string | null;
}

interface StudentAnalyticsRowProps {
  units: UnitCourse[];
  gpa: number;
  attendanceRate: number;
  results?: AnalyticsResultPoint[];
  semesterGpaTrend?: CumulativeGpaPoint[];
  termLabel?: string;
  onNavigateResults: () => void;
  onNavigateAttendance: () => void;
}

export default function StudentAnalyticsRow({
  units,
  gpa,
  attendanceRate,
  results = [],
  semesterGpaTrend = [],
  termLabel = 'Current Term',
  onNavigateResults,
  onNavigateAttendance,
}: StudentAnalyticsRowProps) {
  const [selectedUnitCode, setSelectedUnitCode] = useState<string>(units[0]?.code ?? '');
  const activeUnit = units.find((u) => u.code === selectedUnitCode) ?? units[0];

  const resolvedGpaSeries: CumulativeGpaPoint[] = useMemo(() => {
    if (semesterGpaTrend.length > 0) {
      return semesterGpaTrend;
    }

    if (results.length > 0) {
      let runningSum = 0;
      return results.slice(0, 6).map((r, index) => {
        const pct = Math.max(0, Math.min(100, Number(r.percentage) || 0));
        const termGpa =
          pct >= 70 ? 4.0 : pct >= 60 ? 3.0 : pct >= 50 ? 2.0 : pct >= 40 ? 1.0 : 0.0;
        runningSum += termGpa;
        const cumulativeGpa = Number((runningSum / (index + 1)).toFixed(2));
        return {
          semesterKey: r.id || `res-${index}`,
          semesterLabel: r.moduleCode || `Term ${index + 1}`,
          termGpa,
          cumulativeGpa,
          averagePercentage: Math.round(pct),
        };
      });
    }

    const safeGpa = Number.isFinite(gpa) ? Math.max(0, Math.min(4, gpa)) : 0;
    if (safeGpa <= 0) return [];
    return [
      {
        semesterKey: 'current-term',
        semesterLabel: termLabel,
        termGpa: Number(safeGpa.toFixed(2)),
        cumulativeGpa: Number(safeGpa.toFixed(2)),
      },
    ];
  }, [semesterGpaTrend, results, gpa, termLabel]);

  return (
    <div className="portal-card-stagger grid grid-cols-1 md:grid-cols-2 gap-5">
      {/* ATTENDANCE PROGRESS CHART */}
      <section className="portal-panel bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[#102D50] dark:text-white">
            <BarChart3 size={18} className="text-[#1769AA] dark:text-blue-400" />
            <div>
              <h3 className="text-sm font-extrabold">Unit Attendance Progress</h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                Average {attendanceRate}% · Exam threshold 75%
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onNavigateAttendance}
            className="text-xs font-bold text-[#1769AA] dark:text-blue-400 hover:underline whitespace-nowrap"
          >
            QR Check-In
          </button>
        </div>

        {units.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F7FB] dark:bg-slate-800/60 p-5 text-xs text-slate-600 dark:text-slate-300 space-y-1">
            <p className="font-semibold text-slate-800 dark:text-slate-100">
              No registered unit attendance records yet.
            </p>
            <p>
              Once your semester units are registered and sessions begin, per-unit attendance bars will display here.
            </p>
          </div>
        ) : (
          <>
            <div className="relative pt-2">
              <div className="flex items-end justify-between gap-2.5 h-32 px-1 border-b border-slate-200 dark:border-slate-800">
                {units.slice(0, 6).map((u) => {
                  const selected = activeUnit?.code === u.code;
                  const attendanceVal = Number.isFinite(u.attendance) ? u.attendance : 0;
                  const pct = Math.max(15, Math.min(100, attendanceVal));
                  const heightClass =
                    pct >= 96
                      ? 'h-full'
                      : pct >= 90
                      ? 'h-11/12'
                      : pct >= 85
                      ? 'h-5/6'
                      : pct >= 75
                      ? 'h-3/4'
                      : pct >= 65
                      ? 'h-2/3'
                      : pct >= 50
                      ? 'h-1/2'
                      : 'h-1/3';
                  const belowRule = attendanceVal < 75;
                  const barColor = belowRule
                    ? 'bg-amber-500'
                    : selected
                    ? 'bg-[#1769AA]'
                    : 'bg-[#102D50]/80 dark:bg-blue-500/75';

                  return (
                    <button
                      key={u.code}
                      type="button"
                      onClick={() => setSelectedUnitCode(u.code)}
                      className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group"
                      aria-label={`${u.code} ${attendanceVal}% attendance`}
                    >
                      <span className="text-[10px] font-mono tabular-nums font-bold text-slate-700 dark:text-slate-200">
                        {attendanceVal}%
                      </span>
                      <div className="w-full max-w-[34px] h-20 bg-slate-100 dark:bg-slate-800 rounded-t-lg overflow-hidden flex items-end">
                        <div
                          className={`w-full rounded-t-lg transition-all duration-300 motion-reduce:transition-none ${barColor} ${heightClass}`}
                        />
                      </div>
                      <span
                        className={`text-[10px] font-mono font-bold truncate max-w-full ${
                          selected
                            ? 'text-[#1769AA] dark:text-blue-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {u.code.split(' ')[0]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {activeUnit && (
              <div className="p-3 rounded-xl bg-[#F4F7FB] dark:bg-slate-800/80 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <strong className="text-slate-900 dark:text-slate-100 block truncate">
                    {activeUnit.code} — {activeUnit.title}
                  </strong>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {activeUnit.lecturerName} · {activeUnit.room}
                  </span>
                </div>
                <strong className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400 shrink-0">
                  {activeUnit.attendance}%
                </strong>
              </div>
            )}
          </>
        )}
      </section>

      {/* CUMULATIVE GPA TREND (RECHARTS LINE GRAPH) */}
      <section className="portal-panel bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[#102D50] dark:text-white">
            <TrendingUp size={18} className="text-[#1769AA] dark:text-blue-400" />
            <div>
              <h3 className="text-sm font-extrabold">Cumulative GPA Trend</h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {semesterGpaTrend.length > 0
                  ? `Across ${semesterGpaTrend.length} completed semester(s)`
                  : results.length > 0
                  ? `Derived from ${results.length} released result(s)`
                  : 'Verified cumulative GPA standing'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onNavigateResults}
            className="text-xs font-bold text-[#1769AA] dark:text-blue-400 hover:underline whitespace-nowrap"
          >
            Transcript
          </button>
        </div>

        <CumulativeGpaChart series={resolvedGpaSeries} height={190} />
      </section>
    </div>
  );
}
