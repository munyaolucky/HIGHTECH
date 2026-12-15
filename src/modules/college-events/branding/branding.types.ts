export type BrandingAnimation = "NONE" | "SNOW" | "CONFETTI" | "FIREWORKS" | "LIGHTS" | "GRADUATION";

export interface BrandingTheme {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  text: string;
  animation: BrandingAnimation;
  priority: number;
  logoOverlay?: string;
}

export interface BrandingEventRef {
  id: string;
  slug: string;
  title: string;
  category: string;
  priority: number;
  startDate: string;
  endDate: string;
}

export interface ActiveBrandingResponse {
  date: string;
  timezone: string;
  events: BrandingEventRef[];
  primaryEvent: BrandingEventRef | null;
  nextEvent: BrandingEventRef | null;
}

export interface ResolvedBranding {
  theme: BrandingTheme;
  event: BrandingEventRef | null;
  animationsEnabled: boolean;
}
