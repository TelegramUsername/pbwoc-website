import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Archivo (SIL Open Font License), bundled so a build never depends on reaching Google.
// This file is the Latin subset; accented and extended Latin is declared in base.css.
const archivo = localFont({
  src: "./fonts/archivo-latin.woff2",
  weight: "400 700",
  variable: "--font-archivo",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://pbwoc.netlify.app"),
  title: {
    default: "Point Blank Winter of Code",
    template: "%s | PBWoC",
  },
  description:
    "A small open source winter program run by Point Blank. Handpicked projects, maintainers who choose who they mentor, and no leaderboard.",
  openGraph: {
    title: "Point Blank Winter of Code",
    description:
      "A small open source winter program run by Point Blank. Handpicked projects, maintainers who choose who they mentor, and no leaderboard.",
    type: "website",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={archivo.variable}>
      <body>
        <noscript>
          <style>{`.r-rise,.r-wipe{opacity:1!important;transform:none!important;clip-path:none!important}[data-reveal] .rule{transform:none!important}.compare-old{text-decoration-color:currentColor!important}`}</style>
        </noscript>
        {children}
      </body>
    </html>
  );
}
