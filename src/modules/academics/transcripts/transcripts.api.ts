import type {
  AcademicTranscript,
  GradingScheme,
  PublicTranscriptVerificationResult,
  TranscriptAuditLog,
} from './transcript.types';

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });
  const payload = (await res.json().catch(() => null)) as {
    success?: boolean;
    data?: T;
    error?: { message?: string } | string;
  } | null;
  if (!res.ok || !payload?.success) {
    const msg =
      typeof payload?.error === 'string'
        ? payload.error
        : payload?.error?.message || `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return payload.data as T;
}

export const transcriptsApi = {
  listGradingSchemes(): Promise<GradingScheme[]> {
    return apiJson<GradingScheme[]>('/api/academics/transcripts/grading-schemes');
  },

  createGradingScheme(body: Record<string, unknown>): Promise<GradingScheme> {
    return apiJson<GradingScheme>('/api/academics/transcripts/grading-schemes', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  updateGradingScheme(id: string, body: Record<string, unknown>): Promise<GradingScheme> {
    return apiJson<GradingScheme>(
      `/api/academics/transcripts/grading-schemes/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(body) }
    );
  },

  listMine(): Promise<AcademicTranscript[]> {
    return apiJson<AcademicTranscript[]>('/api/academics/transcripts/me');
  },

  listAll(status?: string): Promise<AcademicTranscript[]> {
    const qs = status && status !== 'ALL' ? `?status=${encodeURIComponent(status)}` : '';
    return apiJson<AcademicTranscript[]>(`/api/academics/transcripts${qs}`);
  },

  getDetail(id: string): Promise<{ transcript: AcademicTranscript; auditLogs: TranscriptAuditLog[] }> {
    return apiJson(`/api/academics/transcripts/${encodeURIComponent(id)}`);
  },

  request(body: Record<string, unknown>): Promise<AcademicTranscript> {
    return apiJson<AcademicTranscript>('/api/academics/transcripts/request', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  prepare(id: string, body: Record<string, unknown>): Promise<AcademicTranscript> {
    return apiJson<AcademicTranscript>(
      `/api/academics/transcripts/${encodeURIComponent(id)}/prepare`,
      { method: 'POST', body: JSON.stringify(body) }
    );
  },

  approve(id: string, reason?: string): Promise<AcademicTranscript> {
    return apiJson<AcademicTranscript>(
      `/api/academics/transcripts/${encodeURIComponent(id)}/approve`,
      { method: 'POST', body: JSON.stringify({ reason }) }
    );
  },

  issue(id: string): Promise<AcademicTranscript> {
    return apiJson<AcademicTranscript>(
      `/api/academics/transcripts/${encodeURIComponent(id)}/issue`,
      { method: 'POST' }
    );
  },

  revoke(id: string, reason: string): Promise<AcademicTranscript> {
    return apiJson<AcademicTranscript>(
      `/api/academics/transcripts/${encodeURIComponent(id)}/revoke`,
      { method: 'POST', body: JSON.stringify({ reason }) }
    );
  },

  requestCorrection(id: string, note: string): Promise<AcademicTranscript> {
    return apiJson<AcademicTranscript>(
      `/api/academics/transcripts/${encodeURIComponent(id)}/correction`,
      { method: 'POST', body: JSON.stringify({ note }) }
    );
  },

  downloadUrl(id: string): string {
    return `/api/academics/transcripts/${encodeURIComponent(id)}/download`;
  },

  async verifyPublic(token: string): Promise<PublicTranscriptVerificationResult> {
    const res = await fetch(`/api/public/transcripts/verify/${encodeURIComponent(token.trim())}`);
    const payload = (await res.json().catch(() => null)) as {
      success?: boolean;
      data?: PublicTranscriptVerificationResult;
      error?: { message?: string } | string;
    } | null;
    if (!res.ok || !payload?.data) {
      const msg =
        typeof payload?.error === 'string'
          ? payload.error
          : payload?.error?.message || 'Unable to verify transcript at this time.';
      throw new Error(msg);
    }
    return payload.data;
  },
};
