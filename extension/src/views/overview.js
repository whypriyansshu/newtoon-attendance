import { h } from '../dom.js';
import { fmtPct, shortDate } from '../format.js';
import { badge, runway, stat, targetGap, emptyState, arrow, bunkBuffer } from './parts.js';
import { sparkline } from './chart.js';

export function overviewView(m, ctx) {
  const o = m.overall;
  const top = ctx.data.alerts.filter((a) => !a.read && a.level !== 'info')[0];
  const attention = [...m.subjects].filter((s) => s.included && s.n).sort((x, y) => x.pct - y.pct).slice(0, 3);
  return h('div', { class: `st-${o.status}` },
    top ? h('div', { class: `note lvl-${top.level}` }, h('div', {}, h('strong', {}, top.title), h('div', { class: 'sub' }, top.body)),
      h('button', { class: 'link', type: 'button', onClick: () => ctx.go('alerts'), 'data-fid': 'note-view' }, 'View')) : null,
    h('section', { class: 'hero' },
      h('div', { class: 'hero-row' },
        h('div', { class: 'hero-pct', 'aria-label': `${fmtPct(o.pct)} percent overall attendance` }, fmtPct(o.pct), h('span', { class: 'unit' }, '%')),
        badge(o.status)),
      h('div', { class: 'hero-sub' }, targetGap(o.pct, m.target), ` · ${o.a} of ${o.n}`),
      runway(o.pct, m.target),
      h('div', { class: 'runway-key' }, h('span', { class: `tk${m.target >= 82 ? ' end' : ''}`, style: `left:${m.target}%` }, `Target ${m.target}%`))),
    bunkBuffer(o, m.target),
    h('div', { class: 'stats' }, stat(o.a, 'Present'), stat(o.absent, 'Absent'), stat(o.n, 'Total')),
    h('section', { class: 'sec' },
      h('div', { class: 'sec-h' }, h('h2', {}, 'Trend'),
        m.change ? h('span', { class: `delta ${m.change.delta >= 0 ? 'up' : 'down'}` }, `${m.change.delta >= 0 ? '↑' : '↓'} ${Math.abs(m.change.delta).toFixed(1)} pts since ${shortDate(m.change.sinceT)}`) : null),
      m.points.length >= 2 ? sparkline(m.points, m.target)
        : emptyState('No trend yet', 'Your history builds as Newton records new classes. Check back after the next update.')),
    h('section', { class: 'sec' },
      h('div', { class: 'sec-h' }, h('h2', {}, 'Needs attention first'), h('button', { class: 'link', type: 'button', onClick: () => ctx.go('subjects'), 'data-fid': 'all-subjects' }, 'All subjects')),
      attention.length ? attention.map((s) => h('div', { class: `mini-row st-${s.status}` },
        h('span', { class: 'name' }, s.title), h('span', { class: 'pct' }, arrow(s.trend), `${fmtPct(s.pct)}%`),
        runway(s.pct, m.target, { thin: true }))) : emptyState('No subjects yet', 'Subjects appear once Newton records classes.')));
}
