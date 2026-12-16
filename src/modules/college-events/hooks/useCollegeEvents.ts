import { useCollegeEventContext } from '../components/CollegeEventProvider';

export function useCollegeEvents() {
  return useCollegeEventContext();
}
