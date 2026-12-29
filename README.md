# steam-page-ready

[![CI](https://github.com/Zero88362/steam-page-ready/actions/workflows/ci.yml/badge.svg)](https://github.com/Zero88362/steam-page-ready/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js 20+](https://img.shields.io/badge/Node.js-20%2B-339933.svg)](https://nodejs.org/)

**Audit your Steam store page assets before Steamworks does.**

`steam-page-ready` is a zero-dependency command-line tool that checks a folder
of Steam store page assets — capsules, screenshots, trailer, store copy, and
tags — and produces a readiness score with concrete next steps. It reads image
dimensions directly from PNG/JPEG/GIF/WebP file headers, runs entirely
locally, and never uploads anything.

> **Note:** The capsule sizes below are the commonly recommended Steamworks
> dimensions at the time of writing. Steam's requirements change; always
> confirm against the current
> [Steamworks graphical asset documentation](https://partner.steamgames.com/doc/store/assets)
> before submitting your store page. This tool is not affiliated with Valve.

## Why

Store page assets are usually assembled at the last minute, in a folder full
of files named `final_v2_REAL.png`. Missing a capsule, shipping a header at
half resolution, or writing a 400-character short description is easy to do
and annoying to discover during review. `steam-page-ready` turns the asset
checklist into a repeatable local check you can run before every page update
or in CI.

- **Private by design:** audits run locally, no network access.
- **Zero dependencies:** one Node.js install is all you need.
- **Actionable:** every failed check includes a concrete next step.
- **Automation-friendly:** terminal, Markdown, and stable JSON output,
  plus `--fail-under` for CI gates.

## Quick start

Node.js 20 or newer is required.

```bash
npx steam-page-ready ./store-assets
```

Until the first npm release, clone the repository and run:

```bash
node ./src/cli.js /path/to/your/store-assets
```

## Expected layout

Name your files so the tool can find them (matching is case-insensitive,
and subfolders are scanned):

```
store-assets/
  header.png              # 920x430
  small_capsule.png       # 462x174
  main_capsule.png        # 1232x706
  library_capsule.png     # 600x900 (vertical)
  library_hero.png        # 3840x1240
  library_logo.png        # transparent PNG, up to 1280x720
  screenshots/
    screenshot_01.png     # 1920x1080 recommended, at least 5
    screenshot_02.png
    ...
  trailer.mp4
  short-description.txt   # max 300 characters
  about.md                # long "About this game" text
  tags.txt                # one tag per line (or tags.json)
```

## What it checks

| Check | Recommendation |
| --- | --- |
| Header capsule | 920x430 |
| Small capsule | 462x174 |
| Main capsule | 1232x706 |
| Library capsule (vertical) | 600x900 |
| Library hero | 3840x1240 |
| Library logo | transparent PNG, up to 1280x720 |
| Screenshots | at least 5, 1920x1080 or larger |
| Trailer | a video file present (`trailer.mp4`, …) |
| Short description | present, within 300 characters |
| About text | present, at least ~50 words |
| Tags | 5–20 listed in `tags.txt` / `tags.json` |

Capsules at the right aspect ratio but the wrong size score a warning;
the wrong aspect ratio fails. Each check is weighted; warnings earn half
credit. The final score is 0–100.

## Usage

```bash
steam-page-ready [folder] [options]
```

| Option | Description |
| --- | --- |
| `--format <terminal\|markdown\|json>` | Output format (default: `terminal`) |
| `--fail-under <score>` | Exit with code 1 if the score is below `<score>` |
| `-h, --help` | Show help |
| `-v, --version` | Show version |

### Example

```console
$ steam-page-ready ./store-assets
steam-page-ready — /home/you/game/store-assets
Score: 74/100 (almost)

  ✓ Header capsule — header.png is 920x430.
  ✓ Small capsule — small_capsule.png is 462x174.
  ! Main capsule — main_capsule.png is 616x353, recommended 1232x706 (same aspect ratio, wrong size).
      → Add a main capsule (recommended 1232x706), e.g. main_capsule.png. It is used in featured placements.
  ✗ Library hero — No file matching library hero found.
      → Add a library hero image (recommended 3840x1240), e.g. library_hero.png. It banners the top of the library detail page.
  ...
```

### In CI

```yaml
- name: Check Steam page assets
  run: npx steam-page-ready ./store-assets --fail-under 90
```

## Library use

```js
const { audit } = require("steam-page-ready");

const report = await audit("./store-assets");
console.log(report.score, report.grade);
for (const check of report.checks) {
  console.log(check.status, check.title, check.detail);
}
```

## Related

- [oss-ready](https://github.com/Zero88362/oss-ready) — the same idea for
  open-source repository readiness.

## License

[MIT](LICENSE)
