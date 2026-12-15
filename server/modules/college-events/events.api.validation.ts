import type { AudienceRole, EventCategory, EventDateRule } from "./events.types.ts";
import { parseDateKey } from "./events.dates.ts";
import { eventValidationFailed } from "./events.api.errors.ts";
import type { CreateEventDto, UpdateEventDto } from "./events.api.types.ts";

const CATEGORIES: EventCategory[] = ["NATIONAL", "INTERNATIONAL", "RELIGIOUS", "CULTURAL", "ACADEMIC", "COLLEGE", "PERSONAL", "SPORTS", "AWARENESS", "SEASONAL"];
const DATE_RULES: EventDateRule[] = ["FIXED", "EASTER_RELATIVE", "MANUAL", "NTH_WEEKDAY", "LAST_WEEKDAY", "ISLAMIC_MANUAL"];
const AUDIENCES: AudienceRole[] = ["ALL", "STUDENT", "PARENT", "LECTURER", "ADMIN", "PRINCIPAL", "REGISTRAR", "FINANCE_OFFICER", "HR", "LIBRARIAN", "GUEST"];

export function slugify(title: string): string {
  return title.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

function str(v: unknown): string { return typeof v === "string" ? v.trim() : ""; }
function bool(v: unknown, fallback: boolean): boolean { return typeof v === "boolean" ? v : fallback; }

function parseDateField(v: unknown, field: string): string {
  const s = str(v);
  try { parseDateKey(s); } catch { throw eventValidationFailed(`${field} must be a valid YYYY-MM-DD date.`); }
  return s;
}

export function validateCreateEvent(input: Record<string, unknown>): CreateEventDto {
  const title = str(input.title);
  if (!title) throw eventValidationFailed("title is required.");
  const category = str(input.category).toUpperCase() as EventCategory;
  if (!CATEGORIES.includes(category)) throw eventValidationFailed(`category must be one of ${CATEGORIES.join(", ")}.`);
  const dateRule = (str(input.dateRule).toUpperCase() || "FIXED") as EventDateRule;
  if (!DATE_RULES.includes(dateRule)) throw eventValidationFailed("dateRule is invalid.");
  const startDate = parseDateField(input.startDate, "startDate");
  const endDate = parseDateField(input.endDate, "endDate");
  if (endDate < startDate) throw eventValidationFailed("endDate must be on or after startDate.");
  const priorityRaw = Number(input.priority ?? 50);
  if (!Number.isFinite(priorityRaw) || priorityRaw < 0 || priorityRaw > 100) throw eventValidationFailed("priority must be between 0 and 100.");
  const slug = str(input.slug) || slugify(title);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw eventValidationFailed("slug must be lowercase letters, numbers and hyphens.");
  const audiencesRaw = Array.isArray(input.audiences) ? input.audiences.map((a) => String(a).toUpperCase()) : ["ALL"];
  const audiences = audiencesRaw.filter((a): a is AudienceRole => AUDIENCES.includes(a as AudienceRole));
  if (!audiences.length) throw eventValidationFailed("audiences must include at least one valid audience.");
  return {
    title, slug, category, dateRule, startDate, endDate,
    description: str(input.description) || undefined,
    annual: bool(input.annual, false),
    priority: Math.round(priorityRaw),
    theme: (input.theme && typeof input.theme === "object" ? (input.theme as CreateEventDto["theme"]) : undefined),
    audiences,
    showOnWebsite: bool(input.showOnWebsite, true),
    showOnStudentPortal: bool(input.showOnStudentPortal, true),
    showOnStaffPortal: bool(input.showOnStaffPortal, true),
    showOnMobile: bool(input.showOnMobile, true),
    showWelcome: bool(input.showWelcome, true),
    showLoadingScreen: bool(input.showLoadingScreen, true),
  };
}

export function validateUpdateEvent(input: Record<string, unknown>): UpdateEventDto {
  const patch: Record<string, unknown> = { ...input };
  delete patch.id; delete patch.lifecycle; delete patch.status; delete patch.createdBy; delete patch.createdAt;
  // Reuse create validation for the fields that are present by merging onto safe defaults is unsafe for partials;
  // validate only supplied fields here.
  const out: UpdateEventDto = {};
  if (patch.title !== undefined) { const t = str(patch.title); if (!t) throw eventValidationFailed("title is required."); out.title = t; }
  if (patch.slug !== undefined) { const s = str(patch.slug); if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s)) throw eventValidationFailed("slug is invalid."); out.slug = s; }
  if (patch.category !== undefined) { const c = str(patch.category).toUpperCase() as EventCategory; if (!CATEGORIES.includes(c)) throw eventValidationFailed("category is invalid."); out.category = c; }
  if (patch.dateRule !== undefined) { const r = str(patch.dateRule).toUpperCase() as EventDateRule; if (!DATE_RULES.includes(r)) throw eventValidationFailed("dateRule is invalid."); out.dateRule = r; }
  if (patch.startDate !== undefined) out.startDate = parseDateField(patch.startDate, "startDate");
  if (patch.endDate !== undefined) out.endDate = parseDateField(patch.endDate, "endDate");
  if (out.startDate && out.endDate && out.endDate < out.startDate) throw eventValidationFailed("endDate must be on or after startDate.");
  if (patch.priority !== undefined) { const p = Number(patch.priority); if (!Number.isFinite(p) || p < 0 || p > 100) throw eventValidationFailed("priority must be between 0 and 100."); out.priority = Math.round(p); }
  if (patch.description !== undefined) out.description = str(patch.description) || undefined;
  if (patch.annual !== undefined) out.annual = bool(patch.annual, false);
  if (patch.theme !== undefined) out.theme = patch.theme as UpdateEventDto["theme"];
  if (patch.audiences !== undefined) {
    const list = (Array.isArray(patch.audiences) ? patch.audiences.map((a) => String(a).toUpperCase()) : []).filter((a) => AUDIENCES.includes(a as AudienceRole));
    if (!list.length) throw eventValidationFailed("audiences is invalid.");
    out.audiences = list as AudienceRole[];
  }
  for (const k of ["showOnWebsite", "showOnStudentPortal", "showOnStaffPortal", "showOnMobile", "showWelcome", "showLoadingScreen"] as const) {
    if (patch[k] !== undefined) out[k] = bool(patch[k], true);
  }
  return out;
}
