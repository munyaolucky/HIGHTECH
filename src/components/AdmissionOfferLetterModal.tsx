import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';
import {
  X,
  Printer,
  Download,
  FileDown,
  GraduationCap,
  ShieldCheck,
} from 'lucide-react';
import { AdmissionApplication } from '../types';

interface AdmissionOfferLetterModalProps {
  application: AdmissionApplication | null;
  onClose: () => void;
}

export default function AdmissionOfferLetterModal({
  application,
  onClose,
}: AdmissionOfferLetterModalProps) {
  const printableRef = useRef<HTMLDivElement>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  const appRef = application
    ? application.applicationReference ||
      (application as unknown as { applicationNumber?: string }).applicationNumber ||
      'HCA-ADM-2026'
    : '';
  const targetProg = application
    ? application.targetProgramme ||
      (application as unknown as { programmeName?: string }).programmeName ||
      'Approved Programme'
    : '';
  const targetCamp = application
    ? application.targetCampus ||
      (application as unknown as { campusName?: string }).campusName ||
      'Main Campus'
    : '';
  const intakeLabel = application
    ? application.intake ||
      (application as unknown as { intakeName?: string }).intakeName ||
      'Upcoming'
    : '';

  const offerRef = application
    ? application.offerLetterRef ||
      `HCA/OFR/2026/${appRef.replace(/^APP-2026-|^HCA\/APP\/2026\//, '')}`
    : '';

  useEffect(() => {
    let cancelled = false;
    if (!application) {
      setQrDataUrl(null);
      return;
    }
    const verifyUrl = `${window.location.origin}/api/admissions/public/verify-offer/${encodeURIComponent(
      offerRef
    )}`;
    QRCode.toDataURL(verifyUrl, { width: 160, margin: 1 })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [application, offerRef]);

  if (!application) return null;

  const tuitionKes = application.tuitionSummaryKes ?? 45000;
  const expiryLabel = application.offerExpiresAt
    ? new Date(application.offerExpiresAt).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : new Date(Date.now() + 21 * 86_400_000).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = () => {
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    doc.setFillColor(9, 44, 96);
    doc.rect(0, 0, 595, 86, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text('HI-TECH COLLEGE OF ACADEMIA & TECHNOLOGY', 42, 38);
    doc.setFontSize(10);
    doc.setTextColor(255, 196, 0);
    doc.text('DIRECTORATE OF ADMISSIONS & STUDENT ENROLMENT · NAIROBI, KENYA', 42, 56);
    doc.setTextColor(220, 232, 248);
    doc.setFontSize(8.5);
    doc.text('TVETA Accredited (TVETA/ACC/2024/0912) · KNEC · TVET CDACC · KASNEB', 42, 72);

    doc.setTextColor(20, 30, 50);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(`Ref: ${offerRef}`, 42, 114);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(
      `Issued: ${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}  |  Valid Until: ${expiryLabel}`,
      42,
      130
    );

    doc.setFont('helvetica', 'bold');
    doc.text(`Applicant: ${application.applicantName}`, 42, 160);
    doc.setFont('helvetica', 'normal');
    doc.text(`ID / KCSE Index: ${application.nationalIdOrIndex}`, 42, 176);
    doc.text(`Email / Phone: ${application.email} · ${application.phoneNumber || 'N/A'}`, 42, 192);

    if (qrDataUrl) {
      try {
        doc.addImage(qrDataUrl, 'PNG', 462, 102, 86, 86);
        doc.setFontSize(7.5);
        doc.text('Scan to verify offer', 468, 198);
      } catch {
        // ignore image attach fallback
      }
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(9, 44, 96);
    doc.text(`RE: PROVISIONAL OFFER OF ADMISSION — ${targetProg.toUpperCase()}`, 42, 232, {
      maxWidth: 510,
    });

    doc.setTextColor(35, 45, 60);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    const intro = `Dear ${application.applicantName}, following review of your academic credentials (Grade: ${application.meanGrade}), HI-TECH College offers you admission under ${application.category ? application.category.replaceAll('_', ' ') : 'Regular Enrolment'} to the programme detailed below.`;
    doc.text(intro, 42, 266, { maxWidth: 510 });

    doc.setFillColor(246, 248, 252);
    doc.roundedRect(42, 304, 510, 96, 6, 6, 'F');
    doc.setFont('helvetica', 'bold');
    doc.text(`Programme: ${application.targetProgramme}`, 56, 326, { maxWidth: 482 });
    doc.setFont('helvetica', 'normal');
    doc.text(`Assigned Campus: ${application.targetCampus}`, 56, 346);
    doc.text(`Intake Session: ${application.intake}`, 56, 364);
    doc.text(
      `Tuition Summary: KES ${tuitionKes.toLocaleString()} per semester · Paybill 890123 (Acc: ${application.applicationReference})`,
      56,
      382,
      { maxWidth: 482 }
    );

    let y = 428;
    if (application.conditionalTerms) {
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(180, 83, 9);
      doc.text('Conditional Admission Terms:', 42, y);
      y += 16;
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(55, 65, 81);
      doc.text(application.conditionalTerms, 42, y, { maxWidth: 510 });
      y += 32;
    }

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(20, 30, 50);
    doc.text('Reporting & Enrolment Requirements:', 42, y);
    y += 18;
    doc.setFont('helvetica', 'normal');
    const bullets = [
      '1. Original and certified copy of KCSE Certificate / Result Slip.',
      '2. Original and copy of National Identity Card or Birth Certificate.',
      '3. Two recent passport-size coloured photographs.',
      '4. Confirm acceptance before offer expiry date to convert to an HCA/STU student registration number.',
    ];
    for (const line of bullets) {
      doc.text(line, 48, y, { maxWidth: 500 });
      y += 18;
    }

    doc.setFont('helvetica', 'bold');
    doc.text('Dr. Margaret Nduta, PhD', 42, y + 36);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text('Registrar, Academic & Student Affairs · HI-TECH College', 42, y + 50);

    doc.save(`Offer_Letter_${application.applicationReference.replace(/[^A-Za-z0-9_-]/g, '_')}.pdf`);
  };

  const handleDownloadText = () => {
    const text = `
================================================================================
                HI-TECH COLLEGE OF ACADEMIA & TECHNOLOGY
             DIRECTORATE OF ADMISSIONS & STUDENT ENROLMENT
================================================================================
Offer Reference : ${offerRef}
Application Ref : ${application.applicationReference}
Offer Valid Till: ${expiryLabel}
Date            : ${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })}

TO:
${application.applicantName.toUpperCase()}
National ID / Index: ${application.nationalIdOrIndex}
Email: ${application.email}
Phone: ${application.phoneNumber}

SUBJECT: PROVISIONAL OFFER OF ADMISSION - 2026 ACADEMIC YEAR
--------------------------------------------------------------------------------
Programme Name  : ${application.targetProgramme}
Reporting Campus: ${application.targetCampus}
Intake Session  : ${application.intake}
Tuition Schedule: KES ${tuitionKes.toLocaleString()} per semester (Paybill 890123 / Acc: ${application.applicationReference})
${application.conditionalTerms ? `Conditional Term: ${application.conditionalTerms}\n` : ''}
Verification URL: ${window.location.origin}/api/admissions/public/verify-offer/${encodeURIComponent(offerRef)}

Dr. Margaret Nduta, PhD
Registrar, Academic Affairs · HI-TECH COLLEGE
================================================================================
    `.trim();

    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Admission_Offer_Letter_${application.applicantName.replace(/\s+/g, '_')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-200 my-8">
        {/* MODAL ACTION BAR */}
        <div className="bg-[#092c60] text-white px-6 py-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
          <div className="flex items-center gap-2">
            <GraduationCap className="text-amber-400" size={18} />
            <h2 className="text-sm font-bold tracking-tight">Formal Letter of Admission Offer</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handlePrint}
              type="button"
              className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Printer size={14} /> Print
            </button>
            <button
              onClick={handleDownloadPdf}
              type="button"
              className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <FileDown size={14} /> Download PDF
            </button>
            <button
              onClick={handleDownloadText}
              type="button"
              className="px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-[#092c60] rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download size={14} /> Text (.txt)
            </button>
            <button
              onClick={onClose}
              type="button"
              aria-label="Close offer letter modal"
              className="p-1.5 hover:bg-white/10 text-slate-300 hover:text-white rounded-lg"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* PRINTABLE LETTER CONTENT */}
        <div ref={printableRef} className="p-8 sm:p-10 space-y-6 text-slate-800 bg-white font-serif">
          <div className="text-center border-b-2 border-[#092c60] pb-5">
            <div className="w-12 h-12 bg-[#092c60] text-amber-400 rounded-xl mx-auto flex items-center justify-center mb-2 shadow">
              <GraduationCap size={28} />
            </div>
            <h1 className="text-xl font-black tracking-tight text-[#092c60] font-sans">
              HI-TECH COLLEGE OF ACADEMIA &amp; TECHNOLOGY
            </h1>
            <p className="text-[11px] font-sans text-slate-500 font-bold uppercase tracking-wider mt-0.5">
              Directorate of Admissions &amp; Enrolment · Nairobi, Kenya
            </p>
            <p className="text-[10px] font-sans text-slate-400">
              Approved by TVETA (TVETA/ACC/2024/0912) · Examining Centers: KNEC, TVET CDACC, KASNEB
            </p>
          </div>

          <div className="flex flex-col sm:flex-row justify-between items-start gap-4 text-xs font-sans">
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-bold block">Applicant Details</span>
              <strong className="text-slate-900 text-sm block mt-0.5">{application.applicantName}</strong>
              <span className="text-slate-600 font-mono block">ID / Index: {application.nationalIdOrIndex}</span>
              <span className="text-slate-500 block">{application.email} · {application.phoneNumber}</span>
              {application.category && (
                <span className="text-slate-600 block mt-0.5">
                  Pathway: {application.category.replaceAll('_', ' ')}
                </span>
              )}
            </div>

            <div className="flex items-start gap-3 sm:text-right">
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Admission Reference</span>
                <span className="font-mono font-bold text-blue-900 block mt-0.5">{offerRef}</span>
                <span className="text-[11px] text-slate-500 block mt-1">
                  Issued: {new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                </span>
                <span className="text-[11px] font-semibold text-amber-700 block">
                  Valid Until: {expiryLabel}
                </span>
              </div>
              {qrDataUrl && (
                <div className="border border-slate-200 rounded-lg p-1.5 bg-slate-50 text-center shrink-0">
                  <img
                    src={qrDataUrl}
                    alt={`Verification QR code for ${offerRef}`}
                    className="w-16 h-16 block"
                  />
                  <span className="text-[9px] font-semibold text-slate-500 inline-flex items-center gap-0.5 mt-0.5">
                    <ShieldCheck size={10} className="text-emerald-600" /> Verify QR
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-4 text-xs leading-relaxed text-slate-700">
            <div className="font-sans font-bold text-sm text-[#092c60] border-b pb-1">
              RE: PROVISIONAL OFFER OF ADMISSION TO {targetProg.toUpperCase()}
            </div>

            <p>
              Dear <strong className="font-sans text-slate-900">{application.applicantName}</strong>,
            </p>

            <p>
              Following review of your academic credentials (Certified Mean Grade:{' '}
              <strong className="font-sans text-blue-900">{application.meanGrade}</strong>), HI-TECH College is pleased to offer you provisional admission for the{' '}
              <strong className="font-sans">{intakeLabel}</strong> intake.
            </p>

            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 font-sans text-xs space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-slate-400 text-[10px] uppercase font-bold block">Programme of Study</span>
                  <strong className="text-slate-900">{targetProg}</strong>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] uppercase font-bold block">Assigned Campus</span>
                  <strong className="text-slate-900">{targetCamp}</strong>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200">
                <div>
                  <span className="text-slate-400 text-[10px] uppercase font-bold block">Tuition Summary</span>
                  <strong className="text-slate-900 tabular-nums">
                    KES {tuitionKes.toLocaleString()} / semester
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] uppercase font-bold block">Provisional / Student ID</span>
                  <strong className="text-blue-900 font-mono">
                    {application.generatedStudentRegNo || appRef}
                  </strong>
                </div>
              </div>
            </div>

            {application.conditionalTerms && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 font-sans text-xs text-amber-900">
                <strong className="block mb-0.5">Conditional Admission Terms:</strong>
                <span>{application.conditionalTerms}</span>
              </div>
            )}

            <h4 className="font-sans font-bold text-slate-900 pt-1">Requirements for Official Enrolment:</h4>
            <ol className="list-decimal list-inside space-y-1 text-slate-600 pl-1">
              <li>Original and certified copies of your KCSE Certificate / Result Slip.</li>
              <li>Original and copy of National Identity Card or Birth Certificate.</li>
              <li>Two recent passport-size coloured photographs on white background.</li>
              <li>
                Semester fee settlement via Paybill <strong className="font-sans font-mono text-slate-900">890123</strong>{' '}
                (Account: {appRef}).
              </li>
            </ol>
          </div>

          <div className="pt-6 border-t border-slate-200 flex items-end justify-between font-sans">
            <div>
              <div className="w-32 h-10 border-b border-slate-400 flex items-center justify-center italic text-blue-900 font-serif text-sm">
                Dr. M. Nduta
              </div>
              <strong className="text-xs font-bold text-slate-900 block mt-1">Dr. Margaret Nduta, PhD</strong>
              <span className="text-[10px] text-slate-500">Registrar, Academic &amp; Student Affairs</span>
            </div>

            <div className="text-center">
              <div className="w-20 h-20 border-2 border-emerald-600 rounded-full flex flex-col items-center justify-center p-1 text-emerald-800 bg-emerald-50">
                <span className="text-[8px] font-black uppercase">ADMISSIONS</span>
                <span className="text-[10px] font-black">APPROVED</span>
                <span className="text-[7px]">HI-TECH 2026</span>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-slate-50 border-t border-slate-200 px-6 py-3 flex justify-end print:hidden">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 font-semibold text-xs rounded-xl"
          >
            Close Letter
          </button>
        </div>
      </div>
    </div>
  );
}
