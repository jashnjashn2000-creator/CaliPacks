import { vapeProducts } from "@/data/vapes";

/**
 * Paths that are the vapes section. Slugs come from the Hayati collections
 * in src/data/vapes.ts. Product and category shipping copy uses
 * categorySlug === "vapes", so a new vape still gets the vape delivery bullets.
 * This list is what the page chrome (announcement bar) matches.
 */
export const VAPE_LISTING_SLUGS = vapeProducts.map((product) => product.slug);

export function isVapesSectionPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/shop/vapes") return true;
  const slug = path.match(/^\/product\/([^/]+)$/)?.[1];
  return Boolean(slug && VAPE_LISTING_SLUGS.includes(slug));
}
