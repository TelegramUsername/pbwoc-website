"use client";

import { usePathname } from "next/navigation";
import Link from "@/components/Link";

/** The sections of the signed-in area. Maintainers get one more than contributors. */
export default function DashboardTabs({ maintainer }: { maintainer: boolean }) {
  const pathname = usePathname();
  const tabs = [
    { href: "/dashboard", label: "Projects" },
    { href: "/dashboard/mine", label: "My projects" },
    ...(maintainer ? [{ href: "/dashboard/maintain", label: "Projects I maintain" }] : []),
    { href: "/dashboard/account", label: "Account" },
  ];
  return (
    <nav className="dash-tabs" aria-label="Dashboard">
      {tabs.map((tab) => {
        const current =
          tab.href === "/dashboard" ? pathname === tab.href : pathname.startsWith(tab.href);
        return (
          <Link key={tab.href} href={tab.href} aria-current={current ? "page" : undefined}>
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
