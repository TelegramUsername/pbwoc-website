/** What both the browser and the server need to know about uploads. Nothing here touches the database. */

/** The two things a contributor attaches to an application. */
export type FileKind = "proposal" | "resume";
export const FILE_KINDS: FileKind[] = ["proposal", "resume"];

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
