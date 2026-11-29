import type { Metadata } from "next";
import localFont from "next/font/local";
import { pageAt } from "@/content/pages";
import { SITE_NAME, SITE_URL } from "@/content/site";
import { OPEN_GRAPH } from "@/lib/seo";
import "./globals.css";
import { headers } from "next/headers";
import { BasePathProvider } from "@/context/base-path-context";

// Archivo (SIL Open Font License), bundled so a build never depends on reaching Google.
// This file is the Latin subset; accented and extended Latin is declared in base.css.
const archivo = localFont({
  src: "./fonts/archivo-latin.woff2",
  weight: "400 700",
  variable: "--font-archivo",
  display: "swap",
});

// What a page falls back to when it sets nothing itself: the 404 and the admin. Public
// pages get theirs, canonical address included, from pageMeta().
const home = pageAt("/");

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: home.title,
    template: `%s | ${SITE_NAME}`,
  },
  description: home.description,
  applicationName: SITE_NAME,
  openGraph: { ...OPEN_GRAPH, title: home.title, description: home.description },
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const headersList = await headers();
  const basePath = headersList.get("x-base-path") || "";

  return (
    <html lang="en" className={archivo.variable}>
      <body>
        <noscript>
          <style>{`.r-rise,.r-wipe{opacity:1!important;transform:none!important;clip-path:none!important}[data-reveal] .rule{transform:none!important}.compare-old{text-decoration-color:currentColor!important}`}</style>
        </noscript>
        <BasePathProvider basePath={basePath}>{children}</BasePathProvider>
      </body>
    </html>
  );
}
