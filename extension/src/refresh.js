// One place that fetches, validates, stores history, and derives alerts. Used by popup and background worker.
import * as Newton from './newton.js';
import { loadAll, save, HISTORY_LIMIT, ALERT_LIMIT } from './store.js';
import { validAdjustment } from './calc.js';
import { deriveAlerts } from './alerts.js';
import { updateBadge } from './badge.js';

const UNITS_TTL = 12 * 3600 * 1000;
let inflight = null;

export function refresh(opts = {}) {
  if (!inflight) inflight = run(opts).finally(() => { inflight = null; });
  return inflight;
}

const pickUnit = (list, hashes) => {
  for (const h of hashes) { const u = h && list.find((x) => x.hash === h); if (u) return u; }
  return list.length === 1 ? list[0] : null;
};
async function loadUnits(token) { return { at: Date.now(), list: await Newton.fetchUnits(token) }; }

function effective(cache, adjust, excluded) {
  const subjects = cache.subjects.map((s) => {
    const adj = validAdjustment(adjust[s.hash], s.rawN);
    return { hash: s.hash, title: s.title, a: s.rawA + (adj ? adj.att : 0), n: s.rawN + (adj ? adj.att + adj.miss : 0) };
  });
  const inc = subjects.filter((s) => !excluded.includes(s.hash));
  return { subjects, overall: { a: inc.reduce((t, s) => t + s.a, 0), n: inc.reduce((t, s) => t + s.n, 0) } };
}

async function fail(code, message) {
  await save({ meta: { ok: false, at: Date.now(), code, message: message || '' } });
  return { ok: false, code };
}

async function run({ force = false, maxAge = 60000 } = {}) {
  const s = await loadAll();
  if (!s.authToken) return { ok: false, code: 'no-token' };
  if (!force && s.cache && s.meta.ok && Date.now() - s.cache.at < maxAge) return { ok: true, skipped: true };
  const token = s.authToken;
  try {
    let units = s.units && Date.now() - s.units.at < UNITS_TTL ? s.units : await loadUnits(token);
    let unit = pickUnit(units.list, [s.courseHash, s.lastGoodHash]);
    if (!unit && units !== s.units) { /* fresh list, still ambiguous */ }
    else if (!unit) { units = await loadUnits(token); unit = pickUnit(units.list, [s.courseHash, s.lastGoodHash]); }
    await save({ units });
    if (!units.list.length) throw new Newton.NewtonError('no-course');
    if (!unit) return await fail('pick-course');
    if (!unit.subjects.length) throw new Newton.NewtonError('no-subjects');

    const results = await Promise.allSettled(unit.subjects.map((sub) => Newton.fetchPerformance(token, sub.hash)));
    const authErr = results.find((r) => r.status === 'rejected' && r.reason && r.reason.code === 'auth');
    if (authErr) throw authErr.reason;
    const prevMap = new Map(s.cache && s.cache.hash === unit.hash ? s.cache.subjects.map((x) => [x.hash, x]) : []);
    const subjects = []; let failed = 0;
    results.forEach((r, i) => {
      const sub = unit.subjects[i];
      if (r.status === 'fulfilled') subjects.push({ hash: sub.hash, title: sub.title, rawA: r.value.attended, rawN: r.value.total, stale: false });
      else { failed++; const p = prevMap.get(sub.hash); if (p) subjects.push({ ...p, title: sub.title, stale: true }); }
    });
    if (failed === results.length) throw results[0].reason;

    const now = Date.now();
    const adjust = { ...s.adjust };
    for (const sub of subjects) if (adjust[sub.hash] && !sub.stale && adjust[sub.hash].base !== sub.rawN) delete adjust[sub.hash]; // portal caught up
    const newCache = { at: now, hash: unit.hash, courseName: unit.name, subjects };

    // History: only when the portal numbers actually changed (dedupes repeat opens).
    const sig = (list) => list.map((x) => `${x.hash}:${x.rawA}/${x.rawN}`).sort().join('|');
    const last = s.history[s.history.length - 1];
    const lastSig = last ? Object.entries(last.s).map(([h, v]) => `${h}:${v[0]}/${v[1]}`).sort().join('|') : null;
    let history = s.history;
    if (sig(subjects) !== lastSig) {
      const bySub = {}; subjects.forEach((x) => { bySub[x.hash] = [x.rawA, x.rawN]; });
      history = [...history, { t: now, a: subjects.reduce((t, x) => t + x.rawA, 0), n: subjects.reduce((t, x) => t + x.rawN, 0), s: bySub }].slice(-HISTORY_LIMIT);
    }

    let alerts = s.alerts;
    if (s.settings.alerts && s.cache && s.cache.hash === unit.hash) {
      const fresh = deriveAlerts(effective(s.cache, s.adjust, s.settings.excluded), effective(newCache, adjust, s.settings.excluded), s.settings.target, s.alerts, now);
      alerts = [...fresh, ...s.alerts].slice(0, ALERT_LIMIT);
    }

    const patch = { cache: newCache, history, alerts, adjust, lastGoodHash: unit.hash, meta: { ok: true, at: now, code: '', partial: failed } };
    if (!s.courseHash) patch.courseHash = unit.hash;
    await save(patch);
    if (!s.userName) Newton.fetchUserName(token).then((n) => n && save({ userName: n })).catch(() => {}); // best effort
    await updateBadge();
    return { ok: true, partial: failed };
  } catch (err) {
    return fail(err && err.code ? err.code : 'network', err && err.message);
  }
}
