import type { ActiveBrandingResponse, BrandingEventRef, ResolvedBranding } from "./branding.types.ts";
import { BRANDING_THEMES, DEFAULT_THEME } from "./branding.registry.ts";
import { BRANDING_VARS } from "./branding.constants.ts";

/** Maps an actual backend event to a frontend theme. Never infers Christmas from every RELIGIOUS event. */
export function themeIdForEvent(event: BrandingEventRef): string {
  const slug = event.slug.toLowerCase();
  const title = event.title.toLowerCase();
  if (slug.includes("christmas") || title.includes("christmas")) return "christmas-2026";
  if (slug.includes("new-year") || title.includes("new year")) return "new-year-2027";
  if (slug.includes("graduation") || title.includes("graduation")) return "graduation";
  if (event.category === "NATIONAL") return "kenya-national";
  if (event.category === "COLLEGE" || event.category === "ACADEMIC") return "general-college-event";
  return event.priority >= 60 ? "general-college-event" : "default";
}

export function resolveBranding(
  response: ActiveBrandingResponse | null,
  opts: { reducedMotion: boolean; effectsEnabled: boolean; themeOverride?: string | null },
): ResolvedBranding {
  const events = [...(response?.events ?? [])].sort((a, b) => b.priority - a.priority);
  const primary = response?.primaryEvent ?? events[0] ?? null;
  const overrideTheme = opts.themeOverride ? BRANDING_THEMES[opts.themeOverride] : undefined;
  const theme = overrideTheme ?? (primary ? BRANDING_THEMES[themeIdForEvent(primary)] ?? DEFAULT_THEME : DEFAULT_THEME);
  return { theme, event: primary, animationsEnabled: theme.animation !== "NONE" && !opts.reducedMotion && opts.effectsEnabled };
}

export function applyThemeVariables(theme: ResolvedBranding["theme"]): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.eventTheme = theme.id;
  const values = [theme.primary, theme.secondary, theme.accent, theme.background, theme.text];
  BRANDING_VARS.forEach((name, i) => root.style.setProperty(name, values[i]));
}

export function resetThemeVariables(): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  delete root.dataset.eventTheme;
  BRANDING_VARS.forEach((name) => root.style.removeProperty(name));
}
