import { h } from '../dom.js';
import { emptyState, button } from './parts.js';
import { ERROR_COPY } from '../newton.js';

const NEWTON_URL = 'https://my.newtonschool.co/';
const openNewton = () => chrome.tabs.create({ url: NEWTON_URL });

export function connectState() {
  return emptyState('Connect to Newton', 'Open Newton while signed in, and this extension picks up your session automatically. Nothing else to set up.', button('Open Newton', openNewton, { primary: true, fid: 'open-newton' }));
}
export function errorState(code, ctx) {
  const [title, body] = ERROR_COPY[code] || ERROR_COPY.network;
  const authish = code === 'auth' || code === 'no-course';
  return emptyState(`Couldn’t load attendance`, `${title}. ${body}`, h('div', { class: 'btn-row center' },
    authish ? button('Open Newton', openNewton, { primary: true, fid: 'open-newton' }) : null,
    button('Try again', () => ctx.refresh(true), { primary: !authish, fid: 'retry' })));
}
export function pickCourseState(units, ctx) {
  return h('div', { class: 'empty' }, h('div', { class: 'empty-t' }, 'Choose your course'), h('p', {}, 'You have more than one active course. Pick the one to track. You can change it later in Settings.'),
    h('div', { class: 'stack' }, (units ? units.list : []).map((u) => button(u.name, () => ctx.chooseCourse(u.hash), { fid: `pick-${u.hash}` }))));
}
