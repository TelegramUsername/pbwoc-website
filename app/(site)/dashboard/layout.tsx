import type { Metadata } from "next";
import DashboardTabs from "@/components/account/DashboardTabs";
import SnowWalk from "@/components/pixel/SnowWalk";
import { isMaintainer, requireMember } from "@/lib/account/users";

export const metadata: Metadata = {
  title: "Dashboard",
  robots: { index: false, follow: false },
};

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireMember("/dashboard");
  const maintainer = isMaintainer(user);

  return (
    <>
      <div className="on-ink dash-hero">
        <div className="wrap">
          <SnowWalk />
          <p className="page-label">{maintainer ? "Maintainer" : "Contributor"}</p>
          <h1>Hello, {user.name.split(" ")[0]}.</h1>
          <DashboardTabs maintainer={maintainer} />
        </div>
      </div>
      <div className="wrap dash">{children}</div>
    </>
  );
}
