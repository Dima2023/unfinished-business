import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseWhen, NEXT_OPEN_LABEL } from '../src/core/when.js';
import { forAll } from './support/prop.js';
import { randomNow, randomPhrase, randomNoise } from './support/gen.js';

const HOUR = 3_600_000;
// Wednesday 2026-12-02 14:30 local time
const NOW = new Date(2026, 11, 2, 14, 30, 0, 0).getTime();
const at = (phrase) => parseWhen(phrase, NOW);
const local = (ms) => new Date(ms);

test('"in 2 hours" and friends', () => {
  assert.equal(at('in 2 hours').at, NOW + 2 * HOUR);
  assert.equal(at('in 30 minutes').at, NOW + 0.5 * HOUR);
  assert.equal(at('in an hour').at, NOW + HOUR);
  assert.equal(at('in half an hour').at, NOW + 0.5 * HOUR);
  assert.equal(at('in 2 days').at, NOW + 48 * HOUR);
});

test('"tomorrow 9am"', () => {
  const d = local(at('tomorrow 9am').at);
  assert.deepEqual([d.getDate(), d.getHours(), d.getMinutes()], [3, 9, 0]);
});

test('"tomorrow" defaults to 9:00', () => {
  assert.equal(local(at('tomorrow').at).getHours(), 9);
});

test('"tonight" is 20:00 today, or in an hour when already past', () => {
  const d = local(at('tonight').at);
  assert.deepEqual([d.getDate(), d.getHours()], [2, 20]);
  const late = new Date(2026, 11, 2, 21, 15).getTime();
  assert.equal(parseWhen('tonight', late).at, late + HOUR);
});

test('"friday" is the coming Friday at 9:00', () => {
  const d = local(at('friday').at);
  assert.deepEqual([d.getDay(), d.getDate(), d.getHours()], [5, 4, 9]);
});

test('"wednesday" on a Wednesday means next week', () => {
  assert.equal(local(at('wednesday').at).getDate(), 9);
});

test('time of day only rolls to tomorrow when already past', () => {
  assert.equal(local(at('5pm').at).getDate(), 2);
  assert.equal(local(at('9am').at).getDate(), 3);
  assert.equal(local(at('at 5').at).getHours(), 17);
  assert.equal(local(at('17:45').at).getMinutes(), 45);
});

test('"next time I open the app" is next-open and not a fallback', () => {
  for (const p of ['next time I open the app', 'next open', '', '   ']) {
    const r = at(p);
    assert.equal(r.kind, 'next-open');
    assert.equal(r.fallback, false);
    assert.equal(r.at, null);
  }
});

test('unknown phrases fall back to next-open and say so', () => {
  for (const p of ['whenever', 'after the heat death of the universe', 'in banana hours', '25:00', '13pm', 'in 0 minutes']) {
    const r = at(p);
    assert.equal(r.kind, 'next-open', p);
    assert.equal(r.fallback, true, p);
    assert.equal(r.label, NEXT_OPEN_LABEL);
  }
});

test('non-string input does not throw', () => {
  for (const v of [null, undefined, 42, {}, [], Symbol.iterator]) assert.equal(parseWhen(v, NOW).kind, 'next-open');
});

const seen = { time: 0, 'next-open': 0 };
test('property: parseWhen never throws and returns a future time or "next-open"', () => {
  forAll('when contract', (rng) => ({ phrase: randomPhrase(rng), now: randomNow(rng) }), ({ phrase, now }) => {
    const r = parseWhen(phrase, now);
    seen[r.kind] += 1;
    if (r.kind === 'time') {
      assert.ok(Number.isFinite(r.at), 'finite time');
      assert.ok(r.at > now, `time ${r.at} is not after now ${now}`);
    } else {
      assert.equal(r.kind, 'next-open');
      assert.equal(r.at, null);
      assert.equal(typeof r.fallback, 'boolean');
    }
  }, { runs: 1500 });
  assert.ok(seen.time > 200 && seen['next-open'] > 200, 'generator should hit both outcomes');
});

test('property: random unicode noise never throws', () => {
  forAll('noise', (rng) => randomNoise(rng), (s) => {
    const r = parseWhen(s, NOW);
    assert.ok(r.kind === 'time' || r.kind === 'next-open');
  }, { runs: 1000 });
});
