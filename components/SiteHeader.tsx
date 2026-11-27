import Link from "@/components/Link";
import { LogoMark } from "@/components/Logo";

const links = [
  { href: "/about", label: "About" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/rules", label: "Rules" },
  { href: "/help", label: "Help" },
  { href: "/sponsor", label: "Get featured" },
  { href: "/contact", label: "Contact" },
];

export default function SiteHeader() {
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

        <Link href="/get-started" className="btn btn-green">
          Get started
        </Link>
      </div>
    </header>
  );
}
