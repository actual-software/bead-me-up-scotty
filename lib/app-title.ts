export const APP_TITLE = "Bead Me Up, Scotty";

/** The tab title: SCOTTY_BRAND_NAME when set (see lib/branding.ts), else Scotty's name. */
export function appTitle(brandName: string | null): string {
  return brandName || APP_TITLE;
}

export function projectTitle(projectName: string, brandName: string | null = null): string {
  const app = appTitle(brandName);
  const prefix = projectName.trim();
  return prefix && prefix !== app ? `${prefix} | ${app}` : app;
}
