import React from "react";
import { EventDecorations } from "./EventDecorations.tsx";
import { CelebrationEffects } from "./CelebrationEffects.tsx";

/** Renders decorations + effects for the active backend-approved event theme. Mount once inside BrandingProvider. */
export function EventThemeController() {
  return (
    <>
      <EventDecorations />
      <CelebrationEffects />
    </>
  );
}
export default EventThemeController;
