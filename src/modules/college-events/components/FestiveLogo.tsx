import React from "react";
import { useBranding } from "../branding/useBranding.ts";
import { SANTA_HAT_SRC } from "../branding/branding.constants.ts";

/** Original logo is rendered unmodified; the Santa hat is a separate absolutely-positioned overlay for Christmas only. */
export function FestiveLogo({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const { theme } = useBranding();
  const showHat = theme.id === "christmas-2026";
  return (
    <span className={`festive-logo ${className ?? ""}`}>
      <img src={src} alt={alt} className="festive-logo__img" />
      {showHat && <img src={SANTA_HAT_SRC} alt="" aria-hidden="true" className="festive-logo__hat" />}
    </span>
  );
}
export default FestiveLogo;
