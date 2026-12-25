export async function parseJsonSafely<T = Record<string, unknown>>(
  response: Response
): Promise<T | null> {
  const text = await response.text().catch(() => '');
  if (!text) return null;
  const trimmed = text.trim();
  if (!trimmed || trimmed.startsWith('<')) return null;
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    return null;
  }
}

export async function readJsonOrThrow<T = Record<string, unknown>>(
  response: Response,
  fallbackMessage?: string
): Promise<T> {
  const parsed = await parseJsonSafely<
    T & { success?: boolean; error?: string; message?: string }
  >(response);
  if (!response.ok || !parsed) {
    throw new Error(
      parsed?.error ||
        parsed?.message ||
        fallbackMessage ||
        `Request failed (${response.status}). Please try again.`
    );
  }
  return parsed;
}
