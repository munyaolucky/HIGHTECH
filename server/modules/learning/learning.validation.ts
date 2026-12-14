import { LearningServiceError } from "./learning.service";

const ISO_DATE_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;

export function objectBody(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new LearningServiceError("A valid JSON object is required.", 400);
  }
  return body as Record<string, unknown>;
}

export function stringField(
  body: Record<string, unknown>,
  name: string,
  options: { required?: boolean; maxLength?: number } = {}
): string | undefined {
  const value = body[name];
  if (value === undefined || value === null) {
    if (options.required) throw new LearningServiceError(`${name} is required.`, 400);
    return undefined;
  }
  if (typeof value !== "string") throw new LearningServiceError(`${name} must be text.`, 400);
  const trimmed = value.trim();
  if (options.required && !trimmed) throw new LearningServiceError(`${name} cannot be empty.`, 400);
  if (options.maxLength && trimmed.length > options.maxLength) {
    throw new LearningServiceError(`${name} exceeds the maximum length.`, 400);
  }
  return trimmed;
}

export function numberField(
  body: Record<string, unknown>,
  name: string,
  options: { required?: boolean; minimum?: number; maximum?: number } = {}
): number | undefined {
  const value = body[name];
  if (value === undefined || value === null) {
    if (options.required) throw new LearningServiceError(`${name} is required.`, 400);
    return undefined;
  }
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new LearningServiceError(`${name} must be a number.`, 400);
  }
  if (options.minimum !== undefined && value < options.minimum) {
    throw new LearningServiceError(`${name} is below the minimum.`, 400);
  }
  if (options.maximum !== undefined && value > options.maximum) {
    throw new LearningServiceError(`${name} exceeds the maximum.`, 400);
  }
  return value;
}

export function dateField(body: Record<string, unknown>, name: string): Date {
  const value = stringField(body, name, { required: true, maxLength: 40 })!;
  if (!ISO_DATE_PATTERN.test(value)) {
    throw new LearningServiceError(`${name} must be an ISO 8601 timestamp with timezone.`, 400);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new LearningServiceError(`${name} is not a valid date.`, 400);
  return date;
}

export function booleanField(
  body: Record<string, unknown>,
  name: string,
  defaultValue = false
): boolean {
  const value = body[name];
  if (value === undefined) return defaultValue;
  if (typeof value !== "boolean") throw new LearningServiceError(`${name} must be true or false.`, 400);
  return value;
}

export function enumField<T extends string>(
  body: Record<string, unknown>,
  name: string,
  allowed: readonly T[]
): T {
  const value = stringField(body, name, { required: true, maxLength: 50 });
  if (!allowed.includes(value as T)) {
    throw new LearningServiceError(`${name} has an unsupported value.`, 400);
  }
  return value as T;
}
