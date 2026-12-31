export const SITE_URL = "https://smokecali.co.uk";
export const SITE_NAME = "Smoke Cali";
export const SITE_TAGLINE = "Manchester Smoke Shop";
export const SITE_LOGO = "/favicon.svg";

export function pageUrl(path = "/"): string {
  if (!path || path === "/") return `${SITE_URL}/`;
  const trimmed = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${trimmed.endsWith("/") ? trimmed : `${trimmed}/`}`;
}

/** Default link-preview picture (Open Graph) for pages without their own photo. */
export const OG_IMAGE = {
  url: "/hero-cali-packs.webp",
  width: 1280,
  height: 720,
  alt: "Smoke Cali Cali Packs wholesale wall",
};
