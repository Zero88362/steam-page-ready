"use strict";

// steam-page-ready: audit a folder of Steam store page assets for readiness.
// Zero dependencies. Everything runs locally; nothing is uploaded.
//
// The dimensions below are the commonly recommended Steamworks capsule
// sizes at the time of writing. They are recommendations, not a substitute
// for the official documentation — always confirm against the current
// Steamworks graphical asset rules before submitting a store page.

const fs = require("node:fs");
const path = require("node:path");
const { readImageSize } = require("./image-size");

const CAPSULES = [
  {
    id: "header-capsule",
    title: "Header capsule",
    width: 920,
    height: 430,
    weight: 10,
    patterns: [/header/i, /capsule[_-]?header/i],
    advice: "Add a header capsule (recommended 920x430), e.g. header.png. It is the main image shown across the store.",
  },
  {
    id: "small-capsule",
    title: "Small capsule",
    width: 462,
    height: 174,
    weight: 8,
    patterns: [/small[_-]?capsule/i, /capsule[_-]?small/i],
    advice: "Add a small capsule (recommended 462x174), e.g. small_capsule.png. It appears in search results and lists.",
  },
  {
    id: "main-capsule",
    title: "Main capsule",
    width: 1232,
    height: 706,
    weight: 8,
    patterns: [/main[_-]?capsule/i, /capsule[_-]?main/i],
    advice: "Add a main capsule (recommended 1232x706), e.g. main_capsule.png. It is used in featured placements.",
  },
  {
    id: "library-capsule",
    title: "Library capsule (vertical)",
    width: 600,
    height: 900,
    weight: 7,
    patterns: [/library[_-]?capsule/i, /vertical[_-]?capsule/i, /capsule[_-]?vertical/i],
    advice: "Add a vertical library capsule (recommended 600x900), e.g. library_capsule.png. It fills the grid view in players' libraries.",
  },
  {
    id: "library-hero",
    title: "Library hero",
    width: 3840,
    height: 1240,
    weight: 7,
    patterns: [/library[_-]?hero/i, /hero/i],
    advice: "Add a library hero image (recommended 3840x1240), e.g. library_hero.png. It banners the top of the library detail page.",
  },
  {
    id: "library-logo",
    title: "Library logo (transparent PNG)",
    width: 1280,
    height: 720,
    weight: 5,
    patterns: [/library[_-]?logo/i, /logo/i],
    advice: "Add a transparent library logo (recommended up to 1280x720 PNG), e.g. library_logo.png. It is composited over the hero image.",
    allowSmaller: true,
  },
];

const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp"]);
const VIDEO_EXTENSIONS = new Set([".mp4", ".mov", ".webm", ".mkv"]);

const SHORT_DESCRIPTION_LIMIT = 300;
const MIN_SCREENSHOTS = 5;
const RECOMMENDED_SCREENSHOT = { width: 1920, height: 1080 };

async function walk(root, depth = 0) {
  const entries = [];
  if (depth > 4) return entries;
  let dirents;
  try {
    dirents = await fs.promises.readdir(root, { withFileTypes: true });
  } catch {
    return entries;
  }
  for (const dirent of dirents) {
    if (dirent.name.startsWith(".")) continue;
    const full = path.join(root, dirent.name);
    if (dirent.isDirectory()) {
      entries.push(...(await walk(full, depth + 1)));
    } else if (dirent.isFile()) {
      entries.push(full);
    }
  }
  return entries;
}

function result(check, status, detail) {
  return {
    id: check.id,
    title: check.title,
    weight: check.weight,
    status, // "pass" | "warn" | "fail"
    detail,
    advice: status === "pass" ? null : check.advice,
  };
}

async function checkCapsule(check, images) {
  const candidates = images.filter((file) =>
    check.patterns.some((pattern) => pattern.test(path.basename(file)))
  );
  if (candidates.length === 0) {
    return result(check, "fail", `No file matching ${check.title.toLowerCase()} found.`);
  }
  let best = null;
  for (const file of candidates) {
    const size = await readImageSize(file).catch(() => null);
    if (!size) continue;
    const exact = size.width === check.width && size.height === check.height;
    const entry = { file, size, exact };
    if (exact) { best = entry; break; }
    if (!best) best = entry;
  }
  if (!best) {
    return result(check, "fail",
      `Found ${path.basename(candidates[0])} but could not read its dimensions.`);
  }
  const name = path.basename(best.file);
  const dims = `${best.size.width}x${best.size.height}`;
  if (best.exact) {
    return result(check, "pass", `${name} is ${dims}.`);
  }
  if (check.allowSmaller &&
      best.size.width <= check.width && best.size.height <= check.height) {
    return result(check, "pass", `${name} is ${dims} (within ${check.width}x${check.height}).`);
  }
  const sameAspect = Math.abs(
    best.size.width / best.size.height - check.width / check.height
  ) < 0.01;
  return result(
    check,
    sameAspect ? "warn" : "fail",
    `${name} is ${dims}, recommended ${check.width}x${check.height}` +
      (sameAspect ? " (same aspect ratio, wrong size)." : " (aspect ratio differs).")
  );
}

async function checkScreenshots(images) {
  const check = {
    id: "screenshots",
    title: "Screenshots",
    weight: 15,
    advice: `Add at least ${MIN_SCREENSHOTS} screenshots (recommended ${RECOMMENDED_SCREENSHOT.width}x${RECOMMENDED_SCREENSHOT.height}) in a screenshots/ folder or named screenshot_01.png, screenshot_02.png, ...`,
  };
  const shots = images.filter((file) => {
    const base = path.basename(file);
    const parent = path.basename(path.dirname(file));
    return /screenshot/i.test(parent) || /screenshot/i.test(base) ||
      /^shot[_-]?\d+/i.test(base);
  });
  if (shots.length === 0) {
    return result(check, "fail", "No screenshots found.");
  }
  let fullRes = 0;
  for (const file of shots) {
    const size = await readImageSize(file).catch(() => null);
    if (size && size.width >= RECOMMENDED_SCREENSHOT.width &&
        size.height >= RECOMMENDED_SCREENSHOT.height) fullRes += 1;
  }
  if (shots.length < MIN_SCREENSHOTS) {
    return result(check, "warn",
      `${shots.length} screenshot(s) found, at least ${MIN_SCREENSHOTS} recommended.`);
  }
  if (fullRes < shots.length) {
    return result(check, "warn",
      `${shots.length} screenshots, but only ${fullRes} at ${RECOMMENDED_SCREENSHOT.width}x${RECOMMENDED_SCREENSHOT.height} or larger.`);
  }
  return result(check, "pass",
    `${shots.length} screenshots at ${RECOMMENDED_SCREENSHOT.width}x${RECOMMENDED_SCREENSHOT.height} or larger.`);
}

function checkTrailer(files) {
  const check = {
    id: "trailer",
    title: "Trailer video",
    weight: 10,
    advice: "Add a trailer video file (e.g. trailer.mp4) or a trailers/ folder. Store pages without a trailer convert noticeably worse.",
  };
  const videos = files.filter((file) =>
    VIDEO_EXTENSIONS.has(path.extname(file).toLowerCase()) &&
    (/trailer/i.test(path.basename(file)) ||
     /trailer/i.test(path.basename(path.dirname(file))))
  );
  if (videos.length === 0) {
    return result(check, "fail", "No trailer video file found.");
  }
  return result(check, "pass", `Found ${videos.map((f) => path.basename(f)).join(", ")}.`);
}

async function readTextFile(files, patterns) {
  const match = files.find((file) =>
    patterns.some((pattern) => pattern.test(path.basename(file)))
  );
  if (!match) return null;
  const text = await fs.promises.readFile(match, "utf8").catch(() => null);
  return text === null ? null : { file: match, text };
}

async function checkShortDescription(files) {
  const check = {
    id: "short-description",
    title: "Short description",
    weight: 8,
    advice: `Write the short description to short-description.txt and keep it within ${SHORT_DESCRIPTION_LIMIT} characters. It is the text shown next to the header capsule.`,
  };
  const found = await readTextFile(files, [/short[_-]?description/i, /^short[_-]?desc/i]);
  if (!found) return result(check, "fail", "No short-description.txt found.");
  const text = found.text.trim();
  const length = [...text].length;
  if (length === 0) return result(check, "fail", `${path.basename(found.file)} is empty.`);
  if (length > SHORT_DESCRIPTION_LIMIT) {
    return result(check, "fail",
      `Short description is ${length} characters, over the ${SHORT_DESCRIPTION_LIMIT}-character limit.`);
  }
  return result(check, "pass", `Short description is ${length}/${SHORT_DESCRIPTION_LIMIT} characters.`);
}

async function checkAbout(files) {
  const check = {
    id: "about",
    title: "About this game text",
    weight: 7,
    advice: "Write the long store description to about.md (or about.txt): what the game is, its core loop, and its key features.",
  };
  const found = await readTextFile(files, [/^about/i, /description/i]);
  // Avoid matching the short description file itself.
  if (!found || /short/i.test(path.basename(found.file))) {
    return result(check, "fail", "No about.md / about.txt found.");
  }
  const words = found.text.trim().split(/\s+/).filter(Boolean).length;
  if (words < 50) {
    return result(check, "warn", `About text is only ${words} word(s); flesh it out.`);
  }
  return result(check, "pass", `About text found (${words} words).`);
}

async function checkTags(files) {
  const check = {
    id: "tags",
    title: "Tags / genres list",
    weight: 5,
    advice: "List planned store tags in tags.txt (one per line) or tags.json. Aim for 5-20 specific tags that match how players browse.",
  };
  const found = await readTextFile(files, [/^tags?\.(txt|json|md)$/i, /genres?\.(txt|json|md)$/i]);
  if (!found) return result(check, "fail", "No tags.txt / tags.json found.");
  let tags = [];
  if (found.file.endsWith(".json")) {
    try {
      const parsed = JSON.parse(found.text);
      tags = Array.isArray(parsed) ? parsed : parsed.tags || [];
    } catch {
      return result(check, "fail", `${path.basename(found.file)} is not valid JSON.`);
    }
  } else {
    tags = found.text.split(/[\n,]/).map((t) => t.trim()).filter(Boolean);
  }
  if (tags.length < 5) {
    return result(check, "warn", `Only ${tags.length} tag(s) listed; 5-20 recommended.`);
  }
  if (tags.length > 20) {
    return result(check, "warn", `${tags.length} tags listed; trim to the 20 most relevant.`);
  }
  return result(check, "pass", `${tags.length} tags listed.`);
}

async function audit(root) {
  const resolved = path.resolve(root);
  const stat = await fs.promises.stat(resolved).catch(() => null);
  if (!stat || !stat.isDirectory()) {
    throw new Error(`Not a directory: ${root}`);
  }
  const files = await walk(resolved);
  const images = files.filter((file) =>
    IMAGE_EXTENSIONS.has(path.extname(file).toLowerCase())
  );

  const checks = [];
  for (const capsule of CAPSULES) {
    checks.push(await checkCapsule(capsule, images));
  }
  checks.push(await checkScreenshots(images));
  checks.push(checkTrailer(files));
  checks.push(await checkShortDescription(files));
  checks.push(await checkAbout(files));
  checks.push(await checkTags(files));

  const totalWeight = checks.reduce((sum, c) => sum + c.weight, 0);
  const earned = checks.reduce((sum, c) => {
    if (c.status === "pass") return sum + c.weight;
    if (c.status === "warn") return sum + c.weight / 2;
    return sum;
  }, 0);
  const score = Math.round((earned / totalWeight) * 100);

  return {
    tool: "steam-page-ready",
    root: resolved,
    score,
    grade: score >= 90 ? "ready" : score >= 70 ? "almost" : score >= 40 ? "in-progress" : "not-ready",
    checks,
  };
}

module.exports = {
  audit,
  CAPSULES,
  SHORT_DESCRIPTION_LIMIT,
  MIN_SCREENSHOTS,
  RECOMMENDED_SCREENSHOT,
};
