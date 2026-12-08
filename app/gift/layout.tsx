import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  path: "/gift",
  title: "Gift a Tutoring Session",
  description: "Explore tutoring session gifts from MsHorace Tutoring.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
