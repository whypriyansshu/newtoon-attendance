// Typed, defensive access to chrome.storage.local. Anything corrupted falls back to a safe default.
export const TARGET_MIN = 50, TARGET_MAX = 95;
export const HISTORY_LIMIT = 200, ALERT_LIMIT = 30;
export const DEFAULT_SETTINGS = Object.freeze({ target: 75, theme: 'system', alerts: true, portalDark: false, excluded: [] });
const KEYS = ['authToken', 'courseHash', 'lastGoodHash', 'settings', 'cache', 'history', 'alerts', 'adjust', 'units', 'userName', 'meta'];

const isNum = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const isStr = (v) => typeof v === 'string' && v.length > 0;

export function sanitizeSettings(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const t = Math.round(Number(r.target));
  return {
    target: Number.isFinite(t) ? Math.min(TARGET_MAX, Math.max(TARGET_MIN, t)) : DEFAULT_SETTINGS.target,
    theme: ['system', 'light', 'dark'].includes(r.theme) ? r.theme : 'system',
    alerts: r.alerts !== false,
    portalDark: r.portalDark === true,
    excluded: Array.isArray(r.excluded) ? r.excluded.filter(isStr) : [],
  };
}
function sanitizeCache(raw) {
  if (!raw || !isNum(raw.at) || !isStr(raw.hash) || !Array.isArray(raw.subjects)) return null;
  const subjects = raw.subjects
    .filter((s) => s && isStr(s.hash) && isNum(s.rawA) && isNum(s.rawN) && s.rawA <= s.rawN)
    .map((s) => ({ hash: s.hash, title: isStr(s.title) ? s.title : 'Subject', rawA: s.rawA, rawN: s.rawN, stale: s.stale === true }));
  return subjects.length ? { at: raw.at, hash: raw.hash, courseName: isStr(raw.courseName) ? raw.courseName : 'Your course', subjects } : null;
}
function sanitizeHistory(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.filter((e) => e && isNum(e.t) && isNum(e.a) && isNum(e.n) && e.s && typeof e.s === 'object').sort((x, y) => x.t - y.t);
}
function sanitizeAlerts(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.filter((a) => a && isStr(a.id) && isStr(a.title) && ['critical', 'important', 'info'].includes(a.level) && isNum(a.t))
    .map((a) => ({ id: a.id, type: String(a.type || ''), hash: a.hash || '', level: a.level, title: a.title, body: String(a.body || ''), t: a.t, read: a.read === true }));
}
function sanitizeAdjust(raw) {
  const out = {};
  if (raw && typeof raw === 'object') for (const [k, v] of Object.entries(raw)) if (v && isNum(v.att) && isNum(v.miss) && isNum(v.base)) out[k] = { att: v.att, miss: v.miss, base: v.base };
  return out;
}
function sanitizeUnits(raw) {
  if (!raw || !isNum(raw.at) || !Array.isArray(raw.list)) return null;
  const list = raw.list.filter((u) => u && isStr(u.hash) && Array.isArray(u.subjects))
    .map((u) => ({ hash: u.hash, name: isStr(u.name) ? u.name : 'Course', subjects: u.subjects.filter((s) => s && isStr(s.hash)).map((s) => ({ hash: s.hash, title: isStr(s.title) ? s.title : 'Subject' })) }));
  return { at: raw.at, list };
}
function sanitizeMeta(raw) {
  return raw && typeof raw === 'object' && isNum(raw.at) ? { ok: raw.ok === true, at: raw.at, code: String(raw.code || ''), partial: Number(raw.partial) || 0 } : { ok: null, at: 0, code: '', partial: 0 };
}

export async function loadAll() {
  let raw = {};
  try { raw = await chrome.storage.local.get(KEYS); } catch (_) { /* treat as empty */ }
  return {
    authToken: isStr(raw.authToken) ? raw.authToken : null,
    courseHash: isStr(raw.courseHash) ? raw.courseHash : null,
    lastGoodHash: isStr(raw.lastGoodHash) ? raw.lastGoodHash : null,
    settings: sanitizeSettings(raw.settings),
    cache: sanitizeCache(raw.cache),
    history: sanitizeHistory(raw.history),
    alerts: sanitizeAlerts(raw.alerts),
    adjust: sanitizeAdjust(raw.adjust),
    units: sanitizeUnits(raw.units),
    userName: isStr(raw.userName) ? raw.userName : '',
    meta: sanitizeMeta(raw.meta),
  };
}
export const save = (patch) => chrome.storage.local.set(patch);
export async function updateSettings(patch) {
  const { settings } = await loadAll();
  await save({ settings: sanitizeSettings({ ...settings, ...patch }) });
}
export const clearHistory = () => chrome.storage.local.remove(['history']);
/** Wipes derived data and preferences; keeps the session (token + course) so the extension reconnects on next open. */
export const resetAll = () => chrome.storage.local.remove(['cache', 'history', 'alerts', 'adjust', 'units', 'userName', 'meta', 'lastGoodHash', 'settings']);
