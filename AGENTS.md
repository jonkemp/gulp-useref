# AGENTS.md

## Commands
- Restore dependencies with `npm ci`. On `master`, `through2` must stay on 4.x: 5.x uses ESM interop and breaks `through.obj` calls with `through.obj is not a function` (the lockfile pins 4.0.2; see the `upgrade/through2` branch for the v5 `objectTransform` migration).
- `npm test` runs Mocha over `test/*.js` (~4s); focus a single test with `npx mocha --grep "<name>"`.
- `npm run lint` runs `gulp lint`, which calls ESLint with `--fix-dry-run`: it fails on non-fixable errors but neither writes nor fails on auto-fixable style violations. Use `npx eslint '*.js' 'lib/*.js'` for a strict check; `gulpfile.js` is excluded by `eslint.config.cjs`.
- CI (`.github/workflows/main.yml`, Node 22 & 24): `npm ci` -> `npm run lint` -> `npm test` -> `npm run coveralls`. PRs also run dependency review, failing on high-severity dependency changes.

## Structure and gotchas
- No build step: CommonJS `index.js` is the entrypoint (`useref(options, ...transforms)`), `lib/` holds stream helpers, and `files` publishes only `index.js` and `lib/`.
- `index.js` keeps module-level mutable state (`pluginOptions`, `transforms`, `additionalFiles`) and singleton `lib/unprocessedCounter.js` + `lib/end.js`; overlapping `useref()` instances in one process share that state, and stream completion waits for asset substreams (`lib/getGlobs.js` -> `vinyl-fs.src` -> transforms -> `gulp-concat` unless `noconcat`).
- Keep `package.json` `overrides` (`glob@>=9 <=14.0.1`, `minimatch@^10`): they patch vulnerable transitive copies while runtime `glob` stays `^7.2.0`. Upgrade `eslint` and `@eslint/js` together (v10).
- `engines.node: ">=0.10.0"` is stale; source is ES2018 and CI runs Node 22/24.
- Fixtures are in `test/fixtures/` and expected output in `test/expected/`. See `CONTRIBUTING.md` for PR and commit-message conventions (including asking first before large PRs).
