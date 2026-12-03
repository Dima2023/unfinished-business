---
inclusion: always
---
# Product: Unfinished Business

A haunted reminder web app for Kiroween 2026 (Costume Contest). It is also a prototype of JINN, an iPhone memory companion, for Best Startup Project.

- Problem: people forget what they *meant* to do (prospective memory).
- Every unfinished intention is a ghost. The longer it is ignored, the more it haunts: bigger, brighter, faster drift, whispers. **Intensity = urgency.** Decoration must never hide or lower the contrast of the text.
- Two ways to resolve a ghost: **Lay to rest** (done) or **Exorcise** (dropped on purpose, with a short reason). Resolved ghosts go to a quiet **Graveyard** with dates and stats (kept vs. exorcised, average days to rest).
- Summon in one line with an optional "haunt me" trigger ("in 2 hours", "tomorrow 9am", "tonight", "friday") or "next time I open the app". Unknown phrases fall back to "next open" and the UI says so.
- "Not tonight" snoozes (pushes the trigger, raises the snooze counter). Undo lasts 10 seconds.
- Privacy: data stays in the browser (localStorage). No accounts, servers or analytics. JSON export/import with a schema version; invalid files are rejected and nothing is overwritten.
- Original look only: system fonts, CSS/SVG art drawn in this repo, no third-party characters.
- Accessibility is a feature: keyboard-only use, visible focus, WCAG AA contrast, `prefers-reduced-motion` turns off drifting and flicker, every ghost is readable as plain text.
