import React, { useState, useEffect, useMemo } from 'react';
import {
  COLLEGE_LOGO_ALT,
  COLLEGE_LOGO_HEIGHT,
  COLLEGE_LOGO_SRC,
  COLLEGE_LOGO_WIDTH,
} from '../config/branding';
import {
  GraduationCap,
  Globe,
  FileCheck2,
  Headphones,
  ShieldCheck,
  Hash,
  UserCheck,
  Building2,
  CreditCard,
  BookOpen,
  Users,
  BedDouble,
  Briefcase,
  Vote,
  Bell,
  BarChart3,
  LifeBuoy,
  QrCode,
  Search,
  X,
  ArrowRight,
  KeyRound,
  CheckCircle2,
} from 'lucide-react';
import { PortalRole } from '../types';

export interface PortalItemDefinition {
  id: PortalRole;
  label: string;
  badge: string;
  category: 'public' | 'academics' | 'admissions_registry' | 'finance_hr' | 'operations' | 'ai_services';
  categoryLabel: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  description: string;
  keywords: string;
  gradientClass: string;
}

export const ALL_PORTALS_REGISTRY: PortalItemDefinition[] = [
  {
    id: 'website',
    label: 'Public Website',
    badge: 'Campus Life & Info',
    category: 'public',
    categoryLabel: 'Public & General',
    icon: Globe,
    description: 'Official College Website, Course Catalogue, Admissions, News & Public Enquiries',
    keywords: 'public website homepage courses prospectus about apply contact',
    gradientClass: 'from-blue-600 to-indigo-700 text-white',
  },
  {
    id: 'catalogue',
    label: 'Master Feature Blueprint',
    badge: '47 Modules & PDF',
    category: 'public',
    categoryLabel: 'Public & General',
    icon: FileCheck2,
    description: 'Complete 47-Module Blueprint, 63 CBT Questions Registry, RBAC Security Matrix & PDF Export',
    keywords: 'catalogue blueprint specification 47 modules rbac questions pdf roadmap',
    gradientClass: 'from-amber-500 to-amber-700 text-white',
  },
  {
    id: 'student',
    label: 'Student Portal',
    badge: 'HCA/STU/...',
    category: 'academics',
    categoryLabel: 'Academic & Learning',
    icon: GraduationCap,
    description: 'Personalized Student Dashboard, Course Registration, Timetable, CBT Exams & Fee Statement',
    keywords: 'student dashboard timetable units fee balance grades profile results',
    gradientClass: 'from-blue-700 to-cyan-700 text-white',
  },
  {
    id: 'lecturer',
    label: 'Lecturer / Trainer Portal',
    badge: 'Module 18 Faculty',
    category: 'academics',
    categoryLabel: 'Academic & Learning',
    icon: UserCheck,
    description: 'Faculty Teaching Roster, Lesson Plans, Schemes of Work, Class Attendance & Question Authoring',
    keywords: 'lecturer faculty teacher trainer attendance roster lessons schemes marking',
    gradientClass: 'from-emerald-600 to-teal-800 text-white',
  },
  {
    id: 'examination',
    label: 'Examinations & CBT Engine',
    badge: 'Module 23 Engine',
    category: 'academics',
    categoryLabel: 'Academic & Learning',
    icon: FileCheck2,
    description: '63 Question Formats Registry, Timed CBT Exam Runner, Seating Permits & Senate Moderation',
    keywords: 'examination cbt test questions runner marking anonymous seating permits',
    gradientClass: 'from-purple-600 to-indigo-800 text-white',
  },
  {
    id: 'library',
    label: 'Central Library Management',
    badge: 'Module 22 Library',
    category: 'academics',
    categoryLabel: 'Academic & Learning',
    icon: BookOpen,
    description: 'Physical Dewey Inventory, Barcode Circulation Loans, Holds & Digital E-Books Repository',
    keywords: 'library books borrowing loans circulation dewey ebooks pdf catalog',
    gradientClass: 'from-teal-600 to-emerald-800 text-white',
  },
  {
    id: 'admissions',
    label: 'Admissions & Enrolment',
    badge: 'Module 24 Pipeline',
    category: 'admissions_registry',
    categoryLabel: 'Admissions & Registry',
    icon: Users,
    description: 'Applicant Review Pipeline, Walk-in Application Intake, Offer Letters & Instant Student Conversion',
    keywords: 'admissions applications applicants offer letter enrolment intake convert',
    gradientClass: 'from-blue-600 to-sky-700 text-white',
  },
  {
    id: 'registrar',
    label: 'Academic Registrar Portal',
    badge: 'Module 19 Records',
    category: 'admissions_registry',
    categoryLabel: 'Admissions & Registry',
    icon: Building2,
    description: 'Nominal Student Roll, Unit Add/Drop Approvals, Official Transcripts (TRX) & Graduation Certificates',
    keywords: 'registrar transcripts trx certificates graduation deferments approval records',
    gradientClass: 'from-slate-700 to-slate-900 text-white',
  },
  {
    id: 'generator',
    label: 'Central Reg Generator',
    badge: 'HCA/<TYPE>/<YEAR>/<SEQ>',
    category: 'admissions_registry',
    categoryLabel: 'Admissions & Registry',
    icon: Hash,
    description: 'Atomic Generator for STU, STAFF, LECT, CERT, LIB & 11 Types with Collision-Free Sequence Engine',
    keywords: 'generator registration number sequence atomic hca staff stu lect cert lib',
    gradientClass: 'from-amber-600 to-orange-700 text-white',
  },
  {
    id: 'finance',
    label: 'Finance & Cash Office',
    badge: 'Module 20 Treasury',
    category: 'finance_hr',
    categoryLabel: 'Finance & HR Operations',
    icon: CreditCard,
    description: 'Fee Billing Structures, Lipa na M-Pesa STK Simulator & Immutable Official Receipts Ledger',
    keywords: 'finance fees payments mpesa stk receipts ledger bursar reconciliation',
    gradientClass: 'from-emerald-700 to-teal-900 text-white',
  },
  {
    id: 'hr',
    label: 'HR & Staff People Operations',
    badge: 'Module 25 People',
    category: 'finance_hr',
    categoryLabel: 'Finance & HR Operations',
    icon: Briefcase,
    description: 'Staff Directory, Independent Contracts Review, Leave Approvals & Faculty Contact Workloads',
    keywords: 'hr human resources staff contracts leave attendance payroll workload',
    gradientClass: 'from-blue-800 to-indigo-950 text-white',
  },
  {
    id: 'staff-users',
    label: 'Staff User Management',
    badge: 'Admin & RBAC',
    category: 'finance_hr',
    categoryLabel: 'Finance & HR Operations',
    icon: KeyRound,
    description: 'Platform User Accounts, Security Roles, Granular Permission Matrices & Activation Invitations',
    keywords: 'users accounts roles permissions rbac admin security invite audit',
    gradientClass: 'from-indigo-700 to-slate-900 text-white',
  },
  {
    id: 'hostels',
    label: 'Hostels & Student Welfare',
    badge: 'Campus Operations',
    category: 'operations',
    categoryLabel: 'Campus Operations & Student Life',
    icon: BedDouble,
    description: 'Residence Inventory, Room & Bed Allocations, Damage Billing & Confidential Welfare Counselling',
    keywords: 'hostels residence rooms beds accommodation welfare counselling maintenance',
    gradientClass: 'from-cyan-700 to-blue-900 text-white',
  },
  {
    id: 'community',
    label: 'SRC Elections & Community',
    badge: 'Secret Ballot',
    category: 'operations',
    categoryLabel: 'Campus Operations & Student Life',
    icon: Vote,
    description: 'Secret-Ballot SRC Voting with Cryptographic Receipts, Campus Clubs, Events & Alumni Directory',
    keywords: 'elections voting src ballot clubs societies events volunteering alumni',
    gradientClass: 'from-rose-600 to-red-800 text-white',
  },
  {
    id: 'engagement',
    label: 'Notices, Guardians & Careers',
    badge: 'Stakeholder Hub',
    category: 'operations',
    categoryLabel: 'Campus Operations & Student Life',
    icon: Bell,
    description: 'Institutional Notification Outbox, DPA 2019 Revocable Parent Portal & Industry Attachment Placements',
    keywords: 'notices announcements guardian parent consent careers internships attachment',
    gradientClass: 'from-amber-600 to-amber-900 text-white',
  },
  {
    id: 'campus-services',
    label: 'Credentials, CRM & Services',
    badge: 'Campus Suite',
    category: 'operations',
    categoryLabel: 'Campus Operations & Student Life',
    icon: QrCode,
    description: 'QR Credential Verification, Admissions CRM Pipeline Funnel, Appointments & TVETA Compliance',
    keywords: 'credentials qr verify crm appointments visitor compliance accreditation',
    gradientClass: 'from-indigo-800 to-blue-950 text-white',
  },
  {
    id: 'quality-reports',
    label: 'Docs, TVETA Quality & Reports',
    badge: 'TVETA / CSV Export',
    category: 'operations',
    categoryLabel: 'Campus Operations & Student Life',
    icon: BarChart3,
    description: 'Institutional Document Vault, TVETA Self-Audit Compliance & Multi-Currency CSV Analytics Exports',
    keywords: 'quality accreditation tveta reports audit documents vault csv export',
    gradientClass: 'from-emerald-800 to-slate-900 text-white',
  },
  {
    id: 'chatbot-admin',
    label: 'Chatbot & AI Service Desk',
    badge: 'Modules 36-39',
    category: 'ai_services',
    categoryLabel: 'AI Intelligence & Support',
    icon: Headphones,
    description: 'Grounded Knowledge Base Articles, Support Escalation Queue, Service Analytics & Controlled RAG Desk',
    keywords: 'chatbot ai rag knowledge base escalations tickets support analytics',
    gradientClass: 'from-blue-600 to-indigo-800 text-white',
  },
  {
    id: 'ai-governance',
    label: 'AI Governance Centre',
    badge: 'Modules 40-42',
    category: 'ai_services',
    categoryLabel: 'AI Intelligence & Support',
    icon: ShieldCheck,
    description: 'Model Quotas, Token Budgeting, Prompt Rollback, Async Indexing Queue & Compliance Audit Logs',
    keywords: 'ai governance quotas token budget prompts rollback indexing audit security',
    gradientClass: 'from-purple-700 to-slate-900 text-white',
  },
  {
    id: 'ai-support',
    label: 'AI Support & Help Centre',
    badge: 'Module 43 Support',
    category: 'ai_services',
    categoryLabel: 'AI Intelligence & Support',
    icon: LifeBuoy,
    description: '7-Role Specialized AI Assistants, Automatic PII Masking, Human Fallback & Help Desk Tickets',
    keywords: 'support helpdesk ai assistant ticket role student lecturer pii masking',
    gradientClass: 'from-red-600 to-rose-800 text-white',
  },
];

interface GlobalPortalSwitcherModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentRole: PortalRole;
  onSelectRole: (role: PortalRole) => void;
}

export default function GlobalPortalSwitcherModal({
  isOpen,
  onClose,
  currentRole,
  onSelectRole,
}: GlobalPortalSwitcherModalProps) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const categories = [
    { id: 'all', label: 'All Portals (20)' },
    { id: 'public', label: 'Public & General' },
    { id: 'academics', label: 'Academics & CBT' },
    { id: 'admissions_registry', label: 'Admissions & Registry' },
    { id: 'finance_hr', label: 'Finance & HR' },
    { id: 'operations', label: 'Operations & Welfare' },
    { id: 'ai_services', label: 'AI & Intelligence' },
  ];

  const filteredPortals = useMemo(() => {
    return ALL_PORTALS_REGISTRY.filter((portal) => {
      const matchesCategory =
        selectedCategory === 'all' || portal.category === selectedCategory;
      if (!matchesCategory) return false;

      if (!search.trim()) return true;
      const term = search.toLowerCase();
      return (
        portal.label.toLowerCase().includes(term) ||
        portal.badge.toLowerCase().includes(term) ||
        portal.description.toLowerCase().includes(term) ||
        portal.keywords.toLowerCase().includes(term)
      );
    });
  }, [search, selectedCategory]);

  if (!isOpen) return null;

  const handleSelect = (role: PortalRole) => {
    onSelectRole(role);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/65 backdrop-blur-sm animate-fadeIn"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="portal-hub-title"
        className="bg-[var(--ht-surface)] text-[var(--ht-text)] rounded-2xl shadow-2xl border border-[var(--ht-border)] max-w-5xl w-full max-h-[92vh] flex flex-col overflow-hidden"
      >
        {/* HEADER */}
        <div className="bg-[#0c2340] text-white px-5 py-4 sm:px-6 sm:py-5 border-b border-white/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="rounded-lg bg-white px-2 py-1 shrink-0 flex items-center justify-center">
              <img
                src={COLLEGE_LOGO_SRC}
                alt={COLLEGE_LOGO_ALT}
                width={COLLEGE_LOGO_WIDTH}
                height={COLLEGE_LOGO_HEIGHT}
                className="h-8 w-auto max-w-[56px] object-contain"
                decoding="async"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="min-w-0">
              <h2
                id="portal-hub-title"
                className="font-display font-bold text-base sm:text-lg text-white tracking-tight truncate"
              >
                Institutional Portal Hub
              </h2>
              <p className="text-xs text-slate-300 truncate mt-0.5">
                <span className="tabular-nums">{ALL_PORTALS_REGISTRY.length}</span> workspaces · HIGHTECH COLLEGE Integrated Academic, Enterprise ERP &amp; AI Platform
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close portal switcher"
            className="p-2 text-slate-300 hover:text-white rounded-lg hover:bg-white/10 transition-colors shrink-0"
            title="Close Switcher (Esc)"
          >
            <X size={20} />
          </button>
        </div>

        {/* SEARCH & CATEGORY BAR */}
        <div className="px-5 py-4 sm:px-6 bg-[var(--ht-surface-muted)] border-b border-[var(--ht-border)] space-y-3">
          <div className="relative">
            <Search
              size={17}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ht-text-subtle)] pointer-events-none"
            />
            <input
              type="text"
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search workspaces by name, keyword, module number or capability (e.g., M-Pesa, Transcripts, CBT, Library)..."
              aria-label="Search institutional workspaces"
              className="w-full pl-10 pr-10 py-2.5 bg-[var(--ht-surface)] border border-[var(--ht-border)] rounded-xl text-sm text-[var(--ht-text)] placeholder:text-[var(--ht-text-subtle)] focus:outline-none focus:border-[var(--ht-accent)] focus:ring-2 focus:ring-[var(--ht-accent)]/20"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md text-[var(--ht-text-subtle)] hover:text-[var(--ht-text)] hover:bg-[var(--ht-surface-subtle)] transition-colors"
              >
                <X size={15} />
              </button>
            )}
          </div>

          {/* Category Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none text-xs">
            {categories.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  aria-pressed={active}
                  className={`px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                    active
                      ? 'bg-[#0c2340] dark:bg-[var(--ht-accent)] text-white border border-transparent'
                      : 'bg-[var(--ht-surface)] text-[var(--ht-text-muted)] hover:text-[var(--ht-text)] hover:bg-[var(--ht-surface-subtle)] border border-[var(--ht-border)]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* PORTAL CARDS GRID */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 bg-[var(--ht-bg)]">
          {filteredPortals.length === 0 ? (
            <div className="py-12 text-center text-[var(--ht-text-muted)] space-y-2">
              <Search size={28} className="mx-auto text-[var(--ht-text-subtle)]" />
              <p className="text-sm font-semibold text-[var(--ht-text)]">
                No portals match &ldquo;{search}&rdquo;
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setSelectedCategory('all');
                }}
                className="text-xs text-[var(--ht-accent-text)] font-semibold hover:underline"
              >
                Clear search filters
              </button>
            </div>
          ) : (
            <div className="portal-card-stagger grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredPortals.map((portal) => {
                const Icon = portal.icon;
                const isActive = currentRole === portal.id;
                return (
                  <button
                    key={portal.id}
                    type="button"
                    onClick={() => handleSelect(portal.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`portal-card p-4 rounded-xl border text-left flex flex-col justify-between group transition-colors ${
                      isActive
                        ? 'bg-[var(--ht-accent-soft)] border-[var(--ht-accent)]'
                        : 'bg-[var(--ht-surface)] border-[var(--ht-border)] hover:border-[var(--ht-border-strong)]'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2.5 mb-3">
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                            isActive
                              ? 'bg-[var(--ht-accent)] text-[var(--ht-accent-foreground)]'
                              : 'bg-[var(--ht-accent-soft)] text-[var(--ht-accent-text)]'
                          }`}
                        >
                          <Icon size={18} />
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--ht-text-subtle)] text-right min-w-0 pt-0.5">
                          <span className="truncate">{portal.badge}</span>
                          {isActive && (
                            <span className="inline-flex items-center gap-1 font-semibold text-[var(--ht-success)] whitespace-nowrap shrink-0">
                              <span aria-hidden="true" className="text-[var(--ht-text-subtle)]">·</span>
                              <CheckCircle2 size={12} /> Active
                            </span>
                          )}
                        </div>
                      </div>

                      <strong className="font-display text-sm font-semibold text-[var(--ht-text)] group-hover:text-[var(--ht-accent-text)] block transition-colors leading-snug">
                        {portal.label}
                      </strong>
                      <p className="text-xs text-[var(--ht-text-muted)] mt-1 line-clamp-2 leading-relaxed">
                        {portal.description}
                      </p>
                    </div>

                    <div className="mt-3.5 pt-2.5 border-t border-[var(--ht-border)] flex items-center justify-between gap-2 text-xs">
                      <span className="text-[11px] text-[var(--ht-text-subtle)] truncate">
                        {portal.categoryLabel}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[var(--ht-text-muted)] group-hover:text-[var(--ht-accent-text)] whitespace-nowrap shrink-0 transition-colors">
                        Open <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
