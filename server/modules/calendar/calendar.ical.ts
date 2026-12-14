import type { UnifiedCalendarItem } from './calendar.types.ts';

function escapeICalText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
}

function formatICalDate(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

function foldLine(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = '';
  let currentBytes = 0;
  for (const character of line) {
    const size = encoder.encode(character).length;
    if (currentBytes + size > 73 && current) {
      parts.push(current);
      current = ` ${character}`;
      currentBytes = 1 + size;
    } else {
      current += character;
      currentBytes += size;
    }
  }
  if (current) parts.push(current);
  return parts.join('\r\n');
}

export function buildICalendar(events: UnifiedCalendarItem[]): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//HI-TECH College//College Calendar//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const event of events) {
    lines.push('BEGIN:VEVENT', `UID:${escapeICalText(event.id)}@hightechcollege`, `DTSTAMP:${formatICalDate(new Date())}`, `DTSTART:${formatICalDate(event.startsAt)}`, `DTEND:${formatICalDate(event.endsAt)}`, `SUMMARY:${escapeICalText(event.title)}`, `DESCRIPTION:${escapeICalText(event.description ?? '')}`, `LOCATION:${escapeICalText(event.venue ?? '')}`, `STATUS:${event.status === 'CANCELLED' ? 'CANCELLED' : 'CONFIRMED'}`, 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}
