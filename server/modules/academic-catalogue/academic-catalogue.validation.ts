export class CatalogueValidationError extends Error {
  constructor(message: string, public readonly code: string) { super(message); this.name = 'CatalogueValidationError'; }
}

export function validateProgrammeCode(code: string): void {
  if (!/^[A-Z0-9][A-Z0-9_-]{1,19}$/.test(code)) throw new CatalogueValidationError('Programme code must be 2–20 uppercase letters, numbers, hyphens or underscores.', 'INVALID_PROGRAMME_CODE');
}

export function validateUnitCode(code: string): void {
  if (!/^[A-Z0-9][A-Z0-9_-]{1,19}$/.test(code)) throw new CatalogueValidationError('Unit code must be 2–20 uppercase letters, numbers, hyphens or underscores.', 'INVALID_UNIT_CODE');
}

export function validateCreditHours(value: number): void {
  if (!Number.isFinite(value) || value <= 0 || value > 1000) throw new CatalogueValidationError('Credit hours must be greater than zero and within the configured limit.', 'INVALID_CREDIT_HOURS');
}

export function validateCapacity(value: number): void {
  if (!Number.isInteger(value) || value < 1 || value > 10000) throw new CatalogueValidationError('Class capacity must be a positive whole number.', 'INVALID_CAPACITY');
}

export function validateDateRange(from: Date, to: Date | null): void {
  if (Number.isNaN(from.getTime())) throw new CatalogueValidationError('Effective start date is invalid.', 'INVALID_EFFECTIVE_FROM');
  if (to && (Number.isNaN(to.getTime()) || to <= from)) throw new CatalogueValidationError('Effective end date must be after the start date.', 'INVALID_EFFECTIVE_RANGE');
}
