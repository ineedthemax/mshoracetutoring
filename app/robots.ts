import { MetadataRoute } from "next";

// Single source for /robots.txt (public/robots.txt was removed so the two can't disagree).
// Checkout, account entry and confirmation pages use noindex metadata.
// Keep them crawlable so crawlers can read that directive.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/student/", "/parent/", "/api/"],
    },
    sitemap: "https://mshoracetutoring.com/sitemap.xml",
  };
}
