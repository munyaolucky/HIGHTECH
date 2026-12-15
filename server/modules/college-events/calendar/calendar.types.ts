export type AnnualEventCategory = "NATIONAL" | "INTERNATIONAL" | "RELIGIOUS" | "ACADEMIC" | "COLLEGE";
export type AnnualDateRule = "FIXED" | "EASTER_RELATIVE" | "NTH_WEEKDAY" | "LAST_WEEKDAY" | "MANUAL";

export interface AnnualEventDefinition {
  slug: string;
  title: string;
  category: AnnualEventCategory;
  dateRule: AnnualDateRule;
  month?: number;
  day?: number;
  easterOffsetDays?: number;
  weekday?: number; // 0=Sunday .. 6=Saturday
  occurrence?: number; // nth weekday of month (1-5)
  endOffsetDays?: number;
  manualKey?: string;
  priority: number;
  description?: string;
}

export interface GeneratedAnnualEvent {
  slug: string;
  title: string;
  category: AnnualEventCategory;
  year: number;
  startDate: string;
  endDate: string;
  dateRule: AnnualDateRule;
  priority: number;
  verified: boolean;
  description?: string;
}

/** Manual (authority-set) dates: manualKey -> year -> YYYY-MM-DD. Never invented by the generator. */
export type ManualDateRegistry = Record<string, Record<number, string>>;

export interface AnnualCalendarOptions {
  manualDates?: ManualDateRegistry;
  categories?: AnnualEventCategory[];
  includeManualWithoutDate?: boolean;
}
