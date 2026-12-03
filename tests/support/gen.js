
const DAY = 86_400_000;
const YEAR_2000 = 946_684_800_000;
const YEAR_2100 = 4_102_444_800_000;

export const randomNow = (rng) => rng.int(YEAR_2000, YEAR_2100);

const WORDS = ['call', 'mum', 'send', 'the', 'invoice', 'water', 'plants', 'ghost', 'café', '🕯️', '日本語', 'draft', 'email'];

export function randomText(rng) {
  const n = rng.int(1, 6);
  const out = [];
  for (let i = 0; i < n; i++) out.push(rng.pick(WORDS));
  return out.join(' ');
}

export function randomIntention(rng, now = randomNow(rng)) {
  const createdAt = Math.max(0, now - rng.int(0, 400 * DAY));
  const trigger = rng.bool(0.6) ? 'time' : 'next-open';
  // "next-open" ghosts have no due time until the app is reopened; some already got one.
  const dueAt = trigger === 'time' || rng.bool(0.3) ? createdAt + rng.int(0, 60 * DAY) : null;
  const status = rng.pick(['open', 'open', 'rested', 'exorcised']);
  return {
    id: `id-${rng.int(0, 1e9)}-${rng.int(0, 1e9)}`,
    text: randomText(rng),
    createdAt,
    trigger,
    triggerLabel: rng.pick(['', 'tomorrow 9am', 'snoozed', 'next time you open the app', 'in 2 hours']),
    dueAt,
    snoozeCount: rng.int(0, 12),
    notified: rng.bool(),
    status,
    resolvedAt: status === 'open' ? null : createdAt + rng.int(0, 90 * DAY),
    reason: status === 'exorcised' ? randomText(rng) : rng.bool(0.1) ? 'note' : '',
  };
}

export function randomList(rng) {
  const now = randomNow(rng);
  const n = rng.int(0, 25);
  const seen = new Set();
  const list = [];
  for (let i = 0; i < n; i++) {
    const item = randomIntention(rng, now);
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    list.push(item);
  }
  return list;
}


/** Mix of valid phrases, near-misses and noise. */
export function randomPhrase(rng) {
  const days = ['today', 'tomorrow', 'tonight', 'friday', 'next monday', 'sat', 'day after tomorrow', 'this evening', 'wednesday morning'];
  const times = ['9am', '9:30 pm', 'at 5', '17:45', '12am', '12pm', '0:00', '23:59', '25:00', '13pm', 'noon', 'midnight', 'at 99', '7 am'];
  const units = ['minutes', 'hours', 'days', 'weeks', 'months', 'min', 'hrs'];
  const amounts = ['1', '2', '15', 'an', 'a', 'half an', '0', '-3', '1.5', '99999999', 'two', 'banana'];
  switch (rng.int(0, 7)) {
    case 0: return `in ${rng.pick(amounts)} ${rng.pick(units)}`;
    case 1: return `${rng.pick(days)} ${rng.pick(times)}`;
    case 2: return rng.pick(days);
    case 3: return rng.pick(times);
    case 4: return rng.pick(['next time I open the app', 'next open', '', '   ', 'whenever', 'someday maybe', 'eventually']);
    case 5: return randomNoise(rng);
    case 6: return `${rng.pick(days)} at ${rng.pick(times)} please`;
    default: return rng.pick(['__proto__', 'constructor', 'toString', 'in constructor hours', 'hasOwnProperty']);
  }
}

export function randomNoise(rng) {
  const n = rng.int(0, 60);
  let s = '';
  for (let i = 0; i < n; i++) {
    const cp = rng.bool(0.9) ? rng.int(32, 0x2fff) : rng.int(0, 0x1ffff);
    s += cp >= 0xd800 && cp <= 0xdfff ? '\uD83D' : String.fromCodePoint(cp); // include lone surrogates
  }
  return s;
}
