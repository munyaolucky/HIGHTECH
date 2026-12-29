import crypto from 'node:crypto';
import { getDb, saveDb, type PortalDatabase } from '../../data/store.ts';
import type { AuthenticatedSessionUser } from '../../middleware/auth.ts';
import {
  buildProgrammeCatalogueSeed,
  mergeProgrammeCatalogueSeed,
} from './programmeCatalogue.seed.ts';
import type {
  ProgrammeDocumentItem,
  ProgrammeFaqItem,
  ProgrammeIntakeOption,
  ProgrammeLevelLabel,
  ProgrammeModuleTerm,
  ProgrammeVerificationStatus,
  PublicProgrammeDetail,
  PublicProgrammeSummary,
  WebsiteProgrammeRecord,
} from './programmeCatalogue.types.ts';
import type { WebsiteContentStatus } from './website.types.ts';

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `programme-${Date.now()}`
  );
}

function makeUniqueSlug(base: string, existingSlugs: Set<string>): string {
  const clean = slugify(base);
  if (!existingSlugs.has(clean)) return clean;
  let i = 2;
  while (existingSlugs.has(`${clean}-${i}`)) i += 1;
  return `${clean}-${i}`;
}

export function ensureProgrammeCatalogue(db: PortalDatabase): WebsiteProgrammeRecord[] {
  if (!Array.isArray(db.websiteProgrammes)) {
    db.websiteProgrammes = buildProgrammeCatalogueSeed();
  } else {
    db.websiteProgrammes = mergeProgrammeCatalogueSeed(db.websiteProgrammes);
  }
  return db.websiteProgrammes;
}

function isPubliclyVisibleProgramme(p: WebsiteProgrammeRecord): boolean {
  return p.status === 'PUBLISHED' && p.showOnPublicWebsite === true;
}

function formatTuitionDisplay(tuitionAmountKes: number | null, customDisplay?: string): string {
  if (typeof tuitionAmountKes === 'number' && Number.isFinite(tuitionAmountKes) && tuitionAmountKes > 0) {
    return `KES ${Math.round(tuitionAmountKes).toLocaleString('en-KE')} / Trimester`;
  }
  const clean = (customDisplay ?? '').trim();
  return clean || 'Contact Admissions';
}

function toPublicSummary(p: WebsiteProgrammeRecord): PublicProgrammeSummary {
  return {
    id: p.id,
    code: p.code,
    slug: p.slug,
    title: p.title,
    level: p.level,
    nqfLevel: p.nqfLevel,
    awardingBody: p.awardingBody,
    departmentId: p.departmentId,
    departmentCode: p.departmentCode,
    departmentName: p.departmentName,
    campusNames: [...p.campusNames],
    shortDescription: p.shortDescription,
    duration: p.duration,
    trimesterStructure: p.trimesterStructure,
    studyModes: [...p.studyModes],
    entryRequirements: p.entryRequirements,
    tuitionAmountKes: p.tuitionAmountKes,
    tuitionDisplay: formatTuitionDisplay(p.tuitionAmountKes, p.tuitionDisplay),
    intakes: p.intakes.map((i) => ({ ...i })),
    admissionsOpen: p.admissionsOpen,
    verificationStatus: p.verificationStatus,
    verificationNote: p.verificationNote,
    featured: p.featured,
    displayOrder: p.displayOrder,
  };
}

function toPublicDetail(p: WebsiteProgrammeRecord): PublicProgrammeDetail {
  return {
    ...toPublicSummary(p),
    overview: p.overview,
    otherFeesNote: p.otherFeesNote,
    modulesByTerm: p.modulesByTerm.map((t) => ({
      trimester: t.trimester,
      units: t.units.map((u) => ({ ...u })),
    })),
    learningOutcomes: [...p.learningOutcomes],
    careerOpportunities: [...p.careerOpportunities],
    documents: p.documents.map((d) => ({ ...d })),
    faqs: p.faqs.map((f) => ({ ...f })),
    seoTitle: p.seoTitle ?? `${p.title} (${p.code}) | HIGHTECH INTERNATIONAL COLLEGE`,
    seoDescription: p.seoDescription ?? p.shortDescription.slice(0, 155),
  };
}

function appendAudit(
  db: PortalDatabase,
  actor: Pick<AuthenticatedSessionUser, 'id' | 'fullName' | 'role'>,
  entityId: string,
  entityLabel: string,
  action: string,
  detail: string
): void {
  db.websiteAuditLogs.unshift({
    id: `waud-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    entityType: 'PROGRAMME_CATALOGUE',
    entityId,
    entityLabel,
    action,
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    detail,
    createdAt: new Date().toISOString(),
  });
  if (db.websiteAuditLogs.length > 200) {
    db.websiteAuditLogs.length = 200;
  }
}

function sanitizeStringArray(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  return input
    .map((item) => String(item ?? '').trim())
    .filter(Boolean)
    .slice(0, 40);
}

function sanitizeIntakes(input: unknown, fallback: ProgrammeIntakeOption[]): ProgrammeIntakeOption[] {
  if (!Array.isArray(input)) return fallback;
  const out: ProgrammeIntakeOption[] = [];
  for (const raw of input) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    const month = String(item.month ?? '').trim();
    if (!month) continue;
    out.push({
      month,
      label: String(item.label ?? `${month} Intake`).trim(),
      isOpen: Boolean(item.isOpen),
      deadline: item.deadline ? String(item.deadline).trim() : null,
    });
  }
  return out;
}

function sanitizeModules(input: unknown, fallback: ProgrammeModuleTerm[]): ProgrammeModuleTerm[] {
  if (!Array.isArray(input)) return fallback;
  return input
    .map((raw) => {
      if (!raw || typeof raw !== 'object') return null;
      const item = raw as Record<string, unknown>;
      const trimester = String(item.trimester ?? '').trim();
      const rawUnits = Array.isArray(item.units) ? item.units : [];
      const units = rawUnits
        .map((u) => {
          if (!u || typeof u !== 'object') return null;
          const unit = u as Record<string, unknown>;
          const title = String(unit.title ?? '').trim();
          if (!title) return null;
          return {
            ...(unit.code ? { code: String(unit.code).trim() } : {}),
            title,
            ...(unit.note ? { note: String(unit.note).trim() } : {}),
          };
        })
        .filter((u): u is NonNullable<typeof u> => u !== null);
      if (!trimester) return null;
      return { trimester, units };
    })
    .filter((m): m is ProgrammeModuleTerm => m !== null);
}

function sanitizeDocuments(input: unknown, fallback: ProgrammeDocumentItem[]): ProgrammeDocumentItem[] {
  if (!Array.isArray(input)) return fallback;
  const allowedCategories = new Set([
    'Brochure',
    'Fee Structure',
    'Admission Guide',
    'Course Outline',
    'Other',
  ]);
  return input
    .map((raw, idx) => {
      if (!raw || typeof raw !== 'object') return null;
      const item = raw as Record<string, unknown>;
      const title = String(item.title ?? '').trim();
      const url = String(item.url ?? '').trim();
      if (!title || !url) return null;
      if (!/^(\/|https?:\/\/)/i.test(url)) return null;
      const cat = String(item.category ?? 'Brochure');
      return {
        id: String(item.id ?? `pdoc-${Date.now()}-${idx}`),
        title,
        category: (allowedCategories.has(cat) ? cat : 'Other') as ProgrammeDocumentItem['category'],
        url,
      };
    })
    .filter((d): d is ProgrammeDocumentItem => d !== null);
}

function sanitizeFaqs(input: unknown, fallback: ProgrammeFaqItem[]): ProgrammeFaqItem[] {
  if (!Array.isArray(input)) return fallback;
  return input
    .map((raw) => {
      if (!raw || typeof raw !== 'object') return null;
      const item = raw as Record<string, unknown>;
      const question = String(item.question ?? '').trim();
      const answer = String(item.answer ?? '').trim();
      if (!question || !answer) return null;
      return { question, answer };
    })
    .filter((f): f is ProgrammeFaqItem => f !== null);
}

function resolveDepartmentFields(
  db: PortalDatabase,
  departmentId: string | null | undefined,
  fallbackCode?: string,
  fallbackName?: string
) {
  if (departmentId) {
    const match = db.websiteDepartments.find(
      (d) => d.id === departmentId || d.code.toUpperCase() === departmentId.toUpperCase()
    );
    if (match) {
      return {
        departmentId: match.id,
        departmentCode: match.code,
        departmentName: match.name,
      };
    }
  }
  return {
    departmentId: departmentId || null,
    departmentCode: (fallbackCode ?? 'GEN').trim().toUpperCase(),
    departmentName: (fallbackName ?? 'General Studies').trim(),
  };
}

export const programmeCatalogueService = {
  getPublishedForDepartment(
    db: PortalDatabase,
    department: { id: string; code: string }
  ): PublicProgrammeSummary[] {
    const programmes = ensureProgrammeCatalogue(db);
    const codeUpper = department.code.trim().toUpperCase();
    return programmes
      .filter(
        (p) =>
          isPubliclyVisibleProgramme(p) &&
          (p.departmentId === department.id || p.departmentCode.toUpperCase() === codeUpper)
      )
      .sort((a, b) => a.displayOrder - b.displayOrder || a.title.localeCompare(b.title))
      .map(toPublicSummary);
  },

  listPublic(
    filters: {
      q?: string;
      level?: string;
      department?: string;
      intake?: string;
      studyMode?: string;
      openOnly?: boolean;
    } = {},
    dbOverride?: PortalDatabase
  ) {
    const db = dbOverride ?? getDb();
    const published = ensureProgrammeCatalogue(db).filter(isPubliclyVisibleProgramme);
    const q = (filters.q ?? '').trim().toLowerCase();
    const level = (filters.level ?? 'ALL').trim().toLowerCase();
    const department = (filters.department ?? 'ALL').trim().toLowerCase();
    const intake = (filters.intake ?? 'ALL').trim().toLowerCase();
    const studyMode = (filters.studyMode ?? 'ALL').trim().toLowerCase();

    const filtered = published
      .filter((p) => {
        if (filters.openOnly && !p.admissionsOpen) return false;
        if (level !== 'all' && level && p.level.toLowerCase() !== level) return false;
        if (
          department !== 'all' &&
          department &&
          p.departmentId?.toLowerCase() !== department &&
          p.departmentCode.toLowerCase() !== department &&
          p.departmentName.toLowerCase() !== department
        ) {
          return false;
        }
        if (
          intake !== 'all' &&
          intake &&
          !p.intakes.some((i) => i.isOpen && i.month.toLowerCase() === intake)
        ) {
          return false;
        }
        if (
          studyMode !== 'all' &&
          studyMode &&
          !p.studyModes.some((m) => m.toLowerCase() === studyMode)
        ) {
          return false;
        }
        if (q) {
          const hay =
            `${p.code} ${p.title} ${p.shortDescription} ${p.departmentName} ${p.awardingBody} ${p.level} ${p.careerOpportunities.join(' ')}`.toLowerCase();
          return hay.includes(q);
        }
        return true;
      })
      .sort((a, b) => {
        if (a.featured !== b.featured) return a.featured ? -1 : 1;
        return a.displayOrder - b.displayOrder || a.title.localeCompare(b.title);
      })
      .map(toPublicSummary);

    return {
      items: filtered,
      total: filtered.length,
      facets: {
        levels: Array.from(new Set(published.map((p) => p.level))).sort(),
        departments: Array.from(
          new Map(
            published.map((p) => [
              p.departmentCode,
              { id: p.departmentId ?? p.departmentCode, code: p.departmentCode, name: p.departmentName },
            ])
          ).values()
        ).sort((a, b) => a.name.localeCompare(b.name)),
        intakes: Array.from(
          new Set(published.flatMap((p) => p.intakes.filter((i) => i.isOpen).map((i) => i.month)))
        ),
        studyModes: Array.from(
          new Set(published.flatMap((p) => p.studyModes).filter((m) => m !== 'To be confirmed'))
        ).sort(),
      },
    };
  },

  getPublicBySlugOrCode(slugOrCode: string, trackView = false, dbOverride?: PortalDatabase): PublicProgrammeDetail | null {
    const db = dbOverride ?? getDb();
    const key = slugOrCode.trim().toLowerCase();
    const found = ensureProgrammeCatalogue(db).find(
      (p) =>
        isPubliclyVisibleProgramme(p) &&
        (p.slug.toLowerCase() === key || p.code.toLowerCase() === key || p.id.toLowerCase() === key)
    );
    if (!found) return null;
    if (trackView && !dbOverride) {
      found.viewCount = (found.viewCount || 0) + 1;
      saveDb(db);
    }
    return toPublicDetail(found);
  },

  trackApplyClick(slugOrCode: string): boolean {
    const db = getDb();
    const key = slugOrCode.trim().toLowerCase();
    const found = ensureProgrammeCatalogue(db).find(
      (p) =>
        isPubliclyVisibleProgramme(p) &&
        (p.slug.toLowerCase() === key || p.code.toLowerCase() === key || p.id.toLowerCase() === key)
    );
    if (!found) return false;
    found.applyClickCount = (found.applyClickCount || 0) + 1;
    saveDb(db);
    return true;
  },

  // =========================================================================
  // ADMIN CMS
  // =========================================================================
  listCms(
    filters: { q?: string; status?: string; departmentId?: string; verificationStatus?: string } = {},
    dbOverride?: PortalDatabase
  ) {
    const db = dbOverride ?? getDb();
    const all = ensureProgrammeCatalogue(db);
    const q = (filters.q ?? '').trim().toLowerCase();
    const status = (filters.status ?? 'ALL').toUpperCase();
    const dept = (filters.departmentId ?? 'ALL').trim();
    const ver = (filters.verificationStatus ?? 'ALL').toUpperCase();

    const items = all
      .filter((p) => {
        if (status !== 'ALL' && p.status !== status) return false;
        if (dept !== 'ALL' && p.departmentId !== dept && p.departmentCode !== dept) return false;
        if (ver !== 'ALL' && p.verificationStatus !== ver) return false;
        if (q) {
          const hay = `${p.code} ${p.title} ${p.departmentName} ${p.awardingBody} ${p.level}`.toLowerCase();
          return hay.includes(q);
        }
        return true;
      })
      .sort((a, b) => a.displayOrder - b.displayOrder || a.title.localeCompare(b.title));

    return {
      items,
      summary: {
        total: all.length,
        published: all.filter((p) => p.status === 'PUBLISHED').length,
        draft: all.filter((p) => p.status === 'DRAFT').length,
        pendingApproval: all.filter((p) => p.status === 'PENDING_APPROVAL').length,
        archived: all.filter((p) => p.status === 'ARCHIVED').length,
        pendingRegistrar: all.filter((p) => p.verificationStatus === 'PENDING_REGISTRAR').length,
        admissionsOpen: all.filter((p) => p.admissionsOpen).length,
      },
      departments: db.websiteDepartments
        .slice()
        .sort((a, b) => a.displayOrder - b.displayOrder)
        .map((d) => ({ id: d.id, code: d.code, name: d.name, status: d.status })),
    };
  },

  createProgramme(
    actor: Pick<AuthenticatedSessionUser, 'id' | 'fullName' | 'role'>,
    input: Partial<WebsiteProgrammeRecord>,
    dbOverride?: PortalDatabase
  ): WebsiteProgrammeRecord {
    const db = dbOverride ?? getDb();
    const list = ensureProgrammeCatalogue(db);
    const title = String(input.title ?? '').trim();
    const code = String(input.code ?? '').trim().toUpperCase();
    if (!title || !code) {
      throw new Error('Programme code and full title are required.');
    }
    if (list.some((p) => p.code.toUpperCase() === code)) {
      throw new Error(`A programme with code "${code}" already exists.`);
    }

    const slugs = new Set(list.map((p) => p.slug));
    const slug = makeUniqueSlug(input.slug || title, slugs);
    const now = new Date().toISOString();
    const dept = resolveDepartmentFields(
      db,
      input.departmentId,
      input.departmentCode,
      input.departmentName
    );
    const tuitionAmount =
      input.tuitionAmountKes === null || input.tuitionAmountKes === undefined || String(input.tuitionAmountKes) === ''
        ? null
        : Number(input.tuitionAmountKes);
    const cleanTuition = tuitionAmount !== null && Number.isFinite(tuitionAmount) && tuitionAmount > 0 ? tuitionAmount : null;

    const record: WebsiteProgrammeRecord = {
      id: `wprog-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      code,
      slug,
      title,
      level: (input.level || 'Diploma') as ProgrammeLevelLabel,
      nqfLevel: String(input.nqfLevel ?? 'Level 6').trim(),
      awardingBody: String(input.awardingBody ?? 'To be confirmed').trim() || 'To be confirmed',
      departmentId: dept.departmentId,
      departmentCode: dept.departmentCode,
      departmentName: dept.departmentName,
      campusNames: sanitizeStringArray(input.campusNames).length > 0
        ? sanitizeStringArray(input.campusNames)
        : ['Nairobi Main Campus'],
      shortDescription: String(input.shortDescription ?? '').trim(),
      overview: String(input.overview ?? input.shortDescription ?? '').trim(),
      duration: String(input.duration ?? 'To be confirmed').trim() || 'To be confirmed',
      trimesterStructure:
        String(input.trimesterStructure ?? 'To be confirmed').trim() || 'To be confirmed',
      studyModes: sanitizeStringArray(input.studyModes).length > 0
        ? sanitizeStringArray(input.studyModes)
        : ['To be confirmed'],
      entryRequirements:
        String(input.entryRequirements ?? 'To be confirmed').trim() || 'To be confirmed',
      tuitionAmountKes: cleanTuition,
      tuitionDisplay: formatTuitionDisplay(cleanTuition, input.tuitionDisplay),
      otherFeesNote: String(
        input.otherFeesNote ?? 'Contact Admissions for current fee details.'
      ).trim(),
      intakes: sanitizeIntakes(input.intakes, [
        { month: 'January', label: 'January 2027 Intake', isOpen: true, deadline: null },
        { month: 'May', label: 'May 2027 Intake', isOpen: true, deadline: null },
        { month: 'September', label: 'September 2027 Intake', isOpen: true, deadline: null },
      ]),
      admissionsOpen: input.admissionsOpen ?? true,
      modulesByTerm: sanitizeModules(input.modulesByTerm, []),
      learningOutcomes: sanitizeStringArray(input.learningOutcomes),
      careerOpportunities: sanitizeStringArray(input.careerOpportunities),
      documents: sanitizeDocuments(input.documents, []),
      faqs: sanitizeFaqs(input.faqs, []),
      verificationStatus: (input.verificationStatus === 'VERIFIED'
        ? 'VERIFIED'
        : 'PENDING_REGISTRAR') as ProgrammeVerificationStatus,
      verificationNote: input.verificationNote ? String(input.verificationNote).trim() : null,
      featured: Boolean(input.featured),
      displayOrder: Number(input.displayOrder) || list.length + 1,
      showOnPublicWebsite: false,
      status: 'DRAFT',
      version: 1,
      viewCount: 0,
      applyClickCount: 0,
      submittedAt: null,
      approvedAt: null,
      approvedById: null,
      approvedByName: null,
      publishedAt: null,
      archivedAt: null,
      updatedById: actor.id,
      updatedByName: actor.fullName,
      createdAt: now,
      updatedAt: now,
      seoTitle: input.seoTitle ? String(input.seoTitle).trim() : undefined,
      seoDescription: input.seoDescription ? String(input.seoDescription).trim() : undefined,
    };

    list.push(record);
    appendAudit(
      db,
      actor,
      record.id,
      `${record.code} — ${record.title}`,
      'PROGRAMME_CREATED_DRAFT',
      `Created draft programme ${record.code} (${record.verificationStatus}).`
    );
    if (!dbOverride) saveDb(db);
    return record;
  },

  updateProgramme(
    actor: Pick<AuthenticatedSessionUser, 'id' | 'fullName' | 'role'>,
    id: string,
    input: Partial<WebsiteProgrammeRecord>,
    dbOverride?: PortalDatabase
  ): WebsiteProgrammeRecord {
    const db = dbOverride ?? getDb();
    const list = ensureProgrammeCatalogue(db);
    const idx = list.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error('Programme not found.');

    const current = list[idx];
    const nextCode =
      input.code !== undefined ? String(input.code).trim().toUpperCase() : current.code;
    if (!nextCode) throw new Error('Programme code cannot be empty.');
    if (nextCode !== current.code && list.some((p) => p.code.toUpperCase() === nextCode)) {
      throw new Error(`Another programme already uses code "${nextCode}".`);
    }

    const dept =
      input.departmentId !== undefined
        ? resolveDepartmentFields(db, input.departmentId, input.departmentCode, input.departmentName)
        : {
            departmentId: current.departmentId,
            departmentCode: input.departmentCode ?? current.departmentCode,
            departmentName: input.departmentName ?? current.departmentName,
          };

    const tuitionRaw = input.tuitionAmountKes;
    const nextTuition =
      tuitionRaw === undefined
        ? current.tuitionAmountKes
        : tuitionRaw === null || String(tuitionRaw) === ''
        ? null
        : Number.isFinite(Number(tuitionRaw)) && Number(tuitionRaw) > 0
        ? Number(tuitionRaw)
        : null;

    const updated: WebsiteProgrammeRecord = {
      ...current,
      code: nextCode,
      title: input.title !== undefined ? String(input.title).trim() || current.title : current.title,
      level: (input.level ?? current.level) as ProgrammeLevelLabel,
      nqfLevel: input.nqfLevel !== undefined ? String(input.nqfLevel).trim() : current.nqfLevel,
      awardingBody:
        input.awardingBody !== undefined
          ? String(input.awardingBody).trim() || 'To be confirmed'
          : current.awardingBody,
      departmentId: dept.departmentId,
      departmentCode: dept.departmentCode,
      departmentName: dept.departmentName,
      campusNames:
        input.campusNames !== undefined
          ? sanitizeStringArray(input.campusNames)
          : current.campusNames,
      shortDescription:
        input.shortDescription !== undefined
          ? String(input.shortDescription).trim()
          : current.shortDescription,
      overview: input.overview !== undefined ? String(input.overview).trim() : current.overview,
      duration:
        input.duration !== undefined
          ? String(input.duration).trim() || 'To be confirmed'
          : current.duration,
      trimesterStructure:
        input.trimesterStructure !== undefined
          ? String(input.trimesterStructure).trim() || 'To be confirmed'
          : current.trimesterStructure,
      studyModes:
        input.studyModes !== undefined ? sanitizeStringArray(input.studyModes) : current.studyModes,
      entryRequirements:
        input.entryRequirements !== undefined
          ? String(input.entryRequirements).trim() || 'To be confirmed'
          : current.entryRequirements,
      tuitionAmountKes: nextTuition,
      tuitionDisplay: formatTuitionDisplay(
        nextTuition,
        input.tuitionDisplay ?? (nextTuition === null ? 'Contact Admissions' : undefined)
      ),
      otherFeesNote:
        input.otherFeesNote !== undefined ? String(input.otherFeesNote).trim() : current.otherFeesNote,
      intakes: sanitizeIntakes(input.intakes, current.intakes),
      admissionsOpen:
        input.admissionsOpen !== undefined ? Boolean(input.admissionsOpen) : current.admissionsOpen,
      modulesByTerm: sanitizeModules(input.modulesByTerm, current.modulesByTerm),
      learningOutcomes:
        input.learningOutcomes !== undefined
          ? sanitizeStringArray(input.learningOutcomes)
          : current.learningOutcomes,
      careerOpportunities:
        input.careerOpportunities !== undefined
          ? sanitizeStringArray(input.careerOpportunities)
          : current.careerOpportunities,
      documents: sanitizeDocuments(input.documents, current.documents),
      faqs: sanitizeFaqs(input.faqs, current.faqs),
      verificationStatus:
        input.verificationStatus === 'VERIFIED' || input.verificationStatus === 'PENDING_REGISTRAR'
          ? input.verificationStatus
          : current.verificationStatus,
      verificationNote:
        input.verificationNote !== undefined
          ? input.verificationNote
            ? String(input.verificationNote).trim()
            : null
          : current.verificationNote,
      featured: input.featured !== undefined ? Boolean(input.featured) : current.featured,
      displayOrder:
        input.displayOrder !== undefined ? Number(input.displayOrder) || current.displayOrder : current.displayOrder,
      showOnPublicWebsite:
        input.showOnPublicWebsite !== undefined
          ? Boolean(input.showOnPublicWebsite)
          : current.showOnPublicWebsite,
      seoTitle: input.seoTitle !== undefined ? String(input.seoTitle).trim() : current.seoTitle,
      seoDescription:
        input.seoDescription !== undefined
          ? String(input.seoDescription).trim()
          : current.seoDescription,
      version: (current.version || 1) + 1,
      updatedById: actor.id,
      updatedByName: actor.fullName,
      updatedAt: new Date().toISOString(),
    };

    list[idx] = updated;
    appendAudit(
      db,
      actor,
      updated.id,
      `${updated.code} — ${updated.title}`,
      'PROGRAMME_UPDATED',
      `Updated programme v${updated.version} (verification: ${updated.verificationStatus}).`
    );
    if (!dbOverride) saveDb(db);
    return updated;
  },

  transitionStatus(
    actor: Pick<AuthenticatedSessionUser, 'id' | 'fullName' | 'role'>,
    id: string,
    action: 'SUBMIT' | 'APPROVE' | 'PUBLISH' | 'ARCHIVE' | 'RETURN_TO_DRAFT',
    dbOverride?: PortalDatabase
  ): WebsiteProgrammeRecord {
    const db = dbOverride ?? getDb();
    const record = ensureProgrammeCatalogue(db).find((p) => p.id === id);
    if (!record) throw new Error('Programme not found.');

    const now = new Date().toISOString();
    const nextStatusMap: Record<typeof action, WebsiteContentStatus> = {
      SUBMIT: 'PENDING_APPROVAL',
      APPROVE: 'PUBLISHED',
      PUBLISH: 'PUBLISHED',
      ARCHIVE: 'ARCHIVED',
      RETURN_TO_DRAFT: 'DRAFT',
    };

    record.status = nextStatusMap[action];
    if (action === 'SUBMIT') {
      record.submittedAt = now;
    } else if (action === 'APPROVE' || action === 'PUBLISH') {
      record.showOnPublicWebsite = true;
      record.publishedAt = now;
      record.approvedAt = record.approvedAt ?? now;
      record.approvedById = actor.id;
      record.approvedByName = actor.fullName;
    } else if (action === 'ARCHIVE') {
      record.showOnPublicWebsite = false;
      record.admissionsOpen = false;
      record.archivedAt = now;
    } else if (action === 'RETURN_TO_DRAFT') {
      record.showOnPublicWebsite = false;
    }

    record.updatedById = actor.id;
    record.updatedByName = actor.fullName;
    record.updatedAt = now;

    appendAudit(
      db,
      actor,
      record.id,
      `${record.code} — ${record.title}`,
      `PROGRAMME_${action}`,
      `Changed status of ${record.code} to ${record.status}.`
    );
    if (!dbOverride) saveDb(db);
    return record;
  },

  updateIntakes(
    actor: Pick<AuthenticatedSessionUser, 'id' | 'fullName' | 'role'>,
    id: string,
    admissionsOpen: boolean,
    intakes?: ProgrammeIntakeOption[],
    dbOverride?: PortalDatabase
  ): WebsiteProgrammeRecord {
    const db = dbOverride ?? getDb();
    const record = ensureProgrammeCatalogue(db).find((p) => p.id === id);
    if (!record) throw new Error('Programme not found.');

    record.admissionsOpen = Boolean(admissionsOpen);
    if (intakes) {
      record.intakes = sanitizeIntakes(intakes, record.intakes);
    }
    record.updatedById = actor.id;
    record.updatedByName = actor.fullName;
    record.updatedAt = new Date().toISOString();

    appendAudit(
      db,
      actor,
      record.id,
      `${record.code} — ${record.title}`,
      'PROGRAMME_INTAKES_UPDATED',
      `Set admissionsOpen=${record.admissionsOpen} for ${record.code}.`
    );
    if (!dbOverride) saveDb(db);
    return record;
  },

  listAuditLogs(limit = 50, dbOverride?: PortalDatabase) {
    const db = dbOverride ?? getDb();
    return db.websiteAuditLogs
      .filter((log) => log.entityType === 'PROGRAMME_CATALOGUE')
      .slice(0, Math.min(200, Math.max(1, limit)));
  },
};
