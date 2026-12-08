import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  path: "/signup",
  title: "Create an Account",
  description: "Create a MsHorace Tutoring account.",
  noindex: true,
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
