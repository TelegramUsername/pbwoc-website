"use client";

import { usePathname } from "next/navigation";
import Link from "@/components/Link";

/**
 * The sections of the signed-in area. A contributor has the projects to apply to and the
 * ones they applied to; a maintainer has the projects they maintain.
 */
export default function DashboardTabs({ maintainer }: { maintainer: boolean }) {
  const pathname = usePathname();
  const tabs = [
    ...(maintainer
      ? [{ href: "/dashboard/maintain", label: "My projects" }]
      : [
          { href: "/dashboard", label: "Projects" },
          { href: "/dashboard/mine", label: "My projects" },
        ]),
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
