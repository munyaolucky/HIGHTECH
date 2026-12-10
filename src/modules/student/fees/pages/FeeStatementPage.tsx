import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import {
  downloadMpesaVerificationReceiptPdf,
  downloadTermInvoicePdf,
} from '../feeDocumentsPdf';
import { downloadCsv, formatKes, studentFeesApi } from '../feesApi';
import type {
  FeeStatementRow,
  FeeTermInvoiceSummary,
  MpesaVerificationReceiptView,
  StudentFeeStatementDto,
} from '../fees.types';
import type { StudentFeesPageProps } from './StudentFeesDashboard';

export default function FeeStatementPage({ onNavigate, onNotify }: StudentFeesPageProps) {
  const [statement, setStatement] = useState<StudentFeeStatementDto>(() =>
    studentFeesApi.getSyncStatement()
  );
  const [termFilter, setTermFilter] = useState('');
  const [entryTypeFilter, setEntryTypeFilter] = useState<'ALL' | 'CHARGE' | 'PAYMENT' | 'CREDIT'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);

  // M-Pesa verification state
  const [verifyInput, setVerifyInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [selectedVerification, setSelectedVerification] =
    useState<MpesaVerificationReceiptView | null>(null);
  const [expandedInvoiceNo, setExpandedInvoiceNo] = useState<string | null>(null);

  const loadStatement = async (term?: string) => {
    setLoading(true);
    try {
      const next = await studentFeesApi.getStatement(term);
      setStatement(next);
    } catch (err) {
      onNotify?.('err', err instanceof Error ? err.message : 'Unable to load fee statement.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStatement();
  }, []);

  const termOptions = useMemo(() => {
    const terms = new Set<string>();
    for (const inv of statement.termInvoices ?? []) {
      if (inv.termLabel) terms.add(inv.termLabel);
    }
    for (const row of statement.entries) {
      if (row.termLabel) terms.add(row.termLabel);
    }
    return Array.from(terms);
  }, [statement]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return statement.entries.filter((row) => {
      if (entryTypeFilter !== 'ALL' && row.entryType !== entryTypeFilter) return false;
      if (
        termFilter &&
        !(row.termLabel ?? '').toLowerCase().includes(termFilter.toLowerCase())
      ) {
        return false;
      }
      if (!q) return true;
      return (
        row.reference.toLowerCase().includes(q) ||
        row.description.toLowerCase().includes(q) ||
        (row.mpesaReceiptNumber ?? '').toLowerCase().includes(q) ||
        (row.receiptNumber ?? '').toLowerCase().includes(q) ||
        (row.verificationCode ?? '').toLowerCase().includes(q) ||
        (row.checkoutRequestId ?? '').toLowerCase().includes(q)
      );
    });
  }, [statement.entries, entryTypeFilter, termFilter, searchQuery]);

  const verifications = statement.mpesaVerifications ?? [];
  const termInvoices = statement.termInvoices ?? [];

  const handleExportCsv = () => {
    downloadCsv(
      `Fee_Statement_${statement.account.studentRegNo.replace(/\//g, '_')}.csv`,
      [
        'Date',
        'Term',
        'Reference',
        'Entry Type',
        'Channel / M-Pesa Code',
        'Verification Code',
        'Description',
        'Debit (KES)',
        'Credit (KES)',
        'Balance (KES)',
      ],
      filteredEntries.map((row) => [
        new Date(row.date).toISOString().slice(0, 10),
        row.termLabel ?? statement.account.termLabel,
        row.reference,
        row.entryType,
        row.mpesaReceiptNumber || row.channelLabel || 'Ledger Charge',
        row.verificationCode || '—',
        row.description,
        row.debit,
        row.credit,
        row.runningBalance,
      ])
    );
    onNotify?.('ok', 'Detailed fee statement CSV downloaded.');
  };

  const handleOpenRowVerification = (row: FeeStatementRow) => {
    const existing = verifications.find(
      (v) =>
        v.paymentId === row.id ||
        (row.mpesaReceiptNumber &&
          v.mpesaReceiptNumber.toUpperCase() === row.mpesaReceiptNumber.toUpperCase())
    );
    if (existing) {
      setSelectedVerification(existing);
      setVerifyError(null);
      return;
    }

    setSelectedVerification({
      paymentId: row.id,
      mpesaReceiptNumber: row.mpesaReceiptNumber || row.reference,
      receiptNumber: row.receiptNumber || row.reference,
      verificationCode: row.verificationCode || `VRF-${row.reference}`,
      checkoutRequestId: row.checkoutRequestId || `LEDGER-${row.id}`,
      merchantRequestId: row.merchantRequestId,
      phoneNumber: row.phoneNumber,
      amount: row.credit,
      accountReference: statement.account.studentRegNo,
      paidAt: row.date,
      callbackReceivedAt: row.callbackReceivedAt || row.date,
      resultCode: 0,
      resultDesc: row.resultDesc || 'Verified payment posted to official student ledger.',
      mode: row.verificationMode || 'SANDBOX_SIMULATOR',
      status: 'CONFIRMED',
    });
    setVerifyError(null);
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = verifyInput.trim();
    if (!trimmed) {
      setVerifyError('Enter an M-Pesa confirmation code (e.g. QWE82KLM) or receipt number.');
      return;
    }
    setVerifying(true);
    setVerifyError(null);
    try {
      const res = await studentFeesApi.verifyMpesaReceipt(trimmed);
      setSelectedVerification(res.verification);
      onNotify?.(
        'ok',
        `Verified M-Pesa receipt ${res.verification.mpesaReceiptNumber} (${formatKes(res.verification.amount)}).`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to verify M-Pesa transaction.';
      setVerifyError(msg);
      onNotify?.('err', msg);
    } finally {
      setVerifying(false);
    }
  };

  const handleDownloadInvoice = (invoice: FeeTermInvoiceSummary) => {
    const filename = downloadTermInvoicePdf(statement.account, invoice);
    onNotify?.('ok', `Term invoice ${invoice.invoiceNumber} downloaded (${filename}).`);
  };

  const handleDownloadVerificationPdf = (v: MpesaVerificationReceiptView) => {
    const filename = downloadMpesaVerificationReceiptPdf(statement.account, v);
    onNotify?.('ok', `M-Pesa verification receipt downloaded (${filename}).`);
  };

  return (
    <main className="space-y-6">
      <header className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#1769AA] dark:text-blue-400 block">
            Official Student Ledger · M-Pesa Verified
          </span>
          <h1 className="text-2xl font-bold text-[#092c60] dark:text-white tracking-tight">
            Fee Statement
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
            {statement.account.studentName} ·{' '}
            <span className="font-mono font-semibold">{statement.account.studentRegNo}</span> ·{' '}
            {statement.account.programme}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={() => void loadStatement(termFilter || undefined)}
            disabled={loading}
            className="min-h-[38px] px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
            <span>{loading ? 'Syncing…' : 'Sync Ledger'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined' && typeof window.print === 'function') {
                window.print();
              }
            }}
            className="min-h-[38px] px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
          >
            <Printer size={14} aria-hidden="true" />
            <span>Print</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="min-h-[38px] px-3.5 py-2 bg-[#092c60] hover:bg-[#1769AA] text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <FileSpreadsheet size={14} aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>
      </header>

      {/* Summary Bar */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <span className="text-slate-500 dark:text-slate-400 block">Total Charges Billed</span>
          <strong className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 block mt-1">
            {formatKes(statement.totalFees)}
          </strong>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <span className="text-slate-500 dark:text-slate-400 block">Total Payments &amp; Credits</span>
          <strong className="text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 block mt-1">
            {formatKes(statement.totalPaid)}
          </strong>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <span className="text-slate-500 dark:text-slate-400 block">Closing Balance Due</span>
          <strong className="text-xl font-bold font-mono tabular-nums text-[#092c60] dark:text-blue-300 block mt-1">
            {formatKes(statement.outstandingBalance)}
          </strong>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <span className="text-slate-500 dark:text-slate-400 block">M-Pesa Verified Receipts</span>
          <strong className="text-xl font-bold font-mono tabular-nums text-[#1769AA] dark:text-blue-400 block mt-1">
            {verifications.length} Confirmed
          </strong>
        </div>
      </section>

      {/* Detailed Fee Statement Ledger Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
            <FileText size={15} className="text-[#1769AA]" aria-hidden="true" />
            <span>
              Detailed Fee Statement Ledger ({filteredEntries.length} of {statement.entries.length}{' '}
              entries)
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <div className="relative">
              <Search
                size={13}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search code, receipt, or item..."
                aria-label="Search fee statement entries"
                className="pl-8 pr-3 py-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg text-xs text-slate-800 dark:text-slate-100 w-52"
              />
            </div>

            <select
              aria-label="Filter statement by entry type"
              value={entryTypeFilter}
              onChange={(e) =>
                setEntryTypeFilter(e.target.value as 'ALL' | 'CHARGE' | 'PAYMENT' | 'CREDIT')
              }
              className="px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg text-xs text-slate-800 dark:text-slate-100"
            >
              <option value="ALL">All Entry Types</option>
              <option value="CHARGE">Charges / Invoices</option>
              <option value="PAYMENT">Verified Payments</option>
              <option value="CREDIT">Credits / Adjustments</option>
            </select>

            <select
              aria-label="Filter statement by academic term"
              value={termFilter}
              onChange={(e) => {
                setTermFilter(e.target.value);
                void loadStatement(e.target.value || undefined);
              }}
              className="px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg text-xs text-slate-800 dark:text-slate-100"
            >
              <option value="">All Academic Terms</option>
              {termOptions.map((term) => (
                <option key={term} value={term}>
                  {term}
                </option>
              ))}
            </select>

            {statement.outstandingBalance > 0 && (
              <button
                type="button"
                onClick={() => onNavigate?.('fees-pay')}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold"
              >
                Settle Balance
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4 font-semibold">Date &amp; Term</th>
                <th className="py-3 px-4 font-semibold">Reference</th>
                <th className="py-3 px-4 font-semibold">Description</th>
                <th className="py-3 px-4 font-semibold">Channel &amp; Verification</th>
                <th className="py-3 px-4 font-semibold text-right">Debit (KES)</th>
                <th className="py-3 px-4 font-semibold text-right">Credit (KES)</th>
                <th className="py-3 px-4 font-semibold text-right">Running Balance</th>
                <th className="py-3 px-4 font-semibold text-right print:hidden">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredEntries.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 px-4 text-center text-slate-500 dark:text-slate-400">
                    No ledger entries match your current filter or search query.
                  </td>
                </tr>
              ) : (
                filteredEntries.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="font-mono text-slate-800 dark:text-slate-200 block">
                        {new Date(row.date).toLocaleDateString()}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {row.termLabel || statement.account.termLabel}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-[#092c60] dark:text-blue-300 whitespace-nowrap">
                      {row.reference}
                    </td>
                    <td className="py-3 px-4 text-slate-800 dark:text-slate-200">
                      <span className="block font-medium">{row.description}</span>
                      <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        {row.entryType}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {row.entryType === 'PAYMENT' ? (
                        <div className="space-y-0.5">
                          <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
                            <CheckCircle2 size={12} aria-hidden="true" />
                            <span>
                              {row.mpesaReceiptNumber
                                ? `M-Pesa ${row.mpesaReceiptNumber}`
                                : row.channelLabel || 'Verified Payment'}
                            </span>
                          </span>
                          {row.verificationCode && (
                            <span className="block font-mono text-[11px] text-slate-500 dark:text-slate-400">
                              {row.verificationCode}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {row.entryType === 'CREDIT' ? 'Ledger Credit' : 'Term Fee Charge'}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {row.debit > 0 ? row.debit.toLocaleString() : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                      {row.credit > 0 ? row.credit.toLocaleString() : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {formatKes(row.runningBalance)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap print:hidden">
                      {row.entryType === 'PAYMENT' ? (
                        <button
                          type="button"
                          onClick={() => handleOpenRowVerification(row)}
                          className="font-semibold text-[#1769AA] dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                        >
                          <ShieldCheck size={13} aria-hidden="true" />
                          <span>Verify Receipt</span>
                        </button>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* M-Pesa Transaction Verification Receipts & Downloadable Term Invoices */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* M-Pesa Verification Center */}
        <section className="xl:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Smartphone size={16} className="text-emerald-600" aria-hidden="true" />
                <span>M-Pesa Transaction Verification Receipts</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Verify any Safaricom M-Pesa code or CheckoutRequestID and download a Daraja verification receipt.
              </p>
            </div>
          </div>

          <form onSubmit={handleVerifySubmit} className="flex flex-col sm:flex-row gap-2 print:hidden">
            <input
              type="text"
              value={verifyInput}
              onChange={(e) => setVerifyInput(e.target.value)}
              placeholder="Enter M-Pesa Code (e.g. QWE82KLM) or Receipt #"
              aria-label="M-Pesa code or receipt number to verify"
              className="flex-1 px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={verifying}
              className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white rounded-lg text-xs font-semibold whitespace-nowrap inline-flex items-center justify-center gap-1.5"
            >
              <ShieldCheck size={14} aria-hidden="true" />
              <span>{verifying ? 'Verifying…' : 'Verify Code'}</span>
            </button>
          </form>

          {verifyError && (
            <p className="text-xs text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
              {verifyError}
            </p>
          )}

          {verifications.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
              No confirmed M-Pesa payments recorded on your student ledger yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {verifications.map((v) => {
                const isActive = selectedVerification?.mpesaReceiptNumber === v.mpesaReceiptNumber;
                return (
                  <div
                    key={v.paymentId}
                    className={`py-3 flex items-center justify-between gap-3 ${
                      isActive ? 'bg-emerald-50/50 dark:bg-emerald-950/20 px-2 rounded-lg' : ''
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 font-mono">
                        <strong className="text-[#092c60] dark:text-blue-300">
                          {v.mpesaReceiptNumber}
                        </strong>
                        <span className="text-slate-400">·</span>
                        <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                          {v.receiptNumber}
                        </span>
                      </div>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                        {v.verificationCode} · {new Date(v.paidAt).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <strong className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                        {formatKes(v.amount)}
                      </strong>
                      <button
                        type="button"
                        onClick={() => setSelectedVerification(v)}
                        className="font-semibold text-[#1769AA] dark:text-blue-400 hover:underline print:hidden"
                      >
                        Inspect
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadVerificationPdf(v)}
                        className="px-2.5 py-1 border border-slate-300 dark:border-slate-700 rounded-md font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1 print:hidden"
                      >
                        <Download size={12} aria-hidden="true" />
                        <span>PDF</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Downloadable Term Invoices */}
        <section className="xl:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <FileText size={16} className="text-[#1769AA]" aria-hidden="true" />
              <span>Downloadable Term Invoices</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Itemized fee vote heads billed per academic term with live balance status and official PDF export.
            </p>
          </div>

          {termInvoices.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
              No term fee invoices have been posted to your account yet.
            </p>
          ) : (
            <div className="space-y-3 text-xs">
              {termInvoices.map((inv) => {
                const isExpanded = expandedInvoiceNo === inv.invoiceNumber;
                return (
                  <article
                    key={inv.invoiceNumber}
                    className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 font-mono">
                          <strong className="text-sm text-[#092c60] dark:text-blue-300">
                            {inv.invoiceNumber}
                          </strong>
                          <span className="text-slate-400">·</span>
                          <span
                            className={`font-semibold ${
                              inv.status === 'PAID'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : inv.status === 'PARTIAL'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-red-700 dark:text-red-400'
                            }`}
                          >
                            {inv.status}
                          </span>
                        </div>
                        <p className="text-slate-700 dark:text-slate-200 font-medium mt-0.5">
                          {inv.termLabel} · Due {inv.dueDate}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 print:hidden">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedInvoiceNo(isExpanded ? null : inv.invoiceNumber)
                          }
                          className="px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          {isExpanded ? 'Hide Items' : `Items (${inv.items.length})`}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadInvoice(inv)}
                          className="px-3 py-1.5 bg-[#092c60] hover:bg-[#1769AA] text-white rounded-lg font-semibold inline-flex items-center gap-1.5"
                        >
                          <Download size={13} aria-hidden="true" />
                          <span>Download PDF</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 font-mono tabular-nums">
                      <div>
                        <span className="font-sans text-[11px] text-slate-500 dark:text-slate-400 block">
                          Billed
                        </span>
                        <strong className="text-slate-900 dark:text-slate-100">
                          {formatKes(inv.totalBilled)}
                        </strong>
                      </div>
                      <div>
                        <span className="font-sans text-[11px] text-slate-500 dark:text-slate-400 block">
                          Credited
                        </span>
                        <strong className="text-emerald-700 dark:text-emerald-400">
                          {formatKes(inv.totalCredited)}
                        </strong>
                      </div>
                      <div>
                        <span className="font-sans text-[11px] text-slate-500 dark:text-slate-400 block">
                          Balance Due
                        </span>
                        <strong className="text-[#092c60] dark:text-blue-300">
                          {formatKes(inv.balanceDue)}
                        </strong>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                        <table className="w-full text-[11px] text-left">
                          <thead className="text-slate-500 dark:text-slate-400">
                            <tr>
                              <th className="py-1.5 font-medium">Vote Head</th>
                              <th className="py-1.5 font-medium text-right">Amount</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {inv.items.map((item) => (
                              <tr key={item.id}>
                                <td className="py-1.5 text-slate-700 dark:text-slate-200">
                                  <span className="font-mono text-slate-500 mr-2">{item.id}</span>
                                  {item.description}
                                </td>
                                <td className="py-1.5 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                                  {formatKes(item.amount)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Verification Receipt Inspector Drawer / Modal */}
      {selectedVerification && (
        <section
          aria-label="M-Pesa Verification Receipt Details"
          className="bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-800 rounded-2xl p-6 space-y-4 text-xs"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
                <CheckCircle2 size={13} aria-hidden="true" /> Daraja Transaction Verification Receipt
              </span>
              <h3 className="text-lg font-bold text-[#092c60] dark:text-white mt-0.5 font-mono">
                {selectedVerification.mpesaReceiptNumber} · {selectedVerification.receiptNumber}
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2 print:hidden">
              <button
                type="button"
                onClick={() => handleDownloadVerificationPdf(selectedVerification)}
                className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-semibold inline-flex items-center gap-1.5"
              >
                <Download size={14} aria-hidden="true" />
                <span>Download Verification PDF</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedVerification(null)}
                aria-label="Close verification receipt details"
                className="p-2 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <X size={14} />
              </button>
            </div>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Amount Verified</dt>
              <dd className="text-base font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
                {formatKes(selectedVerification.amount)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Verification Hash</dt>
              <dd className="font-mono font-semibold text-[#1769AA] dark:text-blue-400 mt-0.5">
                {selectedVerification.verificationCode}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Callback Timestamp</dt>
              <dd className="font-mono text-slate-900 dark:text-slate-100 mt-0.5">
                {new Date(
                  selectedVerification.callbackReceivedAt || selectedVerification.paidAt
                ).toLocaleString()}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Daraja CheckoutRequestID</dt>
              <dd className="font-mono text-slate-800 dark:text-slate-200 mt-0.5 break-all">
                {selectedVerification.checkoutRequestId}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Daraja MerchantRequestID</dt>
              <dd className="font-mono text-slate-800 dark:text-slate-200 mt-0.5">
                {selectedVerification.merchantRequestId || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Payer Mobile &amp; Mode</dt>
              <dd className="font-mono text-slate-800 dark:text-slate-200 mt-0.5">
                {selectedVerification.phoneNumber || '—'} · {selectedVerification.mode}
              </dd>
            </div>
          </dl>

          <p className="text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/70 rounded-lg px-3 py-2 font-mono text-[11px]">
            Daraja Response: {selectedVerification.resultDesc || 'Confirmed'}
          </p>
        </section>
      )}
    </main>
  );
}
