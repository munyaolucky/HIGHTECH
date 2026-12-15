const canUseStorage = () => typeof window !== "undefined" && typeof window.localStorage !== "undefined";

export function getStoredBoolean(key: string): boolean | null {
  try {
    if (!canUseStorage()) return null;
    const v = window.localStorage.getItem(key);
    return v === null ? null : v === "true";
  } catch { return null; }
}

export function setStoredBoolean(key: string, value: boolean | null): void {
  try {
    if (!canUseStorage()) return;
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, String(value));
  } catch { /* storage unavailable */ }
}

export function getStoredString(key: string): string | null {
  try { return canUseStorage() ? window.localStorage.getItem(key) : null; } catch { return null; }
}

export function setStoredString(key: string, value: string | null): void {
  try {
    if (!canUseStorage()) return;
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch { /* storage unavailable */ }
}

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)").matches : false;
}
