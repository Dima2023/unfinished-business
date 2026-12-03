# Design: Unfinished Business

## Architecture
Two layers. `src/core` is pure (no DOM, clock passed in) and carries every rule. `src/ui` renders and wires events. State is one array of intentions in memory, persisted after each change.

## Data model
```
Intention {
  id, text (<=200), createdAt, trigger: 'time' | 'next-open', triggerLabel,
  dueAt: ms | null, snoozeCount, notified,
  status: 'open' | 'rested' | 'exorcised', resolvedAt: ms | null, reason (<=140)
}
Export { app: 'unfinished-business', schemaVersion: 1, exportedAt, intentions: Intention[] }
```

## when.js
Normalise, then try relative ("in N unit", "half an hour", "N min from now"), then absolute (tokens: tomorrow, today, tonight, weekday, part of day, clock time). Unknown token or invalid clock time returns `undefined` and the caller falls back to `next-open` with `fallback: true`. A final guard requires a finite time greater than `now`. Whole body is in try/catch.
Rules: `tonight` = 20:00 (or now + 1 h when already past, before 23:00); a bare weekday is the next one strictly after today at 09:00; a clock time already passed rolls to tomorrow; bare numbers need "at" ("at 5" = 17:00).

## haunt.js
`score = ageDays + 2 * overdueDays + 1.5 * snoozeCount`. Level = number of thresholds [0.25, 1, 2.5, 5, 9] reached. Open ghosts with a future due time are capped at 1. Every term is non-decreasing in `now`, so the level is monotonic. Resolved ghosts are 0. Non-finite numbers count as 0.

## Visual mapping
CSS variable `--level` (0..5) sets: art width `56 + 17*level` px, SVG opacity `0.38 + 0.124*level`, glow radius, drift amplitude and period, whisper visibility, flicker at 4 and 5. Text is never faded. Reduced motion removes all animation; size, glow and text still show urgency.

## Undo
`{ before: snapshot, at }` kept for 10 s (`UNDO_MS`). Undo replaces the ghost by id with the snapshot. Ctrl/Cmd+Z also works outside text fields.

## Import
`parseImport` checks size, JSON, app marker, schema version, then each ghost field and duplicate ids, copying only known fields. `mergeImport` adds unknown ids and keeps existing ghosts. Any failure returns an error string and no state changes.

## Focus and announcements
After an action focus moves to the next ghost's first button. A polite live region announces results. The exorcise reason uses a native `<dialog>` (focus trap, Escape).

## Testing
Example tests plus seeded property tests: level bounds and monotonicity, parser contract with random phrases and noise, export/import round trip, corrupted files rejected.
