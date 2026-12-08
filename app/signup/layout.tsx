import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  path: "/signup",
  title: "Create an Account",
  description:
    "Create a MsHorace Tutoring parent account to book sessions and receive progress reports.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
