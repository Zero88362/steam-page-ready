"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { audit } = require("../src/index");
const { render } = require("../src/render");
const { parseArgs } = require("../src/cli");
const { makePngHeader, makeJpeg } = require("./fixtures");

async function makeAssetsDir(t, files) {
  const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "steam-page-ready-"));
  t.after(() => fs.promises.rm(dir, { recursive: true, force: true }));
  for (const [name, content] of Object.entries(files)) {
    const full = path.join(dir, name);
    await fs.promises.mkdir(path.dirname(full), { recursive: true });
    await fs.promises.writeFile(full, content);
  }
  return dir;
}

function completeAssets() {
  const files = {
    "header.png": makePngHeader(920, 430),
    "small_capsule.jpg": makeJpeg(462, 174),
    "main_capsule.png": makePngHeader(1232, 706),
    "library_capsule.png": makePngHeader(600, 900),
    "library_hero.png": makePngHeader(3840, 1240),
    "library_logo.png": makePngHeader(1000, 500),
    "trailer.mp4": Buffer.from("not really a video"),
    "short-description.txt": "A first-person roguelite shooter aboard a lunar station.",
    "about.md": "# About\n\n" + "Explore the station, clear rooms, and build your loadout. ".repeat(12),
    "tags.txt": "FPS\nRoguelite\nSci-fi\nIndie\nAction\nShooter\n",
  };
  for (let i = 1; i <= 6; i++) {
    files[`screenshots/screenshot_0${i}.png`] = makePngHeader(1920, 1080);
  }
  return files;
}

test("a complete asset folder scores 100", async (t) => {
  const dir = await makeAssetsDir(t, completeAssets());
  const report = await audit(dir);
  assert.equal(report.score, 100);
  assert.equal(report.grade, "ready");
  assert.ok(report.checks.every((c) => c.status === "pass"));
});

test("an empty folder scores 0 with advice on every check", async (t) => {
  const dir = await makeAssetsDir(t, {});
  const report = await audit(dir);
  assert.equal(report.score, 0);
  assert.equal(report.grade, "not-ready");
  assert.ok(report.checks.every((c) => c.status === "fail" && c.advice));
});

test("wrong capsule size with same aspect ratio warns", async (t) => {
  const files = completeAssets();
  files["header.png"] = makePngHeader(460, 215); // half size, same ratio
  const dir = await makeAssetsDir(t, files);
  const report = await audit(dir);
  const header = report.checks.find((c) => c.id === "header-capsule");
  assert.equal(header.status, "warn");
  assert.match(header.detail, /460x215/);
  assert.ok(report.score < 100);
});

test("wrong aspect ratio fails the capsule check", async (t) => {
  const files = completeAssets();
  files["header.png"] = makePngHeader(920, 920);
  const dir = await makeAssetsDir(t, files);
  const report = await audit(dir);
  const header = report.checks.find((c) => c.id === "header-capsule");
  assert.equal(header.status, "fail");
});

test("too few screenshots warns", async (t) => {
  const files = completeAssets();
  for (let i = 3; i <= 6; i++) delete files[`screenshots/screenshot_0${i}.png`];
  const dir = await makeAssetsDir(t, files);
  const report = await audit(dir);
  const shots = report.checks.find((c) => c.id === "screenshots");
  assert.equal(shots.status, "warn");
  assert.match(shots.detail, /2 screenshot/);
});

test("short description over 300 characters fails", async (t) => {
  const files = completeAssets();
  files["short-description.txt"] = "x".repeat(301);
  const dir = await makeAssetsDir(t, files);
  const report = await audit(dir);
  const check = report.checks.find((c) => c.id === "short-description");
  assert.equal(check.status, "fail");
  assert.match(check.detail, /301 characters/);
});

test("tags.json is accepted", async (t) => {
  const files = completeAssets();
  delete files["tags.txt"];
  files["tags.json"] = JSON.stringify(["FPS", "Roguelite", "Sci-fi", "Indie", "Action"]);
  const dir = await makeAssetsDir(t, files);
  const report = await audit(dir);
  assert.equal(report.checks.find((c) => c.id === "tags").status, "pass");
});

test("audit rejects a missing directory", async () => {
  await assert.rejects(() => audit("/definitely/not/a/real/path"), /Not a directory/);
});

test("renders terminal, markdown, and JSON", async (t) => {
  const dir = await makeAssetsDir(t, completeAssets());
  const report = await audit(dir);
  assert.match(render(report, "terminal"), /Score: 100\/100/);
  assert.match(render(report, "markdown"), /# Steam page readiness report/);
  const parsed = JSON.parse(render(report, "json"));
  assert.equal(parsed.score, 100);
  assert.equal(parsed.checks.length, report.checks.length);
});

test("CLI argument parsing", () => {
  assert.deepEqual(parseArgs([]),
    { folder: ".", format: "terminal", failUnder: null });
  assert.deepEqual(parseArgs(["./assets", "--format=json", "--fail-under", "80"]),
    { folder: "./assets", format: "json", failUnder: 80 });
  assert.throws(() => parseArgs(["--format", "yaml"]), /Unknown format/);
  assert.throws(() => parseArgs(["--nope"]), /Unknown option/);
});
