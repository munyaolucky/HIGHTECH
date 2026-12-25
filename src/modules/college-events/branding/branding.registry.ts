import type { BrandingTheme } from "./branding.types.ts";
import { DEFAULT_THEME_ID, SANTA_HAT_SRC } from "./branding.constants.ts";

export const DEFAULT_THEME: BrandingTheme = {
  id: DEFAULT_THEME_ID, name: "HIGHTECH INTERNATIONAL COLLEGE", primary: "#0B2C4A", secondary: "#1769AA",
  accent: "#F5B544", background: "#FFFFFF", text: "#0F172A", animation: "NONE", priority: 0,
};

export const BRANDING_THEMES: Record<string, BrandingTheme> = {
  [DEFAULT_THEME_ID]: DEFAULT_THEME,
  "christmas-2026": {
    id: "christmas-2026", name: "Christmas 2026", primary: "#14532D", secondary: "#B91C1C",
    accent: "#FACC15", background: "#FDF6EC", text: "#14532D", animation: "SNOW", priority: 95, logoOverlay: SANTA_HAT_SRC,
  },
  "new-year-2027": {
    id: "new-year-2027", name: "New Year 2027", primary: "#111827", secondary: "#7C3AED",
    accent: "#F59E0B", background: "#0B1020", text: "#F8FAFC", animation: "FIREWORKS", priority: 100,
  },
  "kenya-national": {
    id: "kenya-national", name: "Kenya National Celebration", primary: "#006600", secondary: "#BB0000",
    accent: "#F9C400", background: "#FFFBEB", text: "#111827", animation: "LIGHTS", priority: 90,
  },
  graduation: {
    id: "graduation", name: "Graduation", primary: "#0B2C4A", secondary: "#1769AA",
    accent: "#F5B544", background: "#EFF6FF", text: "#0F172A", animation: "GRADUATION", priority: 100,
  },
  "general-college-event": {
    id: "general-college-event", name: "College Event", primary: "#0B2C4A", secondary: "#1769AA",
    accent: "#F5B544", background: "#F8FAFC", text: "#0F172A", animation: "CONFETTI", priority: 60,
  },
};

export function getThemeById(id: string | null | undefined): BrandingTheme {
  return (id && BRANDING_THEMES[id]) || DEFAULT_THEME;
}
