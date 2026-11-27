const PATTERN = ["X.X.X", ".XXX.", "XXXXX", ".XXX.", "X.X.X"];

/** The PBWoC mark: a snowflake built from contribution squares. */
export function LogoMark({ size = 25, className }: { size?: number; className?: string }) {
  const cell = 4;
  // Keep at least one screen pixel between squares, or they merge into a blob at small sizes.
  const gap = Math.max(0.36, 20 / size);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      className={className}
      aria-hidden
      shapeRendering="crispEdges"
    >
      {PATTERN.flatMap((row, y) =>
        [...row].map((c, x) =>
          c === "X" ? (
            <rect
              key={`${x}-${y}`}
              x={x * cell + gap / 2}
              y={y * cell + gap / 2}
              width={cell - gap}
              height={cell - gap}
              fill="#37FF00"
            />
          ) : null,
        ),
      )}
    </svg>
  );
}
