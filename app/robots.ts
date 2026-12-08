import { MetadataRoute } from "next";

// Single source for /robots.txt (public/robots.txt was removed so the two can't disagree).
// /checkout is intentionally NOT disallowed: it carries a noindex meta tag, and crawlers
// must be able to fetch the page to see it. Blocking it here would let bare checkout
// URLs stay in search results.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin/", "/student/", "/parent/", "/api/", "/book/success"],
    },
    sitemap: "https://mshoracetutoring.com/sitemap.xml",
  };
}
