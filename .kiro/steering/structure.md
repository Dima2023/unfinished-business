---
inclusion: always
---
# Repository structure

```
index.html            page shell and all static markup
styles.css            theme, ghost levels (CSS variable --level), reduced-motion rules
src/core/             pure, DOM-free, tested
  when.js             parseWhen(): phrases -> time | next-open
  haunt.js            hauntLevel() 0..5, sorting, whispers
  intentions.js       create, snooze, rest, exorcise, undo window, next-open arming
  stats.js            graveyard statistics
  transfer.js         export / import / validation / merge
  duration.js         plain-English time wording
src/ui/               DOM code only; calls into src/core
  main.js             wiring, rendering, events
  ghost.js            SVG ghosts and tombstones
  storage.js          localStorage wrapper
tests/                *.test.js, run by `node --test`
tests/support/        seeded RNG, forAll(), generators
.kiro/                steering, hooks, spec
```

Rules: new logic goes in `src/core` with a test first. `src/ui` never contains business rules. README feature list must match what `src/ui` offers.
