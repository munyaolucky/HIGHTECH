export type EventCategory = "NATIONAL" | "INTERNATIONAL" | "RELIGIOUS" | "CULTURAL" | "ACADEMIC" | "COLLEGE" | "PERSONAL" | "SPORTS" | "AWARENESS" | "SEASONAL";
export type EventStatus = "DRAFT" | "SCHEDULED" | "ACTIVE" | "PAUSED" | "COMPLETED" | "CANCELLED";
export type EventDateRule = "FIXED" | "EASTER_RELATIVE" | "MANUAL" | "NTH_WEEKDAY" | "LAST_WEEKDAY" | "ISLAMIC_MANUAL";
export type EventAnimation = "NONE" | "SNOW" | "CONFETTI" | "FIREWORKS" | "HEARTS" | "FLOWERS" | "LIGHTS" | "STARS" | "BALLOONS" | "LEAVES" | "GRADUATION" | "CULTURAL";
export type AudienceRole = "ALL" | "STUDENT" | "PARENT" | "LECTURER" | "ADMIN" | "PRINCIPAL" | "REGISTRAR" | "FINANCE_OFFICER" | "HR" | "LIBRARIAN" | "GUEST";

export interface EventDate { startDate: string; endDate: string; timezone: string; }

export interface EventTheme {
  primaryColor: string; secondaryColor: string; accentColor: string; backgroundColor: string; textColor: string;
  logoOverlay?: string; favicon?: string; banner?: string; animation: EventAnimation; animationEnabled: boolean; snowEnabled: boolean; musicEnabled: boolean;
}

export interface CollegeEvent {
  id: string; title: string; slug: string; description?: string; category: EventCategory; dateRule: EventDateRule;
  startDate: string; endDate: string; annual: boolean; priority: number; status: EventStatus; theme?: EventTheme;
  audiences: AudienceRole[]; showOnWebsite: boolean; showOnStudentPortal: boolean; showOnStaffPortal: boolean;
  showOnMobile: boolean; showWelcome: boolean; showLoadingScreen: boolean; createdBy?: string; createdAt: string; updatedAt: string;
}

export interface WelcomeGreeting { greeting: string; displayName: string; role: AudienceRole; message: string; motivation?: string; event?: CollegeEvent; localTime: string; timezone: string; }
export interface MotivationMessage { id: string; title: string; message: string; category: string; audience: AudienceRole[]; active: boolean; language: string; attribution?: string; }
export interface ActiveEventResponse { date: string; timezone: string; events: CollegeEvent[]; primaryEvent: CollegeEvent | null; theme: EventTheme | null; nextEvent: CollegeEvent | null; }
