"use strict";

// Test fixture builders: generate tiny but structurally valid image files
// in code, so the repo needs no binary fixtures.

const zlib = require("node:zlib");

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let crc = 0xffffffff;
  for (const byte of buf) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

// A real, decodable 1-color PNG at the requested dimensions.
function makePng(width, height) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type: RGB
  // One filter byte + RGB triplets per row. Only sane for modest sizes,
  // which is fine: tests use header-only checks for huge capsules.
  const row = Buffer.alloc(1 + width * 3);
  const raw = Buffer.concat(Array.from({ length: height }, () => row));
  const idat = zlib.deflateSync(raw);
  return Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

// Header-only PNG (signature + IHDR). Enough for dimension parsing of
// very large capsules without allocating megabytes of pixels.
function makePngHeader(width, height) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6; // RGBA
  return Buffer.concat([signature, pngChunk("IHDR", ihdr)]);
}

// Minimal JPEG: SOI, JFIF APP0, SOF0 with the requested dimensions, EOI.
function makeJpeg(width, height) {
  const app0Data = Buffer.from("JFIF\0\x01\x01\0\0\x01\0\x01\0\0", "latin1");
  const app0 = Buffer.alloc(4 + app0Data.length);
  app0[0] = 0xff; app0[1] = 0xe0;
  app0.writeUInt16BE(app0Data.length + 2, 2);
  app0Data.copy(app0, 4);

  const sof = Buffer.alloc(4 + 15);
  sof[0] = 0xff; sof[1] = 0xc0;
  sof.writeUInt16BE(17, 2); // segment length
  sof[4] = 8; // precision
  sof.writeUInt16BE(height, 5);
  sof.writeUInt16BE(width, 7);
  sof[9] = 3; // components
  // Component specs (id, sampling, quant table) x3.
  sof.set([1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1], 10);

  return Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    app0,
    sof,
    Buffer.from([0xff, 0xd9]),
  ]);
}

module.exports = { makePng, makePngHeader, makeJpeg };
