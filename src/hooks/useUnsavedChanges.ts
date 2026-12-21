import { useEffect } from 'react';

const DEFAULT_MESSAGE = 'You have unsaved changes. Are you sure you want to leave?';

/**
 * Registers a browser beforeunload prompt whenever a form has unsaved edits.
 * Safe under SSR and Node test environments.
 */
export function useUnsavedChanges(isDirty: boolean, message: string = DEFAULT_MESSAGE): void {
  useEffect(() => {
    if (!isDirty || typeof window === 'undefined') return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // Required by Chromium and Safari to trigger the native leave confirmation dialog.
      event.returnValue = message;
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty, message]);
}
