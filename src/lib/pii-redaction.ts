const REDACTION_PATTERNS: Array<[RegExp, string, string]> = [
  [/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, 'Email address', '[REDACTED_EMAIL]'],
  [/\b(?:\+?254|0)[17]\d{8}\b/g, 'Kenyan phone number', '[REDACTED_PHONE]'],
  [/\bHCA\/[A-Z]{2,10}(?:\/[A-Z0-9-]{2,}){1,4}\b/gi, 'College registration reference', '[REDACTED_REFERENCE]'],
  [/\b\d{7,9}\b/g, 'ID or numeric identifier', '[REDACTED_ID]'],
];

export function redactSensitiveInput(raw: string): {
  redacted: string;
  redactionsApplied: string[];
} {
  let redacted = raw;
  const redactionsApplied: string[] = [];

  for (const [pattern, label, replacement] of REDACTION_PATTERNS) {
    const next = redacted.replace(pattern, replacement);
    if (next !== redacted) redactionsApplied.push(label);
    redacted = next;
  }

  return { redacted, redactionsApplied };
}

export function isPersonalDataLookup(query: string): boolean {
  const normalized = query.toLowerCase();
  const asksAboutOwnData = /\b(?:my|mine|me|show|check)\b/.test(normalized);
  const asksForSensitiveRecord =
    /\b(?:grades?|marks?|salary|invoice|fee balance|password)\b/.test(normalized);

  return asksAboutOwnData && asksForSensitiveRecord;
}
