export const MAX_ID_BYTES = 5 * 1024 * 1024; // 5 MB
export const ID_ACCEPT = ".jpg,.jpeg,.png,.pdf";
export const ALLOWED_ID_MIME = ["image/jpeg", "image/png", "application/pdf"] as const;
export type IdMime = (typeof ALLOWED_ID_MIME)[number];

export function isAllowedMime(t: string): t is IdMime {
  return (ALLOWED_ID_MIME as readonly string[]).includes(t);
}

/**
 * Identify a file by its leading bytes rather than trusting the filename or
 * the browser-supplied Content-Type. Returns null if it isn't JPEG/PNG/PDF.
 */
export function sniffMime(bytes: Uint8Array): IdMime | null {
  const b = bytes;
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (
    b.length >= 8 &&
    b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 &&
    b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a
  ) {
    return "image/png";
  }
  if (b.length >= 4 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) {
    return "application/pdf";
  }
  return null;
}

export function extForMime(m: IdMime): string {
  return m === "image/jpeg" ? "jpg" : m === "image/png" ? "png" : "pdf";
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
