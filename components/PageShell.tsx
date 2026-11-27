import Words from "@/components/Words";

export default function PageShell({
  title,
  lede,
  prose = true,
  wide = false,
  children,
}: {
  title: string;
  lede: string;
  /** Long-form text styling. Forms turn it off. */
  prose?: boolean;
  /** Use the full page width, for pages with something beside the main column. */
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <>
      <div className="on-ink page-hero">
        <div className="wrap">
          <h1 className="display-xl page-title">
            <Words text={title} />
          </h1>
          <p className="lede hero-in mt-6 text-mist-2" style={{ "--i": 4 } as React.CSSProperties}>
            {lede}
          </p>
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
