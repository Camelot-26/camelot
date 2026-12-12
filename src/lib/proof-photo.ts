import "server-only";
import { randomUUID } from "node:crypto";

const MAX_PHOTO_BYTES = 600 * 1024;

/** Photo arrives from the browser as a compressed JPEG data URL. */
export function decodePhoto(value: unknown) {
  if (typeof value !== "string" || !value) return null;
  const match = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(value);
  if (!match) return "invalid" as const;
  const data = Buffer.from(match[1], "base64");
  if (data.length < 100 || data.length > MAX_PHOTO_BYTES) return "invalid" as const;
  if (data[0] !== 0xff || data[1] !== 0xd8) return "invalid" as const; // JPEG signature
  return data;
}

export function photoRecord(data: Buffer, takenByName: string | null) {
  const bytes = new Uint8Array(data.length);
  bytes.set(data);
  return { id: randomUUID(), mimeType: "image/jpeg", data: bytes, sizeBytes: data.length, takenByName };
}
