// Turns raw stored state into what the views render.
import { measure, validAdjustment } from './calc.js';

export function buildModel(d) {
  if (!d.cache) return null;
  const target = d.settings.target;
  const subjects = d.cache.subjects.map((s) => {
    const adj = validAdjustment(d.adjust[s.hash], s.rawN);
    const a = s.rawA + (adj ? adj.att : 0), n = s.rawN + (adj ? adj.att + adj.miss : 0);
    return { hash: s.hash, title: s.title, rawA: s.rawA, rawN: s.rawN, stale: s.stale, adj, included: !d.settings.excluded.includes(s.hash), ...measure(a, n, target), trend: subjectTrend(d.history, s.hash) };
  });
  const inc = subjects.filter((s) => s.included);
  const overall = measure(inc.reduce((t, s) => t + s.a, 0), inc.reduce((t, s) => t + s.n, 0), target);
  const points = overallPoints(d.history, d.settings.excluded);
  return { target, subjects, overall, points, change: changeSince(points), courseName: d.cache.courseName };
}

const pct = (a, n) => (n > 0 ? (100 * a) / n : null);
function overallPoints(history, excluded) {
  const pts = [];
  for (const e of history) {
    let a = 0, n = 0;
    for (const [h, v] of Object.entries(e.s)) if (!excluded.includes(h)) { a += v[0]; n += v[1]; }
    if (n > 0) pts.push({ t: e.t, v: pct(a, n) });
  }
  return pts;
}
export function subjectPoints(history, hash) {
  return history.filter((e) => e.s[hash] && e.s[hash][1] > 0).map((e) => ({ t: e.t, v: pct(e.s[hash][0], e.s[hash][1]) }));
}
/** 'up' | 'down' | 'flat' vs the most recent different value; null with no history. */
function subjectTrend(history, hash) {
  const pts = subjectPoints(history, hash);
  if (pts.length < 2) return null;
  const cur = pts[pts.length - 1].v;
  for (let i = pts.length - 2; i >= 0; i--) if (Math.abs(pts[i].v - cur) > 0.05) return cur > pts[i].v ? 'up' : 'down';
  return 'flat';
}
/** Change vs the latest snapshot at least 7 days old, else vs the first snapshot. */
function changeSince(points, now = Date.now()) {
  if (points.length < 2) return null;
  const latest = points[points.length - 1];
  const weekAgo = now - 7 * 864e5;
  const ref = [...points].reverse().find((p, i) => i > 0 && p.t <= weekAgo) || points[0];
  return ref === latest ? null : { delta: latest.v - ref.v, sinceT: ref.t };
}
