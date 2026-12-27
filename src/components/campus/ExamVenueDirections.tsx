import React from 'react';
import { ExternalLink, MapPin, MessageCircle, Navigation } from 'lucide-react';
import {
  KITENGELA_CAMPUS,
  buildCampusWhatsAppShareUrl,
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsViewUrl,
  formatCampusCoordinates,
  type CampusLocationConfig,
} from '../../config/campus';

interface ExamVenueDirectionsProps {
  venueName: string;
  roomLabel?: string;
  sessionTimeLabel?: string;
  campus?: CampusLocationConfig;
}

export default function ExamVenueDirections({
  venueName,
  roomLabel,
  sessionTimeLabel,
  campus = KITENGELA_CAMPUS,
}: ExamVenueDirectionsProps) {
  const venueSummary = roomLabel ? `${venueName} · ${roomLabel}` : venueName;
  const directionsUrl = buildGoogleMapsDirectionsUrl('driving', null, campus);
  const mapsUrl = buildGoogleMapsViewUrl(campus);
  const whatsappUrl = buildCampusWhatsAppShareUrl(venueSummary, campus);

  return (
    <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
      <div className="space-y-1">
        <p className="text-[11px] font-semibold text-[#0866d7] dark:text-blue-400">
          {campus.institutionName} · {campus.campusName}
        </p>
        <h4 className="text-sm font-bold text-[#092c60] dark:text-white flex items-center gap-1.5">
          <MapPin size={15} className="text-[#0866d7] shrink-0" />
          <span>{venueSummary}</span>
        </h4>
        <p className="text-xs text-slate-600 dark:text-slate-300">
          {sessionTimeLabel ? `${sessionTimeLabel} · ` : ''}
          {campus.addressLabel} ·{' '}
          <span className="font-mono tabular-nums">{formatCampusCoordinates(campus)}</span>
        </p>
        {!campus.coordinatesVerified && (
          <p className="text-[11px] text-amber-800 dark:text-amber-300">
            Verify exact room location with the Examinations Office prior to reporting.
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs">
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3 py-1.5 rounded-lg bg-[#092c60] hover:bg-[#0d3a7d] text-white font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          <Navigation size={13} />
          <span>Directions</span>
        </a>
        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          <ExternalLink size={13} />
          <span>Map</span>
        </a>
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950 font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          <MessageCircle size={13} />
          <span>Share</span>
        </a>
      </div>
    </div>
  );
}
