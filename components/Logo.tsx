import shape from "./logo-shape.json";

/**
 * The PBWoC mark: a white snowflake with Point Blank's "<. >" in its centre. Made for
 * dark backgrounds. The outline was traced from the artwork and is kept in
 * logo-shape.json, which scripts/brand.mjs also reads for the favicon and share image.
 */
export function LogoMark({ height = 28, className }: { height?: number; className?: string }) {
  const { glyph } = shape;
  return (
    <svg
      height={height}
      width={(height * shape.width) / shape.height}
      viewBox={`0 0 ${shape.width} ${shape.height}`}
      className={className}
      aria-hidden
    >
      <path d={shape.flake} fill="#fff" fillRule="evenodd" />
      <g transform={`translate(${glyph.x} ${glyph.y})`} fill="#37FF00">
        <path d={glyph.left} />
        <path d={glyph.right} />
        <circle cx={glyph.dot.cx} cy={glyph.dot.cy} r={glyph.dot.r} />
      </g>
    </svg>
  );
}
