import type { Metadata } from "next";

// The sign-in page is a client component and cannot set this itself.
export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
