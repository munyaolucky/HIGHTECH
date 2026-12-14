export type AcademicYearStatus = 'DRAFT' | 'PLANNED' | 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';
export type AcademicPeriodType = 'SEMESTER' | 'TERM' | 'TRIMESTER' | 'QUARTER' | 'CUSTOM';
export type AcademicPeriodStatus = 'DRAFT' | 'SCHEDULED' | 'REGISTRATION_OPEN' | 'ACTIVE' | 'EXAMINATION' | 'COMPLETED' | 'CANCELLED';
export type AcademicWeekType = 'TEACHING' | 'REVISION' | 'EXAMINATION' | 'HOLIDAY' | 'REGISTRATION' | 'BREAK';

export interface AcademicYear { id: string; name: string; startDate: string; endDate: string; status: AcademicYearStatus; isCurrent: boolean; description: string | null; }
export interface AcademicPeriod { id: string; academicYearId: string; name: string; periodType: AcademicPeriodType; startDate: string; endDate: string; registrationOpensAt: string | null; registrationClosesAt: string | null; teachingStartsAt: string | null; teachingEndsAt: string | null; examinationStartsAt: string | null; examinationEndsAt: string | null; status: AcademicPeriodStatus; sequence: number; }
export interface AcademicWeek { id: string; periodId: string; weekNumber: number; label: string | null; startDate: string; endDate: string; weekType: AcademicWeekType; isTeachingWeek: boolean; }
export interface AcademicHoliday { id: string; academicYearId: string; title: string; description: string | null; startsOn: string; endsOn: string; holidayType: string; }
export interface AcademicCalendarOverview { currentYear: AcademicYear | null; upcomingYear: AcademicYear | null; periods: AcademicPeriod[]; currentPeriod: AcademicPeriod | null; holidays: AcademicHoliday[]; }
