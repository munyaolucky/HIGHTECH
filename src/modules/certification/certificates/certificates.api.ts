import type {
  CertificateAuditLog,
  CertificateRecord,
  PublicCertificateVerificationResult,
} from './certificate.types';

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

export const certificatesApi = {
  listMine(): Promise<CertificateRecord[]> {
    return apiJson<CertificateRecord[]>('/api/certificates/me');
  },

  listAll(status?: string): Promise<CertificateRecord[]> {
    const qs = status && status !== 'ALL' ? `?status=${encodeURIComponent(status)}` : '';
    return apiJson<CertificateRecord[]>(`/api/certificates${qs}`);
  },

  getDetail(id: string): Promise<{ certificate: CertificateRecord; auditLogs: CertificateAuditLog[] }> {
    return apiJson(`/api/certificates/${encodeURIComponent(id)}`);
  },

  create(body: Record<string, unknown>): Promise<CertificateRecord> {
    return apiJson<CertificateRecord>('/api/certificates', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  submit(id: string): Promise<CertificateRecord> {
    return apiJson<CertificateRecord>(`/api/certificates/${encodeURIComponent(id)}/submit`, {
      method: 'POST',
    });
  },

  approve(id: string, reason?: string): Promise<CertificateRecord> {
    return apiJson<CertificateRecord>(`/api/certificates/${encodeURIComponent(id)}/approve`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  generate(id: string): Promise<CertificateRecord> {
    return apiJson<CertificateRecord>(`/api/certificates/${encodeURIComponent(id)}/generate`, {
      method: 'POST',
    });
  },

  issue(id: string): Promise<CertificateRecord> {
    return apiJson<CertificateRecord>(`/api/certificates/${encodeURIComponent(id)}/issue`, {
      method: 'POST',
    });
  },

  revoke(id: string, reason: string): Promise<CertificateRecord> {
    return apiJson<CertificateRecord>(`/api/certificates/${encodeURIComponent(id)}/revoke`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  replace(id: string, body: Record<string, unknown>): Promise<{ original: CertificateRecord; replacement: CertificateRecord }> {
    return apiJson(`/api/certificates/${encodeURIComponent(id)}/replace`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  requestCorrection(id: string, note: string): Promise<CertificateRecord> {
    return apiJson<CertificateRecord>(`/api/certificates/${encodeURIComponent(id)}/correction`, {
      method: 'POST',
      body: JSON.stringify({ note }),
    });
  },

  downloadUrl(id: string): string {
    return `/api/certificates/${encodeURIComponent(id)}/download`;
  },

  async verifyPublic(token: string): Promise<PublicCertificateVerificationResult> {
    const res = await fetch(`/api/public/certificates/verify/${encodeURIComponent(token.trim())}`);
    const payload = (await res.json().catch(() => null)) as {
      success?: boolean;
      data?: PublicCertificateVerificationResult;
      error?: { message?: string } | string;
    } | null;
    if (!res.ok || !payload?.data) {
      const msg =
        typeof payload?.error === 'string'
          ? payload.error
          : payload?.error?.message || 'Unable to verify certificate at this time.';
      throw new Error(msg);
    }
    return payload.data;
  },
};
