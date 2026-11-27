/** Splits a line into words that rise out of a mask one after another. */
export default function Words({
  text,
  start = 0,
  className,
}: {
  text: string;
  start?: number;
  className?: string;
}) {
  return (
    <span className={className}>
      {text.split(" ").map((word, i) => (
        <span key={i}>
          <span className="word">
            <span style={{ "--i": start + i } as React.CSSProperties}>{word}</span>
          </span>{" "}
        </span>
      ))}
    </span>
  );
}
