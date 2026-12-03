# Unfinished Business

A haunted reminder app. Everything you *meant* to do becomes a ghost. The longer you ignore it, the closer it drifts, the brighter it glows and the louder it whispers. Lay it to rest, or exorcise it on purpose.

Built with [Kiro](https://kiro.dev) for Kiroween 2026 (Costume Contest). It is also a small prototype of **JINN**, an iPhone memory companion, for Best Startup Project: people forget intentions (prospective memory), and urgency is shown by how loud the ghost is.

No accounts, no servers, no analytics, no dependencies. Your data stays in your browser.

## Features

- **Summon** an intention in one line, with an optional "haunt me" trigger: "in 2 hours", "tonight", "tomorrow 9am", "friday", "5pm", or next time you open the app. Phrases the app does not understand fall back to "next open", and it tells you.
- **Haunt level 0 to 5** from age, how overdue it is and how often you snoozed it. Level drives size, brightness, how much the ghost bobs (level 0 is still, level 5 is restless), glow and an optional whisper. At levels 4 and 5 the ghost pushes out past the corner of its card and the card glows like a candle.
- **Haunting room**: ghosts sorted loudest first, each readable as plain text (level, timing, snooze count).
- **Not tonight** (snooze to tomorrow 9:00), **Lay to rest**, **Exorcise** (needs a short reason). **Undo** for 10 seconds, by button or Ctrl/Cmd+Z. Lay to rest makes the ghost rise and dissolve; exorcise shrinks it into a puff of smoke.
- **Graveyard**: tombstones with summoned and resolved dates and outcome. Stats: kept vs. exorcised, average days to rest.
- **Vault**: export and import JSON (schema version, strict validation, invalid files change nothing; imports are added next to existing ghosts), whisper on/off, opt-in browser notifications when a ghost becomes due (the page must be open).
- **Atmosphere**: a night sky that covers the whole page, faint twinkling stars, three slow fog layers, a flickering candle, and quiet empty states ("The room is quiet. Nothing left undone.", "No one rests here yet."). All motion is pure CSS.
- **Accessible**: keyboard-only use, visible focus, AA contrast, `prefers-reduced-motion` removes bobbing, flicker, fog, stars twinkle and the leave animations (cards then leave instantly).

## How to run

ES modules need a web server, so `index.html` will not work from `file://`. Any static host works, including GitHub Pages (branch `main`, root). All asset and import paths are relative, so it also works under a sub-path such as `/unfinished-business/`. Locally, with tools you already have:

```sh
python3 -m http.server 8000   # then open http://localhost:8000
# or: npx --yes serve .       # optional, not a project dependency
```

## How to test

```sh
node --test
```

Node 20 or newer, nothing to install. Property-based tests use a small seeded generator in `tests/support/prop.js`. A failure prints its seed. Replay with `PROP_SEED=<n> node --test`, or run more cases with `PROP_RUNS=5000 node --test`.

Properties covered: haunt level stays in 0..5 and never drops as time passes; `parseWhen` never throws and returns either a future time or "next open"; export then import returns every intention unchanged; corrupted files are rejected.

## Project layout

See [.kiro/steering/structure.md](.kiro/steering/structure.md). Short version: pure logic in `src/core/` (tested, no DOM), DOM code in `src/ui/`, tests in `tests/`.

## How Kiro was used

- **Steering** (`.kiro/steering/`): `product.md`, `tech.md` and `structure.md` hold the constraints (zero dependencies, pure core, accessibility, privacy) so every change followed them.
- **Spec** (`.kiro/specs/unfinished-business/`): EARS requirements, design and a task list. The tests map to the requirement numbers.
- **Hooks** (`.kiro/hooks/`): one runs `node --test` when files in `src/core` or `tests` are saved. The other asks Kiro to keep this README's feature list in sync when `src/ui` changes.
- **Vibe mode**: Kiro wrote the core and tests first, then the UI, and checked the running page in a headless browser (summon, snooze, undo, exorcise, graveyard, rejected import).

## Known limits

- Notifications only fire while the page is open. A service worker could add more, but it is outside the zero-complexity scope of this prototype.
- "Tonight" is 20:00 and a bare weekday or "tomorrow" is 09:00, in your local time zone.

## License

MIT. See [LICENSE](LICENSE).
