import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AuthContext } from '../../../auth/AuthProvider';
import {
  collegeEventsApi,
  type ActiveEventResponseDTO,
  type CelebrationPreferencesDTO,
  type EventThemeDTO,
  type MotivationMessageDTO,
  type PortalSurface,
  type WelcomeGreetingDTO,
} from '../services/events.api';

interface CollegeEventContextValue {
  surface: PortalSurface;
  activeResponse: ActiveEventResponseDTO | null;
  primaryEvent: ActiveEventResponseDTO['primaryEvent'];
  theme: EventThemeDTO | null;
  welcome: WelcomeGreetingDTO | null;
  motivation: MotivationMessageDTO | null;
  preferences: CelebrationPreferencesDTO | null;
  welcomeOpen: boolean;
  loadingScreenVisible: boolean;
  animationsPaused: boolean;
  reducedMotion: boolean;
  loading: boolean;
  setPreviewDate: (date: string | undefined) => void;
  openWelcome: () => void;
  dismissWelcome: () => void;
  dismissLoadingScreen: () => void;
  toggleAnimationsPaused: () => void;
  updatePreferences: (
    patch: Partial<CelebrationPreferencesDTO>
  ) => Promise<CelebrationPreferencesDTO | null>;
  refreshEvents: () => Promise<void>;
}

export const CollegeEventContext = createContext<CollegeEventContextValue | null>(null);

const SESSION_WELCOME_SHOWN_KEY = 'hitech_ce_welcome_shown_uid';
const SESSION_LOADER_SHOWN_KEY = 'hitech_ce_loader_shown_slug';

function applyCssThemeVariables(theme: EventThemeDTO | null, celebrationsEnabled: boolean): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (!celebrationsEnabled || !theme) {
    root.style.setProperty('--ce-primary', '#102d50');
    root.style.setProperty('--ce-secondary', '#1769aa');
    root.style.setProperty('--ce-accent', '#e8b44a');
    return;
  }

  root.style.setProperty('--ce-primary', theme.primaryColor || '#102d50');
  root.style.setProperty('--ce-secondary', theme.secondaryColor || '#1769aa');
  root.style.setProperty('--ce-accent', theme.accentColor || '#e8b44a');

  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor && theme.primaryColor) {
    metaThemeColor.setAttribute('content', theme.primaryColor);
  }
}

export function CollegeEventProvider({
  surface = 'website',
  children,
}: {
  surface?: PortalSurface;
  children: React.ReactNode;
}) {
  const authCtx = useContext(AuthContext);
  const isAuthenticated = Boolean(authCtx?.isAuthenticated && authCtx.user);
  const userUid = authCtx?.user?.uid ?? null;

  const [activeResponse, setActiveResponse] = useState<ActiveEventResponseDTO | null>(null);
  const [welcome, setWelcome] = useState<WelcomeGreetingDTO | null>(null);
  const [motivation, setMotivation] = useState<MotivationMessageDTO | null>(null);
  const [preferences, setPreferences] = useState<CelebrationPreferencesDTO | null>(null);
  const [previewDate, setPreviewDate] = useState<string | undefined>(undefined);
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [loadingScreenVisible, setLoadingScreenVisible] = useState(false);
  const [animationsPaused, setAnimationsPaused] = useState(false);
  const [systemReducedMotion, setSystemReducedMotion] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setSystemReducedMotion(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const refreshEvents = useCallback(async () => {
    if (typeof window === 'undefined') return;
    setLoading(true);
    try {
      const [activeData, motData] = await Promise.all([
        collegeEventsApi.getActive(surface, previewDate),
        collegeEventsApi.getDailyMotivation(preferences?.preferredLanguage ?? 'en').catch(() => null),
      ]);
      setActiveResponse(activeData);
      if (motData) setMotivation(motData);

      // Show a crisp, brief loading overlay once per seasonal event when enabled
      const ev = activeData.primaryEvent;
      if (
        ev &&
        ev.showLoadingScreen &&
        !activeData.quietMode &&
        !systemReducedMotion &&
        !preferences?.reducedMotion &&
        preferences?.showAnimations !== false
      ) {
        const shownSlug = window.sessionStorage.getItem(SESSION_LOADER_SHOWN_KEY);
        if (shownSlug !== ev.slug) {
          window.sessionStorage.setItem(SESSION_LOADER_SHOWN_KEY, ev.slug);
          setLoadingScreenVisible(true);
        }
      }
    } catch {
      // Keep UI crisp and uninterrupted if network fails
    } finally {
      setLoading(false);
    }
  }, [surface, previewDate, preferences?.preferredLanguage, preferences?.reducedMotion, preferences?.showAnimations, systemReducedMotion]);

  useEffect(() => {
    void refreshEvents();
  }, [refreshEvents]);

  // Load authenticated preferences + personalised login welcome ONLY when signed in
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!isAuthenticated || !userUid) {
      setWelcome(null);
      setPreferences(null);
      setWelcomeOpen(false);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const [prefsData, welcomeData] = await Promise.all([
          collegeEventsApi.getPreferences().catch(() => null),
          collegeEventsApi.getWelcome(surface).catch(() => null),
        ]);
        if (cancelled) return;
        if (prefsData) setPreferences(prefsData);
        if (welcomeData) setWelcome(welcomeData);

        const wantsWelcome = prefsData ? prefsData.showWelcome : true;
        if (wantsWelcome && welcomeData) {
          const alreadyShownFor = window.sessionStorage.getItem(SESSION_WELCOME_SHOWN_KEY);
          if (alreadyShownFor !== userUid) {
            window.sessionStorage.setItem(SESSION_WELCOME_SHOWN_KEY, userUid);
            setWelcomeOpen(true);
          }
        }
      } catch {
        // Silent failure preserves portal access
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, userUid, surface]);

  const effectiveCelebrationsEnabled = preferences ? preferences.showCelebrations : true;
  const effectiveTheme = useMemo(() => {
    if (!effectiveCelebrationsEnabled) return null;
    return activeResponse?.theme ?? null;
  }, [activeResponse?.theme, effectiveCelebrationsEnabled]);

  useEffect(() => {
    applyCssThemeVariables(effectiveTheme, effectiveCelebrationsEnabled);
  }, [effectiveTheme, effectiveCelebrationsEnabled]);

  useEffect(() => {
    if (!loadingScreenVisible) return;
    const timer = window.setTimeout(() => {
      setLoadingScreenVisible(false);
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [loadingScreenVisible]);

  const dismissWelcome = useCallback(() => {
    setWelcomeOpen(false);
    if (isAuthenticated) {
      void collegeEventsApi.updatePreferences({ markWelcomeSeen: true }).catch(() => undefined);
    }
  }, [isAuthenticated]);

  const openWelcome = useCallback(() => {
    setWelcomeOpen(true);
  }, []);

  const dismissLoadingScreen = useCallback(() => {
    setLoadingScreenVisible(false);
  }, []);

  const toggleAnimationsPaused = useCallback(() => {
    setAnimationsPaused((prev) => !prev);
  }, []);

  const updatePreferences = useCallback(
    async (patch: Partial<CelebrationPreferencesDTO>) => {
      try {
        const updated = await collegeEventsApi.updatePreferences(patch);
        setPreferences(updated);
        if (patch.preferredLanguage) {
          void refreshEvents();
        }
        return updated;
      } catch {
        return null;
      }
    },
    [refreshEvents]
  );

  const reducedMotion = Boolean(
    systemReducedMotion ||
      preferences?.reducedMotion ||
      (typeof document !== 'undefined' && document.documentElement.classList.contains('reduce-motion'))
  );

  const value = useMemo<CollegeEventContextValue>(
    () => ({
      surface,
      activeResponse,
      primaryEvent: effectiveCelebrationsEnabled ? activeResponse?.primaryEvent ?? null : null,
      theme: effectiveTheme,
      welcome,
      motivation,
      preferences,
      welcomeOpen,
      loadingScreenVisible,
      animationsPaused,
      reducedMotion,
      loading,
      setPreviewDate,
      openWelcome,
      dismissWelcome,
      dismissLoadingScreen,
      toggleAnimationsPaused,
      updatePreferences,
      refreshEvents,
    }),
    [
      surface,
      activeResponse,
      effectiveCelebrationsEnabled,
      effectiveTheme,
      welcome,
      motivation,
      preferences,
      welcomeOpen,
      loadingScreenVisible,
      animationsPaused,
      reducedMotion,
      loading,
      openWelcome,
      dismissWelcome,
      dismissLoadingScreen,
      toggleAnimationsPaused,
      updatePreferences,
      refreshEvents,
    ]
  );

  return <CollegeEventContext.Provider value={value}>{children}</CollegeEventContext.Provider>;
}

export function useCollegeEventContext(): CollegeEventContextValue | null {
  return useContext(CollegeEventContext);
}
