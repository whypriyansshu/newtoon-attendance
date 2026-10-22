// Turns meaningful transitions into alerts. Transitions only (never "still below"), to avoid spam.
import { measure, STATUS } from './calc.js';
import { plural, fmtPct } from './format.js';

export const CHANGE_ALERT_POINTS = 2;   // overall drop that counts as "significant"
const DEDUPE_MS = 6 * 3600 * 1000;

const guidance = (m, p) => (m.needed > 0 ? `Attend the next ${plural(m.needed, 'class', 'classes')} in a row to get back to ${p}%.` : '');

/** prev/next: {overall:{a,n}, subjects:[{hash,title,a,n}]} using included subjects only for overall. */
export function deriveAlerts(prev, next, target, existing, now = Date.now()) {
  if (!prev) return [];
  const out = [];
  const add = (level, type, hash, title, body) => {
    const dup = existing.some((e) => e.type === type && e.hash === hash && now - e.t < DEDUPE_MS);
    if (!dup) out.push({ id: `${type}:${hash}:${now}`, type, hash, level, title, body, t: now, read: false });
  };
  const po = measure(prev.overall.a, prev.overall.n, target), no = measure(next.overall.a, next.overall.n, target);
  if (po.n && no.n) {
    if (po.status !== STATUS.BELOW && no.status === STATUS.BELOW) add('critical', 'below', 'all', `Attendance fell below ${target}%`, `You're at ${fmtPct(no.pct)}% (${no.a}/${no.n}). ${guidance(no, target)}`);
    else if (po.status === STATUS.BELOW && no.status !== STATUS.BELOW) add('info', 'above', 'all', `Back above your ${target}% target`, `You're at ${fmtPct(no.pct)}%. You can miss ${plural(no.missable, 'more class', 'more classes')}.`);
    else if (po.pct - no.pct >= CHANGE_ALERT_POINTS) add('important', 'drop', 'all', `Attendance dropped ${fmtPct(po.pct - no.pct)} points`, `From ${fmtPct(po.pct)}% to ${fmtPct(no.pct)}%.`);
  }
  const before = new Map(prev.subjects.map((s) => [s.hash, s]));
  for (const s of next.subjects) {
    const p = before.get(s.hash); if (!p) continue;
    const ps = measure(p.a, p.n, target), ns = measure(s.a, s.n, target);
    if (ps.status !== STATUS.BELOW && ns.status === STATUS.BELOW) add('important', 'subject-below', s.hash, `${s.title} fell below ${target}%`, `At ${fmtPct(ns.pct)}% (${ns.a}/${ns.n}). ${guidance(ns, target)}`);
    else if (![STATUS.RISK, STATUS.BELOW].includes(ps.status) && ns.status === STATUS.RISK) add('important', 'subject-risk', s.hash, `${s.title} is at risk`, ns.missable === 0 ? `Missing the next class would put you below ${target}%.` : `You can miss only ${plural(ns.missable, 'more class', 'more classes')} and stay at ${target}%.`);
  }
  return out;
}
