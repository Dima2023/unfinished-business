// Intention lifecycle. Pure and immutable: every function returns new objects.
import { parseWhen } from './when.js';

export const MAX_TEXT = 200;
export const MAX_REASON = 140;
export const UNDO_MS = 10_000;

export function normalizeText(text) {
  return typeof text === 'string' ? text.replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT).trim() : '';
}

/** `when` is a parseWhen() result. Returns null for empty text. */
export function createIntention({ id, text, createdAt, when }) {
  const clean = normalizeText(text);
  if (!clean) return null;
  const timed = when && when.kind === 'time';
  return {
    id,
    text: clean,
    createdAt,
    trigger: timed ? 'time' : 'next-open',
    triggerLabel: when ? String(when.label) : '',
    dueAt: timed ? when.at : null,
    snoozeCount: 0,
    notified: false,
    status: 'open',
    resolvedAt: null,
    reason: '',
  };
}

/** "Not tonight": push the trigger to tomorrow 9:00 (never earlier than it already is) and count it. */
export function snooze(i, now) {
  if (i.status !== 'open') return i;
  const next = parseWhen('tomorrow 9am', now).at;
  const dueAt = typeof i.dueAt === 'number' && i.dueAt > next ? i.dueAt : next;
  return { ...i, trigger: 'time', triggerLabel: 'snoozed', dueAt, snoozeCount: i.snoozeCount + 1, notified: false };
}

export function layToRest(i, now) {
  if (i.status !== 'open') return i;
  return { ...i, status: 'rested', resolvedAt: now };
}

export function exorcise(i, now, reason) {
  const clean = normalizeText(reason).slice(0, MAX_REASON).trim();
  if (!clean) throw new RangeError('An exorcism needs a reason.');
  if (i.status !== 'open') return i;
  return { ...i, status: 'exorcised', resolvedAt: now, reason: clean };
}

/** On app open, "next open" ghosts that were waiting become due now. */
export function armNextOpen(list, now) {
  return list.map((i) =>
    i.status === 'open' && i.trigger === 'next-open' && i.dueAt === null ? { ...i, dueAt: now } : i);
}

/** Open ghosts that are due and have not yet been announced. */
export function dueForNotice(list, now) {
  return list.filter((i) => i.status === 'open' && typeof i.dueAt === 'number' && i.dueAt <= now && !i.notified);
}

export function markNotified(list, ids) {
  const set = new Set(ids);
  return list.map((i) => (set.has(i.id) ? { ...i, notified: true } : i));
}

export function replaceById(list, snapshot) {
  return list.some((i) => i.id === snapshot.id)
    ? list.map((i) => (i.id === snapshot.id ? snapshot : i))
    : [...list, snapshot];
}

/** undo = { before: intention snapshot, at: ms } */
export function canUndo(undo, now) {
  return Boolean(undo) && now >= undo.at && now - undo.at < UNDO_MS;
}
