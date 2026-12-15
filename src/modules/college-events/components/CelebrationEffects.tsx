import React from "react";
import { useBranding } from "../branding/useBranding.ts";
import { Snowfall } from "./Snowfall.tsx";
import { Fireworks } from "./Fireworks.tsx";
import { GraduationConfetti } from "./GraduationConfetti.tsx";

export function CelebrationEffects() {
  const { theme, animationsEnabled } = useBranding();
  if (!animationsEnabled) return null;
  switch (theme.animation) {
    case "SNOW": return <Snowfall />;
    case "FIREWORKS": return <Fireworks />;
    case "GRADUATION": return <GraduationConfetti />;
    case "LIGHTS": return <Snowfall />;
    default: return null;
  }
}
export default CelebrationEffects;
