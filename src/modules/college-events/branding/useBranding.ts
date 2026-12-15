import { useContext } from "react";
import { BrandingContext, type BrandingContextValue } from "./BrandingProvider.tsx";

export function useBranding(): BrandingContextValue {
  const ctx = useContext(BrandingContext);
  if (!ctx) throw new Error("useBranding must be used within BrandingProvider");
  return ctx;
}
