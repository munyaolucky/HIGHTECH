import type {
  CreateAssetInput,
  CreateEventInput,
  UpdateEventInput,
  UpsertMotivationInput,
  UpsertThemeInput,
  UpsertWelcomeInput,
} from './events.api.types.ts';

export const EVENT_CATEGORIES = [
  'NATIONAL',
  'INTERNATIONAL',
  'RELIGIOUS',
  'CULTURAL',
  'ACADEMIC',
  'COLLEGE',
  'PERSONAL',
  'SPORTS',
  'AWARENESS',
  'SEASONAL',
] as const;

export const EVENT_DATE_RULES = [
  'FIXED',
  'EASTER_RELATIVE',
  'MANUAL',
  'NTH_WEEKDAY',
  'LAST_WEEKDAY',
  'ISLAMIC_MANUAL',
] as const;

export const EVENT_STATUSES = [
  'DRAFT',
  'SCHEDULED',
  'ACTIVE',
  'PAUSED',
  'COMPLETED',
  'CANCELLED',
] as const;

export const EVENT_AUDIENCES = [
  'ALL',
  'STUDENT',
  'PARENT',
  'LECTURER',
  'ADMIN',
  'PRINCIPAL',
  'REGISTRAR',
  'FINANCE_OFFICER',
  'HR',
  'LIBRARIAN',
  'GUEST',
] as const;

export const EVENT_ANIMATIONS = [
  'NONE',
  'SNOW',
  'CONFETTI',
  'FIREWORKS',
  'HEARTS',
  'FLOWERS',
  'LIGHTS',
  'STARS',
  'BALLOONS',
  'LEAVES',
  'GRADUATION',
  'CULTURAL',
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isDateKey(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validString(value: unknown, min: number, max: number): value is string {
  return (
    typeof value === 'string' &&
    value.trim().length >= min &&
    value.trim().length <= max
  );
}

function validBoolean(value: unknown): value is boolean {
  return typeof value === 'boolean';
}

function validPriority(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 100;
}

function validEnum<T extends readonly string[]>(value: unknown, allowed: T): value is T[number] {
  return typeof value === 'string' && allowed.includes(value);
}

function validAudiences(value: unknown): value is string[] {
  if (!Array.isArray(value) || value.length === 0) return false;
  return value.every((item) => validEnum(item, EVENT_AUDIENCES));
}

export function isValidHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value.trim());
}

export function isSafeAssetOrHttpUrl(value: unknown): boolean {
  if (value === undefined || value === null || value === '') return true;
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (trimmed.length > 500) return false;
  // Block javascript:, vbscript:, data:text/html etc.
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('vbscript:') || lower.startsWith('data:')) {
    return false;
  }
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export interface ValidationResult<T> {
  valid: boolean;
  value?: T;
  errors: string[];
}

export function validateCreateEvent(body: unknown): ValidationResult<CreateEventInput> {
  const errors: string[] = [];

  if (!isRecord(body)) {
    return { valid: false, errors: ['Request body must be an object.'] };
  }

  if (!validString(body.title, 3, 150)) {
    errors.push('Title must contain 3-150 characters.');
  }

  if (
    !validString(body.slug, 3, 180) ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(body.slug ?? ''))
  ) {
    errors.push('Slug must contain lowercase letters, numbers and hyphens.');
  }

  if (!validEnum(body.category, EVENT_CATEGORIES)) {
    errors.push('Invalid event category.');
  }

  if (!validEnum(body.dateRule, EVENT_DATE_RULES)) {
    errors.push('Invalid event date rule.');
  }

  if (!isDateKey(body.startDate)) {
    errors.push('Start date must be a valid YYYY-MM-DD date.');
  }

  if (!isDateKey(body.endDate)) {
    errors.push('End date must be a valid YYYY-MM-DD date.');
  }

  if (isDateKey(body.startDate) && isDateKey(body.endDate) && body.startDate > body.endDate) {
    errors.push('End date cannot be before start date.');
  }

  if (!validPriority(body.priority)) {
    errors.push('Priority must be an integer from 0 to 100.');
  }

  if (!validEnum(body.status, EVENT_STATUSES)) {
    errors.push('Invalid event status.');
  }

  if (!validAudiences(body.audiences)) {
    errors.push('Select at least one valid audience.');
  }

  const booleanFields = [
    'annual',
    'showOnWebsite',
    'showOnStudentPortal',
    'showOnStaffPortal',
    'showOnMobile',
    'showWelcome',
    'showLoadingScreen',
  ] as const;

  for (const field of booleanFields) {
    if (!validBoolean(body[field])) {
      errors.push(`${field} must be true or false.`);
    }
  }

  if (body.description !== undefined && !validString(body.description, 0, 5000)) {
    errors.push('Description must not exceed 5000 characters.');
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: [],
    value: body as unknown as CreateEventInput,
  };
}

export function validateUpdateEvent(body: unknown): ValidationResult<UpdateEventInput> {
  const errors: string[] = [];

  if (!isRecord(body)) {
    return { valid: false, errors: ['Request body must be an object.'] };
  }

  const allowedFields = new Set([
    'title',
    'slug',
    'description',
    'category',
    'dateRule',
    'startDate',
    'endDate',
    'annual',
    'priority',
    'status',
    'audiences',
    'showOnWebsite',
    'showOnStudentPortal',
    'showOnStaffPortal',
    'showOnMobile',
    'showWelcome',
    'showLoadingScreen',
    'allowCombinedTheme',
    'metadata',
  ]);

  for (const key of Object.keys(body)) {
    if (!allowedFields.has(key)) {
      errors.push(`Unknown field: ${key}`);
    }
  }

  if (Object.keys(body).length === 0) {
    errors.push('At least one field must be supplied.');
  }

  if (body.title !== undefined && !validString(body.title, 3, 150)) {
    errors.push('Invalid title.');
  }

  if (
    body.slug !== undefined &&
    (!validString(body.slug, 3, 180) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(body.slug)))
  ) {
    errors.push('Invalid slug.');
  }

  if (body.category !== undefined && !validEnum(body.category, EVENT_CATEGORIES)) {
    errors.push('Invalid category.');
  }

  if (body.dateRule !== undefined && !validEnum(body.dateRule, EVENT_DATE_RULES)) {
    errors.push('Invalid date rule.');
  }

  if (body.startDate !== undefined && !isDateKey(body.startDate)) {
    errors.push('Invalid start date.');
  }

  if (body.endDate !== undefined && !isDateKey(body.endDate)) {
    errors.push('Invalid end date.');
  }

  if (
    body.startDate !== undefined &&
    body.endDate !== undefined &&
    isDateKey(body.startDate) &&
    isDateKey(body.endDate) &&
    body.startDate > body.endDate
  ) {
    errors.push('End date cannot be before start date.');
  }

  if (body.priority !== undefined && !validPriority(body.priority)) {
    errors.push('Invalid priority.');
  }

  if (body.status !== undefined && !validEnum(body.status, EVENT_STATUSES)) {
    errors.push('Invalid status.');
  }

  if (body.audiences !== undefined && !validAudiences(body.audiences)) {
    errors.push('Invalid audiences.');
  }

  const booleanFields = [
    'annual',
    'showOnWebsite',
    'showOnStudentPortal',
    'showOnStaffPortal',
    'showOnMobile',
    'showWelcome',
    'showLoadingScreen',
    'allowCombinedTheme',
  ] as const;

  for (const field of booleanFields) {
    if (body[field] !== undefined && !validBoolean(body[field])) {
      errors.push(`${field} must be a boolean.`);
    }
  }

  if (body.description !== undefined && !validString(body.description, 0, 5000)) {
    errors.push('Description is too long.');
  }

  return errors.length
    ? { valid: false, errors }
    : { valid: true, errors: [], value: body as UpdateEventInput };
}

export function validateUpsertTheme(body: unknown): ValidationResult<UpsertThemeInput> {
  const errors: string[] = [];
  if (!isRecord(body)) {
    return { valid: false, errors: ['Theme payload must be an object.'] };
  }
  if (!validString(body.eventId, 2, 120)) errors.push('eventId is required.');
  if (!validString(body.name, 2, 120)) errors.push('Theme name must contain 2-120 characters.');
  if (!validString(body.themeType, 2, 60)) errors.push('themeType is required.');
  if (!isValidHexColor(body.primaryColor)) errors.push('primaryColor must be a valid hex color.');
  if (!isValidHexColor(body.secondaryColor)) errors.push('secondaryColor must be a valid hex color.');
  if (!isValidHexColor(body.accentColor)) errors.push('accentColor must be a valid hex color.');
  if (body.backgroundColor !== undefined && !isValidHexColor(body.backgroundColor)) {
    errors.push('backgroundColor must be a valid hex color.');
  }
  if (body.textColor !== undefined && !isValidHexColor(body.textColor)) {
    errors.push('textColor must be a valid hex color.');
  }
  if (!validEnum(body.animation ?? 'NONE', EVENT_ANIMATIONS)) {
    errors.push('Invalid animation type.');
  }
  if (typeof body.animationEnabled !== 'boolean') errors.push('animationEnabled must be a boolean.');
  if (typeof body.snowEnabled !== 'boolean') errors.push('snowEnabled must be a boolean.');
  if (typeof body.musicEnabled !== 'boolean') errors.push('musicEnabled must be a boolean.');

  for (const urlField of ['faviconAsset', 'bannerAsset', 'backgroundAsset'] as const) {
    if (!isSafeAssetOrHttpUrl(body[urlField])) {
      errors.push(`${urlField} must be a safe relative or HTTP(S) path.`);
    }
  }

  return errors.length
    ? { valid: false, errors }
    : {
        valid: true,
        errors: [],
        value: {
          ...(body as unknown as UpsertThemeInput),
          animation: (body.animation ?? 'NONE') as UpsertThemeInput['animation'],
        },
      };
}

export function validateUpsertWelcome(body: unknown): ValidationResult<UpsertWelcomeInput> {
  const errors: string[] = [];
  if (!isRecord(body)) return { valid: false, errors: ['Welcome message payload must be an object.'] };
  if (!validString(body.title, 2, 140)) errors.push('Title must be 2-140 characters.');
  if (!validString(body.message, 5, 1000)) errors.push('Message must be 5-1000 characters.');
  if (!validString(body.language ?? 'en', 2, 10)) errors.push('Invalid language code.');
  if (!validAudiences(body.audienceRoles ?? ['ALL'])) errors.push('Invalid audienceRoles.');
  if (!validPriority(body.priority ?? 50)) errors.push('Priority must be 0-100.');
  if (body.startDate && !isDateKey(body.startDate)) errors.push('Invalid startDate.');
  if (body.endDate && !isDateKey(body.endDate)) errors.push('Invalid endDate.');
  if (body.startDate && body.endDate && String(body.startDate) > String(body.endDate)) {
    errors.push('endDate cannot be before startDate.');
  }

  return errors.length
    ? { valid: false, errors }
    : {
        valid: true,
        errors: [],
        value: {
          id: typeof body.id === 'string' ? body.id : undefined,
          eventId: typeof body.eventId === 'string' && body.eventId ? body.eventId : null,
          title: String(body.title).trim(),
          message: String(body.message).trim(),
          language: String(body.language ?? 'en').trim().toLowerCase(),
          audienceRoles: (body.audienceRoles as string[] | undefined) ?? ['ALL'],
          greetingType: String(body.greetingType ?? 'GENERAL'),
          priority: Number(body.priority ?? 50),
          startDate: body.startDate ? String(body.startDate) : null,
          endDate: body.endDate ? String(body.endDate) : null,
          isActive: typeof body.isActive === 'boolean' ? body.isActive : true,
          dismissible: typeof body.dismissible === 'boolean' ? body.dismissible : true,
          displayDurationMs: Number(body.displayDurationMs ?? 0),
        },
      };
}

export function validateUpsertMotivation(body: unknown): ValidationResult<UpsertMotivationInput> {
  const errors: string[] = [];
  if (!isRecord(body)) return { valid: false, errors: ['Motivation payload must be an object.'] };
  if (!validString(body.title, 2, 140)) errors.push('Title must be 2-140 characters.');
  if (!validString(body.message, 5, 1000)) errors.push('Message must be 5-1000 characters.');
  if (!validString(body.category, 2, 60)) errors.push('Category is required.');
  if (!validAudiences(body.audienceRoles ?? ['ALL'])) errors.push('Invalid audienceRoles.');
  if (!isSafeAssetOrHttpUrl(body.sourceUrl)) errors.push('sourceUrl is unsafe or malformed.');

  const weight = Number(body.displayWeight ?? 1);
  if (!Number.isInteger(weight) || weight < 1 || weight > 100) {
    errors.push('displayWeight must be an integer between 1 and 100.');
  }

  return errors.length
    ? { valid: false, errors }
    : {
        valid: true,
        errors: [],
        value: {
          id: typeof body.id === 'string' ? body.id : undefined,
          title: String(body.title).trim(),
          message: String(body.message).trim(),
          category: String(body.category).trim().toUpperCase(),
          audienceRoles: (body.audienceRoles as string[] | undefined) ?? ['ALL'],
          language: String(body.language ?? 'en').trim().toLowerCase(),
          attribution: typeof body.attribution === 'string' ? body.attribution.trim() : null,
          sourceUrl: typeof body.sourceUrl === 'string' ? body.sourceUrl.trim() : null,
          eventId: typeof body.eventId === 'string' && body.eventId ? body.eventId : null,
          activeFrom: isDateKey(body.activeFrom) ? body.activeFrom : null,
          activeUntil: isDateKey(body.activeUntil) ? body.activeUntil : null,
          isActive: typeof body.isActive === 'boolean' ? body.isActive : true,
          displayWeight: weight,
        },
      };
}

export function validateCreateAsset(body: unknown): ValidationResult<CreateAssetInput> {
  const errors: string[] = [];
  if (!isRecord(body)) return { valid: false, errors: ['Asset payload must be an object.'] };
  if (!validString(body.name, 2, 120)) errors.push('Asset name is required.');
  if (!validString(body.assetType, 2, 60)) errors.push('assetType is required.');
  if (!validString(body.storageKey, 2, 240) || !isSafeAssetOrHttpUrl(body.storageKey)) {
    errors.push('storageKey must be a safe storage key or path.');
  }
  if (!validString(body.mimeType, 3, 120)) errors.push('mimeType is required.');
  const size = Number(body.fileSize);
  if (!Number.isFinite(size) || size <= 0 || size > 15_000_000) {
    errors.push('fileSize must be between 1 byte and 15 MB.');
  }
  return errors.length
    ? { valid: false, errors }
    : {
        valid: true,
        errors: [],
        value: {
          eventId: typeof body.eventId === 'string' ? body.eventId : null,
          themeId: typeof body.themeId === 'string' ? body.themeId : null,
          name: String(body.name).trim(),
          assetType: String(body.assetType).trim(),
          storageKey: String(body.storageKey).trim(),
          mimeType: String(body.mimeType).trim(),
          fileSize: Math.round(size),
          width: typeof body.width === 'number' ? body.width : null,
          height: typeof body.height === 'number' ? body.height : null,
          altText: typeof body.altText === 'string' ? body.altText.trim() : null,
        },
      };
}
