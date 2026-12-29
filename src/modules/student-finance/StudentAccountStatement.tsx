import React, { useEffect, useState } from 'react';
import ReportExportActions from '../../shared/components/ReportExportActions';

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

        <ReportExportActions
          pdfLabel="Download PDF"
          printLabel="Print"
          fileName={`Account-Statement-${statement.student.registrationNumber}`}
          getPdfOptions={() => ({
            title: 'Official Student Account Statement',
            subtitle: `${statement.student.fullName} · ${statement.periodLabel}`,
            reference: statement.verificationReference,
            generatedAt: new Date(statement.generatedAt).toLocaleString('en-KE', {
              dateStyle: 'medium',
              timeStyle: 'short',
            }),
            meta: [
              { label: 'Student Name', value: statement.student.fullName },
              { label: 'Registration No.', value: statement.student.registrationNumber },
              { label: 'Statement Period', value: statement.periodLabel },
            ],
            kpis: [
              { label: 'Opening Balance', value: money(statement.openingBalance) },
              { label: 'Closing Balance', value: money(statement.closingBalance) },
              { label: 'Verified Entries', value: String(statement.transactions.length) },
            ],
            sections: [
              {
                title: 'Ledger Transactions',
                columns: [
                  { header: 'Date', width: 1.1 },
                  { header: 'Reference', width: 1.2 },
                  { header: 'Description', width: 2.4 },
                  { header: 'Debit', width: 1.1, align: 'right' },
                  { header: 'Credit', width: 1.1, align: 'right' },
                  { header: 'Balance', width: 1.2, align: 'right' },
                ],
                rows: statement.transactions.map((item) => [
                  item.date,
                  item.reference,
                  item.description,
                  item.debit > 0 ? money(item.debit) : '—',
                  item.credit > 0 ? money(item.credit) : '—',
                  money(item.balance),
                ]),
                emptyMessage: 'No verified ledger transactions recorded for this period.',
              },
            ],
            footerNote: `Verification Ref: ${statement.verificationReference} · Only verified financial transactions appear on this statement.`,
          })}
        />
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
        Export PDF downloads a formatted A4 copy with your verification reference and verified ledger entries.
      </p>
    </section>
  );
}
