import React from "react";
import { useBranding } from "./useBranding.ts";

/** §5.27 — decorative-animation controls only; essential portal functions stay available. */
export function CelebrationAccessibilitySettings() {
  const { reducedMotion, setReducedMotion, effectsEnabled, setEffectsEnabled } = useBranding();

  return (
    <section className="hitech-celebration-settings" aria-labelledby="celebration-settings-title">
      <h2 id="celebration-settings-title">Celebration and accessibility</h2>

      <label>
        <input
          type="checkbox"
          checked={effectsEnabled}
          onChange={(event) => setEffectsEnabled(event.target.checked)}
        />
        Show celebration decorations
      </label>

      <label>
        <input
          type="checkbox"
          checked={reducedMotion}
          onChange={(event) => setReducedMotion(event.target.checked)}
        />
        Reduce motion and animations
      </label>

      <p>
        These settings affect decorative animations only. Your classes, examinations,
        notifications and other portal functions remain available.
      </p>
    </section>
  );
}

export default CelebrationAccessibilitySettings;
