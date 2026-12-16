import { useCollegeEventContext } from '../components/CollegeEventProvider';

export function useWelcomeExperience() {
  const ctx = useCollegeEventContext();
  return {
    welcome: ctx?.welcome ?? null,
    motivation: ctx?.motivation ?? null,
    preferences: ctx?.preferences ?? null,
    welcomeOpen: Boolean(ctx?.welcomeOpen),
    openWelcome: ctx?.openWelcome ?? (() => undefined),
    dismissWelcome: ctx?.dismissWelcome ?? (() => undefined),
    updatePreferences: ctx?.updatePreferences ?? (async () => null),
  };
}
