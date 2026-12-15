import React, { createContext, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ActiveBrandingResponse, BrandingTheme } from "./branding.types.ts";
import { DEFAULT_THEME } from "./branding.registry.ts";
import { applyThemeVariables, resetThemeVariables, resolveBranding } from "./branding.engine.ts";
import { getStoredBoolean, getStoredString, prefersReducedMotion, setStoredBoolean, setStoredString } from "./branding.storage.ts";
import { BRANDING_STORAGE_KEYS } from "./branding.constants.ts";

export interface BrandingContextValue {
  theme: BrandingTheme;
  eventTitle: string | null;
  animationsEnabled: boolean;
  effectsEnabled: boolean;
  setEffectsEnabled: (enabled: boolean) => void;
  reducedMotion: boolean;
  setReducedMotion: (enabled: boolean) => void;
  resetTheme: () => void;
}

export const BrandingContext = createContext<BrandingContextValue | null>(null);

export function BrandingProvider({ children }: { children: React.ReactNode }) {
  const [response, setResponse] = useState<ActiveBrandingResponse | null>(null);
  const [themeOverride, setThemeOverride] = useState<string | null>(() => getStoredString(BRANDING_STORAGE_KEYS.themeOverride));
  const [effectsEnabled, setEffectsEnabledState] = useState<boolean>(() => getStoredBoolean(BRANDING_STORAGE_KEYS.festiveEffects) ?? true);
  const [reducedMotion, setReducedMotionState] = useState<boolean>(() => getStoredBoolean(BRANDING_STORAGE_KEYS.reducedMotion) ?? prefersReducedMotion());
  const fetched = useRef(false);

  useEffect(() => {
    if (fetched.current) return;
    fetched.current = true;
    let active = true;
    fetch("/api/college-events/active", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((payload) => { if (active && payload?.success) setResponse(payload.data as ActiveBrandingResponse); })
      .catch(() => { /* unauthenticated/public: default theme */ });
    return () => { active = false; };
  }, []);

  const resolved = useMemo(
    () => resolveBranding(response, { reducedMotion, effectsEnabled, themeOverride }),
    [response, reducedMotion, effectsEnabled, themeOverride],
  );

  useEffect(() => {
    if (resolved.theme.id === DEFAULT_THEME.id) { resetThemeVariables(); return; }
    applyThemeVariables(resolved.theme);
    return () => { /* keep vars until next theme */ };
  }, [resolved.theme]);

  const setEffectsEnabled = useCallback((enabled: boolean) => {
    setEffectsEnabledState(enabled);
    setStoredBoolean(BRANDING_STORAGE_KEYS.festiveEffects, enabled);
  }, []);

  const setReducedMotion = useCallback((enabled: boolean) => {
    setReducedMotionState(enabled);
    setStoredBoolean(BRANDING_STORAGE_KEYS.reducedMotion, enabled);
  }, []);

  const resetTheme = useCallback(() => {
    setThemeOverride(null);
    setStoredString(BRANDING_STORAGE_KEYS.themeOverride, null);
  }, []);

  const value = useMemo<BrandingContextValue>(() => ({
    theme: resolved.theme,
    eventTitle: resolved.event?.title ?? null,
    animationsEnabled: resolved.animationsEnabled,
    effectsEnabled,
    setEffectsEnabled,
    reducedMotion,
    setReducedMotion,
    resetTheme,
  }), [resolved, effectsEnabled, setEffectsEnabled, reducedMotion, setReducedMotion, resetTheme]);

  return <BrandingContext.Provider value={value}>{children}</BrandingContext.Provider>;
}
