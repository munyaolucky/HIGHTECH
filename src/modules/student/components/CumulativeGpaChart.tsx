import React, { useEffect, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface CumulativeGpaPoint {
  semesterKey: string;
  semesterLabel: string;
  academicYear?: string;
  termGpa: number;
  cumulativeGpa: number;
  creditsCompleted?: number;
  coursesCount?: number;
  averagePercentage?: number;
  standing?: string;
  completed?: boolean;
}

interface CumulativeGpaChartProps {
  series: CumulativeGpaPoint[];
  height?: number;
  emptyMessage?: string;
}

export default function CumulativeGpaChart({
  series,
  height = 240,
  emptyMessage = 'No completed semester grades released yet. Cumulative GPA trends appear here once moderated results are published.',
}: CumulativeGpaChartProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (series.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F7FB] dark:bg-slate-800/60 p-5 text-xs text-slate-600 dark:text-slate-300 space-y-1">
        <p className="font-semibold text-slate-800 dark:text-slate-100">
          Cumulative GPA History Pending
        </p>
        <p>{emptyMessage}</p>
      </div>
    );
  }

  const latest = series[series.length - 1];
  const previous = series.length > 1 ? series[series.length - 2] : null;
  const delta = previous
    ? Number((latest.cumulativeGpa - previous.cumulativeGpa).toFixed(2))
    : 0;
  const peakGpa = Math.max(...series.map((s) => Math.max(s.cumulativeGpa, s.termGpa)));
  const totalCredits = series.reduce((sum, s) => sum + (s.creditsCompleted ?? 0), 0);

  return (
    <div className="space-y-4">
      {/* KPI strip above chart */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="rounded-xl bg-[#F4F7FB] dark:bg-slate-800/80 px-3.5 py-2.5">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
            Cumulative GPA
          </span>
          <strong className="text-base font-extrabold font-mono tabular-nums text-[#092c60] dark:text-blue-300">
            {latest.cumulativeGpa.toFixed(2)} / 4.00
          </strong>
        </div>
        <div className="rounded-xl bg-[#F4F7FB] dark:bg-slate-800/80 px-3.5 py-2.5">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
            Latest Semester GPA
          </span>
          <strong className="text-base font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {latest.termGpa.toFixed(2)}
          </strong>
        </div>
        <div className="rounded-xl bg-[#F4F7FB] dark:bg-slate-800/80 px-3.5 py-2.5">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
            Peak Term GPA
          </span>
          <strong className="text-base font-extrabold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {peakGpa.toFixed(2)}
          </strong>
        </div>
        <div className="rounded-xl bg-[#F4F7FB] dark:bg-slate-800/80 px-3.5 py-2.5">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
            Semesters · Trend
          </span>
          <strong className="text-base font-extrabold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {series.length} {previous ? `(${delta >= 0 ? `+${delta.toFixed(2)}` : delta.toFixed(2)})` : totalCredits > 0 ? `(${totalCredits} Cr)` : ''}
          </strong>
        </div>
      </div>

      {/* SSR renders clean semantic table without inline style; client renders Recharts LineChart */}
      {!mounted ? (
        <div
          aria-label="Cumulative GPA Trend Summary"
          className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl"
        >
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2.5 px-3 font-semibold">Semester</th>
                <th className="py-2.5 px-3 font-semibold text-right">Term GPA</th>
                <th className="py-2.5 px-3 font-semibold text-right">Cumulative GPA</th>
                <th className="py-2.5 px-3 font-semibold text-right">Avg %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {series.map((pt) => (
                <tr key={pt.semesterKey}>
                  <td className="py-2 px-3 font-medium text-slate-800 dark:text-slate-200">
                    {pt.semesterLabel}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {pt.termGpa.toFixed(2)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums font-bold text-[#092c60] dark:text-blue-300">
                    {pt.cumulativeGpa.toFixed(2)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {typeof pt.averagePercentage === 'number' ? `${pt.averagePercentage}%` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="w-full" role="img" aria-label="Recharts line graph of cumulative GPA trends across completed semesters">
          <ResponsiveContainer width="100%" height={height}>
            <LineChart
              data={series}
              margin={{ top: 10, right: 16, left: -12, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.45} />
              <XAxis
                dataKey="semesterLabel"
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis
                domain={[0, 4]}
                ticks={[0, 1, 2, 3, 4]}
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
              />
              <ReferenceLine
                y={2.0}
                stroke="#d97706"
                strokeDasharray="4 4"
                label={{
                  value: 'Good Standing (2.0)',
                  position: 'insideTopRight',
                  fill: '#d97706',
                  fontSize: 10,
                }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderColor: '#334155',
                  borderRadius: '10px',
                  color: '#f8fafc',
                  fontSize: '12px',
                }}
                formatter={(value: unknown, name: unknown) => [
                  Number(value ?? 0).toFixed(2),
                  String(name ?? 'GPA'),
                ]}
              />
              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
              <Line
                type="monotone"
                dataKey="cumulativeGpa"
                name="Cumulative GPA"
                stroke="#1769AA"
                strokeWidth={2.75}
                dot={{ r: 4.5, fill: '#1769AA', stroke: '#ffffff', strokeWidth: 2 }}
                activeDot={{ r: 6.5, fill: '#E8B44A', stroke: '#092c60', strokeWidth: 2 }}
              />
              <Line
                type="monotone"
                dataKey="termGpa"
                name="Semester GPA"
                stroke="#059669"
                strokeWidth={2}
                strokeDasharray="5 3"
                dot={{ r: 3.5, fill: '#059669', stroke: '#ffffff', strokeWidth: 1.5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
