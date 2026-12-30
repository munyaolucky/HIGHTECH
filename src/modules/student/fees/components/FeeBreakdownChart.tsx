import { useMemo, useState } from 'react';
import { BarChart3, PieChart as PieChartIcon } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatKes } from '../feesApi';
import type { StudentFeeStatementDto } from '../fees.types';
import { buildFeeBreakdownData } from './feeBreakdownData';

interface FeeBreakdownChartProps {
  statement: StudentFeeStatementDto;
}

type ChartView = 'categories' | 'balance';

interface TooltipPayloadEntry {
  name?: string;
  value?: number;
  color?: string;
  payload?: {
    category?: string;
    name?: string;
    percent?: number;
    billed?: number;
    paid?: number;
  };
}

function CustomFeeTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 shadow-lg text-xs space-y-1.5">
      {label && (
        <p className="font-bold text-[#102D50] dark:text-slate-100 border-b border-slate-100 dark:border-slate-800 pb-1">
          {label}
        </p>
      )}
      {payload.map((entry, idx) => {
        const value = typeof entry.value === 'number' ? entry.value : 0;
        const pct = entry.payload?.percent;
        return (
          <div key={`${entry.name ?? 'item'}-${idx}`} className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span
                className="h-2.5 w-2.5 rounded-sm shrink-0"
                style={{ backgroundColor: entry.color || '#102D50' }}
              />
              <span>{entry.name}</span>
            </span>
            <strong className="font-mono tabular-nums text-slate-900 dark:text-white">
              {formatKes(value)}
              {typeof pct === 'number' ? ` (${pct}%)` : ''}
            </strong>
          </div>
        );
      })}
    </div>
  );
}

export default function FeeBreakdownChart({ statement }: FeeBreakdownChartProps) {
  const [view, setView] = useState<ChartView>('categories');

  const summary = useMemo(() => buildFeeBreakdownData(statement), [statement]);

  return (
    <section
      aria-label="Interactive Fee Breakdown Chart"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 print:hidden"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
            <BarChart3 size={16} className="text-[#1769AA] dark:text-blue-400" aria-hidden="true" />
            <span>Interactive Fee Breakdown</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Visual summary of billed vote heads, verified payments, and closing balance for{' '}
            {statement.account.termLabel}.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Fee breakdown chart view"
          className="inline-flex self-start rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-1 gap-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={view === 'categories'}
            onClick={() => setView('categories')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              view === 'categories'
                ? 'bg-[#102D50] dark:bg-[#047857] text-white'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <BarChart3 size={13} aria-hidden="true" />
            <span>By Category</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === 'balance'}
            onClick={() => setView('balance')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              view === 'balance'
                ? 'bg-[#102D50] dark:bg-[#047857] text-white'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <PieChartIcon size={13} aria-hidden="true" />
            <span>Paid vs Balance</span>
          </button>
        </div>
      </div>

      {!summary.hasData ? (
        <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 py-10 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
          No billed fee items or payments are recorded yet to visualize.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          {/* Interactive Recharts Canvas */}
          <div className="lg:col-span-8 w-full min-w-0 h-[270px]">
            {view === 'categories' ? (
              <ResponsiveContainer width="100%" height={270} minWidth={0}>
                <BarChart
                  data={summary.categories}
                  margin={{ top: 8, right: 16, left: 4, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.35} />
                  <XAxis
                    dataKey="category"
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={{ stroke: '#cbd5e1' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) =>
                      v >= 1000 ? `${Math.round(v / 1000)}k` : String(v)
                    }
                  />
                  <Tooltip content={<CustomFeeTooltip />} cursor={{ fill: 'rgba(23, 105, 170, 0.08)' }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar
                    dataKey="billed"
                    name="Billed (KES)"
                    fill="#102D50"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={44}
                  />
                  <Bar
                    dataKey="paid"
                    name="Paid & Credits (KES)"
                    fill="#047857"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={44}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="relative h-[270px] w-full">
                <ResponsiveContainer width="100%" height={270} minWidth={0}>
                  <PieChart>
                    <Pie
                      data={summary.paidVsBalance}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={70}
                      outerRadius={104}
                      paddingAngle={summary.paidVsBalance.length > 1 ? 3 : 0}
                    >
                      {summary.paidVsBalance.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} stroke="none" />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomFeeTooltip />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pb-6">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Settled
                  </span>
                  <strong className="text-2xl font-extrabold font-mono tabular-nums text-[#102D50] dark:text-white">
                    {summary.settlementPercent}%
                  </strong>
                </div>
              </div>
            )}
          </div>

          {/* Right Summary Breakdown List */}
          <div className="lg:col-span-4 space-y-3 text-xs">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Settlement Progress</span>
                <strong className="font-mono tabular-nums text-[#047857] dark:text-emerald-400">
                  {summary.settlementPercent}%
                </strong>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                <div
                  className="h-full rounded-full bg-[#047857] transition-all duration-300"
                  style={{ width: `${summary.settlementPercent}%` }}
                />
              </div>
              <div className="grid grid-cols-2 gap-3 pt-1 font-mono tabular-nums">
                <div>
                  <span className="block font-sans text-[11px] text-slate-500 dark:text-slate-400">
                    Paid
                  </span>
                  <strong className="text-[#047857] dark:text-emerald-400">
                    {formatKes(summary.totalPaid)}
                  </strong>
                </div>
                <div className="text-right">
                  <span className="block font-sans text-[11px] text-slate-500 dark:text-slate-400">
                    Balance
                  </span>
                  <strong className="text-[#B83232] dark:text-red-400">
                    {formatKes(summary.outstandingBalance)}
                  </strong>
                </div>
              </div>
            </div>

            {summary.paymentChannels.length > 0 && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Payment Channels
                </p>
                <ul className="space-y-1.5">
                  {summary.paymentChannels.map((ch) => (
                    <li key={ch.channel} className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-200">
                        <span
                          className="h-2.5 w-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: ch.color }}
                        />
                        <span>
                          {ch.channel}{' '}
                          <span className="text-[11px] text-slate-400">({ch.count})</span>
                        </span>
                      </span>
                      <strong className="font-mono tabular-nums text-slate-900 dark:text-white">
                        {formatKes(ch.amount)}
                      </strong>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
