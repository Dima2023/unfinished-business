import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hauntLevel, hauntScore, HAUNT_MAX, sortByHaunt, whisperFor, isDue } from '../src/core/haunt.js';
import { forAll } from './support/prop.js';
import { randomIntention, randomNow } from './support/gen.js';

const DAY = 86_400_000;
const open = (o = {}) => ({ id: 'a', text: 't', createdAt: 0, trigger: 'next-open', triggerLabel: '', dueAt: null, snoozeCount: 0, notified: false, status: 'open', resolvedAt: null, reason: '', ...o });

test('a brand-new ghost is level 0 and an old one reaches 5', () => {
  assert.equal(hauntLevel(open(), 0), 0);
  assert.equal(hauntLevel(open(), 30 * DAY), 5);
});

test('snoozing raises the level', () => {
  assert.ok(hauntLevel(open({ snoozeCount: 2 }), DAY) > hauntLevel(open(), DAY));
});

test('overdue ghosts haunt more than ones due in the future', () => {
  const now = 3 * DAY;
  assert.ok(hauntLevel(open({ dueAt: now - 2 * DAY }), now) > hauntLevel(open({ dueAt: now + DAY }), now));
});

test('a future-scheduled ghost stays calm (level <= 1) until due', () => {
  assert.ok(hauntLevel(open({ dueAt: 100 * DAY }), 50 * DAY) <= 1);
});

test('resolved ghosts are level 0', () => {
  assert.equal(hauntLevel(open({ status: 'rested', resolvedAt: 1 }), 99 * DAY), 0);
  assert.equal(hauntLevel(open({ status: 'exorcised', resolvedAt: 1, reason: 'x' }), 99 * DAY), 0);
});

test('garbage numbers do not break the level', () => {
  const lvl = hauntLevel(open({ createdAt: NaN, snoozeCount: Infinity, dueAt: NaN }), NaN);
  assert.ok(Number.isInteger(lvl) && lvl >= 0 && lvl <= HAUNT_MAX);
});

test('sortByHaunt puts the loudest ghost first and is stable', () => {
  const now = 20 * DAY;
  const list = [open({ id: 'b', createdAt: now }), open({ id: 'a', createdAt: 0 }), open({ id: 'c', createdAt: now })];
  assert.deepEqual(sortByHaunt(list, now).map((i) => i.id), ['a', 'b', 'c']);
});

test('whispers: none at low levels, text at high levels, stable per ghost', () => {
  assert.equal(whisperFor(open(), 1), null);
  assert.equal(typeof whisperFor(open(), 4), 'string');
  assert.equal(whisperFor(open(), 5), whisperFor(open(), 5));
});

test('isDue only for open ghosts with a past dueAt', () => {
  assert.equal(isDue(open({ dueAt: 5 }), 5), true);
  assert.equal(isDue(open({ dueAt: 6 }), 5), false);
  assert.equal(isDue(open({ dueAt: null }), 5), false);
  assert.equal(isDue(open({ dueAt: 1, status: 'rested', resolvedAt: 2 }), 5), false);
});

test('property: level is an integer in 0..5 for any ghost and time', () => {
  forAll('level bounds', (rng) => ({ i: randomIntention(rng), t: rng.bool(0.2) ? rng.int(0, 1e15) : randomNow(rng) }), ({ i, t }) => {
    const level = hauntLevel(i, t);
    assert.ok(Number.isInteger(level), 'integer');
    assert.ok(level >= 0 && level <= HAUNT_MAX, `level ${level} out of range`);
  });
});

test('property: extreme snooze counts and ages never exceed 5', () => {
  forAll('level cap', (rng) => open({ createdAt: 0, snoozeCount: rng.int(0, 1e6), dueAt: rng.bool() ? 0 : null }), (i, rng) => {
    assert.ok(hauntLevel(i, rng.int(0, 1e15)) <= HAUNT_MAX);
  });
});

test('property: level never decreases as time passes (open ghosts)', () => {
  forAll('monotonic in time', (rng) => {
    const i = { ...randomIntention(rng), status: 'open', resolvedAt: null };
    const base = rng.int(0, 5e12);
    const times = Array.from({ length: 12 }, () => base + rng.int(0, 400 * DAY)).sort((a, b) => a - b);
    return { i, times };
  }, ({ i, times }) => {
    let prev = -1;
    for (const t of times) {
      const level = hauntLevel(i, t);
      assert.ok(level >= prev, `level fell from ${prev} to ${level} at t=${t}`);
      prev = level;
    }
  });
});

test('property: score is non-decreasing in time and in snooze count', () => {
  forAll('score monotonic', (rng) => ({ i: randomIntention(rng), a: rng.int(0, 5e12), d: rng.int(0, 100 * DAY) }), ({ i, a, d }) => {
    assert.ok(hauntScore(i, a + d) >= hauntScore(i, a));
    assert.ok(hauntScore({ ...i, snoozeCount: i.snoozeCount + 1 }, a) > hauntScore(i, a));
  });
});
