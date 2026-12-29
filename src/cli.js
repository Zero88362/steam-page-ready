#!/usr/bin/env node
"use strict";

const { audit } = require("./index");
const { render } = require("./render");
const pkg = require("../package.json");

const HELP = `steam-page-ready — audit a folder of Steam store page assets

Usage:
  steam-page-ready [folder] [options]

Options:
  --format <terminal|markdown|json>   Output format (default: terminal)
  --fail-under <score>                Exit 1 if the score is below <score>
  -h, --help                          Show this help
  -v, --version                       Show version

Examples:
  steam-page-ready ./store-assets
  steam-page-ready ./store-assets --format markdown > report.md
  steam-page-ready . --format json --fail-under 80

Expected layout (all optional, missing items lower the score):
  header.png  small_capsule.png  main_capsule.png
  library_capsule.png  library_hero.png  library_logo.png
  screenshots/screenshot_01.png ...
  trailer.mp4
  short-description.txt  about.md  tags.txt
`;

function parseArgs(argv) {
  const options = { folder: ".", format: "terminal", failUnder: null };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") options.help = true;
    else if (arg === "-v" || arg === "--version") options.version = true;
    else if (arg === "--format") options.format = argv[++i];
    else if (arg.startsWith("--format=")) options.format = arg.slice(9);
    else if (arg === "--fail-under") options.failUnder = Number(argv[++i]);
    else if (arg.startsWith("--fail-under=")) options.failUnder = Number(arg.slice(13));
    else if (arg.startsWith("-")) throw new Error(`Unknown option: ${arg}`);
    else options.folder = arg;
  }
  if (!["terminal", "markdown", "json"].includes(options.format)) {
    throw new Error(`Unknown format: ${options.format}`);
  }
  if (options.failUnder !== null &&
      (!Number.isFinite(options.failUnder) || options.failUnder < 0 || options.failUnder > 100)) {
    throw new Error("--fail-under must be a number between 0 and 100");
  }
  return options;
}

async function main(argv) {
  const options = parseArgs(argv);
  if (options.help) {
    process.stdout.write(HELP);
    return 0;
  }
  if (options.version) {
    process.stdout.write(`${pkg.version}\n`);
    return 0;
  }
  const report = await audit(options.folder);
  process.stdout.write(`${render(report, options.format)}\n`);
  if (options.failUnder !== null && report.score < options.failUnder) return 1;
  return 0;
}

if (require.main === module) {
  main(process.argv.slice(2))
    .then((code) => { process.exitCode = code; })
    .catch((error) => {
      process.stderr.write(`steam-page-ready: ${error.message}\n`);
      process.exitCode = 2;
    });
}

module.exports = { parseArgs, main };
