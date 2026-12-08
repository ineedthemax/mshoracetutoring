import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  path: "/gift",
  title: "Gift Math Tutoring Sessions",
  description:
    "Give a student live online Pre-Algebra or Algebra 1 tutoring with Ms. Horace. Buy a tutoring gift for a family member or friend.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
