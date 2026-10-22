import { h } from '../dom.js';
import { fmtPct, plural } from '../format.js';
import { runway, stat, targetGap, emptyState, arrow, button, bunkBuffer } from './parts.js';
import { sparkline } from './chart.js';
import { subjectPoints } from '../model.js';
import { project, percent, measure } from '../calc.js';
import { save } from '../store.js';

export function subjectsView(m, ctx) {
  const sorted = ctx.ui.sort === 'lowest' ? [...m.subjects].sort((x, y) => (x.pct ?? 101) - (y.pct ?? 101)) : m.subjects;
  return h('div', {},
    h('div', { class: 'sec-h' }, h('h2', {}, plural(m.subjects.length, 'subject', 'subjects')),
      h('div', { class: 'seg', role: 'group', 'aria-label': 'Sort subjects' },
        ...[['lowest', 'Lowest first'], ['course', 'Course order']].map(([k, l]) =>
          h('button', { type: 'button', 'aria-pressed': String(ctx.ui.sort === k), 'data-fid': `sort-${k}`, onClick: () => { ctx.ui.sort = k; ctx.render(); } }, l)))),
    m.subjects.length ? sorted.map((s) => row(s, m, ctx)) : emptyState('No subjects yet', 'Subjects appear once Newton records classes.'));
}

function row(s, m, ctx) {
  const open = ctx.ui.open === s.hash;
  return h('div', { class: `subj st-${s.status}${open ? ' open' : ''}` },
    h('button', { class: 'subj-btn', type: 'button', 'aria-expanded': String(open), 'data-fid': `subj-${s.hash}`, onClick: () => { ctx.ui.open = open ? null : s.hash; ctx.render(); } },
      h('span', { class: 'name' }, s.title, s.adj ? h('span', { class: 'tag' }, 'adjusted') : null, s.stale ? h('span', { class: 'tag' }, 'not updated') : null, !s.included ? h('span', { class: 'tag' }, 'excluded') : null),
      h('span', { class: 'pct' }, arrow(s.trend), s.n ? `${fmtPct(s.pct)}%` : '—'),
      runway(s.pct, m.target, { thin: true })),
    open ? detail(s, m, ctx) : null);
}

function detail(s, m, ctx) {
  const points = subjectPoints(ctx.data.history, s.hash);
  return h('div', { class: 'detail' },
    h('div', { class: 'stats tight' }, stat(s.a, 'Present'), stat(s.absent, 'Absent'), stat(s.n, 'Total')),
    h('p', { class: 'guide' }, targetGap(s.pct, m.target)),
    bunkBuffer(s, m.target, { compact: true }),
    planner(s, m),
    h('div', { class: 'sec-h small' }, h('h2', {}, 'Trend')),
    points.length >= 2 ? sparkline(points, m.target, { height: 60, label: `${s.title} trend` }) : h('p', { class: 'muted' }, 'History for this subject will appear as new classes are recorded.'),
    adjuster(s, ctx));
}

/** What-if planner. Updates its own output in place (no full re-render) so steppers keep focus. */
function planner(s, m) {
  const st = { attend: 0, miss: 0 };
  const out = h('div', { class: 'plan-out', 'aria-live': 'polite' });
  const update = () => {
    const p = project(s.a, s.n, st.attend, st.miss), r = measure(p.a, p.n, m.target);
    out.replaceChildren(h('span', { class: `st-${r.status}` }, `${fmtPct(percent(p.a, p.n))}%`), ` (${p.a}/${p.n}) ${r.status === 'below' ? 'is below' : 'meets'} ${m.target}%`);
  };
  const stepper = (key, label) => {
    const val = h('output', {}, '0');
    const step = (d) => { st[key] = Math.max(0, Math.min(60, st[key] + d)); val.textContent = String(st[key]); update(); };
    return h('div', { class: 'stepper' }, h('span', {}, label),
      h('button', { type: 'button', 'aria-label': `Fewer ${key}`, onClick: () => step(-1) }, '−'), val,
      h('button', { type: 'button', 'aria-label': `More ${key}`, onClick: () => step(1) }, '+'));
  };
  update();
  return h('div', { class: 'planner' }, h('div', { class: 'sec-h small' }, h('h2', {}, 'What if…')),
    h('div', { class: 'plan-row' }, stepper('attend', 'Attend next'), stepper('miss', 'Miss next')), out);
}

function adjuster(s, ctx) {
  const set = (att, miss) => { const adjust = { ...ctx.data.adjust }; if (att || miss) adjust[s.hash] = { att, miss, base: s.rawN }; else delete adjust[s.hash]; return save({ adjust }); };
  const cur = s.adj || { att: 0, miss: 0 };
  return h('div', { class: 'adjust' }, h('div', { class: 'sec-h small' }, h('h2', {}, 'Portal running behind?')),
    h('div', { class: 'btn-row' },
      button('+ Attended class', () => set(cur.att + 1, cur.miss), { small: true, fid: `adj-a-${s.hash}` }),
      button('+ Missed class', () => set(cur.att, cur.miss + 1), { small: true, fid: `adj-m-${s.hash}` }),
      s.adj ? button('Reset', () => set(0, 0), { small: true, fid: `adj-r-${s.hash}` }) : null),
    h('p', { class: 'muted' }, s.adj ? `Counting ${s.adj.att} attended and ${s.adj.miss} missed on top of Newton's numbers. Clears automatically when Newton updates.` : "Add a class Newton hasn't recorded yet. It clears automatically when Newton updates."));
}
