import type { Metadata } from "next";

/** Preferred origin: apex domain, https, no trailing slash. */
export const SITE_ORIGIN = "https://mshoracetutoring.com";
export const SITE_NAME = "MsHorace Tutoring";

/** Absolute URL for a site path. "/" -> the bare origin. */
export function absoluteUrl(path: string): string {
  if (!path || path === "/") return SITE_ORIGIN;
  return `${SITE_ORIGIN}${path.startsWith("/") ? path : `/${path}`}`.replace(/\/+$/, "");
}

interface PageMetaInput {
  /** Site path, e.g. "/pricing" */
  path: string;
  /** Page title WITHOUT the brand; " | MsHorace Tutoring" is appended here. */
  title: string;
  description: string;
  /** Keep the page out of search results but leave it crawlable (robots meta noindex, follow). */
  noindex?: boolean;
}

/**
 * Per-page metadata with a self-referencing absolute canonical and matching
 * Open Graph/Twitter URLs, so no page inherits the homepage's canonical or og:url.
 */
export function pageMetadata({ path, title, description, noindex }: PageMetaInput): Metadata {
  const url = absoluteUrl(path);
  const fullTitle = `${title} | ${SITE_NAME}`;
  return {
    // absolute: a parent layout's plain-string title would otherwise end the template chain
    title: { absolute: fullTitle },
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      locale: "en_US",
      siteName: SITE_NAME,
      url,
      title: fullTitle,
      description,
      images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "MsHorace Tutoring — Pre-Algebra & Algebra 1 Online" }],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: ["/og-image.png"],
    },
    ...(noindex ? { robots: { index: false, follow: true, googleBot: { index: false, follow: true } } } : {}),
  };
}
