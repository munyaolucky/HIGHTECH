export interface PortalApiResult<T = unknown> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
}

export async function portalApiJson<T = unknown>(
  url: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
    body?: unknown;
  } = {}
): Promise<PortalApiResult<T>> {
  try {
    const res = await fetch(url, {
      method: options.method ?? 'GET',
      credentials: 'include',
      headers: options.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        ok: res.ok,
        status: res.status,
        error: res.ok ? undefined : `Request failed (${res.status})`,
      };
    }
    const payload = (await res.json()) as { success?: boolean; data?: T; error?: string };
    return {
      ok: res.ok && payload.success !== false,
      status: res.status,
      data: payload.data,
      error: payload.error,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      error: err instanceof Error ? err.message : 'Network error',
    };
  }
}
