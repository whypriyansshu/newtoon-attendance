import { loadAll, save } from './store.js';
import { refresh } from './refresh.js';
import { buildModel } from './model.js';
import { updateBadge } from './badge.js';
import { h } from './dom.js';
import { relTime, clockTime } from './format.js';
import { skeleton } from './views/parts.js';
import { overviewView } from './views/overview.js';
import { subjectsView } from './views/subjects.js';
import { alertsView } from './views/alerts.js';
import { settingsView } from './views/settings.js';
import { connectState, errorState, pickCourseState } from './views/states.js';
import { feedbackFooter, feedbackModal } from './views/feedback.js';

const OPEN_REFRESH_MAX_AGE = 60 * 1000;   // don't hit Newton again if data is < 1 min old
const STALE_AFTER = 60 * 60 * 1000;
const TABS = [['overview', 'Overview'], ['subjects', 'Subjects'], ['alerts', 'Alerts'], ['settings', 'Settings']];

const root = document.getElementById('app');
const ui = { tab: 'overview', open: null, sort: 'lowest', busy: false, loaded: false, confirm: null, feedback: { open: false, busy: false, category: 'bug', message: '', replyRequested: false, email: '', status: '', statusType: '' } };
let data = null;

const ctx = {
  get data() { return data; }, ui, go, render,
  refresh: (force) => runRefresh({ force }),
  async chooseCourse(hash) { await save({ courseHash: hash }); await runRefresh({ force: true }); },
};

function go(tab) {
  if (ui.tab === tab) return;
  ui.tab = tab;
  render();
  const nextMain = root.querySelector('main');
  if (nextMain) {
    nextMain.scrollTop = 0;
    nextMain.classList.add('view-enter');
    requestAnimationFrame(() => requestAnimationFrame(() => nextMain.classList.remove('view-enter')));
  }
  if (tab === 'alerts') markRead();
}
async function markRead() {
  if (!data.alerts.some((a) => !a.read)) return;
  await save({ alerts: data.alerts.map((a) => ({ ...a, read: true })) }); await updateBadge();
}
async function reload() { data = await loadAll(); applyTheme(); render(); }
function applyTheme() {
  const t = data && data.settings.theme;
  if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme;
}
async function runRefresh(opts) {
  if (ui.busy) return;
  ui.busy = true; render();
  try { await refresh(opts); } finally { ui.busy = false; data = await loadAll(); applyTheme(); render(); }
}

/* ---------- freshness ---------- */
function freshness() {
  if (ui.busy) return { text: 'Updating…', cls: 'busy' };
  if (!data.cache) return { text: '', cls: '' };
  const age = relTime(data.cache.at);
  if (data.meta.ok === false) {
    const offline = data.meta.code === 'offline';
    return { text: `${offline ? 'Offline' : 'Couldn’t update'} · showing data from ${relTime(data.cache.at)} (${clockTime(data.cache.at)})`, cls: 'warn', retry: true };
  }
  if (Date.now() - data.cache.at > STALE_AFTER) return { text: `Stale · updated ${age}`, cls: 'warn', retry: true };
  return { text: `Updated ${age}${data.meta.partial ? ` · ${data.meta.partial} subject${data.meta.partial > 1 ? 's' : ''} not updated` : ''}`, cls: '' };
}


function openFeedback() {
  ui.feedback.open = true;
  ui.feedback.status = '';
  ui.feedback.statusType = '';
  render();
  setTimeout(() => root.querySelector('.feedback-card textarea')?.focus(), 0);
}

function closeFeedback() {
  if (ui.feedback.busy) return;
  ui.feedback.open = false;
  ui.feedback.status = '';
  ui.feedback.statusType = '';
  render();
}

function setFeedback(key, value) {
  ui.feedback[key] = value;
}

function feedbackContext() {
  const browser = /Edg\//.test(navigator.userAgent) ? 'Edge' : /Chrome\//.test(navigator.userAgent) ? 'Chrome' : /Firefox\//.test(navigator.userAgent) ? 'Firefox' : /Safari\//.test(navigator.userAgent) ? 'Safari' : 'Browser';
  return {
    name: data?.userName || '',
    course: data?.cache?.courseName || '',
    browser,
    platform: navigator.platform || '',
    view: ui.tab
  };
}

async function submitFeedback(event) {
  event.preventDefault();
  const f = ui.feedback;
  const message = String(f.message || '').trim();
  const email = String(f.email || '').trim();
  if (!message) {
    f.status = 'Please add a message.';
    f.statusType = 'error';
    render();
    return;
  }
  if (f.replyRequested && !email) {
    f.status = 'Add your email if you’d like a reply.';
    f.statusType = 'error';
    render();
    return;
  }
  f.busy = true;
  f.status = 'Sending securely…';
  f.statusType = 'loading';
  render();
  try {
    const c = feedbackContext();
    const manifestVersion = chrome.runtime.getManifest().version || '';
    const result = await new Promise((resolve) => {
      chrome.runtime.sendMessage({
        type: 'submit-feedback',
        payload: {
          category: f.category,
          message,
          name: c.name,
          course: c.course,
          email: f.replyRequested ? email : '',
          replyRequested: f.replyRequested,
          browser: c.browser,
          platform: c.platform,
          view: c.view,
          extensionVersion: manifestVersion,
          submittedAt: new Date().toISOString(),
          website: ''
        }
      }, (response) => {
        if (chrome.runtime.lastError) resolve({ ok: false });
        else resolve(response || { ok: false });
      });
    });
    if (!result.ok) throw new Error('Unable to send feedback');
    f.busy = false;
    f.status = 'Sent ✓';
    f.statusType = 'success';
    render();
    window.setTimeout(() => {
      f.open = false;
      f.message = '';
      f.email = '';
      f.replyRequested = false;
      f.status = '';
      f.statusType = '';
      render();
      window.setTimeout(() => showFeedbackToast(), 0);
    }, 850);
  } catch (_) {
    f.busy = false;
    f.status = 'Couldn’t send that right now. Please try again.';
    f.statusType = 'error';
    render();
  }
}

function showFeedbackToast(message = 'Thanks — feedback sent') {
  const main = root.querySelector('main');
  if (!main) return;
  const toast = h('div', { class: 'support-toast', role: 'status' }, message);
  main.append(toast);
  setTimeout(() => toast.remove(), 2600);
}

/* ---------- render ---------- */
function bodyFor(model) {
  if (ui.tab === 'settings') return settingsView(ctx);
  if (!data.authToken) return connectState();
  if (data.meta.code === 'pick-course' && !data.cache) return pickCourseState(data.units, ctx);
  if (!model) return ui.busy || data.meta.ok === null ? skeleton() : errorState(data.meta.code, ctx);
  return ui.tab === 'subjects' ? subjectsView(model, ctx) : ui.tab === 'alerts' ? alertsView(ctx) : overviewView(model, ctx);
}

function render() {
  if (!data) return;
  const active = document.activeElement, fid = active && active.dataset && active.dataset.fid;
  const prevScroll = root.querySelector('main')?.scrollTop || 0;
  const model = buildModel(data);
  const f = freshness();
  const unread = data.settings.alerts ? data.alerts.filter((a) => !a.read).length : 0;

  root.replaceChildren(
    h('header', {},
      h('div', { class: 'head-text' },
        h('h1', {}, data.userName ? `Welcome back, ${firstName(data.userName)}` : 'Welcome back'),
        h('div', { class: 'header-meta' },
          h('div', { class: 'course-line' }, model ? model.courseName : 'Attendance overview'),
          h('span', { class: 'meta-sep', 'aria-hidden': 'true' }, '·'),
          h('div', { class: `fresh ${f.cls}`, 'aria-live': 'polite' }, f.text || 'Ready', f.retry ? h('button', { class: 'link', type: 'button', 'data-fid': 'retry-fresh', onClick: () => runRefresh({ force: true }) }, 'Retry') : null))),
      h('button', { class: `icon-btn${ui.busy ? ' spin' : ''}`, type: 'button', 'aria-label': 'Refresh attendance', title: 'Refresh', 'data-fid': 'refresh', disabled: ui.busy || !data.authToken, onClick: () => runRefresh({ force: true }) },
        refreshIcon())),
    h('nav', { role: 'tablist', 'aria-label': 'Sections' }, TABS.map(([k, label]) =>
      h('button', { role: 'tab', type: 'button', 'aria-selected': String(ui.tab === k), 'data-fid': `tab-${k}`, onClick: () => go(k) }, label, k === 'alerts' && unread ? h('span', { class: 'count' }, String(unread)) : null))),
    h('main', { role: 'tabpanel' }, bodyFor(model), feedbackFooter(openFeedback)),
    feedbackModal(ui.feedback, { close: closeFeedback, set: setFeedback, submit: submitFeedback }));

  root.querySelector('main').scrollTop = prevScroll;
  if (fid) { const el = root.querySelector(`[data-fid="${CSS.escape(fid)}"]`); if (el) el.focus({ preventScroll: true }); }
}


function firstName(name) {
  const value = String(name || '').trim();
  return value ? value.split(/\s+/)[0] : '';
}

function refreshIcon() {
  const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', '16'); s.setAttribute('height', '16'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', 'M20 12a8 8 0 1 1-2.6-5.9M20 4v4.5h-4.5'); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '2'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round');
  s.append(p); return s;
}

/* ---------- boot ---------- */
let reloadTimer;
chrome.storage.onChanged.addListener((_c, area) => { if (area === 'local') { clearTimeout(reloadTimer); reloadTimer = setTimeout(reload, 40); } });
setInterval(() => { if (!ui.busy && data) render(); }, 30000); // keep "Updated 2 min ago" honest
window.addEventListener('online', () => runRefresh({ force: true }));

(async function boot() {
  data = await loadAll(); applyTheme(); render();
  ui.loaded = true;
  if (data.authToken) runRefresh({ maxAge: OPEN_REFRESH_MAX_AGE });
})();
