/**
 * Paths that are the vapes section. Slugs match the three listings in src/data/vapes.ts.
 * Product and category shipping copy uses categorySlug === "vapes", so a new vape
 * still gets the vape delivery bullets. Add its slug here so the page chrome matches.
 */
export const VAPE_LISTING_SLUGS = [
  "hayati-pro-max-6000",
  "hayati-pro-max-6000-refill-pods",
  "hayati-pro-ultra-25000",
] as const;

export function isVapesSectionPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/shop/vapes") return true;
  const slug = path.match(/^\/product\/([^/]+)$/)?.[1];
  return Boolean(slug && (VAPE_LISTING_SLUGS as readonly string[]).includes(slug));
}
