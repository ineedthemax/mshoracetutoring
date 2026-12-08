import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  path: "/login",
  title: "Log In",
  description: "Log in to your MsHorace Tutoring account.",
  noindex: true,
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
