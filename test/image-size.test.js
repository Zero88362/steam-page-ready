"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { parseImageSize } = require("../src/image-size");
const { makePng, makePngHeader, makeJpeg } = require("./fixtures");

test("parses PNG dimensions from a generated file", () => {
  assert.deepEqual(parseImageSize(makePng(920, 430)),
    { format: "png", width: 920, height: 430 });
});

test("parses large capsule dimensions from a PNG header", () => {
  assert.deepEqual(parseImageSize(makePngHeader(3840, 1240)),
    { format: "png", width: 3840, height: 1240 });
  assert.deepEqual(parseImageSize(makePngHeader(600, 900)),
    { format: "png", width: 600, height: 900 });
});

test("parses JPEG dimensions from the SOF0 segment", () => {
  assert.deepEqual(parseImageSize(makeJpeg(1232, 706)),
    { format: "jpeg", width: 1232, height: 706 });
});

test("parses GIF dimensions", () => {
  const gif = Buffer.alloc(13);
  gif.write("GIF89a", 0, "ascii");
  gif.writeUInt16LE(462, 6);
  gif.writeUInt16LE(174, 8);
  assert.deepEqual(parseImageSize(gif), { format: "gif", width: 462, height: 174 });
});

test("parses WebP VP8X dimensions", () => {
  const webp = Buffer.alloc(30);
  webp.write("RIFF", 0, "ascii");
  webp.write("WEBP", 8, "ascii");
  webp.write("VP8X", 12, "ascii");
  webp.writeUIntLE(1919, 24, 3); // width - 1
  webp.writeUIntLE(1079, 27, 3); // height - 1
  assert.deepEqual(parseImageSize(webp), { format: "webp", width: 1920, height: 1080 });
});

test("returns null for non-image data", () => {
  assert.equal(parseImageSize(Buffer.from("not an image at all")), null);
  assert.equal(parseImageSize(Buffer.alloc(0)), null);
  assert.equal(parseImageSize(null), null);
});

test("returns null for truncated headers", () => {
  assert.equal(parseImageSize(makePngHeader(100, 100).subarray(0, 12)), null);
  assert.equal(parseImageSize(makeJpeg(100, 100).subarray(0, 6)), null);
});
