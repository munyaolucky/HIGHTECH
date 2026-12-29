import type { PortalDatabase } from '../../data/store.ts';
import { ensureProgrammeCatalogue } from '../website/programmeCatalogue.service.ts';

export interface ProgrammeValidationInput {
  programmeCode?: string | null;
  programmeName?: string | null;
  departmentName?: string | null;
  campusName?: string | null;
  studyMode?: string | null;
  intakeName?: string | null;
}

export interface ProgrammeValidationResult {
  valid: boolean;
  error?: string;
  canonical?: {
    programmeCode?: string;
    programmeName: string;
    departmentName?: string;
  };
}

/**
 * Validates online admissions programme selection against the central published
 * programme catalogue when a programmeCode is provided (or matches an existing
 * catalogue code). Prevents arbitrary tampered URL names, closed/unpublished
 * programmes, invalid campuses, and unsupported study modes.
 */
export function validateApplicationProgramme(
  input: ProgrammeValidationInput,
  db: PortalDatabase
): ProgrammeValidationResult {
  const rawCode = String(input.programmeCode ?? '').trim().toUpperCase();
  const rawName = String(input.programmeName ?? '').trim();
  const rawCampus = String(input.campusName ?? '').trim();
  const rawMode = String(input.studyMode ?? '').trim();
  const rawIntake = String(input.intakeName ?? '').trim().toLowerCase();

  const catalogue = ensureProgrammeCatalogue(db);
  const match = rawCode
    ? catalogue.find((p) => p.code.toUpperCase() === rawCode)
    : undefined;

  if (rawCode && !match) {
    return {
      valid: false,
      error: `Programme code "${rawCode}" was not found in the official programme catalogue.`,
    };
  }

  if (match) {
    if (match.status !== 'PUBLISHED' || !match.showOnPublicWebsite) {
      return {
        valid: false,
        error: `Applications for "${match.title}" (${match.code}) are not currently published.`,
      };
    }
    if (!match.admissionsOpen) {
      return {
        valid: false,
        error: `Admissions for "${match.title}" (${match.code}) are currently closed.`,
      };
    }
    if (rawCampus && match.campusNames.length > 0) {
      const campusNorm = rawCampus.toLowerCase();
      const allowed = match.campusNames.some(
        (c) =>
          c.toLowerCase() === 'all campuses' ||
          c.toLowerCase() === campusNorm ||
          campusNorm.includes(c.toLowerCase()) ||
          c.toLowerCase().includes(campusNorm)
      );
      if (!allowed) {
        return {
          valid: false,
          error: `"${match.title}" (${match.code}) is not offered at "${rawCampus}". Available campuses: ${match.campusNames.join(', ')}.`,
        };
      }
    }
    if (
      rawMode &&
      match.studyModes.length > 0 &&
      !match.studyModes.includes('To be confirmed')
    ) {
      const modeNorm = rawMode.toLowerCase();
      const modeAllowed = match.studyModes.some(
        (m) => m.toLowerCase() === modeNorm || modeNorm.includes(m.toLowerCase())
      );
      if (!modeAllowed) {
        return {
          valid: false,
          error: `Study mode "${rawMode}" is not offered for "${match.title}" (${match.code}). Available modes: ${match.studyModes.join(', ')}.`,
        };
      }
    }
    if (rawIntake && match.intakes.length > 0) {
      const matchedIntake = match.intakes.find((i) =>
        rawIntake.includes(i.month.toLowerCase())
      );
      if (matchedIntake && !matchedIntake.isOpen) {
        return {
          valid: false,
          error: `The ${matchedIntake.month} intake for "${match.title}" (${match.code}) is currently closed.`,
        };
      }
    }

    return {
      valid: true,
      canonical: {
        programmeCode: match.code,
        programmeName: match.title,
        departmentName: match.departmentName,
      },
    };
  }

  return {
    valid: true,
    canonical: {
      programmeName: rawName,
      departmentName: input.departmentName ? String(input.departmentName).trim() : undefined,
    },
  };
}
