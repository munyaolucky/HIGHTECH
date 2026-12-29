import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  HelpCircle,
  MessageCircle,
} from 'lucide-react';
import { COLLEGE_INFO } from '../../../data/college';
import {
  programmeCatalogueApi,
  type PublicProgrammeDetail,
  type PublicProgrammeSummary,
} from './programmeCatalogueApi';

type DetailTab =
  | 'overview'
  | 'entry'
  | 'structure'
  | 'duration'
  | 'fees'
  | 'careers'
  | 'downloads'
  | 'faqs';

const TABS: { id: DetailTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'entry', label: 'Entry Requirements' },
  { id: 'structure', label: 'Course Structure' },
  { id: 'duration', label: 'Duration & Intakes' },
  { id: 'fees', label: 'Fees' },
  { id: 'careers', label: 'Career Opportunities' },
  { id: 'downloads', label: 'Downloads' },
  { id: 'faqs', label: 'FAQs' },
];

interface ProgrammeDetailsPageProps {
  slug: string;
  onBack: () => void;
  onApply: (programme: PublicProgrammeSummary) => void;
  onOpenDepartment?: (departmentCode: string) => void;
}

export function ProgrammeDetailsPage({
  slug,
  onBack,
  onApply,
}: ProgrammeDetailsPageProps) {
  const [programme, setProgramme] = useState<PublicProgrammeDetail | null>(null);
  const [activeTab, setActiveTab] = useState<DetailTab>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const item = await programmeCatalogueApi.getPublicBySlug(slug, true);
      setProgramme(item);
      document.title = item.seoTitle || `${item.title} | HIGHTECH INTERNATIONAL COLLEGE`;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load programme details.');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="bg-[#F4F7FB] dark:bg-[#0b1424] py-12 px-4 sm:px-6">
        <div className="mx-auto max-w-6xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 space-y-4">
          <div className="h-5 w-44 rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-10 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-32 w-full rounded bg-slate-100 dark:bg-slate-800/60" />
        </div>
      </div>
    );
  }

  if (error || !programme) {
    return (
      <div className="bg-[#F4F7FB] dark:bg-[#0b1424] py-16 px-4 sm:px-6">
        <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-4">
          <h1 className="text-xl font-bold text-[#102D50] dark:text-white">Programme Unavailable</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {error || 'This programme is currently unpublished or could not be found.'}
          </p>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#102D50] px-5 text-xs font-bold text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Programmes</span>
          </button>
        </div>
      </div>
    );
  }

  const whatsappDigits = (COLLEGE_INFO.contacts.admissionsPhone || '').replace(/\D/g, '');
  const whatsappHref = whatsappDigits
    ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
        `Hello HIGHTECH Admissions, I would like to enquire about ${programme.title} (${programme.code}).`
      )}`
    : null;

  return (
    <div className="bg-[#F4F7FB] dark:bg-[#0b1424] pb-20 transition-colors">
      {/* Banner */}
      <section className="bg-[#102D50] text-white py-10 px-4 sm:px-6 border-b border-slate-800">
        <div className="mx-auto max-w-7xl space-y-4">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Academic Programmes</span>
          </button>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold uppercase tracking-wider text-[#F5EBDD]">
            <span>{programme.awardingBody}</span>
            <span aria-hidden="true">·</span>
            <span>{programme.level} ({programme.nqfLevel})</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{programme.code}</span>
          </div>

          <h1 className="max-w-4xl text-2xl sm:text-4xl font-extrabold tracking-tight">
            {programme.title}
          </h1>
          <p className="text-sm text-slate-200">{programme.departmentName}</p>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Main Column */}
        <div className="lg:col-span-8 space-y-6">
          {programme.verificationStatus === 'PENDING_REGISTRAR' && (
            <div
              role="note"
              className="rounded-xl border border-amber-300 dark:border-amber-800 bg-[#F5EBDD]/70 dark:bg-amber-950/40 px-4 py-3 text-xs text-[#102D50] dark:text-amber-200 flex items-start gap-2.5"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
              <span>
                <strong>Registrar Verification Pending:</strong>{' '}
                {programme.verificationNote ||
                  'Some official programme fields are marked "To be confirmed" until verified by the Registrar.'}
              </span>
            </div>
          )}

          {/* Tabs */}
          <nav
            aria-label="Programme details sections"
            className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2"
          >
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[38px] rounded-xl px-3.5 text-xs font-bold transition-colors ${
                    active
                      ? 'bg-[#102D50] text-white dark:bg-[#1769AA]'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Tab Panels */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-5">
            {activeTab === 'overview' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-extrabold text-[#102D50] dark:text-white mb-2">
                    Programme Overview
                  </h2>
                  <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {programme.overview}
                  </p>
                </div>
                {programme.learningOutcomes.length > 0 && (
                  <div className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-5">
                    <h3 className="text-sm font-bold text-[#102D50] dark:text-white uppercase tracking-wider">
                      Learning Outcomes
                    </h3>
                    <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
                      {programme.learningOutcomes.map((item) => (
                        <li key={item} className="flex items-start gap-2.5">
                          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'entry' && (
              <div className="space-y-4">
                <h2 className="text-lg font-extrabold text-[#102D50] dark:text-white">
                  Minimum Admission Requirements
                </h2>
                <div className="rounded-xl bg-[#F4F7FB] dark:bg-slate-800/60 p-4 text-sm font-semibold text-[#102D50] dark:text-slate-100">
                  {programme.entryRequirements}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Applicants should prepare copies of their KCSE result slip or prior qualification certificate, National ID/Birth Certificate, and a passport-size photograph for Admissions verification.
                </p>
              </div>
            )}

            {activeTab === 'structure' && (
              <div className="space-y-4">
                <h2 className="text-lg font-extrabold text-[#102D50] dark:text-white">
                  Trimesters &amp; Units
                </h2>
                {programme.modulesByTerm.length === 0 ? (
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    Official trimester units are to be confirmed by the Registrar. Please contact Admissions for the latest approved syllabus.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {programme.modulesByTerm.map((term) => (
                      <div
                        key={term.trimester}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F7FB] dark:bg-slate-800/40 p-4 space-y-2.5"
                      >
                        <h3 className="text-sm font-bold text-[#102D50] dark:text-white">
                          {term.trimester}
                        </h3>
                        <ul className="grid gap-2 sm:grid-cols-2 text-xs text-slate-700 dark:text-slate-300">
                          {term.units.map((u) => (
                            <li key={`${term.trimester}-${u.title}`} className="flex items-start gap-2">
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#1769AA]" />
                              <span>
                                {u.code ? <strong className="font-mono mr-1">{u.code}</strong> : null}
                                {u.title}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'duration' && (
              <div className="space-y-4">
                <h2 className="text-lg font-extrabold text-[#102D50] dark:text-white">
                  Duration, Study Modes &amp; Intakes
                </h2>
                <div className="grid gap-4 sm:grid-cols-2 text-xs">
                  <div className="rounded-xl bg-[#F4F7FB] dark:bg-slate-800/50 p-4 space-y-1">
                    <div className="font-bold text-slate-500 uppercase">Duration</div>
                    <div className="text-base font-extrabold text-[#102D50] dark:text-white">
                      {programme.duration}
                    </div>
                    <div className="text-slate-600 dark:text-slate-300">{programme.trimesterStructure}</div>
                  </div>
                  <div className="rounded-xl bg-[#F4F7FB] dark:bg-slate-800/50 p-4 space-y-1">
                    <div className="font-bold text-slate-500 uppercase">Study Modes</div>
                    <div className="text-sm font-bold text-[#102D50] dark:text-white">
                      {programme.studyModes.join(', ')}
                    </div>
                    <div className="text-slate-600 dark:text-slate-300">
                      Campuses: {programme.campusNames.join(', ')}
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Intake Schedule
                  </h3>
                  <div className="grid gap-2 sm:grid-cols-3 text-xs">
                    {programme.intakes.map((item) => (
                      <div
                        key={item.month}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-2"
                      >
                        <span className="font-bold text-[#102D50] dark:text-white">{item.label}</span>
                        <span
                          className={`font-semibold ${
                            item.isOpen
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {item.isOpen ? 'Open' : 'Closed'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'fees' && (
              <div className="space-y-4">
                <h2 className="text-lg font-extrabold text-[#102D50] dark:text-white">
                  Tuition &amp; Other Fees
                </h2>
                <div className="rounded-xl bg-[#F4F7FB] dark:bg-slate-800/60 p-5 space-y-1">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Published Tuition
                  </div>
                  <div className="text-2xl font-extrabold text-[#102D50] dark:text-white tabular-nums">
                    {programme.tuitionDisplay}
                  </div>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {programme.otherFeesNote}
                </p>
              </div>
            )}

            {activeTab === 'careers' && (
              <div className="space-y-4">
                <h2 className="text-lg font-extrabold text-[#102D50] dark:text-white">
                  Career Opportunities
                </h2>
                {programme.careerOpportunities.length === 0 ? (
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    Career pathways are pending Registrar confirmation.
                  </p>
                ) : (
                  <ul className="grid gap-3 sm:grid-cols-2 text-sm text-slate-700 dark:text-slate-200">
                    {programme.careerOpportunities.map((career) => (
                      <li
                        key={career}
                        className="flex items-center gap-2.5 rounded-xl bg-[#F4F7FB] dark:bg-slate-800/50 p-3 font-medium"
                      >
                        <Briefcase className="h-4 w-4 shrink-0 text-[#1769AA]" />
                        <span>{career}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {activeTab === 'downloads' && (
              <div className="space-y-4">
                <h2 className="text-lg font-extrabold text-[#102D50] dark:text-white">
                  Brochures &amp; Downloads
                </h2>
                {programme.documents.length === 0 ? (
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    No downloadable brochure is attached yet. Please contact Admissions to request the latest prospectus PDF.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {programme.documents.map((doc) => (
                      <a
                        key={doc.id}
                        href={doc.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F7FB] dark:bg-slate-800/40 p-3.5 text-xs hover:border-[#1769AA]"
                      >
                        <span className="flex items-center gap-2.5 font-bold text-[#102D50] dark:text-white">
                          <FileText className="h-4 w-4 text-[#1769AA]" />
                          {doc.title}
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold text-[#1769AA]">
                          <Download className="h-3.5 w-3.5" />
                          {doc.category}
                        </span>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'faqs' && (
              <div className="space-y-4">
                <h2 className="text-lg font-extrabold text-[#102D50] dark:text-white flex items-center gap-2">
                  <HelpCircle className="h-5 w-5 text-[#1769AA]" />
                  <span>Frequently Asked Questions</span>
                </h2>
                {programme.faqs.length === 0 ? (
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    Contact Admissions for any questions about entry requirements, transfers, or payment plans.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {programme.faqs.map((faq) => (
                      <div
                        key={faq.question}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F7FB] dark:bg-slate-800/40 p-4 space-y-1.5"
                      >
                        <h3 className="text-sm font-bold text-[#102D50] dark:text-white">
                          {faq.question}
                        </h3>
                        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                          {faq.answer}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>

        {/* Sticky Sidebar */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="sticky top-24 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Tuition
              </div>
              <div className="mt-1 text-2xl font-extrabold text-[#102D50] dark:text-white tabular-nums">
                {programme.tuitionDisplay}
              </div>
            </div>

            <dl className="space-y-2.5 border-t border-slate-100 dark:border-slate-800 pt-4 text-xs text-slate-700 dark:text-slate-300">
              <div className="flex items-start justify-between gap-2">
                <dt className="text-slate-500 inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" /> Duration
                </dt>
                <dd className="font-bold text-right text-[#102D50] dark:text-white">
                  {programme.duration}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-2">
                <dt className="text-slate-500 inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" /> Intakes
                </dt>
                <dd className="font-bold text-right text-[#102D50] dark:text-white">
                  {programme.intakes.filter((i) => i.isOpen).map((i) => i.month).join(', ') || 'Closed'}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-2">
                <dt className="text-slate-500">Awarding Body</dt>
                <dd className="font-bold text-right text-[#102D50] dark:text-white">
                  {programme.awardingBody}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-2">
                <dt className="text-slate-500">Campuses</dt>
                <dd className="font-bold text-right text-[#102D50] dark:text-white">
                  {programme.campusNames.join(', ')}
                </dd>
              </div>
            </dl>

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                disabled={!programme.admissionsOpen}
                onClick={() => {
                  programmeCatalogueApi.trackApplyClick(programme.slug);
                  onApply(programme);
                }}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#B83232] px-4 text-xs font-bold text-white hover:bg-[#9c2727] disabled:opacity-40 transition-colors"
              >
                <span>{programme.admissionsOpen ? 'Apply Now for This Programme' : 'Admissions Currently Closed'}</span>
                {programme.admissionsOpen && <ArrowRight className="h-4 w-4" />}
              </button>

              {whatsappHref && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 text-xs font-bold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>Enquire via WhatsApp</span>
                </a>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
