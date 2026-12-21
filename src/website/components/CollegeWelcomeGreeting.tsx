import React from 'react';
import type { TimeGreeting } from '../lib/celebrations';

interface CollegeWelcomeGreetingProps {
  greeting: TimeGreeting;
}

export default function CollegeWelcomeGreeting({
  greeting,
}: CollegeWelcomeGreetingProps) {
  return (
    <div className="flex items-center gap-3">
      <div
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-2xl dark:bg-blue-950/50"
        aria-hidden="true"
      >
        {greeting.emoji}
      </div>

      <div>
        <p className="text-sm font-extrabold text-slate-900 dark:text-white">
          {greeting.title}
        </p>

        <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {greeting.message}
        </p>
      </div>
    </div>
  );
}
