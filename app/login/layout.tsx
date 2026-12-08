import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  path: "/login",
  title: "Log In",
  description:
    "Log in to your MsHorace Tutoring parent or student account to see sessions, progress reports, and courses.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
