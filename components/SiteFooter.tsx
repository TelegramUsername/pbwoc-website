import Link from "@/components/Link";
import { LogoMark } from "@/components/Logo";
import { CONTACT_EMAIL, DISCLAIMER, ORG_URL } from "@/content/site";
import { projectsVisible } from "@/lib/program";

const always = [
  { href: "/maintainers", label: "For maintainers" },
  { href: "/contributors", label: "For contributors" },
  { href: "/register", label: "Register" },
  { href: "/rules", label: "Rules" },
  { href: "/help", label: "Help" },
  { href: "/terms", label: "Terms" },
  { href: "/sponsor", label: "Get featured" },
  { href: "/contact", label: "Contact" },
];

export default function SiteFooter() {
  const links = projectsVisible() ? [{ href: "/projects", label: "Projects" }, ...always] : always;
  return (
    <footer className="on-ink site-footer">
      <div className="wrap flex flex-col gap-8 py-12 md:flex-row md:items-start md:justify-between">
        <div className="max-w-sm">
          <p className="brand">
            <LogoMark />
            Point Blank Winter of Code
          </p>
          <p className="mt-3 text-[0.875rem] leading-relaxed text-mist-4">
            Run by{" "}
            <a href={ORG_URL} className="footer-org">
              Point Blank
            </a>
            , a student open source community in Bangalore.
          </p>
          <a href={`mailto:${CONTACT_EMAIL}`} className="nav-link mt-3 inline-block">
            {CONTACT_EMAIL}
          </a>
          <a href={ORG_URL} className="nav-link mt-2 block">
            pointblank.club
          </a>
        </div>

        <nav className="flex max-w-md flex-wrap gap-x-8 gap-y-3">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="nav-link">
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="wrap footer-legal">
        <p>{DISCLAIMER}</p>
      </div>
    </footer>
  );
}
