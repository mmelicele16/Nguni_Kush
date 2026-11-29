export type VerifiedImageType = "image/jpeg" | "image/png" | "image/webp";
export interface VerifiedImage {
  readonly mimeType: VerifiedImageType;
  readonly extension: "jpg" | "png" | "webp";
  readonly width: number;
  readonly height: number;
  readonly hasTransparency?: boolean;
}
type ImageDimensions = Omit<VerifiedImage,"hasTransparency">;

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_IMAGE_DIMENSION = 12_000;
export const MAX_IMAGE_PIXELS = 40_000_000;

export class ImageValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImageValidationError";
  }
}

export function inspectImage(bytes: Uint8Array): VerifiedImage {
  if (bytes.byteLength === 0) throw new ImageValidationError("Choose a non-empty image file.");
  if (bytes.byteLength > MAX_IMAGE_BYTES) throw new ImageValidationError("Image files must be 10 MiB or smaller.");

  const dimensions = readPng(bytes) ?? readJpeg(bytes) ?? readWebp(bytes);
  if (!dimensions) throw new ImageValidationError("The file signature is not a supported PNG, JPEG, or WebP image.");
  if (!Number.isSafeInteger(dimensions.width) || !Number.isSafeInteger(dimensions.height) || dimensions.width < 1 || dimensions.height < 1) {
    throw new ImageValidationError("The image dimensions are invalid.");
  }
  if (dimensions.width > MAX_IMAGE_DIMENSION || dimensions.height > MAX_IMAGE_DIMENSION || dimensions.width * dimensions.height > MAX_IMAGE_PIXELS) {
    throw new ImageValidationError("Image dimensions must be at most 12,000 pixels per side and 40 megapixels total.");
  }
  return { ...dimensions, hasTransparency: isImageTransparent(bytes, dimensions.mimeType) };
}

function isImageTransparent(bytes:Uint8Array,mime:VerifiedImageType):boolean {
  if(mime==="image/png") return [4,6].includes(bytes[25]??-1) || containsAscii(bytes,"tRNS");
  if(mime==="image/webp") { for(let i=12;i+16<=bytes.length;i++){if(ascii(bytes,i,4)==="VP8X")return (bytes[i+8]&0x10)!==0;} }
  return false;
}
function containsAscii(bytes:Uint8Array,text:string){const needle=[...text].map(c=>c.charCodeAt(0));outer:for(let i=0;i<=bytes.length-needle.length;i++){for(let j=0;j<needle.length;j++)if(bytes[i+j]!==needle[j])continue outer;return true;}return false;}

function readPng(bytes: Uint8Array): ImageDimensions | null {
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  if (bytes.length < 8 || !signature.every((value, index) => bytes[index] === value)) return null;
  if (bytes.length < 45) throw new ImageValidationError("The PNG file is truncated.");

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 8;
  let width = 0;
  let height = 0;
  let hasHeader = false;
  let hasData = false;
  let hasEnd = false;
  while (offset + 12 <= bytes.length) {
    const size = view.getUint32(offset, false);
    const typeOffset = offset + 4;
    const dataOffset = offset + 8;
    const nextOffset = dataOffset + size + 4;
    if (nextOffset > bytes.length || size > bytes.length) throw new ImageValidationError("The PNG contains a truncated chunk.");
    const type = String.fromCharCode(bytes[typeOffset], bytes[typeOffset + 1], bytes[typeOffset + 2], bytes[typeOffset + 3]);
    const expectedCrc = view.getUint32(dataOffset + size, false);
    if (crc32(bytes.subarray(typeOffset, dataOffset + size)) !== expectedCrc) throw new ImageValidationError("The PNG contains an invalid chunk checksum.");
    if (!hasHeader) {
      if (type !== "IHDR" || size !== 13) throw new ImageValidationError("The PNG header is invalid.");
      width = view.getUint32(dataOffset, false);
      height = view.getUint32(dataOffset + 4, false);
      hasHeader = true;
    } else if (type === "IHDR") {
      throw new ImageValidationError("The PNG contains more than one image header.");
    }
    if (type === "IDAT") hasData = true;
    offset = nextOffset;
    if (type === "IEND") {
      if (size !== 0 || offset !== bytes.length) throw new ImageValidationError("The PNG end marker is invalid.");
      hasEnd = true;
      break;
    }
  }
  if (!hasHeader || !hasData || !hasEnd) throw new ImageValidationError("The PNG image data is incomplete.");
  return { mimeType: "image/png", extension: "png", width, height };
}

function readJpeg(bytes: Uint8Array): ImageDimensions | null {
  if (bytes.length < 16 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes.at(-2) !== 0xff || bytes.at(-1) !== 0xd9) return null;
  let offset = 2;
  let dimensions: { width: number; height: number } | undefined;
  while (offset + 4 < bytes.length) {
    if (bytes[offset] !== 0xff) throw new ImageValidationError("The JPEG marker sequence is invalid.");
    while (bytes[offset] === 0xff) offset += 1;
    const marker = bytes[offset++];
    if (marker === 0xd9 || marker === 0xda) break;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 2 > bytes.length) throw new ImageValidationError("The JPEG segment is truncated.");
    const segmentLength = (bytes[offset] << 8) | bytes[offset + 1];
    if (segmentLength < 2 || offset + segmentLength > bytes.length) throw new ImageValidationError("The JPEG segment length is invalid.");
    const isStartOfFrame = [0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker);
    if (isStartOfFrame) {
      if (segmentLength < 8) throw new ImageValidationError("The JPEG frame header is truncated.");
      dimensions = {
        height: (bytes[offset + 3] << 8) | bytes[offset + 4],
        width: (bytes[offset + 5] << 8) | bytes[offset + 6],
      };
      break;
    }
    offset += segmentLength;
  }
  if (!dimensions) throw new ImageValidationError("The JPEG has no valid image frame.");
  return { mimeType: "image/jpeg", extension: "jpg", ...dimensions };
}

function readWebp(bytes: Uint8Array): ImageDimensions | null {
  if (bytes.length < 30 || ascii(bytes, 0, 4) !== "RIFF" || ascii(bytes, 8, 4) !== "WEBP") return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(4, true) + 8 !== bytes.length) throw new ImageValidationError("The WebP container length is invalid.");

  let offset = 12;
  let dimensions: { width: number; height: number } | undefined;
  while (offset + 8 <= bytes.length) {
    const type = ascii(bytes, offset, 4);
    const size = view.getUint32(offset + 4, true);
    const dataOffset = offset + 8;
    const end = dataOffset + size;
    if (end > bytes.length) throw new ImageValidationError("The WebP image chunk is truncated.");
    if (type === "VP8X" && size >= 10) {
      dimensions = { width: 1 + uint24LE(bytes, dataOffset + 4), height: 1 + uint24LE(bytes, dataOffset + 7) };
    } else if (type === "VP8L" && size >= 5 && bytes[dataOffset] === 0x2f) {
      const b1 = bytes[dataOffset + 1]; const b2 = bytes[dataOffset + 2]; const b3 = bytes[dataOffset + 3]; const b4 = bytes[dataOffset + 4];
      dimensions = {
        width: 1 + b1 + ((b2 & 0x3f) << 8),
        height: 1 + (b2 >> 6) + (b3 << 2) + ((b4 & 0x0f) << 10),
      };
    } else if (type === "VP8 " && size >= 10 && bytes[dataOffset + 3] === 0x9d && bytes[dataOffset + 4] === 0x01 && bytes[dataOffset + 5] === 0x2a) {
      dimensions = {
        width: ((bytes[dataOffset + 7] & 0x3f) << 8) | bytes[dataOffset + 6],
        height: ((bytes[dataOffset + 9] & 0x3f) << 8) | bytes[dataOffset + 8],
      };
    }
    if (dimensions) break;
    offset = end + (size & 1);
  }
  if (!dimensions) throw new ImageValidationError("The WebP has no supported image frame.");
  return { mimeType: "image/webp", extension: "webp", ...dimensions };
}

function ascii(bytes: Uint8Array, offset: number, length: number): string {
  return String.fromCharCode(...bytes.subarray(offset, offset + length));
}

function uint24LE(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16);
}

const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
  let crc = value;
  for (let bit = 0; bit < 8; bit += 1) crc = (crc & 1) ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  return crc >>> 0;
});

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const value of bytes) crc = crcTable[(crc ^ value) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
