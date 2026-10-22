import { h } from '../dom.js';
import { relTime } from '../format.js';
import { emptyState, button } from './parts.js';
import { save } from '../store.js';

const ORDER = { critical: 0, important: 1, info: 2 };
const LABEL = { critical: 'Critical', important: 'Important', info: 'Info' };

export function alertsView(ctx) {
  const list = [...ctx.data.alerts].sort((a, b) => ORDER[a.level] - ORDER[b.level] || b.t - a.t);
  const dismiss = (id) => save({ alerts: ctx.data.alerts.filter((a) => a.id !== id) });
  if (!ctx.data.settings.alerts) return emptyState('Alerts are off', 'Turn them on in Settings to be told when attendance crosses your target.', button('Open settings', () => ctx.go('settings'), { fid: 'open-settings' }));
  if (!list.length) return emptyState('All quiet', "You'll see a note here when attendance crosses your target or drops sharply.");
  return h('div', {},
    h('div', { class: 'sec-h' }, h('h2', {}, 'Alerts'), h('button', { class: 'link', type: 'button', 'data-fid': 'clear-alerts', onClick: () => save({ alerts: [] }) }, 'Clear all')),
    list.map((a) => h('div', { class: `alert lvl-${a.level}` }, h('span', { class: 'lvl-dot', 'aria-label': LABEL[a.level], title: LABEL[a.level] }),
      h('div', {}, h('div', { class: 'a-t' }, a.title), h('div', { class: 'sub' }, a.body), h('div', { class: 'muted' }, relTime(a.t))),
      h('button', { class: 'x', type: 'button', 'aria-label': `Dismiss: ${a.title}`, 'data-fid': `x-${a.id}`, onClick: () => dismiss(a.id) }, '×'))));
}
