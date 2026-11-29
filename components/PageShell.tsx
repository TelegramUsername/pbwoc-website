import JsonLd from "@/components/JsonLd";
import Words from "@/components/Words";
import { breadcrumbs } from "@/lib/structured-data";

export default function PageShell({
  path,
  label,
  title,
  lede,
  sentence = false,
  prose = true,
  wide = false,
  banner,
  children,
}: {
  /** The page's address, as listed in content/pages.ts. */
  path: string;
  /** A short line above the title, saying who the page is for. */
  label?: string;
  title: string;
  /** Optional line under the title. */
  lede?: string;
  /** Set for titles that are a sentence or two, which need smaller type. */
  sentence?: boolean;
  /** Long-form text styling. Forms turn it off. */
  prose?: boolean;
  /** Use the full page width, for pages with something beside the main column. */
  wide?: boolean;
  /** Something to show inside the dark band, under the lead line. */
  banner?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <>
      <JsonLd data={breadcrumbs(path)} />
      <div className="on-ink page-hero">
        <div className="wrap">
          {label && <p className="page-label hero-in">{label}</p>}
          <h1 className={sentence ? "display-lg page-sentence" : "display-xl page-title"}>
            <Words text={title} />
          </h1>
          {lede && (
            <p
              className="lede hero-in mt-6 text-mist-2"
              style={{ "--i": 4 } as React.CSSProperties}
            >
              {lede}
            </p>
          )}
          {banner && (
            <div className="hero-in mt-12" style={{ "--i": 7 } as React.CSSProperties}>
              {banner}
            </div>
          )}
        </div>
      </div>
      <div className="wrap py-14">
        <div
          className={
            [wide ? "" : "col-narrow", prose ? "page-body" : ""].join(" ").trim() || undefined
          }
        >
          {children}
        </div>
      </div>
    </>
  );
}
