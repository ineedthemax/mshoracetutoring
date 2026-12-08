import { pageMetadata } from "@/lib/seo";
import type { Metadata } from "next";

export const metadata: Metadata = pageMetadata({
  path: "/book",
  title: "Book an Online Math Tutoring Session",
  description:
    "Book live Pre-Algebra or Algebra 1 tutoring on Zoom: 30 minutes $40, 60 minutes $75, group class $25, or a free 15-minute consultation. Grades 6–9.",
});

const bookingSchema = {
  "@context": "https://schema.org",
  "@type": "Service",
  name: "Online Math Tutoring",
  provider: {
    "@type": "Person",
    name: "Stenita Horace",
    url: "https://mshoracetutoring.com/about",
  },
  serviceType: "Math Tutoring",
  description:
    "Live 1-on-1 and group math tutoring via Zoom for grades 6–9. Specializing in Pre-Algebra and Algebra 1. Sessions include a digital whiteboard and written progress reports.",
  url: "https://mshoracetutoring.com/book",
  areaServed: "United States",
  availableChannel: {
    "@type": "ServiceChannel",
    serviceUrl: "https://mshoracetutoring.com/book",
    servicePhone: "+12272206227",
    serviceSmsNumber: "+12272206227",
  },
  offers: [
    {
      "@type": "Offer",
      name: "30-Minute 1-on-1 Session",
      price: "40",
      priceCurrency: "USD",
    },
    {
      "@type": "Offer",
      name: "60-Minute 1-on-1 Session",
      price: "75",
      priceCurrency: "USD",
    },
    {
      "@type": "Offer",
      name: "Group Class",
      price: "25",
      priceCurrency: "USD",
    },
    {
      "@type": "Offer",
      name: "Free Consultation",
      price: "0",
      priceCurrency: "USD",
    },
  ],
};

export default function BookLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(bookingSchema) }}
      />
      {children}
    </>
  );
}
