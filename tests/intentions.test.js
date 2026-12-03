import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createIntention, snooze, layToRest, exorcise, armNextOpen, dueForNotice, markNotified, replaceById, canUndo, UNDO_MS, normalizeText } from '../src/core/intentions.js';
import { parseWhen } from '../src/core/when.js';
import { graveyardStats, graveyardOrder } from '../src/core/stats.js';
import { describeTiming, durationWords } from '../src/core/duration.js';
import { validateIntention } from '../src/core/transfer.js';

const NOW = new Date(2026, 11, 2, 22, 0).getTime();
const make = (text, phrase = '') => createIntention({ id: text, text, createdAt: NOW, when: parseWhen(phrase, NOW) });

test('summoning builds a valid open ghost; empty text is refused', () => {
  const g = make('  call   mum ', 'in 2 hours');
  assert.equal(g.text, 'call mum');
  assert.equal(g.trigger, 'time');
  assert.equal(g.dueAt, NOW + 2 * 3_600_000);
  assert.equal(validateIntention(g).ok, true);
  assert.equal(make('   '), null);
});

test('"next open" ghosts have no due time until the app opens again', () => {
  const g = make('x');
  assert.equal(g.dueAt, null);
  const [armed] = armNextOpen([g], NOW + 1000);
  assert.equal(armed.dueAt, NOW + 1000);
  assert.equal(armNextOpen([armed], NOW + 9999)[0].dueAt, NOW + 1000);
});

test('snooze pushes the trigger to tomorrow morning and counts', () => {
  const s = snooze(make('x', 'in 1 hour'), NOW);
  assert.equal(s.snoozeCount, 1);
  assert.deepEqual([new Date(s.dueAt).getDate(), new Date(s.dueAt).getHours()], [3, 9]);
  assert.equal(snooze(s, NOW).snoozeCount, 2);
  assert.equal(validateIntention(s).ok, true);
});

test('snooze never pulls a later trigger closer', () => {
  const far = make('x', 'friday');
  assert.equal(snooze(far, NOW).dueAt, far.dueAt);
});

test('lay to rest and exorcise resolve once, exorcise needs a reason', () => {
  const g = make('x');
  const r = layToRest(g, NOW + 5);
  assert.deepEqual([r.status, r.resolvedAt], ['rested', NOW + 5]);
  assert.equal(layToRest(r, NOW + 9).resolvedAt, NOW + 5);
  assert.throws(() => exorcise(g, NOW, '   '), RangeError);
  const e = exorcise(g, NOW + 7, ' no longer matters ');
  assert.deepEqual([e.status, e.reason], ['exorcised', 'no longer matters']);
  assert.equal(validateIntention(e).ok, true);
});

test('undo window is exactly 10 seconds', () => {
  const undo = { before: make('x'), at: 1000 };
  assert.equal(UNDO_MS, 10_000);
  assert.equal(canUndo(undo, 1000 + 9_999), true);
  assert.equal(canUndo(undo, 1000 + 10_000), false);
  assert.equal(canUndo(null, 1), false);
  const g = make('x');
  const resolved = layToRest(g, NOW);
  assert.deepEqual(replaceById([resolved], g), [g]);
});

test('notices: only due, open and unannounced ghosts', () => {
  const a = make('a', 'in 1 hour');
  const b = { ...make('b', 'in 1 hour'), notified: true };
  const later = NOW + 2 * 3_600_000;
  assert.deepEqual(dueForNotice([a, b], NOW).map((i) => i.id), []);
  assert.deepEqual(dueForNotice([a, b], later).map((i) => i.id), ['a']);
  assert.equal(dueForNotice(markNotified([a], ['a']), later).length, 0);
});

test('graveyard stats: kept vs exorcised and average days to rest', () => {
  const day = 86_400_000;
  const mk = (id, status, days) => ({ ...make(id), status, resolvedAt: NOW + days * day, reason: status === 'exorcised' ? 'r' : '' });
  const stats = graveyardStats([mk('a', 'rested', 2), mk('b', 'rested', 4), mk('c', 'exorcised', 9), make('d')]);
  assert.deepEqual([stats.rested, stats.exorcised, stats.open, stats.avgDaysToRest], [2, 1, 1, 3]);
  assert.equal(graveyardStats([]).avgDaysToRest, null);
  assert.deepEqual(graveyardOrder([mk('a', 'rested', 2), mk('c', 'exorcised', 9), make('d')]).map((i) => i.id), ['c', 'a']);
});

test('wording helpers', () => {
  assert.equal(durationWords(3 * 86_400_000), '3 days');
  assert.equal(durationWords(3_600_000), '1 hour');
  assert.equal(describeTiming({ dueAt: null }, 0), 'Waits for you to open the app again.');
  assert.equal(describeTiming({ dueAt: 0 }, 2 * 3_600_000), 'Overdue by 2 hours.');
  assert.equal(normalizeText(42), '');
});
