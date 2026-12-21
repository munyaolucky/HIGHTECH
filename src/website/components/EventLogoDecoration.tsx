import React from 'react';

interface EventLogoDecorationProps {
  emoji: string;
  label: string;
}

export default function EventLogoDecoration({
  emoji,
  label,
}: EventLogoDecorationProps) {
  return (
    <span
      className="ml-1 inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
      title={label}
      aria-label={label}
    >
      <span aria-hidden="true">{emoji}</span>
      <span className="hidden sm:inline">{label}</span>
    </span>
  );
}
