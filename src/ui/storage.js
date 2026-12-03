// localStorage persistence. The stored value uses the same schema as the export file.
import { serialize, parseImport } from '../core/transfer.js';

const KEY = 'unfinished-business:v1';
const BACKUP_KEY = 'unfinished-business:v1:unreadable';
const SETTINGS_KEY = 'unfinished-business:settings';

export function loadItems() {
  let raw;
  try { raw = localStorage.getItem(KEY); } catch { return { items: [], error: 'Browser storage is blocked, so ghosts cannot be saved. Export a backup often.' }; }
  if (raw === null) return { items: [], error: null };
  const parsed = parseImport(raw);
  if (parsed.ok) return { items: parsed.intentions, error: null };
  // Keep the unreadable data safe instead of overwriting it.
  try { localStorage.setItem(BACKUP_KEY, raw); } catch { /* ignore */ }
  return { items: [], error: `Saved data could not be read (${parsed.error}) A copy was kept under "${BACKUP_KEY}".`};
}

export function saveItems(items) {
  try {
    localStorage.setItem(KEY, serialize(items));
    return true;
  } catch {
    return false;
  }
}

export function loadSettings() {
  try {
    const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    return { whispers: s.whispers !== false };
  } catch {
    return { whispers: true };
  }
}

export function saveSettings(settings) {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* ignore */ }
}

export const STORAGE_KEY = KEY;
