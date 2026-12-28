import React, { useEffect, useState } from 'react';
import {
  Award,
  Banknote,
  Building2,
  CheckCircle2,
  CreditCard,
  FileCheck,
  Landmark,
  Receipt,
  ShieldCheck,
  Smartphone,
  XCircle,
} from 'lucide-react';
import { useToast } from '../../../../shared/components/toast/useToast';
import {
  formatKes,
  generateIdempotencyKey,
  normalizeKenyanPhoneClient,
  studentFeesApi,
} from '../feesApi';
import type { FinancePaymentRecord, StudentFeesOverviewDto } from '../fees.types';
import type { StudentFeesPageProps } from './StudentFeesDashboard';
import ModuleDocumentRepository from '../../../documents/ModuleDocumentRepository';

type StudentPaymentChannelTab =
  | 'MPESA'
  | 'AIRTEL_MONEY'
  | 'CARD'
  | 'BANK'
  | 'CHEQUE_CASH'
  | 'SPONSOR_HELB';

export default function FeePaymentPage({
  onNavigate,
  onNotify,
  onRefresh,
}: StudentFeesPageProps) {
  const { toast } = useToast();
  const [overview, setOverview] = useState<StudentFeesOverviewDto>(() =>
    studentFeesApi.getSyncOverview()
  );
  const [channel, setChannel] = useState<StudentPaymentChannelTab>('MPESA');
  const [capabilities, setCapabilities] = useState({
    airtelDirectPushConfigured: false,
    cardGatewayConfigured: false,
  });

  // M-Pesa STK state
  const [phone, setPhone] = useState('');
  const [amount, setAmount] = useState('5000');
  const [idempotencyKey, setIdempotencyKey] = useState(() => {
    try {
      const existing = window.sessionStorage.getItem('hitech_active_stk_idemp_key');
      if (existing && existing.length >= 8) return existing;
      const fresh = generateIdempotencyKey();
      window.sessionStorage.setItem('hitech_active_stk_idemp_key', fresh);
      return fresh;
    } catch {
      return generateIdempotencyKey();
    }
  });
  const [stkLoading, setStkLoading] = useState(false);
  const [stkError, setStkError] = useState<string | null>(null);
  const [activeStkPayment, setActiveStkPayment] = useState<FinancePaymentRecord | null>(null);
  const [stkFeedback, setStkFeedback] = useState<string | null>(null);
  const [lastReceiptNo, setLastReceiptNo] = useState<string | null>(null);

  // Airtel Money state
  const [airtelPhone, setAirtelPhone] = useState('');
  const [airtelAmount, setAirtelAmount] = useState('5000');
  const [airtelRef, setAirtelRef] = useState('');
  const [airtelBusy, setAirtelBusy] = useState(false);

  // Card Checkout state
  const [cardAmount, setCardAmount] = useState('5000');
  const [cardEmail, setCardEmail] = useState('');
  const [cardBusy, setCardBusy] = useState(false);
  const [cardCheckoutUrl, setCardCheckoutUrl] = useState<string | null>(null);

  // Bank deposit state
  const [bankName, setBankName] = useState('KCB Bank Kenya');
  const [bankRef, setBankRef] = useState('');
  const [bankAmount, setBankAmount] = useState('5000');
  const [depositedAt, setDepositedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [bankNotes, setBankNotes] = useState('');
  const [bankSubmitting, setBankSubmitting] = useState(false);

  // Cheque deposit state
  const [chequeNumber, setChequeNumber] = useState('');
  const [chequeBank, setChequeBank] = useState('');
  const [chequeAmount, setChequeAmount] = useState('5000');
  const [chequeNotes, setChequeNotes] = useState('');
  const [chequeBusy, setChequeBusy] = useState(false);

  // HELB / Scholarship / Sponsor state
  const [sponsorMethod, setSponsorMethod] = useState<'HELB' | 'SCHOLARSHIP' | 'SPONSOR'>('HELB');
  const [sponsorName, setSponsorName] = useState('HELB Kenya');
  const [sponsorRef, setSponsorRef] = useState('');
  const [sponsorAmount, setSponsorAmount] = useState('10000');
  const [sponsorNotes, setSponsorNotes] = useState('');
  const [sponsorBusy, setSponsorBusy] = useState(false);

  const loadOverview = async () => {
    try {
      const [next, caps] = await Promise.all([
        studentFeesApi.getOverview(),
        studentFeesApi.getChannelCapabilities().catch(() => null),
      ]);
      setOverview(next);
      if (caps) {
        setCapabilities({
          airtelDirectPushConfigured: caps.airtelDirectPushConfigured,
          cardGatewayConfigured: caps.cardGatewayConfigured,
        });
      }
      if (next.outstandingBalance > 0) {
        const suggested = String(
          Math.min(next.nextInstalment || next.outstandingBalance, next.outstandingBalance)
        );
        setAmount((prev) => (Number(prev) > next.outstandingBalance ? suggested : prev));
      }
    } catch {
      // keep existing state
    }
  };

  useEffect(() => {
    void loadOverview();
  }, []);

  const notifyUser = (type: 'ok' | 'err', msg: string) => {
    onNotify?.(type, msg);
    toast({
      type: type === 'ok' ? 'success' : 'error',
      title: type === 'ok' ? 'Fees & Payments' : 'Payment Notice',
      message: msg,
    });
  };

  const handleStkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStkError(null);
    setStkFeedback(null);
    setLastReceiptNo(null);

    try {
      normalizeKenyanPhoneClient(phone);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid Kenyan mobile number.';
      setStkError(msg);
      return;
    }

    const numericAmount = Math.round(Number(amount));
    if (!Number.isFinite(numericAmount) || numericAmount < 100) {
      setStkError('Minimum M-Pesa fee payment is KES 100.');
      return;
    }

    setStkLoading(true);
    try {
      const res = await studentFeesApi.initiateMpesaStkPush(
        { phoneNumber: phone, amount: numericAmount },
        idempotencyKey
      );
      setActiveStkPayment(res.payment);
      setStkFeedback(res.customerMessage);
      notifyUser('ok', 'M-Pesa STK Push sent to your phone.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to start M-Pesa STK Push.';
      setStkError(msg);
      notifyUser('err', msg);
    } finally {
      setStkLoading(false);
    }
  };

  const handleSandboxOutcome = async (outcome: 'SUCCESS' | 'CANCELLED' | 'FAILED') => {
    if (!activeStkPayment) return;
    setStkLoading(true);
    setStkError(null);
    try {
      const res = await studentFeesApi.completeSandboxStkPayment(activeStkPayment.id, outcome);
      if (res.status === 'CONFIRMED') {
        setLastReceiptNo(res.receipt?.receiptNumber ?? res.payment?.receiptNumber ?? 'RCT-2026');
        setStkFeedback(
          `Payment confirmed! Official receipt ${res.receipt?.receiptNumber ?? ''} issued.`
        );
        setActiveStkPayment(null);
        const nextKey = generateIdempotencyKey();
        try { window.sessionStorage.setItem('hitech_active_stk_idemp_key', nextKey); } catch { /* ignore */ }
        setIdempotencyKey(nextKey);
        await loadOverview();
        onRefresh?.();
        notifyUser(
          'ok',
          `M-Pesa payment confirmed. Receipt ${res.receipt?.receiptNumber ?? ''} issued.`
        );
      } else {
        setStkFeedback(`Transaction ended with status: ${res.status}.`);
        setActiveStkPayment(null);
        const nextKey = generateIdempotencyKey();
        try { window.sessionStorage.setItem('hitech_active_stk_idemp_key', nextKey); } catch { /* ignore */ }
        setIdempotencyKey(nextKey);
        notifyUser('err', `M-Pesa prompt ${res.status.toLowerCase()}.`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to settle sandbox STK Push.';
      setStkError(msg);
      notifyUser('err', msg);
    } finally {
      setStkLoading(false);
    }
  };

  const handleAirtelSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAirtelBusy(true);
    try {
      if (airtelRef.trim()) {
        const res = await studentFeesApi.submitChannelReference({
          method: 'AIRTEL_MONEY',
          phoneNumber: airtelPhone,
          amount: Number(airtelAmount),
          referenceNumber: airtelRef.trim(),
          description: `Airtel Money payment (${airtelPhone.trim()})`,
        });
        setAirtelRef('');
        await loadOverview();
        onRefresh?.();
        notifyUser(
          'ok',
          `Airtel Money transaction ${res.payment.referenceNumber} submitted for Finance Officer verification.`
        );
      } else {
        const res = await studentFeesApi.initiateProviderCheckout({
          method: 'AIRTEL_MONEY',
          phoneNumber: airtelPhone,
          amount: Number(airtelAmount),
        });
        await loadOverview();
        onRefresh?.();
        notifyUser('ok', res.providerResult.customerMessage);
      }
    } catch (err) {
      notifyUser(
        'err',
        err instanceof Error ? err.message : 'Could not process Airtel Money request.'
      );
    } finally {
      setAirtelBusy(false);
    }
  };

  const handleCardCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setCardBusy(true);
    setCardCheckoutUrl(null);
    try {
      const res = await studentFeesApi.initiateProviderCheckout({
        method: 'CARD',
        amount: Number(cardAmount),
        email: cardEmail.trim() || undefined,
      });
      setCardCheckoutUrl(res.providerResult.checkoutUrl ?? null);
      await loadOverview();
      onRefresh?.();
      notifyUser('ok', res.providerResult.customerMessage);
    } catch (err) {
      notifyUser(
        'err',
        err instanceof Error ? err.message : 'Unable to initialize secure card checkout.'
      );
    } finally {
      setCardBusy(false);
    }
  };

  const handleBankSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBankSubmitting(true);
    try {
      const res = await studentFeesApi.submitBankReference({
        bankName,
        referenceNumber: bankRef,
        amount: Number(bankAmount),
        depositedAt,
        notes: bankNotes,
      });
      setBankRef('');
      setBankNotes('');
      await loadOverview();
      onRefresh?.();
      notifyUser(
        'ok',
        `Bank deposit ${res.payment.referenceNumber} submitted for Finance Officer verification.`
      );
    } catch (err) {
      notifyUser(
        'err',
        err instanceof Error ? err.message : 'Could not submit bank deposit reference.'
      );
    } finally {
      setBankSubmitting(false);
    }
  };

  const handleChequeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setChequeBusy(true);
    try {
      const cleanRef = chequeNumber.trim().toUpperCase();
      const res = await studentFeesApi.submitChannelReference({
        method: 'CHEQUE',
        chequeNumber: cleanRef,
        referenceNumber: cleanRef,
        bankName: chequeBank.trim() || undefined,
        amount: Number(chequeAmount),
        description: chequeNotes.trim()
          ? `Cheque #${cleanRef} (${chequeBank.trim() || 'Bankers Cheque'}): ${chequeNotes.trim()}`
          : `Bankers / institutional cheque #${cleanRef}`,
      });
      setChequeNumber('');
      setChequeBank('');
      setChequeNotes('');
      await loadOverview();
      onRefresh?.();
      notifyUser(
        'ok',
        `Cheque ${res.payment.referenceNumber} logged for Finance clearing & verification.`
      );
    } catch (err) {
      notifyUser(
        'err',
        err instanceof Error ? err.message : 'Could not log cheque reference.'
      );
    } finally {
      setChequeBusy(false);
    }
  };

  const handleSponsorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSponsorBusy(true);
    try {
      const res = await studentFeesApi.submitChannelReference({
        method: sponsorMethod,
        sponsorName: sponsorName.trim(),
        referenceNumber: sponsorRef.trim().toUpperCase(),
        amount: Number(sponsorAmount),
        description: sponsorNotes.trim()
          ? `${sponsorMethod} (${sponsorName.trim()}): ${sponsorNotes.trim()}`
          : `${sponsorMethod} disbursement (${sponsorName.trim()})`,
      });
      setSponsorRef('');
      setSponsorNotes('');
      await loadOverview();
      onRefresh?.();
      notifyUser(
        'ok',
        `${sponsorMethod} reference ${res.payment.referenceNumber} submitted for Finance approval.`
      );
    } catch (err) {
      notifyUser(
        'err',
        err instanceof Error ? err.message : 'Could not submit sponsorship reference.'
      );
    } finally {
      setSponsorBusy(false);
    }
  };

  const channelTabs: {
    id: StudentPaymentChannelTab;
    label: string;
    icon: React.ComponentType<{ size?: number; className?: string }>;
  }[] = [
    { id: 'MPESA', label: 'M-Pesa STK Push', icon: Smartphone },
    { id: 'AIRTEL_MONEY', label: 'Airtel Money', icon: Smartphone },
    { id: 'CARD', label: 'Debit / Credit Card', icon: CreditCard },
    { id: 'BANK', label: 'Bank Transfer (EFT/RTGS)', icon: Landmark },
    { id: 'CHEQUE_CASH', label: 'Cheque & Cash Office', icon: Banknote },
    { id: 'SPONSOR_HELB', label: 'HELB / Scholarship / Sponsor', icon: Award },
  ];

  return (
    <main className="space-y-6">
      <header className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#1769AA] dark:text-blue-400 block">
            Multi-Channel Fee Settlement · Nairobi Campus Finance
          </span>
          <h1 className="text-2xl font-bold text-[#092c60] dark:text-white tracking-tight">
            Pay Fees
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
            Pay using M-Pesa STK Push, Airtel Money, Visa/Mastercard, Bank Transfer, Cheque, Cash Office, or HELB/Scholarship funding.
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-right">
          <span className="text-slate-500 dark:text-slate-400 block">Outstanding Balance</span>
          <strong className="text-lg font-bold font-mono tabular-nums text-[#092c60] dark:text-blue-300">
            {formatKes(overview.outstandingBalance)}
          </strong>
        </div>
      </header>

      {/* Channel Tabs */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Payment Methods">
        {channelTabs.map((tab) => {
          const Icon = tab.icon;
          const active = channel === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setChannel(tab.id)}
              className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 border transition-colors ${
                active
                  ? 'bg-[#092c60] text-white border-[#092c60]'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Icon size={15} aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7">
          {channel === 'MPESA' && (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5 text-xs">
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <Smartphone size={16} className="text-emerald-600" aria-hidden="true" />
                    <span>Safaricom M-Pesa Express (STK Push)</span>
                  </h2>
                  <p className="text-slate-600 dark:text-slate-300 mt-1">
                    Lipa na M-Pesa Express · Account{' '}
                    <strong className="font-mono">{overview.account.studentRegNo}</strong>
                  </p>
                </div>
                <span className="font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  Recommended · Instant Receipt
                </span>
              </div>

              <form onSubmit={handleStkSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="mpesa-phone-input"
                    className="block font-semibold text-slate-700 dark:text-slate-200 mb-1"
                  >
                    Safaricom Phone Number
                  </label>
                  <input
                    id="mpesa-phone-input"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="07XX XXX XXX or 2547XX XXX XXX"
                    className="w-full px-3.5 py-2.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg font-mono text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="mpesa-amount-input"
                      className="font-semibold text-slate-700 dark:text-slate-200"
                    >
                      Amount to Pay (KES)
                    </label>
                    {overview.outstandingBalance > 0 && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setAmount(String(overview.nextInstalment || overview.outstandingBalance))
                          }
                          className="text-[11px] font-semibold text-[#1769AA] hover:underline"
                        >
                          Next Instalment ({formatKes(overview.nextInstalment)})
                        </button>
                        <button
                          type="button"
                          onClick={() => setAmount(String(overview.outstandingBalance))}
                          className="text-[11px] font-semibold text-emerald-700 hover:underline"
                        >
                          Full Balance
                        </button>
                      </div>
                    )}
                  </div>
                  <input
                    id="mpesa-amount-input"
                    type="number"
                    min={100}
                    max={Math.max(100, overview.outstandingBalance)}
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg font-mono font-bold text-slate-900 dark:text-slate-100"
                  />
                </div>

                {stkError && (
                  <div
                    role="alert"
                    className="p-3 rounded-lg border border-red-200 bg-red-50 text-red-800 flex items-start gap-2"
                  >
                    <XCircle size={15} className="shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{stkError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={stkLoading || overview.outstandingBalance <= 0}
                  className="w-full min-h-[42px] py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold rounded-lg transition-colors"
                >
                  {stkLoading ? 'Sending STK Push…' : 'Send M-Pesa Payment Prompt'}
                </button>
              </form>

              {stkFeedback && (
                <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 space-y-3">
                  <p className="font-semibold text-emerald-900 dark:text-emerald-200">
                    {stkFeedback}
                  </p>
                  {activeStkPayment && (
                    <div className="space-y-2 pt-1">
                      <p className="text-[11px] text-slate-600 dark:text-slate-300">
                        Checkout ID:{' '}
                        <span className="font-mono font-semibold">
                          {activeStkPayment.referenceNumber}
                        </span>
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={stkLoading}
                          onClick={() => void handleSandboxOutcome('SUCCESS')}
                          className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg"
                        >
                          Simulate M-Pesa PIN Confirmation
                        </button>
                        <button
                          type="button"
                          disabled={stkLoading}
                          onClick={() => void handleSandboxOutcome('CANCELLED')}
                          className="px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold rounded-lg"
                        >
                          Cancel on Handset
                        </button>
                      </div>
                    </div>
                  )}
                  {lastReceiptNo && (
                    <button
                      type="button"
                      onClick={() => onNavigate?.('fees-receipts')}
                      className="px-3.5 py-2 bg-[#092c60] text-white font-semibold rounded-lg inline-flex items-center gap-1.5"
                    >
                      <Receipt size={14} aria-hidden="true" />
                      <span>Open Official Receipt ({lastReceiptNo})</span>
                    </button>
                  )}
                </div>
              )}
            </section>
          )}

          {channel === 'AIRTEL_MONEY' && (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 text-xs">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-4 flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <Smartphone size={16} className="text-red-600" aria-hidden="true" />
                    <span>Airtel Money Payment &amp; Reference Verification</span>
                  </h2>
                  <p className="text-slate-600 dark:text-slate-300 mt-1">
                    {capabilities.airtelDirectPushConfigured
                      ? 'Send an Airtel Money collection request directly to your line or submit an existing Airtel Money transaction ID.'
                      : 'Pay via Airtel Money Paybill (Quote Reg No) and submit your Airtel transaction code for Finance Officer confirmation.'}
                  </p>
                </div>
              </div>

              <form onSubmit={handleAirtelSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="airtel-phone-input"
                      className="block font-semibold text-slate-700 dark:text-slate-200 mb-1"
                    >
                      Airtel Phone Number
                    </label>
                    <input
                      id="airtel-phone-input"
                      type="tel"
                      required
                      value={airtelPhone}
                      onChange={(e) => setAirtelPhone(e.target.value)}
                      placeholder="0733 XXX XXX or 254733XXXXXX"
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="airtel-amount-input"
                      className="block font-semibold text-slate-700 dark:text-slate-200 mb-1"
                    >
                      Amount (KES)
                    </label>
                    <input
                      id="airtel-amount-input"
                      type="number"
                      min={100}
                      required
                      value={airtelAmount}
                      onChange={(e) => setAirtelAmount(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg font-mono font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="airtel-ref-input"
                    className="block font-semibold text-slate-700 dark:text-slate-200 mb-1"
                  >
                    Airtel Transaction Reference{' '}
                    {capabilities.airtelDirectPushConfigured ? '(Optional if requesting prompt)' : '(Required)'}
                  </label>
                  <input
                    id="airtel-ref-input"
                    type="text"
                    required={!capabilities.airtelDirectPushConfigured}
                    value={airtelRef}
                    onChange={(e) => setAirtelRef(e.target.value)}
                    placeholder="e.g. MP261209.1142.C90122"
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg font-mono uppercase"
                  />
                </div>

                <button
                  type="submit"
                  disabled={airtelBusy}
                  className="w-full min-h-[42px] py-2.5 bg-[#092c60] hover:bg-[#1769AA] disabled:opacity-50 text-white font-semibold rounded-lg"
                >
                  {airtelBusy
                    ? 'Submitting Airtel Money Request…'
                    : airtelRef.trim() || !capabilities.airtelDirectPushConfigured
                    ? 'Submit Airtel Money Reference for Verification'
                    : 'Initiate Airtel Money Payment Request'}
                </button>
              </form>
            </section>
          )}

          {channel === 'CARD' && (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 text-xs">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <CreditCard size={16} className="text-[#1769AA]" aria-hidden="true" />
                  <span>Debit &amp; Credit Cards (Visa / Mastercard Hosted Checkout)</span>
                </h2>
                <p className="text-slate-600 dark:text-slate-300 mt-1">
                  Uses PCI-compliant hosted checkout sessions. Card numbers and CVV codes are never entered or stored in the college portal.
                </p>
              </div>

              {!capabilities.cardGatewayConfigured && (
                <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200">
                  Live Card Gateway credentials are not configured on this server yet. Submitting below validates against the live gateway adapter, or you may use M-Pesa STK Push / Bank Transfer.
                </div>
              )}

              <form onSubmit={handleCardCheckout} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="card-amount-input"
                      className="block font-semibold text-slate-700 dark:text-slate-200 mb-1"
                    >
                      Amount to Pay (KES)
                    </label>
                    <input
                      id="card-amount-input"
                      type="number"
                      min={100}
                      required
                      value={cardAmount}
                      onChange={(e) => setCardAmount(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="card-email-input"
                      className="block font-semibold text-slate-700 dark:text-slate-200 mb-1"
                    >
                      Receipt Email Address
                    </label>
                    <input
                      id="card-email-input"
                      type="email"
                      value={cardEmail}
                      onChange={(e) => setCardEmail(e.target.value)}
                      placeholder="payer@domain.com"
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={cardBusy}
                  className="w-full min-h-[42px] py-2.5 bg-[#092c60] hover:bg-[#1769AA] disabled:opacity-50 text-white font-semibold rounded-lg"
                >
                  {cardBusy ? 'Creating Hosted Card Session…' : 'Create Secure Card Checkout Session'}
                </button>
              </form>

              {cardCheckoutUrl && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-2">
                  <p className="font-semibold">Hosted card checkout session is ready:</p>
                  <a
                    href={cardCheckoutUrl}
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 text-white rounded-lg font-semibold"
                  >
                    Proceed to Secure Card Payment Page
                  </a>
                </div>
              )}
            </section>
          )}

          {channel === 'BANK' && (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 text-xs">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Building2 size={16} className="text-[#1769AA]" aria-hidden="true" />
                  <span>Submit Bank Deposit / EFT / RTGS Slip</span>
                </h2>
                <p className="text-slate-600 dark:text-slate-300 mt-1">
                  Submitted references remain PENDING until verified against bank collection statements by the Finance Officer.
                </p>
              </div>

              <form onSubmit={handleBankSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="bank-name-select"
                      className="block font-semibold text-slate-700 dark:text-slate-200 mb-1"
                    >
                      Collection Bank
                    </label>
                    <select
                      id="bank-name-select"
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg"
                    >
                      <option value="KCB Bank Kenya">KCB Bank Kenya (1104829103)</option>
                      <option value="Equity Bank Kenya">Equity Bank Kenya (01802994128)</option>
                      <option value="Co-operative Bank">Co-operative Bank (01129482710)</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="bank-date-input"
                      className="block font-semibold text-slate-700 dark:text-slate-200 mb-1"
                    >
                      Deposit Date
                    </label>
                    <input
                      id="bank-date-input"
                      type="date"
                      required
                      value={depositedAt}
                      onChange={(e) => setDepositedAt(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="bank-ref-input"
                      className="block font-semibold text-slate-700 dark:text-slate-200 mb-1"
                    >
                      Bank Reference / Slip No
                    </label>
                    <input
                      id="bank-ref-input"
                      type="text"
                      required
                      value={bankRef}
                      onChange={(e) => setBankRef(e.target.value)}
                      placeholder="e.g. KCB9948210"
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg font-mono uppercase"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="bank-amt-input"
                      className="block font-semibold text-slate-700 dark:text-slate-200 mb-1"
                    >
                      Amount Deposited (KES)
                    </label>
                    <input
                      id="bank-amt-input"
                      type="number"
                      min={100}
                      required
                      value={bankAmount}
                      onChange={(e) => setBankAmount(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg font-mono font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="bank-notes-input"
                    className="block font-semibold text-slate-700 dark:text-slate-200 mb-1"
                  >
                    Branch / EFT / RTGS Notes (Optional)
                  </label>
                  <input
                    id="bank-notes-input"
                    type="text"
                    value={bankNotes}
                    onChange={(e) => setBankNotes(e.target.value)}
                    placeholder="e.g. Moi Avenue Branch EFT transfer"
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg"
                  />
                </div>

                <button
                  type="submit"
                  disabled={bankSubmitting}
                  className="w-full min-h-[42px] py-2.5 bg-[#092c60] hover:bg-[#1769AA] disabled:opacity-50 text-white font-semibold rounded-lg"
                >
                  {bankSubmitting ? 'Submitting Bank Reference…' : 'Submit Bank Reference for Verification'}
                </button>
              </form>
            </section>
          )}

          {channel === 'CHEQUE_CASH' && (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5 text-xs">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-1.5">
                <strong className="text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <Banknote size={15} className="text-emerald-600" aria-hidden="true" />
                  <span>Cash Payment at Campus Finance Office</span>
                </strong>
                <p className="text-slate-600 dark:text-slate-300">
                  Cash payments are received exclusively at the Nairobi Main Campus Cash Office Window 1–3. An official cashier receipt (<span className="font-mono">RCT-2026-xxxx</span>) is posted immediately to your statement.
                </p>
              </div>

              <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 mb-3">
                  <FileCheck size={16} className="text-[#1769AA]" aria-hidden="true" />
                  <span>Log Bankers or Institutional Cheque Reference</span>
                </h2>
                <form onSubmit={handleChequeSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="cheque-number-input"
                        className="block font-semibold text-slate-700 dark:text-slate-200 mb-1"
                      >
                        Cheque Number
                      </label>
                      <input
                        id="cheque-number-input"
                        type="text"
                        required
                        value={chequeNumber}
                        onChange={(e) => setChequeNumber(e.target.value)}
                        placeholder="e.g. CHQ-402918"
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg font-mono uppercase"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="cheque-amount-input"
                        className="block font-semibold text-slate-700 dark:text-slate-200 mb-1"
                      >
                        Cheque Amount (KES)
                      </label>
                      <input
                        id="cheque-amount-input"
                        type="number"
                        min={100}
                        required
                        value={chequeAmount}
                        onChange={(e) => setChequeAmount(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg font-mono font-bold"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="cheque-bank-input"
                        className="block font-semibold text-slate-700 dark:text-slate-200 mb-1"
                      >
                        Issuing Bank
                      </label>
                      <input
                        id="cheque-bank-input"
                        type="text"
                        value={chequeBank}
                        onChange={(e) => setChequeBank(e.target.value)}
                        placeholder="e.g. Standard Chartered / KCB"
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="cheque-notes-input"
                        className="block font-semibold text-slate-700 dark:text-slate-200 mb-1"
                      >
                        Drawer / Notes (Optional)
                      </label>
                      <input
                        id="cheque-notes-input"
                        type="text"
                        value={chequeNotes}
                        onChange={(e) => setChequeNotes(e.target.value)}
                        placeholder="e.g. Bankers cheque dropped at Cash Office"
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={chequeBusy}
                    className="w-full min-h-[42px] py-2.5 bg-[#092c60] hover:bg-[#1769AA] disabled:opacity-50 text-white font-semibold rounded-lg"
                  >
                    {chequeBusy ? 'Submitting Cheque…' : 'Submit Cheque for Clearing'}
                  </button>
                </form>
              </div>
            </section>
          )}

          {channel === 'SPONSOR_HELB' && (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 text-xs">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Award size={16} className="text-[#1769AA]" aria-hidden="true" />
                  <span>HELB, County Bursary, Scholarship &amp; Sponsor Remittance</span>
                </h2>
                <p className="text-slate-600 dark:text-slate-300 mt-1">
                  Submit an official HELB batch advice, CDF/County bursary cheque code, or corporate sponsor remittance reference for verification.
                </p>
              </div>

              <form onSubmit={handleSponsorSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="sponsor-type-select"
                      className="block font-semibold text-slate-700 dark:text-slate-200 mb-1"
                    >
                      Funding Channel
                    </label>
                    <select
                      id="sponsor-type-select"
                      value={sponsorMethod}
                      onChange={(e) => {
                        const val = e.target.value as 'HELB' | 'SCHOLARSHIP' | 'SPONSOR';
                        setSponsorMethod(val);
                        if (val === 'HELB') setSponsorName('HELB Kenya');
                        else if (sponsorName === 'HELB Kenya') setSponsorName('');
                      }}
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg"
                    >
                      <option value="HELB">HELB Loan / Tuition Disbursement</option>
                      <option value="SCHOLARSHIP">County Bursary / Scholarship</option>
                      <option value="SPONSOR">Corporate / NGO / Guardian Sponsor</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="sponsor-org-input"
                      className="block font-semibold text-slate-700 dark:text-slate-200 mb-1"
                    >
                      Funding Organisation Name
                    </label>
                    <input
                      id="sponsor-org-input"
                      type="text"
                      required
                      value={sponsorName}
                      onChange={(e) => setSponsorName(e.target.value)}
                      placeholder="e.g. HELB Kenya / Nairobi County"
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="sponsor-ref-input"
                      className="block font-semibold text-slate-700 dark:text-slate-200 mb-1"
                    >
                      Award / Batch / Voucher Ref
                    </label>
                    <input
                      id="sponsor-ref-input"
                      type="text"
                      required
                      value={sponsorRef}
                      onChange={(e) => setSponsorRef(e.target.value)}
                      placeholder="e.g. HELB-2026-88412"
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg font-mono uppercase"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="sponsor-amt-input"
                      className="block font-semibold text-slate-700 dark:text-slate-200 mb-1"
                    >
                      Disbursed Amount (KES)
                    </label>
                    <input
                      id="sponsor-amt-input"
                      type="number"
                      min={100}
                      required
                      value={sponsorAmount}
                      onChange={(e) => setSponsorAmount(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg font-mono font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="sponsor-notes-input"
                    className="block font-semibold text-slate-700 dark:text-slate-200 mb-1"
                  >
                    Allocation Details (Optional)
                  </label>
                  <input
                    id="sponsor-notes-input"
                    type="text"
                    value={sponsorNotes}
                    onChange={(e) => setSponsorNotes(e.target.value)}
                    placeholder="e.g. Semester 1 tuition award schedule"
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg"
                  />
                </div>

                <button
                  type="submit"
                  disabled={sponsorBusy}
                  className="w-full min-h-[42px] py-2.5 bg-[#092c60] hover:bg-[#1769AA] disabled:opacity-50 text-white font-semibold rounded-lg"
                >
                  {sponsorBusy ? 'Submitting Allocation…' : 'Submit Funding Reference for Finance Verification'}
                </button>
              </form>
            </section>
          )}
        </div>

        {/* Approved Collection Accounts Guide */}
        <aside className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 text-xs">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <ShieldCheck size={16} className="text-emerald-600" aria-hidden="true" />
            <span>Approved Fee Payment Channels</span>
          </h2>

          <div className="space-y-3">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1">
              <strong className="text-slate-900 dark:text-slate-100 block">
                M-Pesa Paybill (Automated Daraja)
              </strong>
              <p className="font-mono text-slate-700 dark:text-slate-300">
                Channel: Lipa na M-Pesa Express · Account: {overview.account.studentRegNo}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1">
              <strong className="text-slate-900 dark:text-slate-100 block">
                KCB Bank Kenya · Nairobi Main (EFT/RTGS)
              </strong>
              <p className="font-mono text-slate-700 dark:text-slate-300">
                Account: 1104829103 · HI-TECH College Fees Collection
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1">
              <strong className="text-slate-900 dark:text-slate-100 block">
                Equity Bank Kenya · Campus Branch
              </strong>
              <p className="font-mono text-slate-700 dark:text-slate-300">
                Account: 01802994128 · Quote Reg No on deposit slip
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1">
              <strong className="text-slate-900 dark:text-slate-100 block">
                Airtel Money, Card &amp; Institutional Funding
              </strong>
              <p className="font-mono text-slate-700 dark:text-slate-300">
                Airtel Paybill, Visa/Mastercard Checkout, Cheque, Cash Office, HELB &amp; Sponsors
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/40 text-slate-700 dark:text-slate-200 flex items-start gap-2">
            <CheckCircle2 size={15} className="text-[#1769AA] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              All verified transactions automatically generate tamper-evident official receipts and update your examination clearance standing.
            </span>
          </div>
        </aside>
      </div>

      <ModuleDocumentRepository
        moduleKey="FINANCE"
        allowedCategories={['FEE_STATEMENT', 'SCHOLARSHIP_BURSARY_DOC']}
        isStudentView={true}
        compact={true}
        defaultRecipient="Finance & Cash Office"
        title="Payment Slips, Receipts & Bursary Evidence (Central DMS)"
        description="Upload bank deposit slips, M-Pesa/Airtel confirmation evidence, cheque copies, or HELB/county bursary letters for Finance Officer verification."
      />
    </main>
  );
}
