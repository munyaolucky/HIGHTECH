export type ProgrammeVerificationStatus = 'VERIFIED' | 'PENDING_REGISTRAR';

export type ProgrammeLevelLabel =
  | 'Certificate'
  | 'Diploma'
  | 'Higher Diploma'
  | 'Degree'
  | 'Professional'
  | 'Short Course';

export interface ProgrammeIntakeOption {
  month: string;
  label: string;
  isOpen: boolean;
  deadline?: string | null;
}

export interface ProgrammeModuleTerm {
  trimester: string;
  units: { code?: string; title: string; note?: string }[];
}

export interface ProgrammeDocumentItem {
  id: string;
  title: string;
  category: 'Brochure' | 'Fee Structure' | 'Admission Guide' | 'Course Outline' | 'Other';
  url: string;
}

export interface ProgrammeFaqItem {
  question: string;
  answer: string;
}

export interface PublicProgrammeSummary {
  id: string;
  code: string;
  slug: string;
  title: string;
  level: ProgrammeLevelLabel;
  nqfLevel: string;
  awardingBody: string;
  departmentId: string | null;
  departmentCode: string;
  departmentName: string;
  campusNames: string[];
  shortDescription: string;
  duration: string;
  trimesterStructure: string;
  studyModes: string[];
  entryRequirements: string;
  tuitionAmountKes: number | null;
  tuitionDisplay: string;
  intakes: ProgrammeIntakeOption[];
  admissionsOpen: boolean;
  verificationStatus: ProgrammeVerificationStatus;
  verificationNote: string | null;
  featured: boolean;
  displayOrder: number;
}

export interface PublicProgrammeDetail extends PublicProgrammeSummary {
  overview: string;
  otherFeesNote: string;
  modulesByTerm: ProgrammeModuleTerm[];
  learningOutcomes: string[];
  careerOpportunities: string[];
  documents: ProgrammeDocumentItem[];
  faqs: ProgrammeFaqItem[];
  seoTitle: string;
  seoDescription: string;
}

export interface CmsProgrammeRecord extends PublicProgrammeDetail {
  showOnPublicWebsite: boolean;
  status: 'DRAFT' | 'PENDING_APPROVAL' | 'PUBLISHED' | 'ARCHIVED';
  version: number;
  viewCount: number;
  applyClickCount: number;
  submittedAt: string | null;
  approvedAt: string | null;
  approvedByName: string | null;
  publishedAt: string | null;
  archivedAt: string | null;
  updatedByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicProgrammeListResponse {
  items: PublicProgrammeSummary[];
  total: number;
  facets: {
    levels: string[];
    departments: { id: string; code: string; name: string }[];
    intakes: string[];
    studyModes: string[];
  };
}

export interface CmsProgrammeListResponse {
  items: CmsProgrammeRecord[];
  summary: {
    total: number;
    published: number;
    draft: number;
    pendingApproval: number;
    archived: number;
    pendingRegistrar: number;
    admissionsOpen: number;
  };
  departments: { id: string; code: string; name: string; status: string }[];
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers ?? {}),
    },
    ...init,
  });
  const json = (await res.json().catch(() => null)) as {
    success?: boolean;
    data?: T;
    error?: string;
  } | null;
  if (!res.ok || !json?.success) {
    throw new Error(json?.error || `Request failed (${res.status})`);
  }
  return json.data as T;
}

export const programmeCatalogueApi = {
  listPublic(params: {
    q?: string;
    level?: string;
    department?: string;
    intake?: string;
    studyMode?: string;
    openOnly?: boolean;
  } = {}) {
    const sp = new URLSearchParams();
    if (params.q) sp.set('q', params.q);
    if (params.level && params.level !== 'ALL') sp.set('level', params.level);
    if (params.department && params.department !== 'ALL') sp.set('department', params.department);
    if (params.intake && params.intake !== 'ALL') sp.set('intake', params.intake);
    if (params.studyMode && params.studyMode !== 'ALL') sp.set('studyMode', params.studyMode);
    if (params.openOnly) sp.set('openOnly', 'true');
    const qs = sp.toString();
    return fetchJson<PublicProgrammeListResponse>(
      `/api/website/programmes/public${qs ? `?${qs}` : ''}`
    );
  },

  getPublicBySlug(slug: string, track = true) {
    return fetchJson<PublicProgrammeDetail>(
      `/api/website/programmes/public/${encodeURIComponent(slug)}?track=${track ? 'true' : 'false'}`
    );
  },

  trackApplyClick(slug: string) {
    return fetch(`/api/website/programmes/public/${encodeURIComponent(slug)}/track-apply`, {
      method: 'POST',
      credentials: 'include',
    }).catch(() => undefined);
  },

  listCms(params: { q?: string; status?: string; departmentId?: string; verificationStatus?: string } = {}) {
    const sp = new URLSearchParams();
    if (params.q) sp.set('q', params.q);
    if (params.status && params.status !== 'ALL') sp.set('status', params.status);
    if (params.departmentId && params.departmentId !== 'ALL') sp.set('departmentId', params.departmentId);
    if (params.verificationStatus && params.verificationStatus !== 'ALL') {
      sp.set('verificationStatus', params.verificationStatus);
    }
    const qs = sp.toString();
    return fetchJson<CmsProgrammeListResponse>(
      `/api/website/programmes${qs ? `?${qs}` : ''}`
    );
  },

  createProgramme(payload: Partial<CmsProgrammeRecord>) {
    return fetchJson<CmsProgrammeRecord>('/api/website/programmes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateProgramme(id: string, payload: Partial<CmsProgrammeRecord>) {
    return fetchJson<CmsProgrammeRecord>(`/api/website/programmes/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  transition(
    id: string,
    action: 'submit' | 'approve' | 'publish' | 'archive' | 'return-to-draft'
  ) {
    return fetchJson<CmsProgrammeRecord>(
      `/api/website/programmes/${encodeURIComponent(id)}/${action}`,
      { method: 'POST' }
    );
  },

  updateIntakes(id: string, admissionsOpen: boolean, intakes?: ProgrammeIntakeOption[]) {
    return fetchJson<CmsProgrammeRecord>(
      `/api/website/programmes/${encodeURIComponent(id)}/intakes`,
      {
        method: 'POST',
        body: JSON.stringify({ admissionsOpen, intakes }),
      }
    );
  },
};
