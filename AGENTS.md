# AGENTS.md

## Commands
- Restore dependencies with `npm ci`. The plugin is CommonJS but loads `through2` v5's ESM export via `require()`, so Node >= 22.13.0 is required (`engines.node`; 22.11 fails to load it and 22.12 warns).
- `npm test` runs Mocha over `test/*.js` (~4s); focus a single test with `npx mocha --grep "<name>"`.
- `npm run lint` runs `gulp lint`, which calls ESLint with `--fix-dry-run`: it fails on non-fixable errors but neither writes nor fails on auto-fixable style violations. Use `npx eslint '*.js' 'lib/*.js'` for a strict check; `gulpfile.js` is excluded by `eslint.config.cjs`.
- CI (`.github/workflows/main.yml`): `npm ci` -> `npm run lint` -> `npm test` on Node 22.13.0, 22.x, 24.x, 26.x; coverage (`npm run coveralls` + Coveralls upload) runs only on 24.x so matrix jobs don't race on a single Coveralls build. PRs also run dependency review, failing on high-severity dependency changes.

## Structure and gotchas
- No build step: CommonJS `index.js` is the entrypoint (`useref(options, ...transforms)`), `lib/` holds stream helpers, and `files` publishes only `index.js` and `lib/`.
- Each `useref()` call owns its options, transforms, `additionalFiles`, and `unprocessedCounter`/`end` instances; stream completion waits for asset substreams (`lib/getGlobs.js` -> `vinyl-fs.src` -> transforms -> `gulp-concat` unless `noconcat`). Don't move that state back to module scope.
- Keep `package.json` `overrides` (`glob@>=9 <=14.0.1`, `minimatch@^10`): they patch vulnerable transitive copies alongside upgraded runtime `glob@^15` / `through2@^5`. Upgrade `eslint` and `@eslint/js` together (v10).
- Fixtures are in `test/fixtures/` and expected output in `test/expected/`. See `CONTRIBUTING.md` for PR and commit-message conventions (including asking first before large PRs).
