// Export / import with schema version and strict validation. Pure.

export const APP_ID = 'unfinished-business';
export const SCHEMA_VERSION = 1;
export const MAX_IMPORT_CHARS = 5_000_000;
export const MAX_ITEMS = 5000;

const STATUSES = ['open', 'rested', 'exorcised'];
const TRIGGERS = ['time', 'next-open'];

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isStr = (v) => typeof v === 'string';

/** Returns { ok: true, value } or { ok: false, error }. Copies only known fields. */
export function validateIntention(raw) {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, error: 'is not an object' };
  const bad = (m) => ({ ok: false, error: m });
  if (!isStr(raw.id) || raw.id.length < 1 || raw.id.length > 100) return bad('"id" must be a text of 1 to 100 characters');
  if (!isStr(raw.text) || raw.text.trim() === '' || raw.text.length > 200) return bad('"text" must be 1 to 200 characters');
  if (!isNum(raw.createdAt) || raw.createdAt < 0) return bad('"createdAt" must be a timestamp in milliseconds');
  if (!TRIGGERS.includes(raw.trigger)) return bad('"trigger" must be "time" or "next-open"');
  if (!isStr(raw.triggerLabel) || raw.triggerLabel.length > 200) return bad('"triggerLabel" must be text');
  if (!(raw.dueAt === null || (isNum(raw.dueAt) && raw.dueAt >= 0))) return bad('"dueAt" must be a timestamp or null');
  if (raw.trigger === 'time' && raw.dueAt === null) return bad('a "time" trigger needs "dueAt"');
  if (!Number.isInteger(raw.snoozeCount) || raw.snoozeCount < 0 || raw.snoozeCount > 100000) return bad('"snoozeCount" must be a whole number, 0 or more');
  if (typeof raw.notified !== 'boolean') return bad('"notified" must be true or false');
  if (!STATUSES.includes(raw.status)) return bad('"status" must be open, rested or exorcised');
  if (raw.status === 'open' ? raw.resolvedAt !== null : !(isNum(raw.resolvedAt) && raw.resolvedAt >= raw.createdAt)) {
    return bad('"resolvedAt" must be null for open ghosts and a timestamp (not before "createdAt") for resolved ones');
  }
  if (!isStr(raw.reason) || raw.reason.length > 140) return bad('"reason" must be text of at most 140 characters');
  if (raw.status === 'exorcised' && raw.reason.trim() === '') return bad('an exorcised ghost needs a "reason"');
  return {
    ok: true,
    value: {
      id: raw.id, text: raw.text, createdAt: raw.createdAt, trigger: raw.trigger, triggerLabel: raw.triggerLabel,
      dueAt: raw.dueAt, snoozeCount: raw.snoozeCount, notified: raw.notified, status: raw.status,
      resolvedAt: raw.resolvedAt, reason: raw.reason,
    },
  };
}

export function serialize(list, now = Date.now()) {
  return JSON.stringify({ app: APP_ID, schemaVersion: SCHEMA_VERSION, exportedAt: now, intentions: list }, null, 2);
}

/** Returns { ok: true, intentions, exportedAt } or { ok: false, error } with a human-readable message. */
export function parseImport(text) {
  const fail = (error) => ({ ok: false, error });
  try {
    if (!isStr(text) || text.trim() === '') return fail('The file is empty.');
    if (text.length > MAX_IMPORT_CHARS) return fail('The file is too large (limit about 5 MB).');
    let data;
    try { data = JSON.parse(text); } catch { return fail('This is not valid JSON, so nothing was imported.'); }
    if (data === null || typeof data !== 'object' || Array.isArray(data)) return fail('This file is not an Unfinished Business export.');
    if (data.app !== APP_ID) return fail('This file is not an Unfinished Business export (missing app marker).');
    if (!Number.isInteger(data.schemaVersion)) return fail('The file has no schema version.');
    if (data.schemaVersion > SCHEMA_VERSION) {
      return fail(`This file uses schema version ${data.schemaVersion}, but this app understands up to version ${SCHEMA_VERSION}. Update the app first.`);
    }
    if (data.schemaVersion < 1) return fail(`Unsupported schema version ${data.schemaVersion}.`);
    if (!Array.isArray(data.intentions)) return fail('The file has no "intentions" list.');
    if (data.intentions.length > MAX_ITEMS) return fail(`Too many intentions (limit ${MAX_ITEMS}).`);
    const seen = new Set();
    const intentions = [];
    for (let n = 0; n < data.intentions.length; n++) {
      const r = validateIntention(data.intentions[n]);
      if (!r.ok) return fail(`Intention ${n + 1} ${r.error}. Nothing was imported.`);
      if (seen.has(r.value.id)) return fail(`Intention ${n + 1} repeats the id "${r.value.id}". Nothing was imported.`);
      seen.add(r.value.id);
      intentions.push(r.value);
    }
    return { ok: true, intentions, exportedAt: isNum(data.exportedAt) ? data.exportedAt : null };
  } catch {
    return fail('The file could not be read. Nothing was imported.');
  }
}

/** Adds imported ghosts whose id is not already present; existing ones are kept untouched. */
export function mergeImport(current, imported) {
  const have = new Set(current.map((i) => i.id));
  const fresh = imported.filter((i) => !have.has(i.id));
  return { list: [...current, ...fresh], added: fresh.length, skipped: imported.length - fresh.length };
}
