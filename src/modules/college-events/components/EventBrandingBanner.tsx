import React from "react";
import { useBranding } from "../branding/useBranding.ts";

export function EventBrandingBanner() {
  const { theme, eventTitle, effectsEnabled, setEffectsEnabled } = useBranding();
  if (!eventTitle || theme.id === "default") return null;
  return (
    <div className="event-branding-banner" role="status">
      <span className="event-branding-banner__title">{eventTitle}</span>
      <span className="event-branding-banner__name">{theme.name} · HIGHTECH INTERNATIONAL COLLEGE</span>
      <button type="button" className="event-branding-banner__toggle" onClick={() => setEffectsEnabled(!effectsEnabled)} aria-pressed={effectsEnabled}>
        {effectsEnabled ? "Turn effects off" : "Turn effects on"}
      </button>
    </div>
  );
}
export default EventBrandingBanner;
