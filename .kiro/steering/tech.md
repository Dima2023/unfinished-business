---
inclusion: always
---
# Tech constraints

- Plain HTML, CSS and vanilla JavaScript ES modules. **Zero runtime and zero dev dependencies.** No npm install, no bundler, no build step. `package.json` only sets `"type": "module"` and the `test` script.
- Must run when served as static files (GitHub Pages). ES modules need http(s), not `file://`.
- Persistence: `localStorage` only. Same JSON schema for storage and export (`app`, `schemaVersion`, `intentions`).
- Tests: built-in Node runner, `node --test`. Property-based tests use the seeded generator in `tests/support/prop.js` (no fast-check). Failures print the seed; replay with `PROP_SEED=<n>`, more cases with `PROP_RUNS=<n>`.
- Pure logic lives in `src/core/*.js` and must not touch the DOM, `window`, `localStorage` or the real clock (pass `now` in).
- Notifications are requested only on a user click and only shown when permission is `granted`.
- Network: do not add fonts, CDNs, analytics or fetch calls.
- Code style: 2 spaces, single quotes, semicolons, small functions, JSDoc-style one-line comments where behavior is not obvious.
