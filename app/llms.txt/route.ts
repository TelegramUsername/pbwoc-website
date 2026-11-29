import { PAGES, urlOf } from "@/content/pages";
import { CONTACT_EMAIL, EDITION, ORG_NAME, ORG_URL } from "@/content/site";
import { STAGES, type Stage } from "@/content/timeline";

// Built once, with the rest of the site.
export const dynamic = "force-static";

const list = (lines: string[]) => lines.map((line) => `- ${line}`).join("\n");

/** "16–31 Dec" becomes "16 to 31 Dec 2026". The year is the one the stage ends in. */
const when = (stage: Stage) => `${stage.when.replace("–", " to ")} ${stage.end.slice(0, 4)}`;

/** A stage's body often just repeats its title. Only what it adds is kept. */
function line(stage: Stage) {
  const extra = stage.body.replace(`${stage.title}.`, "").trim();
  const repeats = extra.toLowerCase().includes(stage.title.toLowerCase());
  const more = extra && !repeats ? ` ${extra}` : "";
  return `${when(stage)}: ${stage.title}.${more}`;
}

/**
 * A plain summary of the program for AI assistants (llmstxt.org). It is put together from
 * the same content files as the pages, so it cannot say anything they do not.
 */
export function GET() {
  const text = `# ${PAGES[0].title}

> ${PAGES[0].description}

## Key facts

- Edition: ${EDITION}.
- Organised by ${ORG_NAME} (${ORG_URL}), a student open source community based in Bangalore.
- Online, and open to projects and contributors from anywhere in the world.
- There is no leaderboard and there are no points.
- Every project is reviewed by a person before it is listed.
- Maintainers choose the contributors they mentor, and at the end they nominate the ones who made the biggest difference.
- Contributors must be at least 18 years old when they are selected.
- Contact: ${CONTACT_EMAIL}

## Timeline

Dates are in Indian time.

${list(STAGES.map(line))}

## Pages

${list(PAGES.map((page) => `[${page.name}](${urlOf(page.path)}): ${page.description}`))}
`;

  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
