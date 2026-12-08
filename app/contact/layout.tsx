import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  path: "/contact",
  title: "Contact Ms. Horace",
  description:
    "Send Ms. Horace a message about online Pre-Algebra or Algebra 1 tutoring, scheduling, or packages. Replies within 24 hours.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
