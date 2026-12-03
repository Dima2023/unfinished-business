import { test } from 'node:test';
import assert from 'node:assert/strict';
import { serialize, parseImport, mergeImport, validateIntention, SCHEMA_VERSION } from '../src/core/transfer.js';
import { forAll } from './support/prop.js';
import { randomList, randomIntention, randomNoise } from './support/gen.js';

const sample = () => ({ id: 'a', text: 'call mum', createdAt: 1, trigger: 'next-open', triggerLabel: '', dueAt: null, snoozeCount: 0, notified: false, status: 'open', resolvedAt: null, reason: '' });
const file = (over = {}) => JSON.stringify({ app: 'unfinished-business', schemaVersion: 1, exportedAt: 5, intentions: [sample()], ...over });

test('export carries app marker and schema version', () => {
  const data = JSON.parse(serialize([sample()], 123));
  assert.deepEqual([data.app, data.schemaVersion, data.exportedAt], ['unfinished-business', SCHEMA_VERSION, 123]);
});

test('a valid file imports', () => {
  const r = parseImport(file());
  assert.equal(r.ok, true);
  assert.deepEqual(r.intentions, [sample()]);
});

test('invalid files are rejected with a clear message', () => {
  const cases = [
    ['', /empty/i],
    ['not json', /not valid JSON/],
    ['[]', /not an Unfinished Business export/],
    [JSON.stringify({ hello: 1 }), /app marker/],
    [file({ schemaVersion: 'one' }), /schema version/],
    [file({ schemaVersion: 2 }), /version 2/],
    [file({ intentions: 'nope' }), /intentions/],
    [file({ intentions: [{ ...sample(), text: '' }] }), /Intention 1 .*"text"/],
    [file({ intentions: [{ ...sample(), status: 'zombie' }] }), /"status"/],
    [file({ intentions: [sample(), sample()] }), /repeats the id/],
    [file({ intentions: [{ ...sample(), status: 'rested', resolvedAt: null }] }), /"resolvedAt"/],
    [file({ intentions: [{ ...sample(), trigger: 'time', dueAt: null }] }), /"dueAt"/],
    [file({ intentions: [null] }), /not an object/],
    ['x'.repeat(5_000_001), /too large/],
  ];
  for (const [text, re] of cases) {
    const r = parseImport(text);
    assert.equal(r.ok, false, String(text).slice(0, 40));
    assert.match(r.error, re);
  }
});

test('import never passes along unknown or prototype keys', () => {
  const r = parseImport(file({ intentions: [{ ...sample(), evil: 1, ['__proto__']: { x: 1 } }] }));
  assert.equal(r.ok, true);
  assert.deepEqual(Object.keys(r.intentions[0]).sort(), Object.keys(sample()).sort());
});

test('merge adds new ids and keeps existing ghosts untouched', () => {
  const mine = { ...sample(), text: 'mine' };
  const { list, added, skipped } = mergeImport([mine], [sample(), { ...sample(), id: 'b' }]);
  assert.deepEqual([added, skipped, list.length, list[0].text], [1, 1, 2, 'mine']);
});

test('property: export then import preserves every intention exactly', () => {
  forAll('round trip', randomList, (list, rng) => {
    const r = parseImport(serialize(list, rng.int(0, 5e12)));
    assert.equal(r.ok, true, r.error);
    assert.deepEqual(r.intentions, list);
    assert.equal(serialize(r.intentions, 1), serialize(list, 1));
  }, { runs: 400 });
});

test('property: generated intentions are valid and validation is idempotent', () => {
  forAll('valid generator', (rng) => randomIntention(rng), (i) => {
    const v = validateIntention(i);
    assert.equal(v.ok, true, v.error);
    assert.deepEqual(validateIntention(v.value).value, v.value);
  });
});

test('property: corrupted or random input is rejected without throwing', () => {
  forAll('corruption', (rng) => ({ list: randomList(rng), junk: randomNoise(rng), cut: rng.next() }), ({ list, junk, cut }) => {
    const good = serialize(list, 1);
    const truncated = parseImport(good.slice(0, Math.floor(good.length * cut)));
    if (good.slice(0, Math.floor(good.length * cut)) !== good) assert.equal(truncated.ok, false);
    const r = parseImport(junk);
    assert.equal(r.ok, false);
    assert.equal(typeof r.error, 'string');
  }, { runs: 300 });
});
