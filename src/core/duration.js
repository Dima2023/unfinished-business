// Plain-English time wording used for visible text and screen readers. Pure.

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

function plural(n, word) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

export function durationWords(ms) {
  const v = Math.max(0, Number.isFinite(ms) ? ms : 0);
  if (v < MIN) return 'less than a minute';
  if (v < HOUR) return plural(Math.floor(v / MIN), 'minute');
  if (v < DAY) return plural(Math.floor(v / HOUR), 'hour');
  return plural(Math.floor(v / DAY), 'day');
}

export function describeTiming(i, now) {
  if (typeof i.dueAt !== 'number') return 'Waits for you to open the app again.';
  if (i.dueAt > now) return `Haunts you in ${durationWords(i.dueAt - now)}.`;
  if (now - i.dueAt < MIN) return 'Due now.';
  return `Overdue by ${durationWords(now - i.dueAt)}.`;
}

export function describeAge(i, now) {
  const age = now - i.createdAt;
  return age < MIN ? 'Summoned just now.' : `Summoned ${durationWords(age)} ago.`;
}

export function describeSnoozes(n) {
  if (!n) return '';
  return `Turned away ${n === 1 ? 'once' : `${n} times`}.`;
}
