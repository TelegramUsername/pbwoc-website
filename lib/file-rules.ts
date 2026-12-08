/** What both the browser and the server need to know about uploads. Nothing here touches the database. */

/**
 * One document a project asks its applicants for. The maintainer names and describes each
 * one in their own words, and says whether an application is complete without it.
 */
export type ProjectDocument = { id: string; label: string; description: string; required: boolean };

/** A project asks for at least one document and at most this many. */
export const MAX_DOCUMENTS = 3;
export const LABEL_MAX = 40;
export const DESCRIPTION_MAX = 400;

/**
 * Ready-made documents a maintainer can add with one press, then reword. The first two are
 * what every project asks for until its maintainer says otherwise.
 */
export const DOCUMENT_PRESETS: ProjectDocument[] = [
  {
    id: "proposal",
    label: "Proposal",
    description:
      "Why this project, what you have done on it so far, what you want to work on during the coding period, and how much time you can give. A page or two.",
    required: true,
  },
  { id: "resume", label: "Résumé", description: "Your current résumé.", required: true },
  {
    id: "coverletter",
    label: "Cover letter",
    description: "A few paragraphs on who you are and why you want to work on this project.",
    required: false,
  },
  {
    id: "design",
    label: "Design or mockup",
    description: "A sketch, wireframe or diagram of what you want to build. Rough is fine.",
    required: false,
  },
  {
    id: "timeline",
    label: "Timeline",
    description: "A week by week plan for the coding period, with what you expect to finish when.",
    required: false,
  },
  {
    id: "writing",
    label: "Writing sample",
    description:
      "Something you have written before: documentation, a blog post or a technical write-up.",
    required: false,
  },
];

export const DEFAULT_DOCUMENTS = DOCUMENT_PRESETS.slice(0, 2);

/** What an application remembers about an uploaded file. */
export type StoredFile = { id: string; name: string; size: number; type: string; at: Date };

export const MAX_FILE_BYTES = 2 * 1024 * 1024;
export const TOO_BIG = "That file is larger than 2 MB. Export it smaller and try again.";

export const EXTENSIONS = ["pdf", "docx", "doc", "odt", "rtf", "txt", "md"];
export const ACCEPTED = EXTENSIONS.map((ext) => `.${ext}`).join(",");
export const ACCEPTED_WORDS =
  "PDF, Word (.docx or .doc), OpenDocument, RTF, plain text or Markdown";

/** "240 KB", "1.3 MB". */
export const sizeInWords = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
