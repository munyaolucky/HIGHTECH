import { useCollegeEventContext } from '../components/CollegeEventProvider';

export function useActiveCelebration() {
  const ctx = useCollegeEventContext();
  return {
    activeResponse: ctx?.activeResponse ?? null,
    primaryEvent: ctx?.primaryEvent ?? null,
    theme: ctx?.theme ?? null,
    countdown: ctx?.activeResponse?.countdown ?? null,
    quietMode: Boolean(ctx?.activeResponse?.quietMode),
    loading: Boolean(ctx?.loading),
  };
}
