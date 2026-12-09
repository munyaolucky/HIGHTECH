/**
 * Public, read-only catalogue built from the live database records (no static content).
 * Only active programmes are exposed. Fees come from active fee structures; when none
 * exists the fee is null and the website shows "Contact Admissions".
 */

interface ProgrammeLike { id: string; code: string; name: string; departmentId: string; level: string; active: boolean }
interface DepartmentLike { id: string; name: string }
interface IntakeLike { name: string; startDate: string; active: boolean }
interface FeeStructureLike { programmeCode: string; totalAmount: number; active: boolean; termLabel?: string }
interface CampusLike { id: string; name: string; active?: boolean; [key: string]: unknown }

export interface PublicProgramme {
  id: string;
  code: string;
  title: string;
  department: string;
  level: 'Diploma' | 'Certificate' | 'Degree' | 'Short Course' | 'Professional';
  intakeMonths: string[];
  tuitionPerTerm: number | null;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function publicLevel(raw: string): PublicProgramme['level'] {
  const v = raw.toLowerCase();
  if (v.includes('diploma')) return 'Diploma';
  if (v.includes('certificate')) return 'Certificate';
  if (v.includes('degree')) return 'Degree';
  if (v.includes('short')) return 'Short Course';
  return 'Professional';
}

export function intakeMonths(intakes: IntakeLike[]): string[] {
  const set = new Set<string>();
  for (const intake of intakes) {
    if (!intake.active) continue;
    const month = Number(intake.startDate.slice(5, 7));
    if (month >= 1 && month <= 12) set.add(MONTHS[month - 1]);
  }
  return MONTHS.filter((m) => set.has(m));
}

export function buildPublicProgrammes(db: {
  programmes: ProgrammeLike[];
  departments: DepartmentLike[];
  intakes: IntakeLike[];
  financeFeeStructures?: FeeStructureLike[];
}): PublicProgramme[] {
  const departments = new Map(db.departments.map((d) => [d.id, d.name]));
  const months = intakeMonths(db.intakes);
  const fees = new Map<string, number>();
  for (const fee of db.financeFeeStructures ?? []) {
    if (fee.active && fee.totalAmount > 0 && !fees.has(fee.programmeCode)) fees.set(fee.programmeCode, fee.totalAmount);
  }
  return db.programmes
    .filter((p) => p.active)
    .map((p) => ({
      id: p.id,
      code: p.code,
      title: p.name,
      department: departments.get(p.departmentId) ?? '',
      level: publicLevel(p.level),
      intakeMonths: months,
      tuitionPerTerm: fees.get(p.code) ?? null,
    }))
    .sort((a, b) => a.title.localeCompare(b.title));
}

export function buildPublicCampuses(campuses: CampusLike[]) {
  return campuses.filter((c) => c.active !== false).map((c) => ({ id: c.id, name: c.name }));
}
