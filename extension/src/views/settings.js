import { h } from '../dom.js';
import { button } from './parts.js';
import { updateSettings, save, clearHistory, resetAll, TARGET_MIN, TARGET_MAX } from '../store.js';
import { SAFE_MIN_MISSABLE, NEAR_MIN_MISSABLE } from '../calc.js';

const section = (title, ...rows) => h('section', { class: 'set-sec' }, h('h2', {}, title), ...rows);
const row = (label, hint, control) => h('div', { class: 'row' }, h('div', {}, h('div', { class: 'lbl' }, label), hint ? h('div', { class: 'hint' }, hint) : null), control);

function toggle(on, onChange, label, fid) {
  return h('button', { class: 'switch', type: 'button', role: 'switch', 'aria-checked': String(on), 'aria-label': label, 'data-fid': fid, onClick: () => onChange(!on) });
}
function segmented(options, value, onChange, label, fid) {
  return h('div', { class: 'seg', role: 'group', 'aria-label': label },
    ...options.map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(value === k), 'data-fid': `${fid}-${k}`, onClick: () => onChange(k) }, l)));
}

export function settingsView(ctx) {
  const { data: d, ui } = ctx; const s = d.settings;
  const confirmable = (key, label, confirmLabel, action) => button(ui.confirm === key ? confirmLabel : label, () => {
    if (ui.confirm === key) { ui.confirm = null; action(); return; }
    ui.confirm = key; ctx.render(); setTimeout(() => { if (ui.confirm === key) { ui.confirm = null; ctx.render(); } }, 4000);
  }, { fid: `btn-${key}`, small: true });

  const targetOut = h('output', { class: 'target-out' }, `${s.target}%`);
  const range = h('input', { type: 'range', min: TARGET_MIN, max: TARGET_MAX, step: 1, value: s.target, 'aria-label': 'Target attendance percentage', 'data-fid': 'target',
    onInput: (e) => { targetOut.textContent = `${e.target.value}%`; }, onChange: (e) => updateSettings({ target: Number(e.target.value) }) });

  const units = d.units && d.units.list.length > 1 ? d.units.list : null;
  const subjects = d.cache ? d.cache.subjects : [];

  return h('div', {},
    section('Attendance',
      row('Target', 'Status and every calculation use this.', h('div', { class: 'range' }, range, targetOut)),
      subjects.length ? h('div', { class: 'row col' }, h('div', {}, h('div', { class: 'lbl' }, 'Count in overall'), h('div', { class: 'hint' }, 'Untick subjects that shouldn’t affect your overall percentage.')),
        h('div', { class: 'checks' }, subjects.map((sub) => {
          const on = !s.excluded.includes(sub.hash);
          return h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: on, 'data-fid': `inc-${sub.hash}`,
            onChange: (e) => updateSettings({ excluded: e.target.checked ? s.excluded.filter((x) => x !== sub.hash) : [...s.excluded, sub.hash] }) }), h('span', {}, sub.title));
        }))) : null,
      units ? h('div', { class: 'row col' }, h('div', {}, h('div', { class: 'lbl' }, 'Course'), h('div', { class: 'hint' }, 'You have more than one active course.')),
        segmented(units.map((u) => [u.hash, u.name]), d.courseHash, (hash) => ctx.chooseCourse(hash), 'Course', 'course')) : null),
    section('Notifications',
      row('Attendance alerts', 'Shown in the Alerts tab and as a badge on the toolbar icon when attendance crosses your target or drops sharply.', toggle(s.alerts, (v) => updateSettings({ alerts: v }), 'Attendance alerts', 'alerts-toggle'))),
    section('Appearance',
      row('Theme', null, segmented([['system', 'System'], ['light', 'Light'], ['dark', 'Dark']], s.theme, (v) => updateSettings({ theme: v }), 'Theme', 'theme')),
      row('Dark mode on Newton', 'Applies a dark filter to my.newtonschool.co (not lecture or playground pages).', toggle(s.portalDark, (v) => updateSettings({ portalDark: v }), 'Dark mode on Newton site', 'portal-toggle'))),
    section('Data',
      row('Refresh now', 'Fetches the latest numbers from Newton.', button('Refresh', () => ctx.refresh(true), { fid: 'refresh-now', small: true })),
      row('Clear history', 'Removes trend data. It starts again from the next update.', confirmable('clear', 'Clear', 'Confirm clear', async () => { await clearHistory(); })),
      row('Reset extension', 'Clears everything stored except your Newton connection.', confirmable('reset', 'Reset', 'Confirm reset', async () => { await resetAll(); }))),
    section('About',
      h('details', { class: 'how' }, h('summary', {}, 'How status works'),
        h('p', {}, 'Status looks at how many classes in a row you could still miss and stay at or above your target.'),
        h('ul', {}, h('li', {}, `Safe: ${SAFE_MIN_MISSABLE} or more`), h('li', {}, `Near target: ${NEAR_MIN_MISSABLE} to ${SAFE_MIN_MISSABLE - 1}`), h('li', {}, 'At risk: 0 or 1'), h('li', {}, 'Below target: under your target')),
        h('p', {}, '“Attend the next N” is the smallest number of consecutive classes that brings you to your target.')),
      h('p', { class: 'muted' }, d.userName ? `Signed in as ${d.userName}. ` : '', 'Data stays on this device. The extension only talks to my.newtonschool.co.'),
      h('p', { class: 'muted' }, 'Newton Attendance is local-first. Your attendance data stays on this device.'),
      h('a', { class: 'creator-credit', href: 'https://www.instagram.com/whypriyansshu/', target: '_blank', rel: 'noopener noreferrer', 'aria-label': 'Made with coffee by Priyanshu. Open Instagram profile' }, 'Made with ☕ & late nights by Priyanshu ↗')));
}
