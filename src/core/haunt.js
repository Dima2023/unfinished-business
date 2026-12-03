// Haunt level: how loudly an unfinished intention haunts you. Pure.

export const HAUNT_MAX = 5;
const DAY = 86_400_000;
// score thresholds for levels 1..5
const THRESHOLDS = [0.25, 1, 2.5, 5, 9];

const WHISPERS = {
  2: ['Still here.', 'You remember me, don’t you?', 'It will not take long…'],
  3: ['Every day you wait, I grow.', 'You said you would.', 'I am not going anywhere.'],
  4: ['I can hear you not thinking about me.', 'The candle is burning low.', 'Why do you keep turning away?'],
  5: ['I AM THE THING YOU MEANT TO DO.', 'Finish me, or send me away. Choose.', 'I have waited so long.'],
};

function num(v) {
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
}

export function hashString(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export function isDue(intention, now) {
  return intention.status === 'open' && typeof intention.dueAt === 'number' && intention.dueAt <= now;
}

/** Continuous urgency score; non-decreasing in `now` for a fixed intention. */
export function hauntScore(intention, now) {
  const age = Math.max(0, num(now) - num(intention.createdAt));
  const overdue = typeof intention.dueAt === 'number' ? Math.max(0, num(now) - intention.dueAt) : 0;
  const snoozes = Math.max(0, Math.floor(num(intention.snoozeCount)));
  return age / DAY + (2 * overdue) / DAY + 1.5 * snoozes;
}

/** Integer 0..5. Resolved ghosts are 0. A ghost scheduled for the future stays at 1 or below until it is due. */
export function hauntLevel(intention, now) {
  if (intention.status !== 'open') return 0;
  const score = hauntScore(intention, now);
  let level = 0;
  for (const t of THRESHOLDS) if (score >= t) level += 1;
  if (typeof intention.dueAt === 'number' && now < intention.dueAt) level = Math.min(level, 1);
  return Math.min(HAUNT_MAX, level);
}

export function whisperFor(intention, level) {
  const options = WHISPERS[level];
  if (!options) return null;
  return options[hashString(String(intention.id)) % options.length];
}

/** Highest haunt first; ties: earliest due, then oldest, then id (stable). */
export function sortByHaunt(list, now) {
  const keyed = list.map((i) => ({ i, level: hauntLevel(i, now) }));
  keyed.sort((a, b) => {
    if (b.level !== a.level) return b.level - a.level;
    const ad = typeof a.i.dueAt === 'number' ? a.i.dueAt : Infinity;
    const bd = typeof b.i.dueAt === 'number' ? b.i.dueAt : Infinity;
    if (ad !== bd) return ad < bd ? -1 : 1;
    if (a.i.createdAt !== b.i.createdAt) return a.i.createdAt - b.i.createdAt;
    return a.i.id < b.i.id ? -1 : a.i.id > b.i.id ? 1 : 0;
  });
  return keyed.map((k) => k.i);
}
