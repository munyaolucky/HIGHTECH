import { hasPermissionOrBackendAlias } from '../config/navigationTree';

export type Permission = string;

export function hasPermission(
  granted: ReadonlySet<string> | readonly string[],
  required?: Permission | readonly Permission[]
): boolean {
  if (!required || (Array.isArray(required) && required.length === 0)) {
    return true;
  }

  const list = Array.isArray(granted) ? granted : Array.from(granted);
  const set = granted instanceof Set ? granted : new Set(list);

  if (set.has('*')) {
    return true;
  }

  const reqs = Array.isArray(required) ? required : [required];
  return reqs.some((perm) => set.has(perm) || hasPermissionOrBackendAlias(list, perm));
}

export function hasAnyPermission(
  granted: ReadonlySet<string> | readonly string[],
  required: readonly Permission[]
): boolean {
  return hasPermission(granted, required);
}

export function hasAllPermissions(
  granted: ReadonlySet<string> | readonly string[],
  required: readonly Permission[]
): boolean {
  if (required.length === 0) return true;
  const list = Array.isArray(granted) ? granted : Array.from(granted);
  const set = granted instanceof Set ? granted : new Set(list);
  if (set.has('*')) return true;
  return required.every((perm) => set.has(perm) || hasPermissionOrBackendAlias(list, perm));
}
