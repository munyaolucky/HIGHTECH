export { BrandingProvider, BrandingContext, type BrandingContextValue } from "./BrandingProvider.tsx";
export { CelebrationAccessibilitySettings } from "./CelebrationAccessibilitySettings.tsx";
export { useBranding } from "./useBranding.ts";
export { BRANDING_THEMES, DEFAULT_THEME, getThemeById } from "./branding.registry.ts";
export { resolveBranding, themeIdForEvent, applyThemeVariables, resetThemeVariables } from "./branding.engine.ts";
export type { ActiveBrandingResponse, BrandingAnimation, BrandingEventRef, BrandingTheme, ResolvedBranding } from "./branding.types.ts";
