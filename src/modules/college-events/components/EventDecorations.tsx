import React from "react";
import { useBranding } from "../branding/useBranding.ts";
import { ChristmasLights } from "./ChristmasLights.tsx";

/** Static decorations only — suppressed entirely when animations are off or the user reduced motion. */
export function EventDecorations() {
  const { theme, animationsEnabled } = useBranding();
  if (!animationsEnabled) return null;
  if (theme.id === "christmas-2026" || theme.id === "kenya-national") return <ChristmasLights />;
  if (theme.id === "new-year-2027") return <div className="event-decorations event-decorations--stars" aria-hidden="true">✦ ✦ ✦</div>;
  if (theme.id === "graduation") return <div className="event-decorations event-decorations--caps" aria-hidden="true">🎓</div>;
  return <div className="event-decorations event-decorations--bunting" aria-hidden="true" />;
}
export default EventDecorations;
