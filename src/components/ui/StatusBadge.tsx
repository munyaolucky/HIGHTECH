export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export interface StatusBadgeProps {
  tone?: StatusTone;
  label?: string;
  status?: string;
  className?: string;
}

function inferTone(text: string): StatusTone {
  const norm = text.trim().toLowerCase();
  if (
    norm.includes('approved') ||
    norm.includes('verified') ||
    norm.includes('active') ||
    norm.includes('completed') ||
    norm.includes('graduated') ||
    norm.includes('compliant') ||
    norm.includes('paid') ||
    norm.includes('issued') ||
    norm.includes('healthy') ||
    norm.includes('passed')
  ) {
    return 'success';
  }
  if (
    norm.includes('pending') ||
    norm.includes('warning') ||
    norm.includes('incomplete') ||
    norm.includes('in_progress') ||
    norm.includes('in progress') ||
    norm.includes('expir') ||
    norm.includes('open')
  ) {
    return 'warning';
  }
  if (
    norm.includes('rejected') ||
    norm.includes('returned') ||
    norm.includes('suspended') ||
    norm.includes('revoked') ||
    norm.includes('terminated') ||
    norm.includes('overdue') ||
    norm.includes('fail') ||
    norm.includes('urgent') ||
    norm.includes('danger')
  ) {
    return 'danger';
  }
  if (
    norm.includes('review') ||
    norm.includes('invited') ||
    norm.includes('submitted') ||
    norm.includes('scheduled') ||
    norm.includes('info')
  ) {
    return 'info';
  }
  return 'neutral';
}

export function StatusBadge({
  tone,
  label,
  status,
  className = '',
}: StatusBadgeProps) {
  const display = label ?? status ?? 'Unknown';
  const resolvedTone = tone ?? inferTone(display);

  return (
    <span className={`ht-badge ht-badge--${resolvedTone} ${className}`.trim()}>
      <span className="ht-badge__dot" aria-hidden="true" />
      <span>{display.replaceAll('_', ' ')}</span>
    </span>
  );
}
