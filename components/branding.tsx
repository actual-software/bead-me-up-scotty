"use client";
import * as React from "react";
import { Icon } from "@/components/icons";
import type { Branding } from "@/lib/branding";

const BrandingContext = React.createContext<Branding>({ name: null, hasLogo: false, issueMenu: true });

export function BrandingProvider({ value, children }: { value: Branding; children: React.ReactNode }) {
  return <BrandingContext.Provider value={value}>{children}</BrandingContext.Provider>;
}

export function useBranding(): Branding {
  return React.useContext(BrandingContext);
}

/** The logo tile: the configured image, or Scotty's mark on the brand color. */
export function BrandMark({ size, radius, iconSize }: { size: number; radius: number; iconSize: number }) {
  const { hasLogo } = useBranding();
  if (hasLogo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- a runtime file, not a build asset
      <img src="/api/brand/logo" alt="" width={size} height={size} className="flex-shrink-0 object-contain" />
    );
  }
  return (
    <div
      className="flex flex-shrink-0 items-center justify-center text-white"
      style={{ width: size, height: size, borderRadius: radius, background: "var(--brand)", boxShadow: "0 2px 8px -2px var(--brand)" }}
    >
      <Icon name="logo" size={iconSize} />
    </div>
  );
}
