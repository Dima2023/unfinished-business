// Parses "haunt me" phrases into a trigger. Pure: no DOM, never throws.
// Result: { kind: 'time', at, label } or { kind: 'next-open', at: null, label, fallback }.
// `fallback` is true when the phrase was not understood.

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const MAX_AMOUNT_MS = 3650 * DAY;

export const NEXT_OPEN_LABEL = 'next time you open the app';

const WEEKDAYS = {
  sunday: 0, sun: 0, monday: 1, mon: 1, tuesday: 2, tue: 2, tues: 2,
  wednesday: 3, wed: 3, thursday: 4, thu: 4, thur: 4, thurs: 4,
  friday: 5, fri: 5, saturday: 6, sat: 6,
};
const PARTS = { morning: 9, noon: 12, afternoon: 15, evening: 19, night: 21, midnight: 0 };
const FILLERS = new Set(['at', 'on', 'next', 'this', 'by', 'around', 'the', 'me', 'haunt', 'remind', 'about', 'is', 'in', 'of', 'to']);
const WORD_NUMBERS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, couple: 2, few: 3 };
const UNIT_MS = { m: MINUTE, min: MINUTE, mins: MINUTE, minute: MINUTE, minutes: MINUTE, h: HOUR, hr: HOUR, hrs: HOUR, hour: HOUR, hours: HOUR, d: DAY, day: DAY, days: DAY, w: 7 * DAY, wk: 7 * DAY, wks: 7 * DAY, week: 7 * DAY, weeks: 7 * DAY, month: 30 * DAY, months: 30 * DAY };

const NEXT_OPEN_RE = /\b(next\s+(time\s+)?(i\s+|you\s+)?(open|visit|launch|start)|when\s+i\s+(open|come\s+back|return)|on\s+(open|launch)|next\s+open)\b/;

function nextOpen(fallback) {
  return { kind: 'next-open', at: null, label: NEXT_OPEN_LABEL, fallback };
}

function timeResult(at, label) {
  return { kind: 'time', at, label };
}

function normalize(input) {
  return input.toLowerCase().replace(/[.,;!?()"“”]/g, ' ').replace(/\s+/g, ' ').trim();
}

function parseRelative(text, now) {
  const m = /^(?:in\s+)?(.+?)\s*(minutes?|mins?|hours?|hrs?|days?|weeks?|wks?|months?|[mhdw])(?:\s+from\s+now)?$/.exec(text);
  if (!m || !/^in\s/.test(text) && !/from now$/.test(text)) return null;
  const unit = UNIT_MS[m[2]];
  let amountText = m[1].trim();
  let amount;
  if (/^half(\s+an?)?$/.test(amountText)) amount = 0.5;
  else if (/^\d+(\.\d+)?$/.test(amountText)) amount = Number(amountText);
  else if (Object.hasOwn(WORD_NUMBERS, amountText)) amount = WORD_NUMBERS[amountText];
  else return undefined;
  if (!(amount > 0) || amount * unit > MAX_AMOUNT_MS) return undefined;
  return timeResult(now + Math.max(1, Math.round(amount * unit)), text);
}

function parseTimeToken(tok, prev, meridianTok) {
  const m = /^(\d{1,2})(?::(\d{2}))?(am|pm)?$/.exec(tok);
  if (!m) return null;
  let hour = Number(m[1]);
  const minute = m[2] === undefined ? 0 : Number(m[2]);
  const meridian = m[3] || meridianTok || null;
  if (minute > 59) return undefined;
  if (meridian) {
    if (hour < 1 || hour > 12) return undefined;
    hour = (hour % 12) + (meridian === 'pm' ? 12 : 0);
  } else if (m[2] === undefined) {
    // Bare number is only accepted after "at": 1-7 means afternoon, 8-11 morning.
    if (prev !== 'at' || hour < 1 || hour > 12) return undefined;
    if (hour <= 7) hour += 12;
    else if (hour === 12) hour = 12;
  } else if (hour > 23) return undefined;
  return { hour, minute };
}

function parseAbsolute(text, now) {
  const tokens = text.split(' ').filter(Boolean);
  let dayOffset = null;
  let weekday = null;
  let hour = null;
  let minute = 0;
  let explicitTime = false;
  let tonight = false;
  let sawDay = false;
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const prev = i > 0 ? tokens[i - 1] : null;
    if (tok === 'day' && tokens[i + 1] === 'after' && tokens[i + 2] === 'tomorrow') {
      dayOffset = 2; sawDay = true; i += 2; continue;
    }
    if (tok === 'tomorrow') { dayOffset = 1; sawDay = true; continue; }
    if (tok === 'today') { dayOffset = 0; sawDay = true; continue; }
    if (tok === 'tonight') { dayOffset = 0; sawDay = true; tonight = true; continue; }
    if (Object.hasOwn(WEEKDAYS, tok)) { weekday = WEEKDAYS[tok]; sawDay = true; continue; }
    if (Object.hasOwn(PARTS, tok)) {
      if (!explicitTime) { hour = PARTS[tok]; minute = 0; }
      sawDay = true;
      continue;
    }
    if (/^\d/.test(tok)) {
      const next = tokens[i + 1];
      const meridianTok = next === 'am' || next === 'pm' ? next : null;
      const t = parseTimeToken(tok, prev, meridianTok);
      if (!t) return undefined;
      hour = t.hour; minute = t.minute; explicitTime = true;
      if (meridianTok) i += 1;
      continue;
    }
    if (FILLERS.has(tok)) continue;
    return undefined;
  }
  if (!sawDay && !explicitTime) return undefined;

  const target = new Date(now);
  const defaultTime = hour === null;
  if (tonight && defaultTime) hour = 20;
  const h = hour === null ? 9 : hour;
  const setTime = (d) => d.setHours(h, minute, 0, 0);

  if (weekday !== null) {
    const diff = (weekday - target.getDay() + 7) % 7;
    target.setDate(target.getDate() + diff);
    setTime(target);
    if (target.getTime() <= now) { target.setDate(target.getDate() + 7); setTime(target); }
  } else if (dayOffset !== null) {
    target.setDate(target.getDate() + dayOffset);
    setTime(target);
    if (target.getTime() <= now && dayOffset === 0) {
      if (tonight && defaultTime && new Date(now).getHours() < 23) return timeResult(now + HOUR, text);
      target.setDate(target.getDate() + 1);
      setTime(target);
    }
  } else {
    setTime(target);
    if (target.getTime() <= now) { target.setDate(target.getDate() + 1); setTime(target); }
  }
  return timeResult(target.getTime(), text);
}

export function parseWhen(input, now = Date.now()) {
  try {
    if (typeof input !== 'string') return nextOpen(false);
    if (typeof now !== 'number' || !Number.isFinite(now)) now = Date.now();
    const text = normalize(input.slice(0, 200));
    if (text === '') return nextOpen(false);
    if (NEXT_OPEN_RE.test(text)) return nextOpen(false);
    const found = parseRelative(text, now) ?? parseAbsolute(text, now);
    if (found && found.kind === 'time' && Number.isFinite(found.at) && found.at > now) return found;
    return nextOpen(true);
  } catch {
    return nextOpen(true);
  }
}
