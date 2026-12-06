export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly details?: unknown;

  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

export async function apiRequest<T>(
  url: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const { method = 'GET', body, signal, headers = {} } = options;

  let res: Response;
  try {
    res = await fetch(url, {
      method,
      credentials: 'include',
      signal,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new ApiError(
      'Unable to reach the server. Check your connection and retry.',
      0,
      'NETWORK_ERROR'
    );
  }

  const contentType = res.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const payload = isJson ? await res.json().catch(() => null) : null;

  if (!res.ok) {
    const message =
      (payload && typeof payload === 'object' && ('error' in payload || 'message' in payload)
        ? String((payload as { error?: string; message?: string }).error || (payload as { message?: string }).message)
        : null) ||
      (res.status === 401
        ? 'Your session has expired. Please sign in again.'
        : res.status === 403
          ? 'You do not have permission to perform this action.'
          : res.status === 404
            ? 'The requested resource was not found.'
            : res.status >= 500
              ? 'Server error while processing the request.'
              : `Request failed with status ${res.status}.`);

    const code =
      payload && typeof payload === 'object' && 'code' in payload
        ? String((payload as { code?: string }).code)
        : undefined;

    throw new ApiError(message, res.status, code, payload);
  }

  return payload as T;
}
