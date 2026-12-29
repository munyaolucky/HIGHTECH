export interface SelectableProgrammeOption {
  id: string;
  code: string;
  title: string;
  departmentName: string;
  admissionsOpen?: boolean;
  campusNames?: string[];
  studyModes?: string[];
}

export interface ProgrammeSelectionResolution {
  selected: SelectableProgrammeOption | null;
  error: string | null;
  requestedCode: string | null;
}

/**
 * Resolves a `?programmeCode=...` URL parameter safely against the canonical
 * published programme catalogue. Never trusts arbitrary URL programme names.
 */
export function resolveProgrammeSelection(
  catalogue: SelectableProgrammeOption[],
  search: string
): ProgrammeSelectionResolution {
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  const rawCode = (params.get('programmeCode') || '').trim().toUpperCase();

  if (!rawCode) {
    return { selected: null, error: null, requestedCode: null };
  }

  const matched = catalogue.find((item) => item.code.trim().toUpperCase() === rawCode);
  if (!matched) {
    return {
      selected: null,
      error: `Programme code "${rawCode}" is not currently available in the online catalogue. Please choose an available programme below.`,
      requestedCode: rawCode,
    };
  }

  if (matched.admissionsOpen === false) {
    return {
      selected: matched,
      error: `Admissions for "${matched.title}" (${matched.code}) are currently closed. Please select an open programme or contact Admissions.`,
      requestedCode: rawCode,
    };
  }

  return { selected: matched, error: null, requestedCode: rawCode };
}
