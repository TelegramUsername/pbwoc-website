import { Fragment, type ReactNode } from "react";

const URL = /(https?:\/\/[^\s<>()]+[^\s<>().,;:!?])/;

/** Bold between pairs of asterisks, and bare links made clickable. Everything else is text. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*\n]+\*\*)/).flatMap((part, i) => {
    if (/^\*\*[^*\n]+\*\*$/.test(part)) return <strong key={i}>{part.slice(2, -2)}</strong>;
    return part.split(URL).map((piece, j) =>
      URL.test(piece) ? (
        <a key={`${i}-${j}`} href={piece} target="_blank" rel="noopener noreferrer nofollow">
          {piece.replace(/^https?:\/\//, "")}
        </a>
      ) : (
        <Fragment key={`${i}-${j}`}>{piece}</Fragment>
      ),
    );
  });
}

/**
 * A maintainer's instructions, as applicants read them. Maintainers write plain text:
 * a blank line starts a paragraph, a line that begins with a dash is a list item, and
 * two asterisks either side make bold. No HTML is ever taken from it.
 */
export default function Guidance({ text }: { text: string }) {
  const blocks: { list: boolean; lines: string[] }[] = [];
  for (const line of text.split("\n")) {
    const item = /^\s*[-•]\s+(.*)$/.exec(line);
    const last = blocks[blocks.length - 1];
    if (!line.trim()) {
      // A blank line closes whatever was being built.
      if (last?.lines.length) blocks.push({ list: false, lines: [] });
    } else if (item) {
      if (last?.list) last.lines.push(item[1]);
      else blocks.push({ list: true, lines: [item[1]] });
    } else if (last && !last.list) {
      last.lines.push(line);
    } else {
      blocks.push({ list: false, lines: [line] });
    }
  }

  return (
    <div className="guidance">
      {blocks
        .filter((block) => block.lines.length)
        .map((block, i) =>
          block.list ? (
            <ul key={i}>
              {block.lines.map((line, j) => (
                <li key={j}>{inline(line)}</li>
              ))}
            </ul>
          ) : (
            <p key={i}>
              {block.lines.map((line, j) => (
                <Fragment key={j}>
                  {j > 0 && <br />}
                  {inline(line)}
                </Fragment>
              ))}
            </p>
          ),
        )}
    </div>
  );
}
