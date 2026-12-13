import { GridFSBucket, ObjectId } from "mongodb";
import {
  ACCEPTED_WORDS,
  MAX_FILE_BYTES,
  PICTURE_WORDS,
  TOO_BIG,
  type StoredFile,
} from "@/lib/file-rules";
import { db } from "@/lib/mongo";

/**
 * Files share a database cluster with other Point Blank sites. Past this total, uploads
 * are refused, so they can never fill it.
 */
const MAX_TOTAL_BYTES = 420 * 1024 * 1024;

const startsWith = (bytes: Uint8Array, ...head: number[]) =>
  head.every((byte, i) => bytes[i] === byte);
const isZip = (bytes: Uint8Array) => startsWith(bytes, 0x50, 0x4b, 0x03, 0x04);
const isText = (bytes: Uint8Array) => {
  if (bytes.subarray(0, 4096).includes(0)) return false;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return true;
  } catch {
    return false;
  }
};

/**
 * The formats accepted, by extension. Each is also checked against how such a file really
 * begins, so renaming something else to .pdf does not get it through.
 */
const FORMATS: Record<string, { type: string; looksRight: (bytes: Uint8Array) => boolean }> = {
  pdf: { type: "application/pdf", looksRight: (b) => startsWith(b, 0x25, 0x50, 0x44, 0x46, 0x2d) },
  docx: {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    looksRight: isZip,
  },
  odt: { type: "application/vnd.oasis.opendocument.text", looksRight: isZip },
  doc: { type: "application/msword", looksRight: (b) => startsWith(b, 0xd0, 0xcf, 0x11, 0xe0) },
  rtf: { type: "application/rtf", looksRight: (b) => startsWith(b, 0x7b, 0x5c, 0x72, 0x74, 0x66) },
  txt: { type: "text/plain; charset=utf-8", looksRight: isText },
  md: { type: "text/markdown; charset=utf-8", looksRight: isText },
};

const isJpeg = (bytes: Uint8Array) => startsWith(bytes, 0xff, 0xd8, 0xff);

/** Profile pictures: the formats every browser shows, and nothing that can carry a script. */
const PICTURES: typeof FORMATS = {
  png: {
    type: "image/png",
    looksRight: (b) => startsWith(b, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a),
  },
  jpg: { type: "image/jpeg", looksRight: isJpeg },
  jpeg: { type: "image/jpeg", looksRight: isJpeg },
  webp: {
    type: "image/webp",
    // "RIFF", four bytes of length, then "WEBP".
    looksRight: (b) =>
      startsWith(b, 0x52, 0x49, 0x46, 0x46) && startsWith(b.subarray(8), 0x57, 0x45, 0x42, 0x50),
  },
};

const bucket = async () => new GridFSBucket(await db(), { bucketName: "uploads" });

export type Saved = { ok: true; file: StoredFile } | { ok: false; status: number; error: string };

/** Checks an uploaded file and stores it. Says in plain words why it was refused, if it was. */
export async function saveFile(
  upload: File,
  owner: { uid: string; applicationId: string; document: string },
  kind: "document" | "picture" = "document",
): Promise<Saved> {
  const refuse = (status: number, error: string) => ({ ok: false as const, status, error });
  if (upload.size === 0) return refuse(400, "That file is empty.");
  if (upload.size > MAX_FILE_BYTES) return refuse(413, TOO_BIG);

  // The name is only ever shown and offered back as a download name, never used as a path.
  const name =
    upload.name
      .replace(/[\\/\u0000-\u001f"]/g, "")
      .trim()
      .slice(-120) || "file";
  const format = (kind === "picture" ? PICTURES : FORMATS)[
    name.split(".").pop()?.toLowerCase() ?? ""
  ];
  if (!format) {
    return refuse(
      415,
      kind === "picture"
        ? `Upload a ${PICTURE_WORDS} picture.`
        : `Upload a ${ACCEPTED_WORDS} file.`,
    );
  }
  const bytes = new Uint8Array(await upload.arrayBuffer());
  if (!format.looksRight(bytes)) {
    return refuse(
      415,
      "That file is not what its name says it is. Export it again and upload that.",
    );
  }

  const store = await bucket();
  const [total] = await (
    await db()
  )
    .collection("uploads.files")
    .aggregate<{ bytes: number }>([{ $group: { _id: null, bytes: { $sum: "$length" } } }])
    .toArray();
  if ((total?.bytes ?? 0) + bytes.length > MAX_TOTAL_BYTES) {
    console.error("[pbwoc] upload refused: file storage is full");
    return refuse(507, "We cannot take more files right now. Write to us and we will sort it out.");
  }

  const stream = store.openUploadStream(name, { metadata: { ...owner, type: format.type } });
  await new Promise<void>((resolve, reject) => {
    stream.once("finish", () => resolve());
    stream.once("error", reject);
    stream.end(Buffer.from(bytes));
  });
  return {
    ok: true,
    file: { id: String(stream.id), name, size: bytes.length, type: format.type, at: new Date() },
  };
}

export async function deleteFile(id: string | undefined) {
  if (!id || !ObjectId.isValid(id)) return;
  // Already gone is fine: the aim is that it is not there.
  await (await bucket()).delete(new ObjectId(id)).catch(() => {});
}

/** A stored file's bytes and what it belongs to, or null. */
export async function readFile(id: string) {
  if (!ObjectId.isValid(id)) return null;
  const store = await bucket();
  const [entry] = await store.find({ _id: new ObjectId(id) }).toArray();
  if (!entry) return null;
  const chunks: Buffer[] = [];
  for await (const chunk of store.openDownloadStream(entry._id)) chunks.push(chunk as Buffer);
  const metadata = entry.metadata as {
    uid: string;
    applicationId: string;
    document: string;
    type: string;
  };
  return { name: entry.filename, bytes: Buffer.concat(chunks), ...metadata };
}
