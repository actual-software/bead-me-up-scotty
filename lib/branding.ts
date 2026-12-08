import "server-only";

/**
 * Launch-time branding for a shared deployment, read per request so a running
 * server needs no rebuild:
 *
 * - SCOTTY_BRAND_NAME replaces "Bead Me Up Scotty" in the header and tab title.
 * - SCOTTY_BRAND_LOGO is the path of an image file that replaces the logo mark;
 *   /api/brand/logo serves it.
 * - SCOTTY_HIDE_ISSUE_MENU=1 removes the sidebar's "Report / request" menu,
 *   which files issues on Scotty's own GitHub repo.
 */
export type Branding = {
  name: string | null;
  hasLogo: boolean;
  issueMenu: boolean;
};

function flag(v: string | undefined): boolean {
  return v === "1" || v === "true";
}

export function getBranding(): Branding {
  return {
    name: process.env.SCOTTY_BRAND_NAME?.trim() || null,
    hasLogo: !!process.env.SCOTTY_BRAND_LOGO,
    issueMenu: !flag(process.env.SCOTTY_HIDE_ISSUE_MENU),
  };
}
