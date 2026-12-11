import type { Metadata } from "next";
import Link from "next/link";
import Lost from "@/components/pixel/Lost";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";

export const metadata: Metadata = { title: "Not found" };

/** Shown for any address the site does not have. It sits outside the (site) layout, so it brings the header and footer itself. */
export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main>
        <section className="wrap py-16 sm:py-24">
          <div className="grid gap-12 lg:grid-cols-[1fr_minmax(0,30rem)] lg:items-center lg:gap-16">
            <div>
              <p className="meta">404</p>
              <h1 className="display-lg mt-3">This page is not on the list.</h1>
              <p className="lede mt-7 text-ink-soft">
                Nobody is at this address. The cat has the place to itself.
              </p>
              <div className="mt-9 flex flex-wrap gap-3">
                <Link href="/" className="btn btn-solid btn-lg">
                  Back to the start
                </Link>
                <Link href="/register" className="btn btn-line btn-lg">
                  Register
                </Link>
              </div>
            </div>
            <div className="min-w-0">
              <Lost />
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
