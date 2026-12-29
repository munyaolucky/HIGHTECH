import React, { useContext, useState } from "react";
import {
  GraduationCap,
  Phone,
  Mail,
  Menu,
  X,
  ChevronDown,
  ShieldCheck,
  Lock,
  ArrowRight,
  FileCheck2,
  Briefcase,
  KeyRound,
  LogOut,
  UserCheck,
  Search,
} from "lucide-react";
import { COLLEGE_INFO } from "../../data/college";
import { AuthContext } from "../../auth/AuthProvider";
import { getUserDashboardPath } from "../../auth/auth-utils";
import { BrandingContext } from "../../modules/college-events/branding/BrandingProvider";
import { SANTA_HAT_SRC } from "../../modules/college-events/branding/branding.constants";
import { PWAInstallButton } from "../../components/PWAInstallButton";
import CollegeLogo from "../../components/CollegeLogo";
import EventLogoDecoration from './EventLogoDecoration';
import type { Celebration } from '../lib/celebrations';

export interface WebsiteHeaderNavTarget {
  page: string;
  slug?: string;
  categoryFilter?: string;
  levelFilter?: string;
  departmentFilter?: string;
  dateFilter?: string;
  modeFilter?: string;
  action?: "chat" | "portal" | "apply";
}

interface DropdownChild {
  label: string;
  href: string;
  isSectionHeader?: boolean;
  target: WebsiteHeaderNavTarget;
}

interface NavItem {
  id: string;
  label: string;
  href: string;
  matchPages: string[];
  target: WebsiteHeaderNavTarget;
  children?: DropdownChild[];
}

interface WebsiteHeaderProps {
  currentPage: string;
  onNavigate: (page: string, options?: Omit<WebsiteHeaderNavTarget, "page" | "action">) => void;
  onOpenPortalModal: () => void;
  onOpenSearch?: () => void;
  onSwitchToERP: (role: string) => void;
  celebration?: Celebration | null;
}

const NAVIGATION_ITEMS: NavItem[] = [
  {
    id: "home",
    label: "Home",
    href: "/",
    matchPages: ["home"],
    target: { page: "home" },
  },
  {
    id: "about",
    label: "About Us",
    href: "/about",
    matchPages: ["about"],
    target: { page: "about" },
    children: [
      { label: "About the College", href: "/about", target: { page: "about" } },
      { label: "Vision, Mission & Values", href: "/about", target: { page: "about" } },
      {
        label: "Leadership & Governance",
        href: "/our-staff",
        target: { page: "our-staff", categoryFilter: "College leadership" },
      },
      { label: "TVETA Accreditation", href: "/about", target: { page: "about" } },
    ],
  },
  {
    id: "departments-staff",
    label: "Departments & Staff",
    href: "/departments",
    matchPages: ["departments", "department-details", "our-staff", "staff-details"],
    target: { page: "departments" },
    children: [
      {
        label: "Academic Departments",
        href: "/departments",
        isSectionHeader: true,
        target: { page: "departments" },
      },
      {
        label: "ICT & Computing",
        href: "/departments/ict-computer-science",
        target: { page: "department-details", slug: "ict-computer-science" },
      },
      {
        label: "Artificial Intelligence",
        href: "/departments/artificial-intelligence-data-science",
        target: { page: "department-details", slug: "artificial-intelligence-data-science" },
      },
      {
        label: "Business Studies",
        href: "/departments/business-management",
        target: { page: "department-details", slug: "business-management" },
      },
      {
        label: "Engineering & Technology",
        href: "/departments/engineering-technical-studies",
        target: { page: "department-details", slug: "engineering-technical-studies" },
      },
      {
        label: "Professional Studies",
        href: "/departments/professional-certification",
        target: { page: "department-details", slug: "professional-certification" },
      },
      {
        label: "Our Staff",
        href: "/our-staff",
        isSectionHeader: true,
        target: { page: "our-staff", categoryFilter: "ALL" },
      },
      {
        label: "College Management",
        href: "/our-staff",
        target: { page: "our-staff", categoryFilter: "College leadership" },
      },
      {
        label: "Academic Staff",
        href: "/our-staff",
        target: { page: "our-staff", categoryFilter: "Lecturers and trainers" },
      },
      {
        label: "Administrative Staff",
        href: "/our-staff",
        target: { page: "our-staff", categoryFilter: "Finance and administration" },
      },
      {
        label: "Heads of Departments",
        href: "/our-staff",
        target: { page: "our-staff", categoryFilter: "Heads of Departments" },
      },
      {
        label: "Full Staff Directory",
        href: "/our-staff",
        target: { page: "our-staff", categoryFilter: "ALL" },
      },
    ],
  },
  {
    id: "academics",
    label: "Academics",
    href: "/academics",
    matchPages: ["academics", "course-details", "resources"],
    target: { page: "academics", levelFilter: "ALL" },
    children: [
      {
        label: "All Programmes",
        href: "/academics",
        target: { page: "academics", levelFilter: "ALL" },
      },
      {
        label: "Diploma Courses",
        href: "/academics",
        target: { page: "academics", levelFilter: "Diploma" },
      },
      {
        label: "Certificate Courses",
        href: "/academics",
        target: { page: "academics", levelFilter: "Certificate" },
      },
      {
        label: "Short Courses",
        href: "/academics",
        target: { page: "academics", levelFilter: "Short Course" },
      },
      {
        label: "Prospectus & Examination Bodies",
        href: "/resources",
        target: { page: "resources" },
      },
    ],
  },
  {
    id: "admissions",
    label: "Admissions",
    href: "/admissions",
    matchPages: ["admissions", "apply", "fees"],
    target: { page: "admissions" },
    children: [
      { label: "How to Apply", href: "/admissions", target: { page: "admissions" } },
      { label: "Entry Requirements", href: "/admissions", target: { page: "admissions" } },
      { label: "Fees Structure", href: "/fees", target: { page: "fees" } },
      { label: "Online Application", href: "/apply", target: { page: "apply" } },
    ],
  },
  {
    id: "campus",
    label: "Campus",
    href: "/campus",
    matchPages: ["campus", "verify"],
    target: { page: "campus" },
    children: [
      { label: "Our Campus", href: "/campus", target: { page: "campus" } },
      { label: "Campus Facilities & Labs", href: "/campus", target: { page: "campus" } },
      { label: "Verify Certificate", href: "/verify", target: { page: "verify" } },
      { label: "Campuses & Directions", href: "/contact", target: { page: "contact" } },
    ],
  },
  {
    id: "student-life",
    label: "Student Life",
    href: "/student-life",
    matchPages: ["student-life", "campus-life"],
    target: { page: "student-life" },
    children: [
      { label: "Clubs & Societies", href: "/student-life", target: { page: "student-life" } },
      { label: "Student Hostels & Welfare", href: "/student-life", target: { page: "student-life" } },
      {
        label: "Student Support (Dr.IT)",
        href: "/student-life",
        target: { page: "student-life", action: "chat" },
      },
    ],
  },
  {
    id: "hightech-times",
    label: "HIGHTECH TIMES",
    href: "/news",
    matchPages: ["news", "news-article"],
    target: { page: "news" },
  },
  {
    id: "news-events",
    label: "Events",
    href: "/events",
    matchPages: [
      "events",
      "events-calendar",
      "events-verify-ticket",
      "event-details",
      "event-register",
      "event-confirmation",
      "graduation",
    ],
    target: { page: "events" },
    children: [
      { label: "HIGHTECH TIMES Newspaper", href: "/news", target: { page: "news" } },
      { label: "All College Events", href: "/events", target: { page: "events", dateFilter: "ALL" } },
      { label: "Graduation & Convocation", href: "/graduation", target: { page: "graduation" } },
      { label: "Monthly Events Calendar", href: "/events/calendar", target: { page: "events-calendar" } },
      { label: "Happening Today", href: "/events", target: { page: "events", dateFilter: "TODAY" } },
      { label: "Upcoming Summits & Expos", href: "/events", target: { page: "events", dateFilter: "UPCOMING" } },
      { label: "Workshops & Training", href: "/events", target: { page: "events", categoryFilter: "Workshop & Training" } },
      { label: "Online Webinars", href: "/events", target: { page: "events", modeFilter: "ONLINE" } },
      { label: "Verify Ticket / Certificate", href: "/events/verify-ticket", target: { page: "events-verify-ticket" } },
      { label: "Academic Circulars", href: "/resources", target: { page: "resources" } },
    ],
  },
  {
    id: "careers",
    label: "Careers",
    href: "/careers",
    matchPages: ["careers"],
    target: { page: "careers" },
  },
  {
    id: "contact",
    label: "Contact Us",
    href: "/contact",
    matchPages: ["contact"],
    target: { page: "contact" },
  },
];

export default function WebsiteHeader({
  currentPage,
  onNavigate,
  onOpenPortalModal,
  onOpenSearch,
  onSwitchToERP,
  celebration,
}: WebsiteHeaderProps) {
  const authCtx = useContext(AuthContext);
  const brandingCtx = useContext(BrandingContext);
  const showSantaHat = brandingCtx?.theme.id === "christmas-2026";
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [expandedMenu, setExpandedMenu] = useState<string | null>(null);

  const isNavItemActive = (item: NavItem) => item.matchPages.includes(currentPage);

  const closeMenus = () => {
    setMobileMenuOpen(false);
    setExpandedMenu(null);
  };

  const navigateTarget = (target: WebsiteHeaderNavTarget, event?: React.MouseEvent) => {
    if (event) {
      event.preventDefault();
    }
    closeMenus();
    if (target.action === "chat") {
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("hitech:open-chat"));
      }
      return;
    }
    if (target.action === "portal") {
      onOpenPortalModal();
      return;
    }
    const { page, slug, categoryFilter, levelFilter, departmentFilter, dateFilter, modeFilter } =
      target;
    onNavigate(page, {
      slug,
      categoryFilter,
      levelFilter,
      departmentFilter,
      dateFilter,
      modeFilter,
    });
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const toggleSubmenu = (id: string) => {
    setExpandedMenu((prev) => (prev === id ? null : id));
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-white dark:bg-slate-900 border-b border-[var(--ht-border)] dark:border-slate-800 shadow-[0_2px_12px_rgba(10,32,65,0.07)] transition-colors">
      {/* Top Institutional Utility Bar */}
      <div className="bg-[#0f274a] dark:bg-[#071529] text-white text-xs py-2 px-4 sm:px-6 border-b border-blue-900/40 dark:border-slate-800">
        <div className="max-w-[1510px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 sm:gap-6 text-slate-300">
            <a
              href={`tel:${COLLEGE_INFO.contacts.admissionsPhone.replace(/\s+/g, "")}`}
              className="flex items-center gap-1.5 hover:text-white transition"
            >
              <Phone className="w-3.5 h-3.5 text-red-400" />
              <span className="tabular-nums">{COLLEGE_INFO.contacts.admissionsPhone}</span>
            </a>
            <a
              href={`mailto:${COLLEGE_INFO.contacts.email}`}
              className="hidden md:flex items-center gap-1.5 hover:text-white transition"
            >
              <Mail className="w-3.5 h-3.5 text-red-400" />
              <span>{COLLEGE_INFO.contacts.email}</span>
            </a>
            <div className="hidden lg:flex items-center gap-1.5 text-blue-200 font-medium">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>TVETA Accredited: {COLLEGE_INFO.registrationNumber}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() => navigateTarget({ page: "verify" })}
              className="hidden md:inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white px-2.5 py-1 rounded text-xs font-semibold transition"
            >
              <FileCheck2 className="w-3.5 h-3.5 text-amber-300" />
              <span>Verify Certificate</span>
            </button>

            <button
              type="button"
              onClick={() => onSwitchToERP("activate-account")}
              className="hidden lg:inline-flex items-center gap-1.5 text-blue-200 hover:text-white hover:underline px-2 py-1 text-xs font-semibold transition"
            >
              <KeyRound className="w-3.5 h-3.5 text-emerald-300" />
              <span>Activate Account</span>
            </button>

            {authCtx?.isAuthenticated && authCtx.user ? (
              <>
                <button
                  type="button"
                  onClick={() => onSwitchToERP(getUserDashboardPath(authCtx.user!))}
                  className="inline-flex items-center gap-1.5 bg-[#d92332] hover:bg-[#b81d2a] text-white px-3 py-1 rounded font-semibold text-xs transition shadow-sm"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Open Portal</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void authCtx.signOut();
                  }}
                  className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white px-2.5 py-1 rounded text-xs font-semibold transition"
                >
                  <LogOut className="w-3.5 h-3.5 text-slate-300" />
                  <span>Sign Out</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onOpenPortalModal}
                  className="inline-flex items-center gap-1.5 bg-[#d92332] hover:bg-[#b81d2a] text-white px-3 py-1 rounded font-semibold text-xs transition shadow-sm"
                  title="Sign in to your HIGHTECH INTERNATIONAL COLLEGE student or stakeholder portal"
                >
                  <Lock className="w-3 h-3" />
                  <span>Student Portal</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchToERP("portal-login")}
                  className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white px-2.5 py-1 rounded text-xs font-semibold transition"
                  title="Sign in to Staff & Academic ERP"
                >
                  <Briefcase className="w-3.5 h-3.5 text-blue-200" />
                  <span>Staff Portal</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Main Sticky Header Container */}
      <div className="max-w-[1510px] mx-auto px-4 sm:px-6 min-h-[76px] flex items-center justify-between gap-5">
        {/* College Brand */}
        <a
          href="/"
          onClick={(e) => navigateTarget({ page: "home" }, e)}
          className="flex items-center gap-3 shrink-0 group select-none"
        >
          <span className="festive-logo relative">
            <CollegeLogo
              size="md"
              className="group-hover:scale-105 transition-transform"
            />
            {showSantaHat && (
              <img src={SANTA_HAT_SRC} alt="" aria-hidden="true" className="festive-logo__hat" />
            )}
          </span>
            <div className="min-w-[162px]">
              <div className="text-[14px] sm:text-[15px] leading-tight font-black tracking-tight text-[#193968] dark:text-white whitespace-nowrap">
                HIGHTECH <span className="text-[#e31c32]">INTERNATIONAL</span>
              </div>
              <div className="text-[10.5px] font-extrabold tracking-[0.14em] text-[#193968]/80 dark:text-slate-300 uppercase leading-tight">
                COLLEGE
              </div>
              {celebration && (
                <EventLogoDecoration
                  emoji={celebration.emoji}
                  label={celebration.title}
                />
              )}
            </div>
        </a>

        {/* Desktop Navigation */}
        <nav aria-label="Main navigation" className="hidden xl:flex items-center justify-center gap-3.5 2xl:gap-5 flex-1 h-[76px]">
          {NAVIGATION_ITEMS.map((item) => {
            const active = isNavItemActive(item);
            const hasChildren = Boolean(item.children && item.children.length > 0);
            const isCombinedMenu = item.id === "departments-staff";

            return (
              <div
                key={item.id}
                className="relative h-full flex items-center group"
              >
                <a
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onClick={(e) => navigateTarget(item.target, e)}
                  className={`relative h-full flex items-center gap-1 text-[12px] whitespace-nowrap shrink-0 transition-colors ${active
                    ? "text-[#193968] dark:text-white font-bold"
                    : "text-[#3d4e69] dark:text-slate-300 hover:text-[#193968] dark:hover:text-white font-medium"
                    }`}
                >
                  <span>{item.label}</span>
                  {hasChildren && (
                    <ChevronDown
                      size={13}
                      className="transition-transform duration-150 group-hover:rotate-180"
                    />
                  )}
                  <span
                    className={`absolute left-0 right-0 bottom-3.5 h-[3px] rounded-full bg-[#214b88] dark:bg-blue-400 transition-opacity duration-150 ${active ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                      }`}
                  />
                </a>

                {hasChildren && item.children && (
                  <div
                    className={`absolute top-[calc(100%-2px)] left-0 ${isCombinedMenu ? "min-w-[280px] max-h-[75vh] overflow-y-auto" : "min-w-[235px]"
                      } p-2.5 bg-white dark:bg-slate-900 border border-[#e6ebf2] dark:border-slate-700 border-t-[3px] border-t-[#e31c32] rounded-b-lg shadow-[0_12px_30px_rgba(12,35,70,0.15)] opacity-0 invisible translate-y-2 pointer-events-none group-hover:opacity-100 group-hover:visible group-hover:translate-y-0 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:pointer-events-auto transition-all duration-150 z-50`}
                  >
                    <div className="px-2.5 py-2 text-xs font-extrabold text-[#193968] dark:text-white border-b border-[#edf0f5] dark:border-slate-800 mb-1">
                      {item.label}
                    </div>
                    <div className="space-y-0.5">
                      {item.children.map((child, idx) =>
                        child.isSectionHeader ? (
                          <a
                            key={`${child.label}-${idx}`}
                            href={child.href}
                            onClick={(e) => navigateTarget(child.target, e)}
                            className="mt-1.5 first:mt-0 block px-3 py-2 rounded text-[11px] font-black uppercase tracking-wider text-[#193968] dark:text-blue-200 bg-[#f0f4fa] dark:bg-slate-800 border-b border-[#e4ecf7] dark:border-slate-700 hover:bg-[#e4ecf7] dark:hover:bg-slate-700 transition-colors"
                          >
                            {child.label}
                          </a>
                        ) : (
                          <a
                            key={`${child.label}-${idx}`}
                            href={child.href}
                            onClick={(e) => navigateTarget(child.target, e)}
                            className="group/link flex items-center justify-between gap-3 px-3 py-2 rounded text-xs text-[#465671] dark:text-slate-300 hover:bg-[#f0f4fa] dark:hover:bg-slate-800 hover:text-[#193968] dark:hover:text-white hover:pl-3.5 transition-all"
                          >
                            <span>{child.label}</span>
                            <ArrowRight
                              size={14}
                              className="text-[#e31c32] opacity-0 group-hover/link:opacity-100 transition-opacity shrink-0"
                            />
                          </a>
                        )
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Primary CTA Button */}
        <div className="hidden sm:flex items-center gap-2 shrink-0">
          {onOpenSearch && (
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Search programmes, events, departments, and staff"
              className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#f5f7fb] dark:bg-slate-800 text-[#193968] dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              <Search size={17} />
            </button>
          )}
          <a
            href="/apply"
            onClick={(e) => navigateTarget({ page: "apply" }, e)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#1c3f75] hover:bg-[#e31c32] text-white rounded-lg text-xs font-extrabold whitespace-nowrap shrink-0 shadow-sm transition-all hover:-translate-y-0.5"
          >
            <span>Apply Now</span>
            <ArrowRight size={15} />
          </a>
        </div>

        {/* Mobile Controls */}
        <div className="xl:hidden flex items-center gap-2">
          {onOpenSearch && (
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Search website"
              className="sm:hidden min-w-[40px] min-h-[40px] rounded-lg bg-[#f0f3f8] dark:bg-slate-800 text-[#193968] dark:text-slate-100 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              <Search size={19} />
            </button>
          )}
          <button
            type="button"
            onClick={onOpenPortalModal}
            className="sm:hidden bg-[#d92332] text-white px-3 py-2 rounded-lg font-semibold text-xs min-h-[40px]"
          >
            Portal
          </button>
          <button
            type="button"
            aria-expanded={mobileMenuOpen}
            aria-controls="ht-mobile-navigation"
            aria-label={mobileMenuOpen ? "Close navigation" : "Open navigation"}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="min-w-[44px] min-h-[44px] rounded-lg bg-[#f0f3f8] dark:bg-slate-800 text-[#193968] dark:text-slate-100 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
          >
            {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile & Tablet Navigation Drawer */}
      <div
        id="ht-mobile-navigation"
        aria-hidden={!mobileMenuOpen}
        className={`xl:hidden border-t border-[#e9edf3] dark:border-slate-800 bg-white dark:bg-slate-900 px-5 pb-6 pt-3 max-h-[calc(100dvh-120px)] overflow-y-auto shadow-lg ${mobileMenuOpen ? "block" : "hidden"
          }`}
      >
        <div className="p-3 bg-blue-50 dark:bg-slate-800 rounded-lg border border-blue-100 dark:border-slate-700 mb-3 flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-[#193968] dark:text-white">Student Portal Fast Access</div>
            <div className="text-[11px] text-[#536783] dark:text-slate-300">Sign in with your registration number</div>
          </div>
          <button
            type="button"
            tabIndex={mobileMenuOpen ? 0 : -1}
            onClick={() => {
              onOpenPortalModal();
              closeMenus();
            }}
            className="bg-[#e31c32] text-white px-3 py-2 rounded-md font-bold text-xs min-h-[40px]"
          >
            Sign In
          </button>
        </div>

        <nav aria-label="Mobile college navigation" className="divide-y divide-[#edf0f5] dark:divide-slate-800">
          {NAVIGATION_ITEMS.map((item) => {
            const active = isNavItemActive(item);
            const hasChildren = Boolean(item.children && item.children.length > 0);
            const isExpanded = expandedMenu === item.id;

            return (
              <div key={item.id} className="py-1">
                <div className="flex items-center justify-between">
                  <a
                    href={item.href}
                    tabIndex={mobileMenuOpen ? 0 : -1}
                    aria-current={active ? "page" : undefined}
                    onClick={(e) => navigateTarget(item.target, e)}
                    className={`flex-1 py-3 px-1 text-sm font-semibold ${active ? "text-[#e31c32]" : "text-[#344966] dark:text-slate-200"
                      }`}
                  >
                    {item.label}
                  </a>
                  {hasChildren && (
                    <button
                      type="button"
                      tabIndex={mobileMenuOpen ? 0 : -1}
                      aria-label={`Toggle ${item.label} submenu`}
                      aria-expanded={isExpanded}
                      onClick={() => toggleSubmenu(item.id)}
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#193968] dark:text-slate-200"
                    >
                      <ChevronDown
                        size={18}
                        className={`transition-transform duration-150 ${isExpanded ? "rotate-180" : ""
                          }`}
                      />
                    </button>
                  )}
                </div>

                {hasChildren && isExpanded && item.children && (
                  <div className="pb-3 pl-3.5 flex flex-col gap-0.5">
                    {item.children.map((child, idx) => (
                      <a
                        key={`${child.label}-${idx}`}
                        href={child.href}
                        tabIndex={mobileMenuOpen ? 0 : -1}
                        onClick={(e) => navigateTarget(child.target, e)}
                        className={`py-2 px-3 text-xs border-l-2 ${child.isSectionHeader
                          ? "border-[#193968] bg-[#f0f4fa] dark:bg-slate-800 text-[#193968] dark:text-blue-200 font-black uppercase tracking-wider mt-1.5"
                          : "border-[#e31c32] text-[#536783] dark:text-slate-300 hover:text-[#193968] dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800 font-medium"
                          }`}
                      >
                        {child.label}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="pt-4 space-y-2.5">
          <a
            href="/apply"
            tabIndex={mobileMenuOpen ? 0 : -1}
            onClick={(e) => navigateTarget({ page: "apply" }, e)}
            className="flex items-center justify-center gap-2 w-full py-3 rounded-lg bg-[#193968] text-white text-xs font-extrabold"
          >
            <span>Apply Now</span>
            <ArrowRight size={16} />
          </a>

          <button
            type="button"
            tabIndex={mobileMenuOpen ? 0 : -1}
            onClick={() => {
              onOpenPortalModal();
              closeMenus();
            }}
            className="flex items-center justify-center w-full py-3 rounded-lg bg-[#edf2fa] dark:bg-slate-800 border border-[#dce5f1] dark:border-slate-700 text-[#193968] dark:text-white text-xs font-extrabold"
          >
            Student Portal Login
          </button>
        </div>
      </div>
    </header>
  );
}
