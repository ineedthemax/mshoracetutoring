import { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://mshoracetutoring.com";
  // Dates are when each page's content last changed. Update a date when you
  // change that page, so Google knows what to re-crawl.

  return [
    // Core conversion pages — highest priority
    { url: base,                                      lastModified: new Date("2026-12-28"), changeFrequency: "weekly",  priority: 1.0 },
    { url: `${base}/book`,                            lastModified: new Date("2026-12-09"), changeFrequency: "weekly",  priority: 0.95 },
    { url: `${base}/pricing`,                         lastModified: new Date("2026-12-28"), changeFrequency: "weekly",  priority: 0.9 },

    // Subject / service pages
    { url: `${base}/subjects`,                        lastModified: new Date("2026-12-08"), changeFrequency: "monthly", priority: 0.85 },
    { url: `${base}/groups`,                          lastModified: new Date("2026-12-08"), changeFrequency: "weekly",  priority: 0.8 },
    { url: `${base}/courses`,                         lastModified: new Date("2026-12-08"), changeFrequency: "weekly",  priority: 0.8 },
    { url: `${base}/courses/pre-algebra-mastery`,     lastModified: new Date("2026-12-08"), changeFrequency: "monthly", priority: 0.75 },
    { url: `${base}/courses/algebra-1-mastery`,       lastModified: new Date("2026-12-08"), changeFrequency: "monthly", priority: 0.75 },

    // Trust / info pages
    { url: `${base}/about`,                           lastModified: new Date("2026-12-08"), changeFrequency: "monthly", priority: 0.7 },
    { url: `${base}/tutor`,                           lastModified: new Date("2026-12-08"), changeFrequency: "monthly", priority: 0.65 },
    { url: `${base}/how-it-works`,                    lastModified: new Date("2026-12-28"), changeFrequency: "monthly", priority: 0.65 },
    { url: `${base}/faq`,                             lastModified: new Date("2026-12-28"), changeFrequency: "monthly", priority: 0.65 },
    { url: `${base}/test-countdown`,                  lastModified: new Date("2026-12-08"), changeFrequency: "monthly", priority: 0.7 },
    { url: `${base}/diagnostic`,                      lastModified: new Date("2026-12-08"), changeFrequency: "monthly", priority: 0.6 },

    // Supporting pages
    { url: `${base}/contact`,                         lastModified: new Date("2026-12-08"), changeFrequency: "yearly",  priority: 0.5 },
    { url: `${base}/gift`,                            lastModified: new Date("2026-12-08"), changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/refunds`,                         lastModified: new Date("2026-12-28"), changeFrequency: "yearly",  priority: 0.3 },
    { url: `${base}/terms`,                           lastModified: new Date("2026-12-28"), changeFrequency: "yearly",  priority: 0.3 },
    { url: `${base}/privacy`,                         lastModified: new Date("2026-12-08"), changeFrequency: "yearly",  priority: 0.3 },
  ];
}
