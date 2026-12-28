import React, { useEffect, useState } from 'react';
import { Printer } from 'lucide-react';

interface StatementTransaction {
  id: string;
  date: string;
  reference: string;
  description: string;
  debit: number;
  credit: number;
  balance: number;
}

interface StatementPayload {
  student: {
    registrationNumber: string;
    fullName: string;
  };
  periodLabel: string;
  generatedAt: string;
  verificationReference: string;
  transactions: StatementTransaction[];
  openingBalance: number;
  closingBalance: number;
}

function money(amount: number): string {
  return `KES ${Number(amount || 0).toLocaleString('en-KE', { maximumFractionDigits: 2 })}`;
}

export default function StudentAccountStatement() {
  const [statement, setStatement] = useState<StatementPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const response = await fetch('/api/student-finance/statement', {
          credentials: 'include',
          signal: controller.signal,
        });
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.message || 'Unable to load account statement.');
        }
        setStatement(result.data);
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Unable to load account statement.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void load();
    return () => controller.abort();
  }, []);

  if (loading) {
    return (
      <p className="text-xs text-slate-500 p-4">Loading account statement...</p>
    );
  }

  if (error || !statement) {
    return (
      <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-4">
        {error || 'Statement unavailable.'}
      </p>
    );
  }

  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#092c60] dark:text-white">
            Account Statement
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {statement.student.fullName} · {statement.student.registrationNumber} · {statement.periodLabel}
          </p>
          <p className="text-[11px] font-mono text-slate-500 mt-0.5">
            Ref: {statement.verificationReference} · Generated: {new Date(statement.generatedAt).toLocaleString()}
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-xl bg-[#092c60] px-4 py-2 text-xs font-bold text-white hover:bg-[#0d3b7d] print:hidden"
        >
          <Printer size={14} aria-hidden="true" />
          Print Statement
        </button>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        <article className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-4">
          <p className="text-xs text-slate-500">Opening balance</p>
          <strong className="text-base font-bold text-slate-900 dark:text-white">
            {money(statement.openingBalance)}
          </strong>
        </article>
        <article className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-4">
          <p className="text-xs text-slate-500">Closing balance</p>
          <strong className="text-base font-bold text-[#092c60] dark:text-blue-300">
            {money(statement.closingBalance)}
          </strong>
        </article>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            <tr>
              <th className="p-3 font-semibold">Date</th>
              <th className="p-3 font-semibold">Reference</th>
              <th className="p-3 font-semibold">Description</th>
              <th className="p-3 font-semibold text-right">Debit</th>
              <th className="p-3 font-semibold text-right">Credit</th>
              <th className="p-3 font-semibold text-right">Balance</th>
            </tr>
          </thead>
          <tbody>
            {statement.transactions.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-4 text-center text-slate-500">
                  No verified ledger transactions recorded yet.
                </td>
              </tr>
            ) : (
              statement.transactions.map((item) => (
                <tr key={item.id} className="border-t border-slate-100 dark:border-slate-800">
                  <td className="p-3 whitespace-nowrap">{item.date}</td>
                  <td className="p-3 font-mono whitespace-nowrap">{item.reference}</td>
                  <td className="p-3">{item.description}</td>
                  <td className="p-3 text-right whitespace-nowrap">
                    {item.debit > 0 ? money(item.debit) : '—'}
                  </td>
                  <td className="p-3 text-right text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                    {item.credit > 0 ? money(item.credit) : '—'}
                  </td>
                  <td className="p-3 text-right font-semibold whitespace-nowrap">
                    {money(item.balance)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-slate-500">
        Printing produces a browser printout. Use the Fee Statement page to download an official signed PDF copy.
      </p>
    </section>
  );
}
