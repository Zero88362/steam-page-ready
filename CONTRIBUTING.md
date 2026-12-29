# Contributing

Thanks for your interest in improving steam-page-ready.

## Getting started

You need Node.js 20 or newer. There are no dependencies to install.

```bash
git clone https://github.com/Zero88362/steam-page-ready.git
cd steam-page-ready
npm test
node ./src/cli.js ./some-asset-folder
```

## Guidelines

- Keep the zero-dependency rule: use only the Node.js standard library.
- New checks need tests. Generate image fixtures in code
  (see `test/fixtures.js`) instead of committing binary files.
- Capsule sizes are recommendations; if Steamworks changes them, link the
  official documentation in your pull request.
- Keep advice strings concrete: say what to add and where it is used.

## Pull requests

1. Fork the repository and create a branch.
2. Make your change with tests; `npm test` must pass.
3. Update `CHANGELOG.md` under "Unreleased".
4. Open a pull request describing the change and why it helps.
