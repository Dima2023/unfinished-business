// SVG art drawn for this app. All decorative: callers mark it aria-hidden.
import { hashString } from '../core/haunt.js';

const NS = 'http://www.w3.org/2000/svg';

function el(name, attrs = {}) {
  const node = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

function svgRoot(viewBox) {
  const svg = el('svg', { viewBox, focusable: 'false', 'aria-hidden': 'true' });
  return svg;
}

/** A soft ghost. Higher levels get wider eyes and an open mouth. */
export function ghostSvg(level, id) {
  const svg = svgRoot('0 0 100 120');
  svg.classList.add('ghost-svg');
  const flip = hashString(id) % 2 === 1;
  const g = el('g', flip ? { transform: 'translate(100 0) scale(-1 1)' } : {});
  g.append(
    el('path', { class: 'ghost-shape', d: 'M10 112V50C10 22 28 6 50 6s40 16 40 44v62q-8-11-16 0t-16 0-16 0-16 0-16 0z' }),
    el('path', { class: 'ghost-shine', d: 'M22 46C22 28 34 16 48 14' }),
  );
  const eye = 5 + level * 0.9;
  g.append(
    el('ellipse', { class: 'ghost-eye', cx: 36, cy: 48, rx: eye, ry: eye * 1.25 }),
    el('ellipse', { class: 'ghost-eye', cx: 64, cy: 48, rx: eye, ry: eye * 1.25 }),
  );
  if (level >= 2) {
    g.append(el('ellipse', { class: 'ghost-eye', cx: 50, cy: 76, rx: 3 + level, ry: 2.5 + level * 1.6 }));
  } else {
    g.append(el('path', { class: 'ghost-smile', d: 'M42 72q8 6 16 0' }));
  }
  svg.append(g);
  return svg;
}

/** A tombstone. `exorcised` adds a crack. */
export function tombSvg(exorcised) {
  const svg = svgRoot('0 0 80 100');
  svg.classList.add('tomb-svg');
  svg.append(
    el('path', { class: 'tomb-stone', d: 'M8 96V38C8 18 22 6 40 6s32 12 32 32v58z' }),
    el('path', { class: 'tomb-line', d: exorcised ? 'M40 6l-6 20 8 10-8 14 6 12' : 'M40 30v28M30 40h20' }),
    el('path', { class: 'tomb-grass', d: 'M2 96h76' }),
  );
  return svg;
}
