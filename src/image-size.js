"use strict";

// Zero-dependency image dimension parsing.
// Only the file header is read; pixels are never decoded.
// Supported: PNG, JPEG, GIF, WebP (VP8 / VP8L / VP8X).

const fs = require("node:fs");

function parsePng(buf) {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (buf.length < 24) return null;
  for (let i = 0; i < signature.length; i++) {
    if (buf[i] !== signature[i]) return null;
  }
  // First chunk must be IHDR; width/height are big-endian uint32 at 16/20.
  if (buf.toString("ascii", 12, 16) !== "IHDR") return null;
  return {
    format: "png",
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

const JPEG_SOF_MARKERS = new Set([
  0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7,
  0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
]);

function parseJpeg(buf) {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 4 <= buf.length) {
    // Markers may be preceded by fill bytes (repeated 0xFF).
    if (buf[offset] !== 0xff) return null;
    let marker = buf[offset + 1];
    while (marker === 0xff && offset + 2 < buf.length) {
      offset += 1;
      marker = buf[offset + 1];
    }
    // Standalone markers carry no payload: RSTn, SOI, EOI, TEM.
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 ||
        (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    const length = buf.readUInt16BE(offset + 2);
    if (length < 2) return null;
    if (JPEG_SOF_MARKERS.has(marker)) {
      if (offset + 9 > buf.length) return null;
      return {
        format: "jpeg",
        height: buf.readUInt16BE(offset + 5),
        width: buf.readUInt16BE(offset + 7),
      };
    }
    if (marker === 0xda) return null; // Start of scan: no SOF found.
    offset += 2 + length;
  }
  return null;
}

function parseGif(buf) {
  if (buf.length < 10) return null;
  const header = buf.toString("ascii", 0, 6);
  if (header !== "GIF87a" && header !== "GIF89a") return null;
  return {
    format: "gif",
    width: buf.readUInt16LE(6),
    height: buf.readUInt16LE(8),
  };
}

function parseWebp(buf) {
  if (buf.length < 30) return null;
  if (buf.toString("ascii", 0, 4) !== "RIFF" ||
      buf.toString("ascii", 8, 12) !== "WEBP") return null;
  const chunk = buf.toString("ascii", 12, 16);
  if (chunk === "VP8X") {
    return {
      format: "webp",
      width: 1 + buf.readUIntLE(24, 3),
      height: 1 + buf.readUIntLE(27, 3),
    };
  }
  if (chunk === "VP8L") {
    if (buf[20] !== 0x2f) return null;
    const bits = buf.readUInt32LE(21);
    return {
      format: "webp",
      width: 1 + (bits & 0x3fff),
      height: 1 + ((bits >> 14) & 0x3fff),
    };
  }
  if (chunk === "VP8 ") {
    // Lossy keyframe: 3-byte frame tag, 3-byte start code, then 14-bit dims.
    if (buf[23] !== 0x9d || buf[24] !== 0x01 || buf[25] !== 0x2a) return null;
    return {
      format: "webp",
      width: buf.readUInt16LE(26) & 0x3fff,
      height: buf.readUInt16LE(28) & 0x3fff,
    };
  }
  return null;
}

function parseImageSize(buf) {
  if (!Buffer.isBuffer(buf) || buf.length === 0) return null;
  return parsePng(buf) || parseJpeg(buf) || parseGif(buf) || parseWebp(buf);
}

// Reads only the first 256 KiB, which is enough to reach the SOF segment
// of virtually every real-world JPEG while staying cheap on huge capsules.
async function readImageSize(filePath) {
  const handle = await fs.promises.open(filePath, "r");
  try {
    const buf = Buffer.alloc(256 * 1024);
    const { bytesRead } = await handle.read(buf, 0, buf.length, 0);
    return parseImageSize(buf.subarray(0, bytesRead));
  } finally {
    await handle.close();
  }
}

module.exports = { parseImageSize, parsePng, parseJpeg, parseGif, parseWebp, readImageSize };
