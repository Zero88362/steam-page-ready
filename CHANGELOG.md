# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2026-12-25

### Added

- Zero-dependency image dimension parsing for PNG, JPEG, GIF, and WebP
  (header-only, no pixel decoding).
- Capsule checks: header (920x430), small (462x174), main (1232x706),
  library capsule (600x900), library hero (3840x1240), and library logo
  (up to 1280x720), with aspect-ratio-aware warnings.
- Screenshot count and resolution check (at least 5, 1920x1080 recommended).
- Trailer presence check.
- Short description check with the 300-character limit.
- About text and tags/genres list checks (`tags.txt` or `tags.json`).
- Weighted 0-100 readiness score with terminal, Markdown, and JSON output.
- `--fail-under` flag for CI gates.
