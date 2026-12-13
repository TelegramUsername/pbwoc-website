import AccountLink from "@/components/account/AccountLink";
import Link from "@/components/Link";
import { LogoMark } from "@/components/Logo";
import MobileNav from "@/components/MobileNav";
import { projectsVisible, registrationOpen } from "@/lib/program";

const PROJECTS = { href: "/projects", label: "Projects" };

const always = [
  { href: "/maintainers", label: "Maintainers" },
  { href: "/contributors", label: "Contributors" },
  { href: "/rules", label: "Rules" },
  { href: "/help", label: "Help" },
  { href: "/sponsor", label: "Get featured" },
  { href: "/contact", label: "Contact" },
];

export default function SiteHeader() {
  // The projects get a place in the menu from the day they are announced.
  const links = projectsVisible() ? [PROJECTS, ...always] : always;
  return (
    <header className="on-ink site-header">
      <div className="wrap flex items-center justify-between py-4">
        <Link href="/" className="brand">
          <LogoMark />
          PBWoC
        </Link>

        <nav className="hidden items-center gap-5 md:flex lg:gap-8">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="nav-link">
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <AccountLink className="nav-link mr-3 hidden md:inline" />
          {/* Gone once maintainer registration closes, and back when contributors can join. */}
          {(registrationOpen() || projectsVisible()) && (
            <Link href="/register" className="btn btn-green">
              Register
            </Link>
          )}
          <MobileNav links={links} />
        </div>
      </div>
    </header>
  );
}
