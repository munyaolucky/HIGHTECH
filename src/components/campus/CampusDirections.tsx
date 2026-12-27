import React, { useState } from 'react';
import {
  AlertTriangle,
  Car,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Footprints,
  LocateFixed,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  TrainFront,
} from 'lucide-react';
import {
  KITENGELA_CAMPUS,
  buildCampusMapEmbedUrl,
  buildCampusWhatsAppShareUrl,
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsViewUrl,
  formatCampusCoordinates,
  type CampusLocationConfig,
  type TravelMode,
} from '../../config/campus';

interface CampusDirectionsProps {
  campus?: CampusLocationConfig;
  title?: string;
  compact?: boolean;
}

export default function CampusDirections({
  campus = KITENGELA_CAMPUS,
  title = 'Campus Location & Directions',
  compact = false,
}: CampusDirectionsProps) {
  const [travelMode, setTravelMode] = useState<TravelMode>('driving');
  const [origin, setOrigin] = useState<{ lat: number; lng: number } | null>(null);
  const [locStatus, setLocStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [locMessage, setLocMessage] = useState('');
  const [copied, setCopied] = useState(false);

  const coordsText = formatCampusCoordinates(campus);
  const directionsUrl = buildGoogleMapsDirectionsUrl(travelMode, origin, campus);
  const mapsViewUrl = buildGoogleMapsViewUrl(campus);
  const embedUrl = buildCampusMapEmbedUrl(campus);
  const whatsappUrl = buildCampusWhatsAppShareUrl(undefined, campus);

  const handleUseLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocStatus('error');
      setLocMessage('Location detection is unavailable in this browser.');
      return;
    }
    setLocStatus('loading');
    setLocMessage('Detecting your current starting point...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setOrigin({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocStatus('ready');
        setLocMessage('Starting point captured. Directions links now start from your location.');
      },
      () => {
        setLocStatus('error');
        setLocMessage('Unable to access location. You can still open directions and enter your start address.');
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const handleCopyCoords = async () => {
    try {
      await navigator.clipboard.writeText(coordsText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setLocStatus('error');
      setLocMessage(`Copy manually: ${coordsText}`);
    }
  };

  const modes: Array<{ id: TravelMode; label: string; icon: React.ComponentType<{ size?: number }> }> = [
    { id: 'driving', label: 'Drive', icon: Car },
    { id: 'transit', label: 'Transit', icon: TrainFront },
    { id: 'walking', label: 'Walk', icon: Footprints },
  ];

  return (
    <section
      aria-label={title}
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden"
    >
      <div className={compact ? 'p-4 space-y-4' : 'p-6 space-y-5'}>
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#0866d7] dark:text-blue-400">
              {campus.institutionName}
            </p>
            <h3 className="text-base font-bold text-[#092c60] dark:text-white flex items-center gap-2">
              <MapPin size={18} className="text-[#0866d7] shrink-0" />
              <span>{title}</span>
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {campus.campusName} · {campus.addressLabel}
            </p>
          </div>
          <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0 tabular-nums">
            {coordsText}
          </span>
        </div>

        {!campus.coordinatesVerified && (
          <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200">
            <AlertTriangle size={15} className="shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <p>
              Preliminary campus pin shown. Candidates and visitors should confirm the exact gate or examination block with{' '}
              <strong>{campus.institutionName}</strong> administration before exam day.
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            {modes.map((m) => {
              const Icon = m.icon;
              const active = travelMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setTravelMode(m.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition whitespace-nowrap ${
                    active
                      ? 'bg-[#092c60] text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-700'
                  }`}
                >
                  <Icon size={13} />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleUseLocation}
            disabled={locStatus === 'loading'}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
          >
            <LocateFixed size={13} />
            <span>{locStatus === 'loading' ? 'Locating...' : origin ? 'Update My Location' : 'Use My Location'}</span>
          </button>
        </div>

        {locMessage && (
          <p
            className={`text-xs ${
              locStatus === 'error'
                ? 'text-red-700 dark:text-red-400'
                : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {locMessage}
          </p>
        )}

        <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800">
          <iframe
            title={`${campus.institutionName} ${campus.campusName} map`}
            src={embedUrl}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className={`w-full border-0 ${compact ? 'h-56' : 'h-72'}`}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 rounded-lg bg-[#092c60] hover:bg-[#0d3a7d] text-white font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Navigation size={14} />
            <span>Get Directions</span>
          </a>

          <a
            href={mapsViewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <ExternalLink size={14} />
            <span>Open in Google Maps</span>
          </a>

          <button
            type="button"
            onClick={() => void handleCopyCoords()}
            className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
            <span>{copied ? 'Coordinates Copied' : 'Copy Coordinates'}</span>
          </button>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <MessageCircle size={14} />
            <span>Share on WhatsApp</span>
          </a>
        </div>

        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <Phone size={13} className="text-[#0866d7]" />
            <a href={`tel:${campus.phone}`} className="font-mono hover:underline">
              {campus.phone}
            </a>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock size={13} className="text-[#0866d7]" />
            <span>{campus.officeHours}</span>
          </span>
        </div>
      </div>
    </section>
  );
}
