import { parseWhen, NEXT_OPEN_LABEL } from '../core/when.js';
import { hauntLevel, sortByHaunt, whisperFor, HAUNT_MAX } from '../core/haunt.js';
import {
  createIntention, snooze, layToRest, exorcise, armNextOpen, dueForNotice, markNotified,
  replaceById, canUndo, UNDO_MS, MAX_REASON,
} from '../core/intentions.js';
import { describeTiming, describeAge, describeSnoozes } from '../core/duration.js';
import { graveyardStats, graveyardOrder } from '../core/stats.js';
import { serialize, parseImport, mergeImport } from '../core/transfer.js';
import { ghostSvg, tombSvg } from './ghost.js';
import { loadItems, saveItems, loadSettings, saveSettings } from './storage.js';

const $ = (id) => document.getElementById(id);
const TICK_MS = 30_000;
const VIEWS = ['room', 'graveyard', 'vault'];

const state = {
  items: [],
  settings: loadSettings(),
  undo: null,
  undoTimer: null,
  signature: '',
  view: 'room',
  busy: false,
};

const dateFmt = new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
const dateTimeFmt = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === false || v === null || v === undefined) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k === 'style') node.style.cssText = v;
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children) if (c) node.append(c);
  return node;
}

function announce(message) {
  const region = $('sr-status');
  region.textContent = '';
  setTimeout(() => { region.textContent = message; }, 30);
}

function persist() {
  if (!saveItems(state.items)) {
    $('vault-error').textContent = 'Could not save to this browser (storage full or blocked). Export a backup now.';
  }
}

function newId() {
  if (globalThis.crypto && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `g-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

// ---------- Haunting room ----------

function ghostCard(item, now) {
  const level = hauntLevel(item, now);
  const whisper = state.settings.whispers ? whisperFor(item, level) : null;
  const sr = () => h('span', { class: 'sr-only', text: ` ${item.text}` });
  const action = (name, label, cls) => {
    const b = h('button', { type: 'button', class: `btn ${cls || ''}`, 'data-action': name, 'data-key': `${item.id}:${name}` }, document.createTextNode(label), sr());
    return b;
  };
  const art = h('div', { class: 'ghost-art', 'aria-hidden': 'true' });
  art.append(ghostSvg(level, item.id));
  const pips = h('span', { class: 'pips', 'aria-hidden': 'true' });
  for (let n = 1; n <= HAUNT_MAX; n++) pips.append(h('i', { class: n <= level ? 'on' : '' }));

  const meta = [describeTiming(item, now), describeAge(item, now), describeSnoozes(item.snoozeCount)].filter(Boolean).join(' ');
  const li = h('li', { class: `ghost level-${level}`, style: `--level:${level}`, 'data-id': item.id },
    art,
    h('div', { class: 'ghost-body' },
      h('h3', { class: 'ghost-text', text: item.text }),
      h('p', { class: 'level-line' }, pips, h('span', { text: `Haunt level ${level} of ${HAUNT_MAX}` })),
      h('p', { class: 'ghost-meta', text: meta }),
      whisper ? h('p', { class: 'whisper', text: `“${whisper}”` }) : null,
      h('div', { class: 'actions' },
        action('rest', 'Lay to rest', 'primary'),
        action('snooze', 'Not tonight'),
        action('exorcise', 'Exorcise', 'danger'),
      ),
    ),
  );
  return li;
}

function signatureFor(now) {
  return state.items.map((i) => `${i.id}|${i.status}|${i.text}|${hauntLevel(i, now)}|${i.dueAt}|${i.snoozeCount}|${Math.floor(now / 60000)}`).join(';')
    + `|w${state.settings.whispers}|v${state.view}`;
}

function renderRoom(now) {
  const open = sortByHaunt(state.items.filter((i) => i.status === 'open'), now);
  const list = $('ghosts');
  list.replaceChildren(...open.map((i) => ghostCard(i, now)));
  $('room-empty').hidden = open.length > 0;
  const top = open.length ? hauntLevel(open[0], now) : 0;
  $('room-summary').textContent = open.length
    ? `${open.length} ${open.length === 1 ? 'ghost lingers' : 'ghosts linger'}. The loudest is at haunt level ${top} of ${HAUNT_MAX}.`
    : '';
}

function renderGraveyard() {
  const stats = graveyardStats(state.items);
  const dl = $('stats');
  const row = (term, value) => h('div', {}, h('dt', { text: term }), h('dd', { text: value }));
  dl.replaceChildren(
    row('Laid to rest (kept)', String(stats.rested)),
    row('Exorcised (dropped)', String(stats.exorcised)),
    row('Average days to rest', stats.avgDaysToRest === null ? 'none yet' : stats.avgDaysToRest.toFixed(1)),
  );
  const graves = graveyardOrder(state.items);
  $('tombs').replaceChildren(...graves.map((i) => {
    const exorcised = i.status === 'exorcised';
    const when = (ms) => { const t = h('time', { datetime: new Date(ms).toISOString(), text: dateFmt.format(ms) }); return t; };
    const li = h('li', { class: `tomb ${exorcised ? 'exorcised' : 'rested'}` });
    const art = h('div', { class: 'tomb-art', 'aria-hidden': 'true' });
    art.append(tombSvg(exorcised));
    li.append(art, h('div', { class: 'tomb-body' },
      h('h3', { text: i.text }),
      h('p', { class: 'outcome', text: exorcised ? 'Exorcised' : 'Laid to rest' }),
      h('p', {}, document.createTextNode('Summoned '), when(i.createdAt), document.createTextNode(exorcised ? '. Exorcised ' : '. Laid to rest '), when(i.resolvedAt), document.createTextNode('.')),
      exorcised ? h('p', { class: 'reason', text: `Reason: ${i.reason}` }) : null,
      i.snoozeCount ? h('p', { text: describeSnoozes(i.snoozeCount) }) : null,
    ));
    return li;
  }));
  $('graveyard-empty').hidden = graves.length > 0;
}

function render(now = Date.now(), force = false) {
  if (state.busy && !force) return; // do not rebuild cards while one is animating away
  const sig = signatureFor(now);
  if (!force && sig === state.signature) return;
  state.signature = sig;
  const focused = document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute('data-key');
  renderRoom(now);
  renderGraveyard();
  if (focused) {
    const again = document.querySelector(`[data-key="${CSS.escape(focused)}"]`);
    if (again) again.focus();
  }
}

// ---------- Views ----------

function showView(name, focusHeading) {
  if (!VIEWS.includes(name)) name = 'room';
  state.view = name;
  for (const v of VIEWS) {
    $(`view-${v}`).hidden = v !== name;
    const link = $(`nav-${v}`);
    if (v === name) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
  }
  if (name === 'graveyard') renderGraveyard();
  if (focusHeading) $(`h-${name}`).focus();
}

// ---------- Actions ----------

function showToast(message) {
  $('toast-text').textContent = message;
  $('toast').hidden = false;
  clearTimeout(state.undoTimer);
  state.undoTimer = setTimeout(clearUndo, UNDO_MS);
  announce(`${message} Press Control Z within 10 seconds to undo.`);
}

function clearUndo() {
  clearTimeout(state.undoTimer);
  state.undo = null;
  $('toast').hidden = true;
}

function focusNextGhost(index) {
  const cards = [...$('ghosts').children];
  const target = cards[Math.min(index, cards.length - 1)];
  if (target) target.querySelector('button').focus();
  else $('summon-text').focus();
}

const reducedMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const LEAVE_MS = { rest: 900, exorcise: 850 };

/** Plays the leaving animation on a card (skipped for reduced motion). State changes only afterwards, so Undo restores a normal card. */
async function playLeaving(id, kind) {
  const li = document.querySelector(`[data-id="${CSS.escape(id)}"]`);
  if (!li || reducedMotion()) return;
  if (kind === 'exorcise') {
    const art = li.querySelector('.ghost-art');
    const box = li.getBoundingClientRect();
    const a = art.getBoundingClientRect();
    li.style.position = 'relative';
    for (let n = 0; n < 6; n++) {
      const angle = (n / 6) * Math.PI * 2 + 0.4;
      li.append(h('i', {
        class: 'puff',
        'aria-hidden': 'true',
        style: `left:${a.left - box.left + a.width / 2}px;top:${a.top - box.top + a.height / 2}px;--dx:${Math.round(Math.cos(angle) * 34)}px;--dy:${Math.round(Math.sin(angle) * 26 - 12)}px;animation-delay:${0.3 + n * 0.03}s`,
      }));
    }
  }
  li.classList.add('leaving', `leaving-${kind}`);
  await new Promise((resolve) => setTimeout(resolve, LEAVE_MS[kind]));
}

async function applyChange(item, next, message, leaving) {
  if (state.busy) return;
  state.busy = true;
  try {
    const index = [...$('ghosts').children].findIndex((li) => li.getAttribute('data-id') === item.id);
    if (leaving) await playLeaving(item.id, leaving);
    const now = Date.now();
    state.undo = { before: item, at: now };
    state.items = replaceById(state.items, next);
    persist();
    state.busy = false;
    render(now, true);
    showToast(message);
    focusNextGhost(Math.max(0, index));
  } finally {
    state.busy = false;
  }
}

function findItem(id) {
  return state.items.find((i) => i.id === id);
}

function undo() {
  if (!canUndo(state.undo, Date.now())) return;
  const { before } = state.undo;
  state.items = replaceById(state.items, before);
  persist();
  clearUndo();
  render(Date.now(), true);
  announce(`Restored: ${before.text}`);
  const card = document.querySelector(`[data-id="${CSS.escape(before.id)}"] button`);
  if (card) card.focus();
}

$('ghosts').addEventListener('click', (ev) => {
  const btn = ev.target.closest('button[data-action]');
  if (!btn) return;
  const id = btn.closest('li').getAttribute('data-id');
  const item = findItem(id);
  if (!item) return;
  const now = Date.now();
  switch (btn.getAttribute('data-action')) {
    case 'rest': applyChange(item, layToRest(item, now), `Laid to rest: ${item.text}.`, 'rest'); break;
    case 'snooze': applyChange(item, snooze(item, now), `Not tonight: ${item.text} will return tomorrow morning.`); break;
    case 'exorcise': openExorcise(item); break;
    default: break;
  }
});

const dialog = $('exorcise-dialog');
let exorcising = null;

function openExorcise(item) {
  exorcising = item;
  $('exorcise-target').textContent = item.text;
  $('exorcise-reason').value = '';
  $('exorcise-reason').maxLength = MAX_REASON;
  if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
  $('exorcise-reason').focus();
}

dialog.addEventListener('close', () => {
  const item = exorcising;
  exorcising = null;
  if (!item) return;
  if (dialog.returnValue !== 'confirm') {
    const btn = document.querySelector(`[data-key="${CSS.escape(`${item.id}:exorcise`)}"]`);
    if (btn) btn.focus();
    return;
  }
  const reason = $('exorcise-reason').value;
  const current = findItem(item.id);
  if (!current || current.status !== 'open') return;
  try {
    applyChange(current, exorcise(current, Date.now(), reason), `Exorcised: ${current.text}.`, 'exorcise');
  } catch {
    announce('An exorcism needs a reason.');
  }
});
dialog.returnValue = '';

$('toast-undo').addEventListener('click', undo);
document.addEventListener('keydown', (ev) => {
  if ((ev.ctrlKey || ev.metaKey) && !ev.shiftKey && !ev.altKey && ev.key.toLowerCase() === 'z') {
    const t = ev.target;
    const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
    if (!typing && canUndo(state.undo, Date.now())) { ev.preventDefault(); undo(); }
  }
});

// ---------- Summon ----------

function whenSentence(result) {
  if (result.kind === 'time') return `Will haunt you ${dateTimeFmt.format(result.at)}.`;
  return result.fallback
    ? `I didn’t understand that, so it will haunt you ${NEXT_OPEN_LABEL}.`
    : `Will haunt you ${NEXT_OPEN_LABEL}.`;
}

$('summon-when').addEventListener('input', () => {
  const v = $('summon-when').value;
  $('when-preview').textContent = v.trim() ? whenSentence(parseWhen(v, Date.now())) : '';
});

$('summon-form').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const now = Date.now();
  const when = parseWhen($('summon-when').value, now);
  const item = createIntention({ id: newId(), text: $('summon-text').value, createdAt: now, when });
  if (!item) { $('summon-text').focus(); return; }
  state.items = [...state.items, item];
  persist();
  $('summon-form').reset();
  $('when-preview').textContent = '';
  render(now, true);
  announce(`Summoned: ${item.text}. ${whenSentence(when)}`);
  $('when-preview').textContent = whenSentence(when);
  $('summon-text').focus();
});

// ---------- Vault ----------

function todayStamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

$('export-btn').addEventListener('click', () => {
  const blob = new Blob([serialize(state.items)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: `unfinished-business-${todayStamp()}.json` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  setStatus(`Exported ${state.items.length} ${state.items.length === 1 ? 'ghost' : 'ghosts'}.`);
});

function setStatus(message, error = false) {
  $('vault-status').textContent = error ? '' : message;
  $('vault-error').textContent = error ? message : '';
}

$('import-file').addEventListener('change', async (ev) => {
  const input = ev.target;
  const file = input.files && input.files[0];
  if (!file) return;
  try {
    if (file.size > 5_000_000) { setStatus('The file is too large (limit about 5 MB). Nothing was imported.', true); return; }
    const result = parseImport(await file.text());
    if (!result.ok) { setStatus(`Import rejected: ${result.error}`, true); return; }
    const merged = mergeImport(state.items, result.intentions);
    state.items = merged.list;
    persist();
    render(Date.now(), true);
    setStatus(`Imported ${merged.added} new ${merged.added === 1 ? 'ghost' : 'ghosts'}${merged.skipped ? `, skipped ${merged.skipped} you already have` : ''}.`);
  } catch {
    setStatus('The file could not be read. Nothing was imported.', true);
  } finally {
    input.value = '';
  }
});

$('whispers-toggle').checked = state.settings.whispers;
$('whispers-toggle').addEventListener('change', (ev) => {
  state.settings.whispers = ev.target.checked;
  saveSettings(state.settings);
  render(Date.now(), true);
});

// ---------- Notifications ----------

function notifyStatus() {
  const el = $('notify-status');
  const btn = $('notify-btn');
  if (!('Notification' in window)) { el.textContent = 'This browser cannot show notifications.'; btn.disabled = true; return; }
  const p = Notification.permission;
  el.textContent = p === 'granted' ? 'Ghosts may knock when they become due.'
    : p === 'denied' ? 'Notifications are blocked for this site. Change it in your browser settings.'
      : 'Notifications are off.';
  btn.disabled = p !== 'default';
}

$('notify-btn').addEventListener('click', async () => {
  try { await Notification.requestPermission(); } catch { /* ignore */ }
  notifyStatus();
});

function knock(now) {
  const due = dueForNotice(state.items, now);
  if (!due.length) return;
  if ('Notification' in window && Notification.permission === 'granted') {
    for (const item of due) {
      try { new Notification('A ghost is calling', { body: item.text, tag: item.id }); } catch { /* ignore */ }
    }
  }
  // Mark as announced either way, so granting permission later does not replay old knocks.
  state.items = markNotified(state.items, due.map((i) => i.id));
  persist();
}

// ---------- Boot ----------

function tick() {
  const now = Date.now();
  knock(now);
  render(now);
}

function boot() {
  const loaded = loadItems();
  const now = Date.now();
  state.items = armNextOpen(loaded.items, now);
  if (loaded.error) { $('vault-error').textContent = loaded.error; }
  persist();
  window.addEventListener('hashchange', () => showView(location.hash.slice(1), true));
  showView(VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'room', false);
  notifyStatus();
  knock(now);
  render(now, true);
  setInterval(tick, TICK_MS);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  window.addEventListener('storage', (e) => {
    if (e.key === 'unfinished-business:v1') {
      const fresh = loadItems();
      state.items = fresh.items;
      render(Date.now(), true);
    }
  });
  if (loaded.error) { showView('vault', false); }
}

boot();
