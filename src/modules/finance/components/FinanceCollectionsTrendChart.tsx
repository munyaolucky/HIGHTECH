import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { FinanceMonthlyTrendPoint } from '../../student/fees/fees.types';

interface FinanceCollectionsTrendChartProps {
  series: FinanceMonthlyTrendPoint[];
  height?: number;
  emptyMessage?: string;
}

function formatCompactKes(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}K`;
  return String(Math.round(value));
}

export default function FinanceCollectionsTrendChart({
  series,
  height = 270,
  emptyMessage = 'No billed ledger charges or confirmed fee payments recorded yet. Real monthly collection and balance bars will appear automatically once student billing or fee receipts are posted.',
}: FinanceCollectionsTrendChartProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (series.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F7FB] dark:bg-slate-800/60 p-5 text-xs text-slate-600 dark:text-slate-300 space-y-1.5">
        <p className="font-semibold text-slate-800 dark:text-slate-100">
          Monthly Collection &amp; Balance Analytics Pending Real Ledger Data
        </p>
        <p>{emptyMessage}</p>
      </div>
    );
  }

  const totalCollected = series.reduce((sum, pt) => sum + pt.collected, 0);
  const totalBilled = series.reduce((sum, pt) => sum + pt.billed, 0);
  const latest = series[series.length - 1];
  const collectionRate =
    totalBilled > 0 ? Math.min(100, Math.round((totalCollected / totalBilled) * 100)) : 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="rounded-xl bg-[#F4F7FB] dark:bg-slate-800/80 px-3.5 py-2.5">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
            Cumulative Collections
          </span>
          <strong className="text-sm sm:text-base font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            KES {totalCollected.toLocaleString()}
          </strong>
        </div>
        <div className="rounded-xl bg-[#F4F7FB] dark:bg-slate-800/80 px-3.5 py-2.5">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
            Latest Outstanding Balance
          </span>
          <strong className="text-sm sm:text-base font-extrabold font-mono tabular-nums text-amber-700 dark:text-amber-400">
            KES {latest.outstanding.toLocaleString()}
          </strong>
        </div>
        <div className="rounded-xl bg-[#F4F7FB] dark:bg-slate-800/80 px-3.5 py-2.5">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
            Latest Month ({latest.monthLabel})
          </span>
          <strong className="text-sm sm:text-base font-extrabold font-mono tabular-nums text-[#092c60] dark:text-blue-300">
            KES {latest.collected.toLocaleString()}
          </strong>
        </div>
        <div className="rounded-xl bg-[#F4F7FB] dark:bg-slate-800/80 px-3.5 py-2.5">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
            Collection Recovery
          </span>
          <strong className="text-sm sm:text-base font-extrabold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {collectionRate}% ({series.length} mo)
          </strong>
        </div>
      </div>

      {/* SSR renders semantic summary table without inline style; browser hydrates Recharts BarChart */}
      {!mounted ? (
        <div
          aria-label="Monthly Fee Collection and Outstanding Balance Table"
          className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl"
        >
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2.5 px-3 font-semibold">Month</th>
                <th className="py-2.5 px-3 font-semibold text-right">Billed (KES)</th>
                <th className="py-2.5 px-3 font-semibold text-right">Collected (KES)</th>
                <th className="py-2.5 px-3 font-semibold text-right">Outstanding (KES)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {series.map((pt) => (
                <tr key={pt.monthKey}>
                  <td className="py-2 px-3 font-medium text-slate-800 dark:text-slate-200">
                    {pt.monthLabel}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {pt.billed.toLocaleString()}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                    {pt.collected.toLocaleString()}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums font-bold text-amber-700 dark:text-amber-400">
                    {pt.outstanding.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div
          className="w-full"
          role="img"
          aria-label="Recharts bar graph showing monthly fee collection trends and outstanding balances"
        >
          <ResponsiveContainer width="100%" height={height}>
            <BarChart
              data={series}
              margin={{ top: 12, right: 12, left: 0, bottom: 4 }}
              barGap={6}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.45} vertical={false} />
              <XAxis
                dataKey="monthLabel"
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(val: number) => `KES ${formatCompactKes(Number(val) || 0)}`}
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
                width={68}
              />
              <Tooltip
                cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderColor: '#334155',
                  borderRadius: '10px',
                  color: '#f8fafc',
                  fontSize: '12px',
                }}
                formatter={(value: unknown, name: unknown) => [
                  `KES ${Number(value ?? 0).toLocaleString()}`,
                  String(name ?? ''),
                ]}
              />
              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
              <Bar
                dataKey="collected"
                name="Monthly Collections (KES)"
                fill="#059669"
                radius={[6, 6, 0, 0]}
                maxBarSize={42}
              />
              <Bar
                dataKey="outstanding"
                name="Outstanding Balance (KES)"
                fill="#d97706"
                radius={[6, 6, 0, 0]}
                maxBarSize={42}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
