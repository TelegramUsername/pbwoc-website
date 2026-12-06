import type { Metadata } from "next";
import DashboardTabs from "@/components/account/DashboardTabs";
import { requireMember } from "@/lib/account/users";

export const metadata: Metadata = {
  title: "Dashboard",
  robots: { index: false, follow: false },
};

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireMember("/dashboard");
  const maintainer = user.roles.includes("maintainer");

  return (
    <>
      <div className="on-ink dash-hero">
        <div className="wrap">
          <p className="page-label">{maintainer ? "Maintainer" : "Contributor"}</p>
          <h1 className="display-lg">Hello, {user.name.split(" ")[0]}.</h1>
          <DashboardTabs maintainer={maintainer} />
        </div>
      </div>
      <div className="wrap dash">{children}</div>
    </>
  );
}
