import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';

export interface OfflineIndicatorProps {
  className?: string;
}

export function OfflineIndicator({ className = '' }: OfflineIndicatorProps) {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`no-print fixed bottom-16 md:bottom-4 left-3 right-3 sm:right-auto sm:max-w-sm z-40 flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-[#0c2340] text-white px-3.5 py-2.5 text-xs shadow-lg ${className}`.trim()}
    >
      <WifiOff size={15} className="text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
      <p className="leading-snug">
        <strong className="font-semibold">You are offline.</strong> Previously loaded pages stay
        available; live records and submissions require a connection.
      </p>
    </div>
  );
}

export default OfflineIndicator;
