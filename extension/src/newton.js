// The only file that knows Newton's API. Endpoints were taken from the old extension's live traffic.
const BASE = 'https://my.newtonschool.co';
const TIMEOUT_MS = 12000;

export class NewtonError extends Error {
  constructor(code, message) { super(message || code); this.code = code; }
}
export const ERROR_COPY = {
  'no-token': ['Connect to Newton', 'Open my.newtonschool.co while signed in so the extension can connect.'],
  auth: ['Your Newton session expired', 'Sign in to Newton again, then try again.'],
  offline: ["You're offline", 'Reconnect and try again.'],
  timeout: ['Newton is taking too long', 'The request timed out.'],
  network: ["Couldn't reach Newton", 'Check your connection and try again.'],
  http: ['Newton returned an error', 'Try again in a moment.'],
  shape: ["Newton's response looked different than expected", 'The site may have changed. Try again later.'],
  'no-course': ['No active course found', 'Open a course on Newton, then try again.'],
  'pick-course': ['Choose your course', 'You have more than one active course.'],
  'no-subjects': ['No subjects found for this course', 'Open the course on Newton and try again.'],
};

async function getJson(path, token) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  let res;
  try {
    res = await fetch(BASE + path, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' }, signal: ctl.signal, cache: 'no-store', credentials: 'omit' });
  } catch (_) {
    throw new NewtonError(ctl.signal.aborted ? 'timeout' : (typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'network'));
  } finally { clearTimeout(timer); }
  if (res.status === 401 || res.status === 403) throw new NewtonError('auth');
  if (!res.ok) throw new NewtonError('http', `HTTP ${res.status}`);
  try { return await res.json(); } catch (_) { throw new NewtonError('shape'); }
}

const asArray = (v) => (Array.isArray(v) ? v : []);
const str = (v) => (typeof v === 'string' && v.trim() ? v.trim() : '');

/** Course list -> [{hash, name, subjects:[{hash,title}]}] */
export function parseUnits(json) {
  const courses = Array.isArray(json) ? json : asArray(json && json.results);
  const list = [];
  for (const c of courses) {
    for (const u of asArray(c && c.children_courses && c.children_courses.admin_unit_courses)) {
      const hash = str(u && u.hash);
      if (!hash) continue;
      const subjects = asArray(u.learning_unit_courses)
        .map((s) => ({ hash: str(s && s.hash), title: str(s && (s.short_display_name || s.title || s.name)) || 'Subject' }))
        .filter((s) => s.hash);
      list.push({ hash, name: str(u.short_display_name || u.title || u.name) || str(c.short_display_name || c.title || c.name) || 'Your course', subjects });
    }
  }
  if (!Array.isArray(json) && !Array.isArray(json && json.results)) throw new NewtonError('shape');
  return list;
}
export function parsePerformance(json) {
  const n = json && json.total_lectures, a = json && json.total_lectures_attended;
  if (!Number.isInteger(n) || !Number.isInteger(a) || n < 0 || a < 0 || a > n) throw new NewtonError('shape');
  return { total: n, attended: a };
}
export const fetchUnits = async (token) => parseUnits(await getJson('/api/v2/course/all/applied/?pagination=false&completed=false', token));
export const fetchPerformance = async (token, hash) => parsePerformance(await getJson(`/api/v2/course/h/${encodeURIComponent(hash)}/self_performance/`, token));
export async function fetchUserName(token) {
  const j = await getJson('/api/v1/user/me/', token);
  return `${str(j && j.first_name)} ${str(j && j.last_name)}`.trim();
}
