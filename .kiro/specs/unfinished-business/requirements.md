# Requirements: Unfinished Business

Requirements use EARS patterns. "The app" is the browser application.

## R1 Summon
1. WHEN the user submits non-empty text, THE app SHALL create an open ghost with a unique id and the creation time.
2. WHEN the user submits empty or whitespace-only text, THE app SHALL NOT create a ghost.
3. WHEN the "haunt me" phrase is a supported time phrase, THE app SHALL set the due time to that time.
4. WHEN the "haunt me" phrase is empty or means "next time I open the app", THE app SHALL set the trigger to "next open".
5. IF the phrase is not understood, THEN THE app SHALL use "next open" AND SHALL tell the user that it did not understand the phrase.
6. THE parser SHALL never throw and SHALL return either a time later than "now" or "next open".

## R2 Haunt level
1. THE app SHALL compute a haunt level from 0 to 5 from age, due time and snooze count.
2. WHILE a ghost is open, THE level SHALL NOT decrease as time passes.
3. THE level SHALL NOT exceed 5 for any input.
4. WHEN the snooze count rises, THE level score SHALL rise.
5. WHILE a ghost is not yet due, THE level SHALL NOT exceed 1.

## R3 Haunting room
1. THE app SHALL list open ghosts sorted by haunt level, highest first.
2. THE app SHALL map level to size, brightness, drift speed and glow, and MAY show a whisper for level 2 and up.
3. WHERE the user turned whispers off, THE app SHALL NOT show whispers.
4. WHEN a ghost becomes due AND notification permission is granted, THE app SHALL show one browser notification for it.
5. THE app SHALL request notification permission only after the user presses the notification button.
6. WHEN the app is opened, THE app SHALL make all waiting "next open" ghosts due.

## R4 Resolving
1. WHEN the user presses "Not tonight", THE app SHALL move the due time to tomorrow 09:00 (or keep a later one) AND increase the snooze count by one.
2. WHEN the user presses "Lay to rest", THE app SHALL mark the ghost rested with the resolution time.
3. WHEN the user confirms an exorcism with a non-empty reason, THE app SHALL mark the ghost exorcised with the reason and time.
4. IF the reason is empty, THEN THE app SHALL NOT exorcise the ghost.
5. WHEN a ghost is resolved or snoozed, THE app SHALL offer Undo for 10 seconds AND SHALL restore the previous state when Undo is used within that time.

## R5 Graveyard
1. THE app SHALL show resolved ghosts as tombstones with created date, resolved date and outcome, newest first.
2. THE app SHALL show the number kept, the number exorcised and the average days to rest.

## R6 Data
1. THE app SHALL store ghosts only in browser localStorage.
2. WHEN the user exports, THE app SHALL download JSON with the app marker, schema version and all ghosts.
3. WHEN the user imports a file, THE app SHALL validate every field before changing any data.
4. IF the file is invalid or from a newer schema, THEN THE app SHALL show a clear message AND SHALL NOT change stored data.
5. FOR ALL valid ghost lists, export followed by import SHALL return an identical list.

## R7 Accessibility
1. THE app SHALL be fully usable with the keyboard, with a visible focus indicator.
2. THE text and controls SHALL meet WCAG AA contrast.
3. WHILE the user prefers reduced motion, THE app SHALL NOT animate bobbing, flicker, fog, stars or the resolve animations.
4. THE app SHALL expose every ghost, its level, timing and actions as plain text; decorative SVG SHALL be hidden from assistive technology.

## R8 Constraints
1. THE app SHALL have no runtime or dev dependencies, no build step and no network calls.

## R9 Atmosphere
1. THE app SHALL paint the night sky over the full page height without a seam.
2. WHEN a ghost is laid to rest or exorcised, THE app SHALL play a short leaving animation before the card is removed, unless the user prefers reduced motion.
3. WHEN a room has no ghosts or the graveyard is empty, THE app SHALL show a quiet empty-state message.
4. THE app SHALL work when served from a sub-path (relative asset paths).
