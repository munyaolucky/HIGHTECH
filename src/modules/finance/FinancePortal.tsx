import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  CreditCard,
  Download,
  Eye,
  FileText,
  Loader2,
  Printer,
  Receipt,
  RefreshCw,
  ScrollText,
  Search,
  ShieldCheck,
  Smartphone,
  TrendingUp,
  Users,
  BookOpen,
  LayoutDashboard,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { FeeTransaction, PortalRole } from '../../types';
import { useSyncedPortalTab } from '../../context/PortalShellContext';
import { useToast } from '../../shared/components/toast/useToast';
import { downloadPdfBlob, parseContentDispositionFilename } from '../../lib/download';
import FeeReceiptModal from '../../components/FeeReceiptModal';
import MpesaStkPromptModal from '../../components/MpesaStkPromptModal';
import type {
  FeePaymentMethod,
  FinanceAuditLogRecord,
  FinanceFeeStructureRecord,
  FinanceMonthlyTrendPoint,
  FinancePaymentPlanRecord,
  FinancePaymentRecord,
  FinanceRefundRequestRecord,
  MpesaTransactionRecord,
  StaffStudentFeeLedger,
} from '../student/fees/fees.types';
import ModuleDocumentRepository from '../documents/ModuleDocumentRepository';
import FinanceCollectionsTrendChart from './components/FinanceCollectionsTrendChart';
import { downloadItemizedLedgersPdf } from './financeLedgerPdf';
import {
  buildFinancialSummaryFilename,
  downloadFinancialSummaryPdf,
} from './financeSummaryPdf';
import { FinanceWorkspaceSummary } from '../finance-management/FinanceWorkspaceSummary';
import { FeeStructureApprovalPanel } from '../finance-management/FeeStructureApprovalPanel';
import { SponsorAndClearancePanel } from '../finance-management/SponsorAndClearancePanel';
import { RefundsAndReversalsPanel } from '../finance-management/RefundsAndReversalsPanel';

interface FinancePortalProps {
  onSwitchPortal?: (role: PortalRole) => void;
}

interface FinanceAdjustmentItem {
  id: string;
  studentRegNo: string;
  studentName: string;
  type: 'WAIVER' | 'BURSARY' | 'CREDIT_NOTE' | 'SCHOLARSHIP';
  amount: number;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  requestedByName: string;
  approvedByName?: string;
}

interface FinanceReconciliationBatchItem {
  id: string;
  label: string;
  channel: 'MPESA' | 'BANK';
  statementDate: string;
  matchedCount: number;
  mismatchCount: number;
  entries: Array<{
    id: string;
    externalRef: string;
    amount: number;
    payerName: string;
    status: 'MATCHED' | 'UNMATCHED' | 'AMOUNT_MISMATCH' | 'RESOLVED';
    matchedStudentRegNo?: string;
    resolutionNote?: string;
  }>;
}

interface DebtorsAgeingPayload {
  summary: {
    totalOutstanding: number;
    debtorCount: number;
    bucket0To30: number;
    bucket31To60: number;
    bucket61To90: number;
    bucket90Plus: number;
  };
  rows: Array<{
    studentId: string;
    studentRegNo: string;
    studentName: string;
    programme: string;
    totalFees: number;
    totalPaid: number;
    outstandingBalance: number;
    daysOverdue: number;
    ageingBucket: '0-30' | '31-60' | '61-90' | '90+';
  }>;
}

interface StaffFinanceDashboardPayload {
  metrics: {
    totalCollections: number;
    totalOutstanding: number;
    confirmedReceipts: number;
    pendingBankVerifications: number;
    pendingMpesaCallbacks: number;
    pendingPlans: number;
    pendingRefunds: number;
    pendingAdjustments?: number;
  };
  payments: FinancePaymentRecord[];
  mpesaTransactions: MpesaTransactionRecord[];
  externalPaymentRecords?: unknown[];
  studentLedgers?: StaffStudentFeeLedger[];
  monthlyTrends?: FinanceMonthlyTrendPoint[];
  feeStructures: FinanceFeeStructureRecord[];
  paymentPlans: FinancePaymentPlanRecord[];
  refundRequests: FinanceRefundRequestRecord[];
  reconciliationBatches?: FinanceReconciliationBatchItem[];
  adjustments?: FinanceAdjustmentItem[];
  auditLogs: FinanceAuditLogRecord[];
}

function mapPaymentMethodToLegacy(method: FeePaymentMethod): FeeTransaction['paymentMethod'] {
  switch (method) {
    case 'MPESA':
      return 'M-PESA';
    case 'AIRTEL_MONEY':
      return 'AIRTEL_MONEY';
    case 'BANK':
      return 'BANK_TRANSFER';
    case 'CARD':
      return 'CARD';
    case 'CASH':
      return 'CASH';
    case 'CHEQUE':
      return 'CHEQUE';
    case 'HELB':
      return 'HELB';
    case 'SCHOLARSHIP':
      return 'SCHOLARSHIP';
    case 'SPONSOR':
      return 'SPONSOR';
  }
}

function mapPaymentToTransaction(p: FinancePaymentRecord): FeeTransaction {
  return {
    id: p.id,
    receiptNumber: p.receiptNumber ?? p.referenceNumber,
    studentRegNo: p.studentRegNo,
    studentName: p.studentName,
    amount: p.amount,
    paymentMethod: mapPaymentMethodToLegacy(p.method),
    referenceNumber: p.referenceNumber,
    description: p.description,
    status: p.status === 'CONFIRMED' ? 'COMPLETED' : 'PENDING',
    timestamp: p.paidAt ?? p.createdAt,
    semester: 'Academic Year 2026',
  };
}

export default function FinancePortal({ onSwitchPortal }: FinancePortalProps) {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useSyncedPortalTab<
    | 'overview'
    | 'transactions'
    | 'reconciliation'
    | 'approvals'
    | 'feestructure'
    | 'stk_push'
    | 'finance_docs'
    | 'audit'
    | 'workspace'
    | 'structure_approvals'
    | 'sponsors_clearance'
    | 'cashbook_refunds'
  >('finance', 'overview');

  const [staffData, setStaffData] = useState<StaffFinanceDashboardPayload | null>(null);
  const [ageingReport, setAgeingReport] = useState<DebtorsAgeingPayload | null>(null);
  const [serverConnected, setServerConnected] = useState(false);
  const [loadingServer, setLoadingServer] = useState(false);
  const [exportingSummaryPdf, setExportingSummaryPdf] = useState(false);
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [expandedLedgerRegNo, setExpandedLedgerRegNo] = useState<string | null>(null);

  // Receipt Modal State
  const [selectedReceipt, setSelectedReceipt] = useState<FeeTransaction | null>(null);

  // STK Prompt Modal State
  const [isStkPromptOpen, setIsStkPromptOpen] = useState(false);

  // Manual Payment Desk State
  const [manualRegNo, setManualRegNo] = useState('');
  const [manualAmount, setManualAmount] = useState('');
  const [manualMethod, setManualMethod] = useState<FeePaymentMethod>('BANK');
  const [manualRef, setManualRef] = useState('');
  const [manualBankName, setManualBankName] = useState('');
  const [manualChequeNumber, setManualChequeNumber] = useState('');
  const [manualSponsorName, setManualSponsorName] = useState('');
  const [manualPhone, setManualPhone] = useState('');
  const [manualNotes, setManualNotes] = useState('');
  const [manualPostMode, setManualPostMode] = useState<'MANUAL' | 'QUEUE'>('MANUAL');
  const [manualBusy, setManualBusy] = useState(false);

  // Per-payment verification evidence notes for pending channel verifications
  const [verifyNotesById, setVerifyNotesById] = useState<Record<string, string>>({});

  // Statement Reconciliation Import State
  const [stmtLabel, setStmtLabel] = useState('');
  const [stmtChannel, setStmtChannel] = useState<'BANK' | 'MPESA'>('BANK');
  const [stmtLines, setStmtLines] = useState('');
  const [stmtBusy, setStmtBusy] = useState(false);

  // Fee Adjustment (Waiver / Bursary / Credit Note) State
  const [adjRegNo, setAdjRegNo] = useState('');
  const [adjType, setAdjType] = useState<'WAIVER' | 'BURSARY' | 'CREDIT_NOTE' | 'SCHOLARSHIP'>('BURSARY');
  const [adjAmount, setAdjAmount] = useState('');
  const [adjReason, setAdjReason] = useState('');
  const [adjBusy, setAdjBusy] = useState(false);

  // STK Push State
  const [stkPhone, setStkPhone] = useState('');
  const [stkAmount, setStkAmount] = useState('');
  const [stkStudentReg, setStkStudentReg] = useState('');
  const [stkStudentName, setStkStudentName] = useState('');
  const [stkState, setStkState] = useState<'IDLE' | 'PENDING' | 'CONFIRMED'>('IDLE');

  const loadStaffFinance = useCallback(async () => {
    if (typeof fetch !== 'function') return;
    setLoadingServer(true);
    try {
      const [dashRes, ageingRes] = await Promise.all([
        fetch('/api/finance/dashboard', { credentials: 'include' }),
        fetch('/api/finance/reports/debtors-ageing', { credentials: 'include' }),
      ]);
      if (!dashRes.ok) {
        setServerConnected(false);
        return;
      }
      const payload = (await dashRes.json()) as {
        success?: boolean;
        data?: StaffFinanceDashboardPayload;
      };
      if (payload.success && payload.data) {
        setStaffData(payload.data);
        setServerConnected(true);
      }
      if (ageingRes.ok) {
        const ageingPayload = (await ageingRes.json()) as {
          success?: boolean;
          data?: DebtorsAgeingPayload;
        };
        if (ageingPayload.success && ageingPayload.data) {
          setAgeingReport(ageingPayload.data);
        }
      }
    } catch {
      setServerConnected(false);
    } finally {
      setLoadingServer(false);
    }
  }, []);

  useEffect(() => {
    void loadStaffFinance();
  }, [loadStaffFinance]);

  const transactions = useMemo<FeeTransaction[]>(
    () => (staffData?.payments ?? []).map(mapPaymentToTransaction),
    [staffData]
  );

  const feeStructures = useMemo(() => {
    return (staffData?.feeStructures ?? []).map((fs) => {
      let tuition = 0;
      let lab = 0;
      let exam = 0;
      for (const item of fs.items ?? []) {
        const lower = (item.label || '').toLowerCase();
        if (lower.includes('tuition')) tuition += item.amount;
        else if (lower.includes('lab') || lower.includes('ict')) lab += item.amount;
        else exam += item.amount;
      }
      return {
        programme: fs.programmeName,
        tuition,
        lab,
        exam,
        total: fs.totalAmount,
      };
    });
  }, [staffData]);

  const channelBreakdown = useMemo(() => {
    const confirmed = (staffData?.payments ?? []).filter((p) => p.status === 'CONFIRMED');
    const total = confirmed.reduce((sum, p) => sum + p.amount, 0);
    const mpesaTotal = confirmed
      .filter((p) => p.method === 'MPESA')
      .reduce((sum, p) => sum + p.amount, 0);
    const bankTotal = confirmed
      .filter((p) => p.method === 'BANK')
      .reduce((sum, p) => sum + p.amount, 0);
    const mobileCardTotal = confirmed
      .filter((p) => p.method === 'AIRTEL_MONEY' || p.method === 'CARD')
      .reduce((sum, p) => sum + p.amount, 0);
    const institutionalCashTotal = confirmed
      .filter(
        (p) =>
          p.method === 'CASH' ||
          p.method === 'CHEQUE' ||
          p.method === 'HELB' ||
          p.method === 'SCHOLARSHIP' ||
          p.method === 'SPONSOR'
      )
      .reduce((sum, p) => sum + p.amount, 0);
    const mpesaPct = total > 0 ? ((mpesaTotal / total) * 100).toFixed(1) : '0.0';
    const bankPct = total > 0 ? ((bankTotal / total) * 100).toFixed(1) : '0.0';
    const mobileCardPct = total > 0 ? ((mobileCardTotal / total) * 100).toFixed(1) : '0.0';
    const institutionalCashPct =
      total > 0 ? ((institutionalCashTotal / total) * 100).toFixed(1) : '0.0';
    return {
      total,
      mpesaTotal,
      bankTotal,
      mobileCardTotal,
      institutionalCashTotal,
      mpesaPct,
      bankPct,
      mobileCardPct,
      institutionalCashPct,
    };
  }, [staffData]);

  const monthlyTrends = useMemo<FinanceMonthlyTrendPoint[]>(
    () => staffData?.monthlyTrends ?? [],
    [staffData]
  );

  const studentLedgers = useMemo<StaffStudentFeeLedger[]>(
    () => staffData?.studentLedgers ?? [],
    [staffData]
  );

  const filteredLedgers = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    if (!q) return studentLedgers;
    return studentLedgers.filter(
      (ledger) =>
        ledger.studentRegNo.toLowerCase().includes(q) ||
        ledger.studentName.toLowerCase().includes(q) ||
        ledger.programme.toLowerCase().includes(q)
    );
  }, [ledgerSearch, studentLedgers]);

  const handleExportItemizedLedgersPdf = (
    targetLedgers?: StaffStudentFeeLedger[],
    customTitle?: string
  ) => {
    const list = targetLedgers ?? filteredLedgers;
    if (list.length === 0) {
      toast({
        type: 'info',
        title: 'No Fee Ledgers Available',
        message: 'No real student fee ledger records exist yet to export as a PDF statement.',
      });
      return;
    }
    const filename = downloadItemizedLedgersPdf({
      ledgers: list,
      title: customTitle,
    });
    toast({
      type: 'success',
      title: 'Itemized Fee Ledger Exported',
      message: `Downloaded ${filename} (${list.length} account${list.length === 1 ? '' : 's'}).`,
    });
  };

  const handleExportFinancialSummaryPdf = async () => {
    if (exportingSummaryPdf) return;
    setExportingSummaryPdf(true);
    const fallbackFilename = buildFinancialSummaryFilename();
    try {
      if (serverConnected) {
        const res = await fetch('/api/finance/reports/financial-summary/pdf', {
          method: 'GET',
          credentials: 'include',
          headers: { Accept: 'application/pdf' },
        });
        if (res.status === 401 || res.status === 403) {
          const errJson = (await res.json().catch(() => null)) as { error?: string } | null;
          toast({
            type: 'error',
            title: 'Export Not Permitted',
            message: errJson?.error ?? 'Your account does not have permission to export this financial summary.',
          });
          return;
        }
        if (res.ok && (res.headers.get('content-type') || '').includes('application/pdf')) {
          const blob = await res.blob();
          const filename = parseContentDispositionFilename(
            res.headers.get('content-disposition'),
            fallbackFilename
          );
          downloadPdfBlob(filename, blob);
          toast({
            type: 'success',
            title: 'Financial Summary PDF Exported',
            message: `Downloaded ${filename}.`,
          });
          return;
        }
      }

      if (!staffData) {
        toast({
          type: 'info',
          title: 'Finance Data Not Loaded',
          message: 'Please sync with the finance server before exporting the administrative summary PDF.',
        });
        return;
      }

      const filename = downloadFinancialSummaryPdf({
        metrics: staffData.metrics,
        payments: staffData.payments.map((p) => ({
          method: p.method,
          amount: p.amount,
          status: p.status,
        })),
        monthlyTrends: (staffData.monthlyTrends ?? []).map((t) => ({
          periodLabel: t.monthLabel,
          collections: t.collected,
          outstandingBalance: t.outstanding,
          paymentCount: t.paymentsCount,
        })),
        ageingSummary: ageingReport?.summary ?? null,
        topDebtors: ageingReport?.rows ?? [],
        feeStructures: (staffData.feeStructures ?? []).map((fs) => ({
          programmeName: fs.programmeName,
          programmeCode: fs.programmeCode,
          termLabel: fs.termLabel,
          academicYear: fs.academicYear,
          totalFee: fs.totalAmount,
          isActive: fs.active,
        })),
      });
      toast({
        type: 'success',
        title: 'Financial Summary PDF Exported',
        message: `Downloaded ${filename}.`,
      });
    } catch {
      toast({
        type: 'error',
        title: 'Export Failed',
        message: 'Unable to generate the administrative financial summary PDF right now.',
      });
    } finally {
      setExportingSummaryPdf(false);
    }
  };

  const handleOpenStkPrompt = (e: React.FormEvent) => {
    e.preventDefault();
    setIsStkPromptOpen(true);
  };

  const handleConfirmMpesaPayment = async (mpesaCode: string) => {
    setIsStkPromptOpen(false);
    setStkState('PENDING');

    try {
      const res = await fetch('/api/finance/payments/manual', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentRegNo: stkStudentReg.trim(),
          amount: Number(stkAmount),
          method: 'MPESA',
          referenceNumber: mpesaCode,
          description: `Tuition & Lab Fee Payment (M-Pesa STK · ${stkPhone})`,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
        data?: { payment?: FinancePaymentRecord };
      };
      if (!res.ok || !payload.success) {
        throw new Error(payload.error || 'Could not record M-Pesa payment.');
      }
      await loadStaffFinance();
      setStkState('CONFIRMED');
      if (payload.data?.payment) {
        setSelectedReceipt(mapPaymentToTransaction(payload.data.payment));
      }
      toast({
        type: 'success',
        title: 'M-Pesa Payment Confirmed',
        message: `Receipt issued for ${stkStudentReg} (${mpesaCode}).`,
      });
      try {
        confetti({ particleCount: 70, spread: 50, origin: { y: 0.6 } });
      } catch {
        // ignore headless env
      }
    } catch (err) {
      setStkState('IDLE');
      toast({
        type: 'error',
        title: 'Payment Error',
        message: err instanceof Error ? err.message : 'Could not record payment.',
      });
    }
  };

  const handleVerifyChannelPayment = async (
    payment: FinancePaymentRecord,
    decision: 'CONFIRM' | 'REJECT'
  ) => {
    const enteredNotes = (verifyNotesById[payment.id] ?? '').trim();
    if (decision === 'CONFIRM' && !enteredNotes) {
      toast({
        type: 'error',
        title: 'Verification Evidence Required',
        message: 'Enter bank statement, Airtel confirmation, cheque clearing, or receipt evidence before confirming.',
      });
      return;
    }

    try {
      const res = await fetch(`/api/finance/payments/${encodeURIComponent(payment.id)}/verify`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          decision,
          notes:
            enteredNotes ||
            'Reference could not be matched on bank, mobile money, or institutional schedule.',
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
      };
      if (!res.ok || !payload.success) {
        throw new Error(payload.error || 'Verification failed.');
      }
      setVerifyNotesById((prev) => {
        const next = { ...prev };
        delete next[payment.id];
        return next;
      });
      toast({
        type: 'success',
        title:
          decision === 'CONFIRM'
            ? `${payment.channelLabel} Verified`
            : `${payment.channelLabel} Rejected`,
        message: `Transaction ${payment.referenceNumber} updated and audited.`,
      });
      await loadStaffFinance();
    } catch (err) {
      toast({
        type: 'error',
        title: 'Payment Verification',
        message: err instanceof Error ? err.message : 'Unable to verify payment reference.',
      });
    }
  };

  const handleReviewPlan = async (planId: string, decision: 'APPROVE' | 'REJECT') => {
    try {
      const res = await fetch(`/api/finance/payment-plans/${encodeURIComponent(planId)}/review`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
      };
      if (!res.ok || !payload.success) {
        throw new Error(payload.error || 'Plan review failed.');
      }
      toast({
        type: 'success',
        title: 'Payment Plan Reviewed',
        message: `Plan ${planId} marked ${decision === 'APPROVE' ? 'ACTIVE' : 'REJECTED'}.`,
      });
      await loadStaffFinance();
    } catch (err) {
      toast({
        type: 'error',
        title: 'Payment Plan Review',
        message: err instanceof Error ? err.message : 'Unable to update payment plan.',
      });
    }
  };

  const handleReviewRefund = async (
    refundId: string,
    decision: 'APPROVE' | 'REJECT' | 'DISBURSE'
  ) => {
    try {
      const res = await fetch(
        `/api/finance/refund-requests/${encodeURIComponent(refundId)}/review`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ decision }),
        }
      );
      const payload = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
      };
      if (!res.ok || !payload.success) {
        throw new Error(payload.error || 'Refund review failed.');
      }
      toast({
        type: 'success',
        title: 'Refund Updated',
        message: `Refund ${refundId} updated (${decision}).`,
      });
      await loadStaffFinance();
    } catch (err) {
      toast({
        type: 'error',
        title: 'Refund Review',
        message: err instanceof Error ? err.message : 'Unable to review refund request.',
      });
    }
  };

  const handleRecordManualPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setManualBusy(true);
    try {
      const endpoint =
        manualPostMode === 'QUEUE' && manualMethod !== 'MPESA'
          ? '/api/finance/payments/submit-manual'
          : '/api/finance/payments/manual';
      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentRegNo: manualRegNo.trim(),
          amount: Number(manualAmount),
          method: manualMethod,
          referenceNumber: manualRef.trim(),
          bankName: manualMethod === 'BANK' ? manualBankName.trim() || undefined : undefined,
          chequeNumber:
            manualMethod === 'CHEQUE' ? manualChequeNumber.trim() || manualRef.trim() : undefined,
          sponsorName:
            manualMethod === 'HELB' ||
            manualMethod === 'SCHOLARSHIP' ||
            manualMethod === 'SPONSOR'
              ? manualSponsorName.trim() || undefined
              : undefined,
          phoneNumber:
            manualMethod === 'AIRTEL_MONEY' ? manualPhone.trim() || undefined : undefined,
          description: manualNotes.trim() || undefined,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
        data?: { payment?: FinancePaymentRecord };
      };
      if (!res.ok || !payload.success) {
        throw new Error(payload.error || 'Unable to post fee settlement.');
      }
      const postedReg = manualRegNo.trim();
      const postedAmt = Number(manualAmount);
      setManualRegNo('');
      setManualAmount('');
      setManualRef('');
      setManualBankName('');
      setManualChequeNumber('');
      setManualSponsorName('');
      setManualPhone('');
      setManualNotes('');
      toast({
        type: 'success',
        title:
          endpoint === '/api/finance/payments/submit-manual'
            ? 'Payment Queued for Verification'
            : 'Payment Posted & Receipt Issued',
        message:
          endpoint === '/api/finance/payments/submit-manual'
            ? `Queued KES ${postedAmt.toLocaleString()} (${manualMethod}) for ${postedReg}.`
            : `Credited KES ${postedAmt.toLocaleString()} (${manualMethod}) to ${postedReg}.`,
      });
      if (endpoint === '/api/finance/payments/manual' && payload.data?.payment) {
        setSelectedReceipt(mapPaymentToTransaction(payload.data.payment));
      }
      await loadStaffFinance();
    } catch (err) {
      toast({
        type: 'error',
        title: 'Manual Posting Error',
        message: err instanceof Error ? err.message : 'Could not post manual payment.',
      });
    } finally {
      setManualBusy(false);
    }
  };

  const handleImportStatement = async (e: React.FormEvent) => {
    e.preventDefault();
    setStmtBusy(true);
    try {
      const entries = stmtLines
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [externalRef = '', amountStr = '0', payerName = ''] = line
            .split(',')
            .map((p) => p.trim());
          return {
            externalRef,
            amount: Number(amountStr) || 0,
            payerName,
          };
        });
      const res = await fetch('/api/finance/reconciliation/import', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label: stmtLabel.trim(),
          channel: stmtChannel,
          entries,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
      };
      if (!res.ok || !payload.success) {
        throw new Error(payload.error || 'Statement reconciliation import failed.');
      }
      setStmtLines('');
      toast({
        type: 'success',
        title: 'Statement Reconciled',
        message: `Imported ${entries.length} line(s) for ${stmtChannel} matching.`,
      });
      await loadStaffFinance();
    } catch (err) {
      toast({
        type: 'error',
        title: 'Reconciliation Import Error',
        message: err instanceof Error ? err.message : 'Unable to import statement.',
      });
    } finally {
      setStmtBusy(false);
    }
  };

  const handleResolveMismatch = async (batchId: string, entryId: string) => {
    try {
      const res = await fetch(
        `/api/finance/reconciliation/${encodeURIComponent(batchId)}/entries/${encodeURIComponent(entryId)}/resolve`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            resolutionNote: 'Verified and cleared against collection ledger.',
          }),
        }
      );
      const payload = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
      };
      if (!res.ok || !payload.success) {
        throw new Error(payload.error || 'Could not resolve reconciliation item.');
      }
      toast({
        type: 'success',
        title: 'Mismatch Resolved',
        message: `Entry ${entryId} marked RESOLVED.`,
      });
      await loadStaffFinance();
    } catch (err) {
      toast({
        type: 'error',
        title: 'Resolution Error',
        message: err instanceof Error ? err.message : 'Unable to resolve mismatch.',
      });
    }
  };

  const handleCreateAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdjBusy(true);
    try {
      const res = await fetch('/api/finance/adjustments', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentRegNo: adjRegNo.trim(),
          type: adjType,
          amount: Number(adjAmount),
          reason: adjReason.trim(),
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
      };
      if (!res.ok || !payload.success) {
        throw new Error(payload.error || 'Could not create fee adjustment.');
      }
      setAdjRegNo('');
      setAdjAmount('');
      setAdjReason('');
      toast({
        type: 'success',
        title: 'Adjustment Submitted',
        message: `${adjType} request queued for Finance Manager approval.`,
      });
      await loadStaffFinance();
    } catch (err) {
      toast({
        type: 'error',
        title: 'Adjustment Error',
        message: err instanceof Error ? err.message : 'Unable to submit adjustment.',
      });
    } finally {
      setAdjBusy(false);
    }
  };

  const handleDecideAdjustment = async (
    adjustmentId: string,
    decision: 'APPROVE' | 'REJECT'
  ) => {
    try {
      const res = await fetch(
        `/api/finance/adjustments/${encodeURIComponent(adjustmentId)}/decide`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ decision }),
        }
      );
      const payload = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
      };
      if (!res.ok || !payload.success) {
        throw new Error(payload.error || 'Could not decide fee adjustment.');
      }
      toast({
        type: 'success',
        title: `Adjustment ${decision === 'APPROVE' ? 'Approved' : 'Rejected'}`,
        message: `Fee adjustment ${adjustmentId} updated.`,
      });
      await loadStaffFinance();
    } catch (err) {
      toast({
        type: 'error',
        title: 'Adjustment Decision Error',
        message: err instanceof Error ? err.message : 'Unable to decide adjustment.',
      });
    }
  };

  const totalCollections = staffData?.metrics.totalCollections ?? 0;

  const pendingVerificationPayments = (staffData?.payments ?? []).filter(
    (p) => p.method !== 'MPESA' && p.status === 'PENDING'
  );

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="bg-[#092c60] text-white p-6 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-amber-400 text-xs font-bold uppercase tracking-wider mb-1">
            <CreditCard size={16} aria-hidden="true" />
            <span>MODULE 20 · FINANCE &amp; ACCOUNTS MANAGEMENT PORTAL</span>
          </div>
          <h1 className="text-2xl font-bold">HI-TECH College Finance &amp; Cash Office</h1>
          <p className="text-blue-100 text-xs mt-1">
            Fee billing structures, student financial ledgers, M-Pesa Daraja STK reconciliation &amp; official receipts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loadingServer}
            onClick={() => void loadStaffFinance()}
            className="px-3 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded-xl border border-white/20 inline-flex items-center gap-1.5"
          >
            <RefreshCw size={14} aria-hidden="true" />
            <span>{loadingServer ? 'Syncing…' : serverConnected ? 'Server Synced' : 'Refresh'}</span>
          </button>
          <button
            type="button"
            disabled={exportingSummaryPdf}
            onClick={() => void handleExportFinancialSummaryPdf()}
            className="px-3.5 py-2 bg-white hover:bg-blue-50 disabled:opacity-60 text-[#092c60] text-xs font-bold rounded-xl inline-flex items-center gap-1.5 transition"
          >
            {exportingSummaryPdf ? (
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <FileText size={14} aria-hidden="true" />
            )}
            <span>{exportingSummaryPdf ? 'Exporting PDF…' : 'Export Summary PDF'}</span>
          </button>
          <button
            type="button"
            onClick={() => handleExportItemizedLedgersPdf()}
            className="px-3.5 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold rounded-xl inline-flex items-center gap-1.5 transition"
          >
            <Download size={14} aria-hidden="true" />
            <span>Export Itemized Ledger PDF</span>
          </button>
          {onSwitchPortal && (
            <>
              <button
                type="button"
                onClick={() => onSwitchPortal('student')}
                className="px-3 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded-xl border border-white/20"
              >
                Student Portal
              </button>
              <button
                type="button"
                onClick={() => onSwitchPortal('registrar')}
                className="px-3 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded-xl border border-white/20"
              >
                Registrar Portal
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setActiveTab('stk_push')}
            className="px-4 py-2 bg-[#ffc400] hover:bg-[#ffda54] text-[#092c60] text-xs font-bold rounded-xl flex items-center gap-2"
          >
            <Smartphone size={16} aria-hidden="true" /> M-Pesa Daraja STK Desk
          </button>
        </div>
      </div>

      {/* METRIC CARDS */}
      <div className="portal-card-stagger grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="portal-card bg-white p-5 rounded-2xl border border-slate-200 hover:border-slate-300 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase">Total Collections</span>
            <strong className="text-xl font-bold font-mono tabular-nums text-slate-900 block mt-1">
              KES {totalCollections.toLocaleString()}.00
            </strong>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
            <TrendingUp size={20} aria-hidden="true" />
          </div>
        </div>

        <div className="portal-card bg-white p-5 rounded-2xl border border-slate-200 hover:border-slate-300 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase">M-Pesa Paybill</span>
            <strong className="text-xl font-mono font-bold text-blue-900 block mt-1">890123</strong>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-800 flex items-center justify-center font-bold">
            <Smartphone size={20} aria-hidden="true" />
          </div>
        </div>

        <div className="portal-card bg-white p-5 rounded-2xl border border-slate-200 hover:border-slate-300 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase">Issued Receipts</span>
            <strong className="text-xl font-mono tabular-nums font-bold text-slate-900 block mt-1">
              {staffData?.metrics.confirmedReceipts ?? 0} RCT
            </strong>
          </div>
          <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-800 flex items-center justify-center font-bold">
            <Receipt size={20} aria-hidden="true" />
          </div>
        </div>

        <div className="portal-card bg-white p-5 rounded-2xl border border-slate-200 hover:border-slate-300 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase">Pending Approvals</span>
            <strong className="text-sm font-bold text-emerald-700 block mt-1 font-mono tabular-nums">
              {(staffData?.metrics.pendingBankVerifications ?? 0) +
                (staffData?.metrics.pendingPlans ?? 0) +
                (staffData?.metrics.pendingRefunds ?? 0)}{' '}
              Queue Items
            </strong>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <CheckCircle2 size={20} aria-hidden="true" />
          </div>
        </div>
      </div>

      {/* TABS */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200">
        {(
          [
            ['overview', 'Financial Overview & Budget', BarChart3],
            ['transactions', `Official Receipts (${transactions.length})`, Receipt],
            ['reconciliation', `Reconciliation (${pendingVerificationPayments.length})`, ShieldCheck],
            ['approvals', 'Plans & Refunds Approvals', CheckCircle2],
            ['feestructure', 'Fee Structures', CreditCard],
            ['stk_push', 'M-Pesa STK Desk', Smartphone],
            ['finance_docs', 'Financial Documents', FileText],
            ['audit', 'Finance Audit Trail', ScrollText],
            ['workspace', 'Manager Workspace', LayoutDashboard],
            ['structure_approvals', 'Structures & Bursaries', ShieldCheck],
            ['sponsors_clearance', 'Sponsors & Clearance', Users],
            ['cashbook_refunds', 'Cashbook & Refunds', BookOpen],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveTab(key)}
            className={`pb-3 px-3.5 text-xs font-bold transition border-b-2 flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === key
                ? 'border-blue-600 text-blue-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Icon size={15} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <div className="portal-card-stagger grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="portal-panel bg-white p-6 rounded-2xl border border-slate-200 hover:border-slate-300 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Monthly Fee Collection Trends &amp; Outstanding Balances (KES)
                </h3>
                <p className="text-xs text-slate-500">
                  Live monthly comparison of confirmed fee collections against cumulative unpaid balances.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleExportItemizedLedgersPdf()}
                className="px-3 py-1.5 bg-[#092c60] hover:bg-[#1769AA] text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 transition"
              >
                <Download size={13} aria-hidden="true" />
                <span>Download Ledger PDF</span>
              </button>
            </div>
            <FinanceCollectionsTrendChart series={monthlyTrends} />
          </div>

          <div className="portal-panel bg-white p-6 rounded-2xl border border-slate-200 hover:border-slate-300 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Collections by Payment Channel</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200">
                <span className="text-[10px] uppercase font-bold text-emerald-800">
                  M-Pesa Daraja
                </span>
                <strong className="text-lg font-bold font-mono tabular-nums text-emerald-950 block mt-1">
                  {channelBreakdown.mpesaPct}%
                </strong>
                <span className="text-[11px] text-emerald-700 font-mono tabular-nums">
                  KES {channelBreakdown.mpesaTotal.toLocaleString()} · Paybill 890123
                </span>
              </div>
              <div className="p-4 bg-blue-50 rounded-xl border border-blue-200">
                <span className="text-[10px] uppercase font-bold text-blue-800">
                  Bank Transfer (EFT / RTGS)
                </span>
                <strong className="text-lg font-bold font-mono tabular-nums text-blue-950 block mt-1">
                  {channelBreakdown.bankPct}%
                </strong>
                <span className="text-[11px] text-blue-700 font-mono tabular-nums">
                  KES {channelBreakdown.bankTotal.toLocaleString()} · Collection Accts
                </span>
              </div>
              <div className="p-4 bg-rose-50 rounded-xl border border-rose-200">
                <span className="text-[10px] uppercase font-bold text-rose-800">
                  Airtel Money &amp; Cards
                </span>
                <strong className="text-lg font-bold font-mono tabular-nums text-rose-950 block mt-1">
                  {channelBreakdown.mobileCardPct}%
                </strong>
                <span className="text-[11px] text-rose-700 font-mono tabular-nums">
                  KES {channelBreakdown.mobileCardTotal.toLocaleString()} · Digital Gateways
                </span>
              </div>
              <div className="p-4 bg-amber-50 rounded-xl border border-amber-200">
                <span className="text-[10px] uppercase font-bold text-amber-800">
                  Cash, Cheque, HELB &amp; Sponsors
                </span>
                <strong className="text-lg font-bold font-mono tabular-nums text-amber-950 block mt-1">
                  {channelBreakdown.institutionalCashPct}%
                </strong>
                <span className="text-[11px] text-amber-700 font-mono tabular-nums">
                  KES {channelBreakdown.institutionalCashTotal.toLocaleString()} · Counter &amp; Aid
                </span>
              </div>
            </div>
          </div>

          {ageingReport && (
            <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Debtors Ageing Analysis (Student Receivables)
                  </h3>
                  <p className="text-xs text-slate-500">
                    {ageingReport.summary.debtorCount} active account(s) · Total Outstanding: KES{' '}
                    {ageingReport.summary.totalOutstanding.toLocaleString()}
                  </p>
                </div>
                <div className="grid grid-cols-4 gap-2 text-[11px] font-mono">
                  <div className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg">
                    <span className="block text-slate-500">0–30d</span>
                    <strong className="text-slate-900">
                      KES {ageingReport.summary.bucket0To30.toLocaleString()}
                    </strong>
                  </div>
                  <div className="px-2.5 py-1.5 bg-amber-50 border border-amber-200 rounded-lg">
                    <span className="block text-amber-800">31–60d</span>
                    <strong className="text-amber-950">
                      KES {ageingReport.summary.bucket31To60.toLocaleString()}
                    </strong>
                  </div>
                  <div className="px-2.5 py-1.5 bg-orange-50 border border-orange-200 rounded-lg">
                    <span className="block text-orange-800">61–90d</span>
                    <strong className="text-orange-950">
                      KES {ageingReport.summary.bucket61To90.toLocaleString()}
                    </strong>
                  </div>
                  <div className="px-2.5 py-1.5 bg-red-50 border border-red-200 rounded-lg">
                    <span className="block text-red-800">90d+</span>
                    <strong className="text-red-950">
                      KES {ageingReport.summary.bucket90Plus.toLocaleString()}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-slate-700 uppercase font-semibold">
                    <tr>
                      <th className="p-3">Reg No</th>
                      <th className="p-3">Student</th>
                      <th className="p-3">Programme</th>
                      <th className="p-3">Outstanding (KES)</th>
                      <th className="p-3">Ageing Bucket</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {ageingReport.rows.map((r) => (
                      <tr key={r.studentId} className="hover:bg-slate-50">
                        <td className="p-3 font-mono font-bold text-[#092c60]">{r.studentRegNo}</td>
                        <td className="p-3 font-semibold text-slate-900">{r.studentName}</td>
                        <td className="p-3 text-slate-600">{r.programme}</td>
                        <td className="p-3 font-mono font-bold text-slate-900">
                          KES {r.outstandingBalance.toLocaleString()}
                        </td>
                        <td className="p-3 font-mono font-semibold text-slate-700">
                          {r.ageingBucket} ({r.daysOverdue}d)
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          {/* ITEMIZED STUDENT FEE LEDGERS & PDF STATEMENTS */}
          <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Itemized Student Fee Ledgers &amp; PDF Statements
                </h3>
                <p className="text-xs text-slate-500">
                  Real-time debit charges, confirmed payment credits, and running balances for audit export.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search
                    size={14}
                    aria-hidden="true"
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="search"
                    value={ledgerSearch}
                    onChange={(e) => setLedgerSearch(e.target.value)}
                    placeholder="Filter by reg no or name…"
                    aria-label="Filter itemized fee ledgers"
                    className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleExportItemizedLedgersPdf()}
                  className="px-3.5 py-2 bg-[#092c60] hover:bg-[#1769AA] text-white text-xs font-bold rounded-xl inline-flex items-center gap-1.5 transition"
                >
                  <Download size={14} aria-hidden="true" />
                  <span>
                    Export {ledgerSearch.trim() ? 'Filtered' : 'All'} Ledgers PDF ({filteredLedgers.length})
                  </span>
                </button>
              </div>
            </div>

            {filteredLedgers.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-xs text-slate-600 text-center">
                {studentLedgers.length === 0
                  ? 'No student fee accounts or itemized ledger charges recorded in the database yet.'
                  : 'No student fee ledgers match your search filter.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-slate-700 uppercase font-semibold">
                    <tr>
                      <th className="p-3">Reg No</th>
                      <th className="p-3">Student &amp; Programme</th>
                      <th className="p-3 text-right">Billed (KES)</th>
                      <th className="p-3 text-right">Paid (KES)</th>
                      <th className="p-3 text-right">Balance (KES)</th>
                      <th className="p-3 text-right">Entries</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredLedgers.map((ledger) => {
                      const isExpanded = expandedLedgerRegNo === ledger.studentRegNo;
                      return (
                        <React.Fragment key={ledger.studentId}>
                          <tr className="hover:bg-slate-50">
                            <td className="p-3 font-mono font-bold text-[#092c60]">
                              {ledger.studentRegNo}
                            </td>
                            <td className="p-3">
                              <span className="font-semibold text-slate-900 block">
                                {ledger.studentName}
                              </span>
                              <span className="text-[11px] text-slate-500">
                                {ledger.programme} · {ledger.termLabel}
                              </span>
                            </td>
                            <td className="p-3 text-right font-mono tabular-nums text-slate-800">
                              KES {ledger.totalBilled.toLocaleString()}
                            </td>
                            <td className="p-3 text-right font-mono tabular-nums font-semibold text-emerald-700">
                              KES {ledger.totalPaid.toLocaleString()}
                            </td>
                            <td className="p-3 text-right font-mono tabular-nums font-bold text-amber-800">
                              KES {ledger.outstandingBalance.toLocaleString()}
                            </td>
                            <td className="p-3 text-right font-mono text-slate-600">
                              {ledger.entries.length}
                            </td>
                            <td className="p-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedLedgerRegNo(isExpanded ? null : ledger.studentRegNo)
                                  }
                                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-lg"
                                >
                                  {isExpanded ? 'Hide Items' : 'View Items'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleExportItemizedLedgersPdf(
                                      [ledger],
                                      `HI-TECH COLLEGE · ITEMIZED FEE LEDGER (${ledger.studentRegNo})`
                                    )
                                  }
                                  className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-[#092c60] font-semibold rounded-lg inline-flex items-center gap-1"
                                >
                                  <Download size={12} aria-hidden="true" />
                                  <span>PDF</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                          {isExpanded && (
                            <tr className="bg-slate-50/70">
                              <td colSpan={7} className="p-3">
                                <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
                                  <table className="w-full text-[11px] text-left">
                                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                                      <tr>
                                        <th className="p-2.5">Date</th>
                                        <th className="p-2.5">Ref / Receipt</th>
                                        <th className="p-2.5">Itemized Description</th>
                                        <th className="p-2.5 text-right">Debit</th>
                                        <th className="p-2.5 text-right">Credit</th>
                                        <th className="p-2.5 text-right">Running Bal</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                      {ledger.entries.map((entry) => (
                                        <tr key={entry.id}>
                                          <td className="p-2.5 font-mono text-slate-500">
                                            {String(entry.date).slice(0, 10)}
                                          </td>
                                          <td className="p-2.5 font-mono font-semibold text-[#092c60]">
                                            {entry.reference}
                                          </td>
                                          <td className="p-2.5 text-slate-800">
                                            {entry.description}
                                            <span className="ml-1.5 text-[10px] font-mono text-slate-500">
                                              [{entry.channelLabel || entry.category}]
                                            </span>
                                          </td>
                                          <td className="p-2.5 text-right font-mono tabular-nums text-slate-800">
                                            {entry.debit > 0
                                              ? `KES ${entry.debit.toLocaleString()}`
                                              : '—'}
                                          </td>
                                          <td className="p-2.5 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                                            {entry.credit > 0
                                              ? `KES ${entry.credit.toLocaleString()}`
                                              : '—'}
                                          </td>
                                          <td className="p-2.5 text-right font-mono tabular-nums font-bold text-slate-900">
                                            KES {entry.runningBalance.toLocaleString()}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TRANSACTIONS REGISTER TAB */}
      {activeTab === 'transactions' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
            <h3 className="text-sm font-bold text-slate-900">
              Official Fee Payment Receipts Register
            </h3>
            <span className="text-xs text-slate-500 font-mono">Format: RCT-2026-xxxx</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-100 text-slate-700 text-xs uppercase font-semibold">
                <tr>
                  <th className="p-4">Receipt No</th>
                  <th className="p-4">Student Reg No</th>
                  <th className="p-4">Student Name</th>
                  <th className="p-4">Channel &amp; Ref</th>
                  <th className="p-4">Date &amp; Time</th>
                  <th className="p-4">Amount (KES)</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {transactions.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-6 text-center text-slate-500">
                      No payment receipts loaded from finance ledger.
                    </td>
                  </tr>
                ) : (
                  transactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50 transition">
                      <td className="p-4 font-mono font-bold text-blue-900">{tx.receiptNumber}</td>
                      <td className="p-4 font-mono font-bold text-slate-800">{tx.studentRegNo}</td>
                      <td className="p-4 font-bold text-slate-900">{tx.studentName}</td>
                      <td className="p-4">
                        <span className="font-semibold text-slate-800 block">{tx.paymentMethod}</span>
                        <span className="font-mono text-slate-500 text-[10px]">
                          {tx.referenceNumber}
                        </span>
                      </td>
                      <td className="p-4 text-slate-500">
                        {new Date(tx.timestamp).toLocaleString()}
                      </td>
                      <td className="p-4 font-mono tabular-nums font-bold text-slate-900">
                        KES {tx.amount.toLocaleString()}.00
                      </td>
                      <td className="p-4 font-bold text-emerald-800">{tx.status}</td>
                      <td className="p-4 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedReceipt(tx)}
                          className="px-2.5 py-1 text-xs font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg inline-flex items-center gap-1 transition"
                        >
                          <Eye size={13} aria-hidden="true" /> View Receipt
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MULTI-CHANNEL VERIFICATION & RECONCILIATION TAB */}
      {activeTab === 'reconciliation' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Pending Channel Verifications (Bank, Airtel, Cheque, HELB &amp; Sponsors)
              </h3>
              <span className="text-xs font-mono text-slate-500">
                {pendingVerificationPayments.length} pending verification(s)
              </span>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {pendingVerificationPayments.length === 0 ? (
                <p className="p-6 text-slate-500 text-center">
                  All submitted bank slips, Airtel codes, cheques, and sponsor disbursements are reconciled.
                </p>
              ) : (
                pendingVerificationPayments.map((p) => (
                  <div key={p.id} className="p-4 space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 font-mono font-bold text-[10px]">
                            {p.method}
                          </span>
                          <strong className="font-mono text-[#092c60]">
                            {p.referenceNumber} · KES {p.amount.toLocaleString()}
                          </strong>
                        </div>
                        <p className="text-slate-700 mt-1">
                          {p.studentName} ({p.studentRegNo}) · {p.channelLabel}
                        </p>
                        {(p.bankName || p.chequeNumber || p.sponsorName || p.phoneNumber) && (
                          <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                            {[
                              p.bankName ? `Bank: ${p.bankName}` : '',
                              p.chequeNumber ? `Cheque: ${p.chequeNumber}` : '',
                              p.sponsorName ? `Funder: ${p.sponsorName}` : '',
                              p.phoneNumber ? `Phone: ${p.phoneNumber}` : '',
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        placeholder="Verification evidence (statement batch, slip #, cheque clearing date)…"
                        value={verifyNotesById[p.id] ?? ''}
                        onChange={(e) =>
                          setVerifyNotesById((prev) => ({ ...prev, [p.id]: e.target.value }))
                        }
                        aria-label={`Verification evidence for ${p.referenceNumber}`}
                        className="flex-1 px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => void handleVerifyChannelPayment(p, 'CONFIRM')}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg shrink-0"
                      >
                        Verify &amp; Issue Receipt
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleVerifyChannelPayment(p, 'REJECT')}
                        className="px-3 py-1.5 border border-red-300 text-red-700 hover:bg-red-50 font-semibold rounded-lg shrink-0"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <form
            onSubmit={handleRecordManualPayment}
            className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs"
          >
            <h3 className="text-sm font-bold text-slate-900">
              Multi-Channel Cashier &amp; Bursary Posting Desk
            </h3>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Student Reg No</label>
              <input
                type="text"
                required
                placeholder="HCA/STU/2026/..."
                value={manualRegNo}
                onChange={(e) => setManualRegNo(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono uppercase"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Payment Channel</label>
                <select
                  value={manualMethod}
                  onChange={(e) => setManualMethod(e.target.value as FeePaymentMethod)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                >
                  <option value="BANK">Bank Transfer (EFT / RTGS)</option>
                  <option value="CASH">Cash Payment (Office Desk)</option>
                  <option value="CHEQUE">Cheque Deposit</option>
                  <option value="AIRTEL_MONEY">Airtel Money</option>
                  <option value="CARD">Debit / Credit Card</option>
                  <option value="HELB">HELB Disbursement</option>
                  <option value="SCHOLARSHIP">Scholarship / Bursary</option>
                  <option value="SPONSOR">Sponsor / Guardian</option>
                  <option value="MPESA">M-Pesa Paybill</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Amount (KES)</label>
                <input
                  type="number"
                  min={50}
                  required
                  placeholder="Amount"
                  value={manualAmount}
                  onChange={(e) => setManualAmount(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono font-bold"
                />
              </div>
            </div>

            {manualMethod === 'BANK' && (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Bank Name</label>
                <input
                  type="text"
                  required={manualPostMode === 'QUEUE'}
                  value={manualBankName}
                  onChange={(e) => setManualBankName(e.target.value)}
                  placeholder="e.g. KCB Bank Kenya / Equity Bank"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            )}

            {manualMethod === 'CHEQUE' && (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Cheque Number</label>
                <input
                  type="text"
                  required={manualPostMode === 'QUEUE'}
                  value={manualChequeNumber}
                  onChange={(e) => setManualChequeNumber(e.target.value)}
                  placeholder="e.g. CHQ-004821"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono uppercase"
                />
              </div>
            )}

            {(manualMethod === 'HELB' ||
              manualMethod === 'SCHOLARSHIP' ||
              manualMethod === 'SPONSOR') && (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Funding / Sponsor Organisation
                </label>
                <input
                  type="text"
                  required={manualPostMode === 'QUEUE'}
                  value={manualSponsorName}
                  onChange={(e) => setManualSponsorName(e.target.value)}
                  placeholder="e.g. HELB Kenya / CDF Bursary / Sponsor Name"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            )}

            {manualMethod === 'AIRTEL_MONEY' && (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Airtel Mobile Number
                </label>
                <input
                  type="text"
                  required={manualPostMode === 'QUEUE'}
                  value={manualPhone}
                  onChange={(e) => setManualPhone(e.target.value)}
                  placeholder="0733XXXXXX or 254733XXXXXX"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
            )}

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Reference Number</label>
              <input
                type="text"
                required
                value={manualRef}
                onChange={(e) => setManualRef(e.target.value)}
                placeholder="Receipt, EFT, Airtel, Cheque, or HELB ref"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono uppercase"
              />
            </div>

            {manualMethod !== 'MPESA' && (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Posting Workflow</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setManualPostMode('MANUAL')}
                    className={`py-2 px-2.5 rounded-lg border font-semibold text-left ${
                      manualPostMode === 'MANUAL'
                        ? 'bg-[#092c60] text-white border-[#092c60]'
                        : 'bg-slate-50 text-slate-700 border-slate-300'
                    }`}
                  >
                    Instant Receipt
                  </button>
                  <button
                    type="button"
                    onClick={() => setManualPostMode('QUEUE')}
                    className={`py-2 px-2.5 rounded-lg border font-semibold text-left ${
                      manualPostMode === 'QUEUE'
                        ? 'bg-amber-500 text-slate-950 border-amber-500'
                        : 'bg-slate-50 text-slate-700 border-slate-300'
                    }`}
                  >
                    Queue Verification
                  </button>
                </div>
              </div>
            )}

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Notes</label>
              <input
                type="text"
                value={manualNotes}
                onChange={(e) => setManualNotes(e.target.value)}
                placeholder="Cashier counter remark or schedule batch reference"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <button
              type="submit"
              disabled={manualBusy || !serverConnected}
              className="w-full py-2.5 bg-[#092c60] hover:bg-[#1769AA] disabled:opacity-50 text-white font-bold rounded-lg"
            >
              {manualBusy
                ? 'Recording Ledger Entry…'
                : manualPostMode === 'QUEUE' && manualMethod !== 'MPESA'
                ? 'Submit to Verification Queue'
                : 'Post & Issue Official Receipt'}
            </button>
          </form>

          {/* BANK / MPESA STATEMENT RECONCILIATION IMPORT & EXCEPTION RESOLUTION */}
          <div className="lg:col-span-12 grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
            <form
              onSubmit={handleImportStatement}
              className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
            >
              <h3 className="text-sm font-bold text-slate-900">
                Import Bank / M-Pesa Collection Statement
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Batch Label</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. KCB Daily Statement"
                    value={stmtLabel}
                    onChange={(e) => setStmtLabel(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Channel</label>
                  <select
                    value={stmtChannel}
                    onChange={(e) => setStmtChannel(e.target.value as 'BANK' | 'MPESA')}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  >
                    <option value="BANK">Bank Statement</option>
                    <option value="MPESA">M-Pesa Paybill</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Entries (Ref, Amount, Payer — one per line)
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="REF-001, 15000, Student Name"
                  value={stmtLines}
                  onChange={(e) => setStmtLines(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <button
                type="submit"
                disabled={stmtBusy || !serverConnected}
                className="w-full py-2.5 bg-[#092c60] hover:bg-[#1769AA] disabled:opacity-50 text-white font-bold rounded-lg"
              >
                {stmtBusy ? 'Reconciling…' : 'Run Automated Statement Matching'}
              </button>
            </form>

            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  Reconciliation Batches &amp; Mismatches
                </h3>
                <span className="font-mono text-slate-500">
                  {(staffData?.reconciliationBatches ?? []).length} batch(es)
                </span>
              </div>
              <div className="divide-y divide-slate-100">
                {(staffData?.reconciliationBatches ?? []).length === 0 ? (
                  <p className="p-5 text-slate-500 text-center">
                    No bank or M-Pesa collection statements imported yet.
                  </p>
                ) : (
                  (staffData?.reconciliationBatches ?? []).map((batch) => (
                    <div key={batch.id} className="p-4 space-y-2">
                      <div className="flex justify-between font-bold text-slate-900">
                        <span>
                          {batch.label} ({batch.channel})
                        </span>
                        <span className="font-mono text-slate-600">
                          Matched: {batch.matchedCount} · Exceptions: {batch.mismatchCount}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {batch.entries.map((entry) => (
                          <div
                            key={entry.id}
                            className="flex flex-wrap items-center justify-between gap-2 p-2 bg-slate-50 rounded-lg border border-slate-200"
                          >
                            <div>
                              <span className="font-mono font-bold text-[#092c60]">
                                {entry.externalRef}
                              </span>{' '}
                              · KES {entry.amount.toLocaleString()} · {entry.payerName}
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-semibold text-slate-700">
                                {entry.status}
                              </span>
                              {(entry.status === 'UNMATCHED' ||
                                entry.status === 'AMOUNT_MISMATCH') && (
                                <button
                                  type="button"
                                  onClick={() => void handleResolveMismatch(batch.id, entry.id)}
                                  className="px-2.5 py-1 bg-[#092c60] text-white font-semibold rounded-lg"
                                >
                                  Resolve
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PAYMENT PLANS, WAIVERS & REFUNDS APPROVALS */}
      {activeTab === 'approvals' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">Student Payment Plan Queue</h3>
            </div>
            <div className="divide-y divide-slate-100">
              {(staffData?.paymentPlans ?? []).map((plan) => (
                <div key={plan.id} className="p-4 space-y-2">
                  <div className="flex justify-between font-bold">
                    <span className="font-mono text-[#092c60]">
                      {plan.id} · {plan.studentName}
                    </span>
                    <span>{plan.status}</span>
                  </div>
                  <p className="text-slate-600">
                    Covered Balance: KES {plan.totalCoveredAmount.toLocaleString()} ·{' '}
                    {plan.instalments.length} instalments
                  </p>
                  {plan.status === 'PENDING_APPROVAL' && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void handleReviewPlan(plan.id, 'APPROVE')}
                        className="px-3 py-1.5 bg-emerald-600 text-white font-semibold rounded-lg"
                      >
                        Approve Plan
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleReviewPlan(plan.id, 'REJECT')}
                        className="px-3 py-1.5 border border-red-300 text-red-700 font-semibold rounded-lg"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">Refund Requests Queue</h3>
            </div>
            <div className="divide-y divide-slate-100">
              {(staffData?.refundRequests ?? []).map((req) => (
                <div key={req.id} className="p-4 space-y-2">
                  <div className="flex justify-between font-bold">
                    <span className="font-mono text-[#092c60]">
                      {req.id} · {req.studentName} (KES {req.amount.toLocaleString()})
                    </span>
                    <span>{req.status}</span>
                  </div>
                  <p className="text-slate-600">{req.reason}</p>
                  <div className="flex gap-2">
                    {req.status === 'PENDING' && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleReviewRefund(req.id, 'APPROVE')}
                          className="px-3 py-1.5 bg-[#092c60] text-white font-semibold rounded-lg"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleReviewRefund(req.id, 'REJECT')}
                          className="px-3 py-1.5 border border-red-300 text-red-700 font-semibold rounded-lg"
                        >
                          Reject
                        </button>
                      </>
                    )}
                    {req.status === 'APPROVED' && (
                      <button
                        type="button"
                        onClick={() => void handleReviewRefund(req.id, 'DISBURSE')}
                        className="px-3 py-1.5 bg-emerald-600 text-white font-semibold rounded-lg"
                      >
                        Mark Disbursed
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* FEE WAIVERS, BURSARIES & CREDIT NOTES */}
          <form
            onSubmit={handleCreateAdjustment}
            className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
          >
            <h3 className="text-sm font-bold text-slate-900">
              Request Fee Waiver, Bursary or Credit Note
            </h3>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Student Reg No</label>
                <input
                  type="text"
                  required
                  placeholder="HCA/STU/2026/..."
                  value={adjRegNo}
                  onChange={(e) => setAdjRegNo(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono uppercase"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Type</label>
                <select
                  value={adjType}
                  onChange={(e) =>
                    setAdjType(
                      e.target.value as 'WAIVER' | 'BURSARY' | 'CREDIT_NOTE' | 'SCHOLARSHIP'
                    )
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                >
                  <option value="BURSARY">Bursary Allocation</option>
                  <option value="WAIVER">Fee Waiver</option>
                  <option value="CREDIT_NOTE">Credit Note</option>
                  <option value="SCHOLARSHIP">Scholarship</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Amount (KES)</label>
                <input
                  type="number"
                  min={50}
                  required
                  placeholder="Amount"
                  value={adjAmount}
                  onChange={(e) => setAdjAmount(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono font-bold"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Justification</label>
              <input
                type="text"
                required
                value={adjReason}
                onChange={(e) => setAdjReason(e.target.value)}
                placeholder="County bursary award letter or credit note memo"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <button
              type="submit"
              disabled={adjBusy || !serverConnected}
              className="w-full py-2.5 bg-[#092c60] hover:bg-[#1769AA] disabled:opacity-50 text-white font-bold rounded-lg"
            >
              {adjBusy ? 'Submitting…' : 'Submit Adjustment for Manager Approval'}
            </button>
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">
                Fee Waivers &amp; Credit Notes Queue (Dual Control)
              </h3>
            </div>
            <div className="divide-y divide-slate-100">
              {(staffData?.adjustments ?? []).length === 0 ? (
                <p className="p-5 text-slate-500 text-center">No pending fee adjustments.</p>
              ) : (
                (staffData?.adjustments ?? []).map((adj) => (
                  <div key={adj.id} className="p-4 space-y-2">
                    <div className="flex justify-between font-bold">
                      <span className="font-mono text-[#092c60]">
                        {adj.type} · {adj.studentRegNo} (KES {adj.amount.toLocaleString()})
                      </span>
                      <span>{adj.status}</span>
                    </div>
                    <p className="text-slate-600">
                      {adj.reason} · Requested by {adj.requestedByName}
                    </p>
                    {adj.status === 'PENDING' && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => void handleDecideAdjustment(adj.id, 'APPROVE')}
                          className="px-3 py-1.5 bg-emerald-600 text-white font-semibold rounded-lg"
                        >
                          Approve &amp; Credit Ledger
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDecideAdjustment(adj.id, 'REJECT')}
                          className="px-3 py-1.5 border border-red-300 text-red-700 font-semibold rounded-lg"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* FEE STRUCTURE TAB */}
      {activeTab === 'feestructure' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">
              Approved 2026 Programme Fee Structures
            </h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-100 text-slate-700 text-xs uppercase font-semibold">
                <tr>
                  <th className="p-4">Academic Programme</th>
                  <th className="p-4">Tuition (KES)</th>
                  <th className="p-4">Laboratory / ICT</th>
                  <th className="p-4">Examination &amp; Library</th>
                  <th className="p-4 font-bold">Total Semester Fee</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {feeStructures.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-slate-500">
                      No programme fee structures loaded from finance database yet.
                    </td>
                  </tr>
                ) : (
                  feeStructures.map((f) => (
                    <tr key={f.programme} className="hover:bg-slate-50">
                      <td className="p-4 font-bold text-slate-900">{f.programme}</td>
                      <td className="p-4 font-mono tabular-nums text-slate-700">
                        KES {f.tuition.toLocaleString()}
                      </td>
                      <td className="p-4 font-mono tabular-nums text-slate-700">
                        KES {f.lab.toLocaleString()}
                      </td>
                      <td className="p-4 font-mono tabular-nums text-slate-700">
                        KES {f.exam.toLocaleString()}
                      </td>
                      <td className="p-4 font-mono tabular-nums font-bold text-blue-900">
                        KES {f.total.toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* M-PESA STK DESK TAB */}
      {activeTab === 'stk_push' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 max-w-xl mx-auto space-y-6">
          <div className="border-b pb-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Smartphone size={20} className="text-emerald-600" aria-hidden="true" />
              Safaricom Daraja STK Push Desk
            </h3>
            <p className="text-xs text-slate-500">
              Initiates M-Pesa collection prompt to payer and posts double-entry receipt to student ledger.
            </p>
          </div>

          <form onSubmit={handleOpenStkPrompt} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Student Registration Number
              </label>
              <input
                type="text"
                placeholder="HCA/STU/2026/..."
                value={stkStudentReg}
                onChange={(e) => setStkStudentReg(e.target.value)}
                className="w-full text-xs font-mono font-bold p-2.5 border border-slate-300 rounded-lg uppercase"
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Student Full Name
              </label>
              <input
                type="text"
                placeholder="Student Full Name"
                value={stkStudentName}
                onChange={(e) => setStkStudentName(e.target.value)}
                className="w-full text-xs p-2.5 border border-slate-300 rounded-lg"
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Payer Mobile Number (254...)
              </label>
              <input
                type="text"
                placeholder="2547..."
                value={stkPhone}
                onChange={(e) => setStkPhone(e.target.value)}
                className="w-full text-xs font-mono p-2.5 border border-slate-300 rounded-lg"
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Amount to Pay (KES)
              </label>
              <input
                type="number"
                min={50}
                placeholder="Amount"
                value={stkAmount}
                onChange={(e) => setStkAmount(e.target.value)}
                className="w-full text-xs font-mono font-bold p-2.5 border border-slate-300 rounded-lg"
                required
              />
            </div>

            <button
              type="submit"
              disabled={stkState === 'PENDING' || !serverConnected}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl transition flex items-center justify-center gap-2"
            >
              <Smartphone size={16} aria-hidden="true" />
              {stkState === 'PENDING'
                ? 'Processing Daraja Callback...'
                : 'Dispatch STK Push & Generate Official Receipt'}
            </button>
          </form>

          {stkState === 'CONFIRMED' && (
            <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-xl text-xs space-y-2 text-emerald-900">
              <div className="flex items-center gap-2 font-bold text-emerald-800">
                <CheckCircle2 size={16} aria-hidden="true" /> M-Pesa STK Push Completed!
              </div>
              <p>
                Amount KES {Number(stkAmount).toLocaleString()} credited to student {stkStudentReg}.
              </p>
              <p className="font-mono text-[11px] text-emerald-700">
                Receipt generated and ledger reconciled.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const latest = transactions[0];
                    if (latest) setSelectedReceipt(latest);
                  }}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition"
                >
                  <Printer size={13} aria-hidden="true" /> View &amp; Print Official Receipt
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* AUDIT TRAIL TAB */}
      {activeTab === 'audit' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">
              Immutable Finance Audit Trail
            </h3>
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {(staffData?.auditLogs ?? []).length === 0 ? (
              <p className="p-6 text-center text-slate-500">
                Sign in with Finance Officer credentials to inspect live server audit logs.
              </p>
            ) : (
              (staffData?.auditLogs ?? []).map((log) => (
                <div
                  key={log.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <strong className="font-mono text-[#092c60]">{log.action}</strong>
                    <p className="text-slate-700 mt-0.5">{log.detail}</p>
                    <span className="text-slate-500">
                      Actor: {log.actorName} ({log.actorRole})
                      {log.studentRegNo ? ` · ${log.studentRegNo}` : ''}
                    </span>
                  </div>
                  <span className="font-mono text-slate-500 shrink-0">
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* FINANCIAL DOCUMENTS DMS TAB */}
      {activeTab === 'finance_docs' && (
        <ModuleDocumentRepository
          moduleKey="FINANCE"
          defaultRecipient="Finance & Cash Office"
          title="Financial Documents, Bank Slips & Bursary Evidence (Central DMS)"
          description="Audited Finance repository for bank deposit slips, M-Pesa confirmation evidence, fee statements, bursary letters, and refund support files."
        />
      )}

      {/* CONSOLIDATED FINANCE MANAGEMENT TABS */}
      {activeTab === 'workspace' && <FinanceWorkspaceSummary />}
      {activeTab === 'structure_approvals' && <FeeStructureApprovalPanel />}
      {activeTab === 'sponsors_clearance' && <SponsorAndClearancePanel />}
      {activeTab === 'cashbook_refunds' && <RefundsAndReversalsPanel />}

      {/* SAFARICOM M-PESA STK PHONE PROMPT MODAL */}
      <MpesaStkPromptModal
        isOpen={isStkPromptOpen}
        phone={stkPhone}
        amount={Number(stkAmount) || 0}
        accountReference={stkStudentReg}
        onConfirm={(code) => void handleConfirmMpesaPayment(code)}
        onCancel={() => setIsStkPromptOpen(false)}
      />

      {/* OFFICIAL FEE RECEIPT MODAL */}
      <FeeReceiptModal transaction={selectedReceipt} onClose={() => setSelectedReceipt(null)} />
    </div>
  );
}
