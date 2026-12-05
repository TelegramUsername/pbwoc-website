"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import AccountLink from "@/components/account/AccountLink";
import Link from "@/components/Link";

/** The header links on a phone: a menu button and the panel it opens under the header. */
export default function MobileNav({ links }: { links: { href: string; label: string }[] }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Arriving on a new page closes the menu.
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="md:hidden">
      <button
        type="button"
        className="menu-btn"
        aria-expanded={open}
        aria-controls="mobile-nav"
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen((v) => !v)}
      >
        <span />
        <span />
      </button>

      <nav id="mobile-nav" className="mobile-nav" hidden={!open} aria-label="Pages">
        <div className="wrap">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={pathname === l.href ? "page" : undefined}
              onClick={() => setOpen(false)}
            >
              {l.label}
            </Link>
          ))}
          <AccountLink onClick={() => setOpen(false)} />
        </div>
      </nav>
    </div>
  );
}
