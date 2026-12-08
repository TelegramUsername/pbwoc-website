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

/** What a project asks for until its maintainer says otherwise. */
export const DEFAULT_DOCUMENTS: ProjectDocument[] = [
  {
    id: "proposal",
    label: "Proposal",
    description:
      "Why this project, what you have done on it so far, what you want to work on during the coding period, and how much time you can give. A page or two.",
    required: true,
  },
  { id: "resume", label: "Résumé", description: "If you have one.", required: false },
];

/** What an application remembers about an attached file. */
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
