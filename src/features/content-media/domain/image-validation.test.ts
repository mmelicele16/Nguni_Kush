import { describe, expect, it } from "vitest";
import { inspectImage } from "./image-validation";

function pngHeader(width: number, height: number): Uint8Array {
  const crc32 = (bytes: Uint8Array) => {
    let value = 0xffffffff;
    for (const byte of bytes) {
      value ^= byte;
      for (let bit = 0; bit < 8; bit += 1) value = (value & 1) ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    return (value ^ 0xffffffff) >>> 0;
  };
  const chunk = (name: string, data: Uint8Array) => {
    const type = new TextEncoder().encode(name); const result = new Uint8Array(12 + data.length);
    new DataView(result.buffer).setUint32(0, data.length); result.set(type, 4); result.set(data, 8);
    new DataView(result.buffer).setUint32(8 + data.length, crc32(result.subarray(4, 8 + data.length)));
    return result;
  };
  const header = new Uint8Array(13); new DataView(header.buffer).setUint32(0, width); new DataView(header.buffer).setUint32(4, height); header[8] = 8; header[9] = 6;
  const pieces = [new Uint8Array([137,80,78,71,13,10,26,10]), chunk("IHDR", header), chunk("IDAT", new Uint8Array()), chunk("IEND", new Uint8Array())];
  const result = new Uint8Array(pieces.reduce((length, item) => length + item.length, 0)); let offset = 0;
  for (const piece of pieces) { result.set(piece, offset); offset += piece.length; }
  return result;
}

describe("server image dimension limits", () => {
  it("rejects images over the per-side or total-pixel processing limits", () => {
    expect(() => inspectImage(pngHeader(12_001, 1))).toThrow("12,000 pixels per side");
    expect(() => inspectImage(pngHeader(8_000, 6_000))).toThrow("40 megapixels total");
  });
});
