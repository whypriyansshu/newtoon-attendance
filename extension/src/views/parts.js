import { h } from '../dom.js';
import { STATUS_LABEL, missable } from '../calc.js';
import { fmtPct, plural } from '../format.js';

export const badge = (status) => h('span', { class: `badge st-${status}` }, STATUS_LABEL[status]);

/** Horizontal progress with a target marker. */
export function runway(pct, target, { thin = false } = {}) {
  const w = Math.max(0, Math.min(100, pct || 0));
  return h('div', { class: `runway${thin ? ' thin' : ''}`, role: 'img', 'aria-label': `${fmtPct(pct)}% attended, target ${target}%` },
    h('div', { class: 'fill', style: `width:${w}%` }), h('div', { class: 'tick', style: `left:${target}%` }));
}
export const stat = (value, label) => h('div', { class: 'stat' }, h('div', { class: 'v' }, String(value)), h('div', { class: 'l' }, label));

/** One line of plain-language guidance that follows directly from calc.js. */
export function guidanceText(m, target) {
  if (!m.n) return 'No classes recorded yet.';
  if (m.needed > 0) return Number.isFinite(m.needed) ? `Attend the next ${plural(m.needed, 'class', 'classes')} in a row to reach ${target}%.` : 'Target cannot be reached.';
  if (m.missable === 0) return `Missing the next class would drop you below ${target}%.`;
  return `You can miss ${plural(m.missable, 'more class', 'more classes')} and still meet ${target}%.`;
}
export function targetGap(pct, target) {
  if (pct == null) return '';
  const diff = pct - target;
  if (Math.abs(diff) < 0.05) return `Right on your ${target}% target`;
  return `${Math.abs(diff).toFixed(1)} points ${diff > 0 ? 'above' : 'below'} your ${target}% target`;
}
export function emptyState(title, body, action) {
  return h('div', { class: 'empty' }, h('div', { class: 'empty-t' }, title), h('p', {}, body), action || null);
}
export const button = (label, onClick, { primary = false, fid, small = false } = {}) =>
  h('button', { class: `btn${primary ? ' primary' : ''}${small ? ' small' : ''}`, type: 'button', onClick, 'data-fid': fid }, label);

export const arrow = (trend) => trend === 'up' ? h('span', { class: 'trend up', title: 'Up since last change', 'aria-label': 'trending up' }, '↑')
  : trend === 'down' ? h('span', { class: 'trend down', title: 'Down since last change', 'aria-label': 'trending down' }, '↓')
  : trend === 'flat' ? h('span', { class: 'trend', 'aria-label': 'unchanged' }, '→') : null;

/**
 * "Bunk buffer": how many classes can still be missed (or must be attended) and stay at target.
 * Pure presentation — the number itself comes from calc.js via m.missable/m.needed, never recomputed here.
 * compact: a single inline line for the subject detail view. Otherwise a small standalone card for Overview.
 */
export function bunkBuffer(m, target, { compact = false } = {}) {
  const text = guidanceText(m, target);
  const atTarget = m.status !== 'below' && m.status !== 'none';
  if (compact) {
    if (!m.n) return null; // no data: nothing misleading to show in a one-line context
    const label = atTarget ? 'Bunk buffer' : 'Recovery';
    const val = atTarget ? plural(m.missable, 'class', 'classes') : `${plural(m.needed, 'class', 'classes')} needed`;
    return h('div', { class: `buffer-line st-${m.status}` }, h('span', { class: 'b-label' }, label), h('span', { class: 'b-sep' }, '·'), h('span', { class: 'b-val' }, val));
  }
  const dots = atTarget && m.missable > 0 ? h('div', { class: 'buffer-dots', 'aria-hidden': 'true' },
    ...Array.from({ length: Math.min(m.missable, 5) }, () => h('span', { class: 'on' })),
    ...Array.from({ length: Math.max(0, 5 - m.missable) }, () => h('span', {})),
    m.missable > 5 ? h('span', { class: 'more' }, `+${m.missable - 5}`) : null) : null;

  // Two-line copy, built entirely from existing calc.js outputs (m.missable / m.needed) — no new maths.
  let lines = [text];
  if (m.n && !atTarget && Number.isFinite(m.needed)) {
    const z = missable(m.a + m.needed, m.n + m.needed, target); // buffer once the needed classes are attended
    lines = [`Attend ${plural(m.needed, 'more class', 'more classes')} to reach ${target}%.`, `Then you can miss ${plural(z, 'class', 'classes')} and stay at ${target}%.`];
  } else if (m.n && atTarget) {
    const atExact = Math.abs((m.pct ?? target) - target) < 0.05;
    lines = [`You're ${atExact ? 'at' : 'above'} your ${target}% target.`, `You can miss ${plural(m.missable, 'class', 'classes')} and still stay at ${target}%.`];
  }

  return h('div', { class: `buffer st-${m.status}` },
    h('div', { class: 'buffer-top' },
      h('span', { class: 'b-label' }, m.n ? (atTarget ? 'Your buffer' : 'Build your buffer') : 'Bunk buffer'),
      m.n && atTarget ? h('span', { class: 'buffer-num' }, String(m.missable)) : null),
    dots, ...lines.map((l) => h('p', { class: 'b-sub' }, l)));
}

export function skeleton() {
  const sk = (w, hgt, extra = '') => h('div', { class: 'sk', style: `width:${w};height:${hgt}px;${extra}` });
  return h('div', { class: 'skeleton', 'aria-busy': 'true', 'aria-label': 'Loading attendance' },
    sk('120px', 46), sk('190px', 14, 'margin-top:12px'), sk('100%', 10, 'margin-top:18px'), sk('80%', 14, 'margin-top:12px'),
    h('div', { class: 'stats' }, sk('100%', 40), sk('100%', 40), sk('100%', 40)),
    sk('100%', 76, 'margin-top:20px'), sk('100%', 44, 'margin-top:20px'), sk('100%', 44, 'margin-top:8px'));
}
