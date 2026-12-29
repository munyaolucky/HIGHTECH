import React, { useState } from "react";
import WebsiteHeader from "./components/WebsiteHeader";
import WebsiteFooter from "./components/WebsiteFooter";
import PortalAccessModal from "./components/PortalAccessModal";
import Home from "./pages/Home";
import About from "./pages/About";
import Academics from "./pages/Academics";
import CourseDetails from "./pages/CourseDetails";
import Admissions from "./pages/Admissions";
import Apply from "./pages/Apply";
import ReferAndGrow from "./pages/ReferAndGrow";
import PublicEnquiryForm from "./pages/PublicEnquiryForm";
import CampusLife from "./pages/CampusLife";
import { NewspaperHomePage } from "../modules/newspaper/NewspaperHomePage";
import { NewspaperArticlePage } from "../modules/newspaper/NewspaperArticlePage";
import Resources from "./pages/Resources";
import Contact from "./pages/Contact";
import Careers from "./pages/Careers";
import PublicGovernancePages from "./pages/PublicGovernancePages";
import AIChatWidget from "../modules/ai-assistant/components/AIChatWidget";
import CookieConsentBanner from "./components/CookieConsentBanner";
import PublicVerifyEnquireModals from "./components/PublicVerifyEnquireModals";
import PublicSearchModal from "./components/PublicSearchModal";
import { usePageSeo } from "./lib/usePageSeo";
import { StaffDirectoryPage } from "../modules/website/staff/StaffDirectoryPage";
import { StaffProfilePage } from "../modules/website/staff/StaffProfilePage";
import { DepartmentsPage } from "../modules/website/departments/DepartmentsPage";
import { DepartmentProfilePage } from "../modules/website/departments/DepartmentProfilePage";
import { ProgrammeCataloguePage } from "../modules/website/programmes/ProgrammeCataloguePage";
import { ProgrammeDetailsPage } from "../modules/website/programmes/ProgrammeDetailsPage";
import type { PublicProgrammeSummary } from "../modules/website/programmes/programmeCatalogueApi";
import EventsPage from "./events/EventsPage";
import EventDetailPage from "./events/EventDetailPage";
import EventRegistrationPage from "./events/EventRegistrationPage";
import EventRegistrationConfirmationPage from "./events/EventRegistrationConfirmationPage";
import PublicEventCalendarPage from "./events/PublicEventCalendarPage";
import PublicTicketVerifyPage from "./events/PublicTicketVerifyPage";
import GraduationPage from "./events/GraduationPage";
import { mapEventBannerPath } from "./events/eventBannerKeys";
import { resolveWebsiteMediaUrl } from "../modules/website/website-media";
import { CourseProgramme } from "../types";
import { usePublicProgrammes } from "./lib/publicData";
import { useCollegeCelebration } from "./lib/useCollegeCelebration";

interface PublicWebsiteProps {
  initialPage?: string;
  initialSlug?: string;
  initialToken?: string;
  initialPortalModalOpen?: boolean;
  onPageChange?: (page: string, slug?: string, token?: string) => void;
  onSwitchToERP: (role: string) => void;
  onLaunchStudentDashboard: () => void;
}

export default function PublicWebsite({
  initialPage = "home",
  initialSlug,
  initialToken,
  initialPortalModalOpen = false,
  onPageChange,
  onSwitchToERP,
  onLaunchStudentDashboard,
}: PublicWebsiteProps) {
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [selectedSlug, setSelectedSlug] = useState<string | undefined>(initialSlug);
  const [selectedToken, setSelectedToken] = useState<string | undefined>(initialToken);
  const [staffCategoryFilter, setStaffCategoryFilter] = useState<string | undefined>(undefined);
  const [academicsLevelFilter, setAcademicsLevelFilter] = useState<string | undefined>(undefined);
  const [academicsDeptFilter, setAcademicsDeptFilter] = useState<string | undefined>(undefined);
  const [eventsDateFilter, setEventsDateFilter] = useState<string | undefined>(undefined);
  const [eventsCategoryFilter, setEventsCategoryFilter] = useState<string | undefined>(undefined);
  const [eventsModeFilter, setEventsModeFilter] = useState<string | undefined>(undefined);
  const { courses: COURSES_CATALOGUE } = usePublicProgrammes();
  const { celebration } = useCollegeCelebration();
  const [selectedCourse, setSelectedCourse] = useState<CourseProgramme | null>(null);
  const [preferredProgrammeTitle, setPreferredProgrammeTitle] = useState<string | undefined>(
    undefined
  );
  const [preferredProgrammeCode, setPreferredProgrammeCode] = useState<string | undefined>(
    undefined
  );
  const [isPortalModalOpen, setIsPortalModalOpen] = useState(initialPortalModalOpen);
  const [cookieSettingsOpen, setCookieSettingsOpen] = useState(false);
  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [enquireModalOpen, setEnquireModalOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  usePageSeo(
    currentPage,
    currentPage === "course-details" ? selectedCourse?.title : undefined,
    selectedSlug
  );

  React.useEffect(() => {
    setCurrentPage(initialPage);
    setSelectedSlug(initialSlug);
    setSelectedToken(initialToken);
  }, [initialPage, initialSlug, initialToken]);

  React.useEffect(() => {
    if (initialPortalModalOpen) {
      setIsPortalModalOpen(true);
    }
  }, [initialPortalModalOpen]);

  const handleNavigate = (
    page: string,
    slugOrOptions?:
      | string
      | {
          slug?: string;
          token?: string;
          categoryFilter?: string;
          levelFilter?: string;
          departmentFilter?: string;
          dateFilter?: string;
          modeFilter?: string;
        }
  ) => {
    const options =
      typeof slugOrOptions === "string"
        ? { slug: slugOrOptions }
        : slugOrOptions ?? {};

    setCurrentPage(page);
    setSelectedSlug(options.slug);
    setSelectedToken(options.token);
    setStaffCategoryFilter(options.categoryFilter);
    setAcademicsLevelFilter(options.levelFilter);
    setAcademicsDeptFilter(options.departmentFilter);
    setEventsDateFilter(options.dateFilter);
    setEventsCategoryFilter(page === "events" ? options.categoryFilter : undefined);
    setEventsModeFilter(options.modeFilter);
    if (page !== "apply") {
      setPreferredProgrammeTitle(undefined);
      setPreferredProgrammeCode(undefined);
    }
    onPageChange?.(page, options.slug, options.token);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSelectCourse = (course: CourseProgramme) => {
    setSelectedCourse(course);
    setCurrentPage("course-details");
    onPageChange?.("course-details");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleApplyCourse = (course: CourseProgramme) => {
    setSelectedCourse(course);
    setPreferredProgrammeTitle(course.title);
    setPreferredProgrammeCode(course.code);
    setCurrentPage("apply");
    onPageChange?.("apply", course.code);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleApplyCatalogueProgramme = (programme: PublicProgrammeSummary) => {
    setSelectedCourse(null);
    setPreferredProgrammeTitle(programme.title);
    setPreferredProgrammeCode(programme.code);
    setCurrentPage("apply");
    onPageChange?.("apply", programme.code);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleApplyProgrammeTitle = (programmeTitle?: string, programmeCode?: string) => {
    if (programmeCode) {
      setPreferredProgrammeCode(programmeCode);
    }
    if (programmeTitle) {
      const matched = COURSES_CATALOGUE.find(
        (c) =>
          (programmeCode && c.code.toUpperCase() === programmeCode.toUpperCase()) ||
          c.title.toLowerCase().includes(programmeTitle.toLowerCase()) ||
          programmeTitle.toLowerCase().includes(c.title.toLowerCase())
      );
      if (matched) setSelectedCourse(matched);
      setPreferredProgrammeTitle(programmeTitle);
    }
    handleNavigate("apply", programmeCode);
  };

  return (
    <div className="min-h-screen bg-[var(--ht-bg)] text-[var(--ht-text)] dark:bg-[#0b1424] dark:text-slate-100 flex flex-col font-sans transition-colors">
      {/* Global Header */}
      <WebsiteHeader
        currentPage={currentPage}
        onNavigate={(page, options) => handleNavigate(page, options)}
        onOpenPortalModal={() => setIsPortalModalOpen(true)}
        onOpenSearch={() => setSearchOpen(true)}
        onSwitchToERP={onSwitchToERP}
        celebration={celebration ?? null}
      />

      {/* Main Content Area */}
      <main className="flex-1">
        {currentPage === "home" && (
          <Home
            onNavigate={(page, slug) => handleNavigate(page, slug)}
            onSelectCourse={handleSelectCourse}
            onOpenPortalModal={() => setIsPortalModalOpen(true)}
          />
        )}

        {currentPage === "about" && (
          <About
            onNavigate={(page) => handleNavigate(page)}
            onOpenPortalModal={() => setIsPortalModalOpen(true)}
          />
        )}

        {currentPage === "departments" && (
          <DepartmentsPage
            onSelectDepartment={(slug) => handleNavigate("department-details", slug)}
            onSelectStaff={(slug) => handleNavigate("staff-details", slug)}
          />
        )}

        {currentPage === "department-details" && selectedSlug && (
          <DepartmentProfilePage
            slug={selectedSlug}
            onBackToDepartments={() => handleNavigate("departments")}
            onSelectStaff={(slug) => handleNavigate("staff-details", slug)}
            onSelectDepartment={(slug) => handleNavigate("department-details", slug)}
            onApplyForProgramme={handleApplyProgrammeTitle}
          />
        )}

        {currentPage === "our-staff" && (
          <StaffDirectoryPage
            initialCategory={staffCategoryFilter}
            onSelectStaff={(slug) => handleNavigate("staff-details", slug)}
            onSelectDepartment={(slug) => handleNavigate("department-details", slug)}
          />
        )}

        {currentPage === "staff-details" && selectedSlug && (
          <StaffProfilePage
            slug={selectedSlug}
            onBackToDirectory={() => handleNavigate("our-staff")}
            onSelectDepartment={(slug) => handleNavigate("department-details", slug)}
            onEnquireAboutProgramme={() => setEnquireModalOpen(true)}
          />
        )}

        {currentPage === "academics" && (
          <ProgrammeCataloguePage
            initialDepartment={academicsDeptFilter}
            initialLevel={academicsLevelFilter}
            onViewDetails={(slug) => handleNavigate("programme-details", slug)}
            onApplyProgramme={handleApplyCatalogueProgramme}
            onNavigateDepartments={() => handleNavigate("departments")}
          />
        )}

        {currentPage === "programme-details" && selectedSlug && (
          <ProgrammeDetailsPage
            slug={selectedSlug}
            onBack={() => handleNavigate("academics")}
            onApply={handleApplyCatalogueProgramme}
          />
        )}

        {currentPage === "course-details" && selectedCourse && (
          <CourseDetails
            course={selectedCourse}
            onBack={() => handleNavigate("academics")}
            onApply={handleApplyCourse}
          />
        )}

        {currentPage === "admissions" && (
          <Admissions
            onNavigate={(page) => handleNavigate(page)}
            onOpenPortalModal={() => setIsPortalModalOpen(true)}
          />
        )}

        {currentPage === "apply" && (
          <Apply
            selectedCourse={selectedCourse}
            initialProgrammeCode={preferredProgrammeCode}
            initialProgrammeName={preferredProgrammeTitle}
            onNavigateToPortalGuide={() => handleNavigate("admissions")}
            onLaunchStudentDashboard={onLaunchStudentDashboard}
          />
        )}

        {currentPage === "refer" && (
          <ReferAndGrow
            onApply={(referralCode) => {
              if (referralCode && typeof window !== "undefined") {
                try {
                  window.sessionStorage.setItem("ht_referral_code", referralCode);
                } catch {
                  // ignore storage errors
                }
                const target = `/apply?ref=${encodeURIComponent(referralCode)}`;
                if (`${window.location.pathname}${window.location.search}` !== target) {
                  window.history.pushState({}, "", target);
                }
              }
              handleNavigate("apply");
            }}
            onExploreCourses={() => handleNavigate("academics")}
            onSelectCourse={handleSelectCourse}
            onOpenPortal={() => setIsPortalModalOpen(true)}
          />
        )}

        {currentPage === "enquire" && (
          <PublicEnquiryForm
            onApply={(referralCode) => {
              if (referralCode && typeof window !== "undefined") {
                try {
                  window.sessionStorage.setItem("ht_referral_code", referralCode);
                } catch {
                  // ignore storage errors
                }
                const target = `/apply?ref=${encodeURIComponent(referralCode)}`;
                if (`${window.location.pathname}${window.location.search}` !== target) {
                  window.history.pushState({}, "", target);
                }
              }
              handleNavigate("apply");
            }}
            onExploreCourses={() => handleNavigate("academics")}
          />
        )}

        {(currentPage === "campus-life" ||
          currentPage === "campus" ||
          currentPage === "student-life") && <CampusLife />}

        {currentPage === "events" && (
          <EventsPage
            initialFilter={{
              dateFilter: eventsDateFilter,
              category: eventsCategoryFilter,
              mode: eventsModeFilter,
            }}
            resolveBannerUrl={(url, cat) => resolveWebsiteMediaUrl(mapEventBannerPath(url, cat))}
            onSelectEvent={(slug) => handleNavigate("event-details", slug)}
            onRegisterEvent={(eventId) => handleNavigate("event-register", eventId)}
            onLookupTicket={(regId, token) =>
              handleNavigate("event-confirmation", { slug: regId, token })
            }
            onOpenCalendar={() => handleNavigate("events-calendar")}
            onOpenVerifyTicket={() => handleNavigate("events-verify-ticket")}
          />
        )}

        {currentPage === "events-calendar" && (
          <PublicEventCalendarPage
            onSelectEvent={(slug) => handleNavigate("event-details", slug)}
            onRegisterEvent={(eventId) => handleNavigate("event-register", eventId)}
            onBackToEvents={() => handleNavigate("events")}
            onOpenVerifyTicket={() => handleNavigate("events-verify-ticket")}
          />
        )}

        {currentPage === "events-verify-ticket" && (
          <PublicTicketVerifyPage
            initialCode={selectedSlug || ""}
            onBackToEvents={() => handleNavigate("events")}
            onOpenCalendar={() => handleNavigate("events-calendar")}
          />
        )}

        {currentPage === "event-details" && selectedSlug && (
          <EventDetailPage
            slug={selectedSlug}
            resolveBannerUrl={(url, cat) => resolveWebsiteMediaUrl(mapEventBannerPath(url, cat))}
            onBackToEvents={() => handleNavigate("events")}
            onRegisterEvent={(eventId) => handleNavigate("event-register", eventId)}
          />
        )}

        {currentPage === "event-register" && selectedSlug && (
          <EventRegistrationPage
            eventId={selectedSlug}
            onBackToEvent={(slug) => handleNavigate("event-details", slug)}
            onBackToEvents={() => handleNavigate("events")}
            onRegistrationSuccess={(registrationId, token) =>
              handleNavigate("event-confirmation", { slug: registrationId, token })
            }
          />
        )}

        {currentPage === "event-confirmation" && selectedSlug && (
          <EventRegistrationConfirmationPage
            registrationId={selectedSlug}
            initialToken={selectedToken}
            onBackToEvents={() => handleNavigate("events")}
            onSelectEvent={(slug) => handleNavigate("event-details", slug)}
          />
        )}

        {currentPage === "news" && (
          <NewspaperHomePage
            initialSubView={selectedSlug}
            onNavigate={(path) => {
              if (path === "/events") {
                handleNavigate("events");
              } else if (path === "/news" || path === "/hightech-times") {
                handleNavigate("news");
              } else if (path.startsWith("/news/")) {
                const rest = path.slice("/news/".length);
                handleNavigate("news-article", rest);
              } else if (typeof window !== "undefined") {
                window.location.assign(path);
              }
            }}
          />
        )}

        {currentPage === "news-article" && selectedSlug && (() => {
          const [catSlug = "campus-news", ...slugParts] = selectedSlug.split("/");
          const artSlug = slugParts.join("/");
          return (
            <NewspaperArticlePage
              categorySlug={catSlug}
              articleSlug={artSlug}
              onNavigate={(path) => {
                if (path === "/news" || path === "/hightech-times") {
                  handleNavigate("news");
                } else if (path.startsWith("/news/")) {
                  handleNavigate("news-article", path.slice("/news/".length));
                } else if (typeof window !== "undefined") {
                  window.location.assign(path);
                }
              }}
            />
          );
        })()}

        {currentPage === "graduation" && (
          <GraduationPage
            resolveBannerUrl={(url, cat) => resolveWebsiteMediaUrl(mapEventBannerPath(url, cat))}
            onBackToEvents={() => handleNavigate("events")}
            onRegisterEvent={(eventId) => handleNavigate("event-register", eventId)}
            onOpenCalendar={() => handleNavigate("events-calendar")}
            onOpenVerifyTicket={() => handleNavigate("events-verify-ticket")}
            onOpenNews={() => handleNavigate("news")}
          />
        )}

        {currentPage === "resources" && (
          <Resources onOpenPortalModal={() => setIsPortalModalOpen(true)} />
        )}

        {currentPage === "contact" && <Contact />}

        {currentPage === "careers" && <Careers />}

        {currentPage === "portal-guide" && (
          <Admissions
            onNavigate={(page) => handleNavigate(page)}
            onOpenPortalModal={() => setIsPortalModalOpen(true)}
          />
        )}

        {(currentPage === "verify" ||
          currentPage === "privacy-policy" ||
          currentPage === "cookie-policy" ||
          currentPage === "terms" ||
          currentPage === "accessibility" ||
          currentPage === "fees" ||
          currentPage === "sitemap" ||
          currentPage === "not-found") && (
          <PublicGovernancePages
            page={currentPage}
            onNavigate={(page) => handleNavigate(page)}
            onOpenPortalModal={() => setIsPortalModalOpen(true)}
            onOpenCookieSettings={() => setCookieSettingsOpen(true)}
            onSwitchToERP={onSwitchToERP}
          />
        )}
      </main>

      {/* Global Footer */}
      <WebsiteFooter
        onNavigate={handleNavigate}
        onOpenPortalModal={() => setIsPortalModalOpen(true)}
        onSwitchToERP={onSwitchToERP}
        onOpenCookieSettings={() => setCookieSettingsOpen(true)}
        onOpenVerifyModal={() => setVerifyModalOpen(true)}
        onOpenEnquireModal={() => setEnquireModalOpen(true)}
      />

      {/* Interactive Portal Access & Sign-In Modal */}
      <PortalAccessModal
        isOpen={isPortalModalOpen}
        onClose={() => setIsPortalModalOpen(false)}
        onLaunchStudentDashboard={onLaunchStudentDashboard}
        onSwitchToERP={onSwitchToERP}
        onNavigateToApply={() => {
          setIsPortalModalOpen(false);
          handleNavigate("apply");
        }}
      />

      {/* Floating HIGHTECH AI Assistant connected to 100 MB Knowledge Space */}
      <AIChatWidget
        onNavigateToApply={() => handleNavigate("apply")}
        onOpenPortalModal={() => setIsPortalModalOpen(true)}
      />

      {/* Privacy & Browser Storage Consent (COOKIES.md) */}
      <CookieConsentBanner
        externalOpen={cookieSettingsOpen}
        onExternalClose={() => setCookieSettingsOpen(false)}
        onNavigate={(page) => handleNavigate(page)}
      />

      {/* Public Credential Verify & Admissions CRM Enquiry (/?verify=CODE, /?enquire=1) */}
      <PublicVerifyEnquireModals
        verifyModalOpen={verifyModalOpen}
        onCloseVerify={() => setVerifyModalOpen(false)}
        enquireModalOpen={enquireModalOpen}
        onCloseEnquire={() => setEnquireModalOpen(false)}
      />

      {/* Global Public Search Overlay */}
      <PublicSearchModal
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        courses={COURSES_CATALOGUE}
        onSelectCourse={handleSelectCourse}
        onNavigate={(page, slug) => handleNavigate(page, slug)}
      />
    </div>
  );
}
