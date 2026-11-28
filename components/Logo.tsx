import shape from "./logo-shape.json";

/**
 * The PBWoC mark: Point Blank's "<. >". The outline is in logo-shape.json, which
 * scripts/brand.mjs also reads for the favicon and share image.
 */
export function LogoMark({ height = 13, className }: { height?: number; className?: string }) {
  return (
    <svg
      height={height}
      width={(height * shape.width) / shape.height}
      viewBox={`0 0 ${shape.width} ${shape.height}`}
      className={className}
      fill="#37FF00"
      aria-hidden
    >
      <path d={shape.left} />
      <path d={shape.right} />
      <circle cx={shape.dot.cx} cy={shape.dot.cy} r={shape.dot.r} />
    </svg>
  );
}
