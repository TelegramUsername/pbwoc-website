import Link from "@/components/Link";
import { LogoMark } from "@/components/Logo";
import { CONTACT_EMAIL } from "@/content/site";

const links = [
  { href: "/about", label: "About" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/apply", label: "Register a project" },
  { href: "/contribute", label: "Contribute" },
  { href: "/rules", label: "Rules" },
  { href: "/help", label: "Help" },
  { href: "/terms", label: "Terms" },
  { href: "/sponsor", label: "Get featured" },
  { href: "/contact", label: "Contact" },
];

export default function SiteFooter() {
  return (
    <footer className="on-ink site-footer">
      <div className="wrap flex flex-col gap-8 py-12 md:flex-row md:items-start md:justify-between">
        <div className="max-w-sm">
          <p className="brand">
            <LogoMark />
            Point Blank Winter of Code
          </p>
          <p className="mt-3 text-[0.875rem] leading-relaxed text-mist-4">
            Run by Point Blank, a student open source community in Bangalore.
          </p>
          <a href={`mailto:${CONTACT_EMAIL}`} className="nav-link mt-3 inline-block">
            {CONTACT_EMAIL}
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
      <div className="wrap pb-8">
        <p className="text-[0.8125rem] text-mist-5">
          Draft. Dates, rules and the code of conduct are not final yet.
        </p>
      </div>
    </footer>
  );
}
