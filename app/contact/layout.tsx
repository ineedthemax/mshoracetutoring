import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  path: "/contact",
  title: "Contact Ms. Horace",
  description:
    "Contact Ms. Horace about online Pre-Algebra or Algebra 1 tutoring, scheduling, or packages.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
