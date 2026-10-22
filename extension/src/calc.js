// Pure attendance maths. All target comparisons use integer arithmetic (target is a whole percent),
// so there is no floating-point drift at exact boundaries such as 75.0%.
export const STATUS = { NONE: 'none', SAFE: 'safe', NEAR: 'near', RISK: 'risk', BELOW: 'below' };
// Status is derived from how many classes you can still miss (see "How status works" in Settings):
export const SAFE_MIN_MISSABLE = 5; // 5+ misses of headroom  -> safe
export const NEAR_MIN_MISSABLE = 2; // 2-4                    -> near target
                                    // 0-1                    -> at risk; below target -> below

export const percent = (a, n) => (n > 0 ? (100 * a) / n : null);

/** Consecutive absences you can still take and remain >= target. 0 if already below. */
export function missable(a, n, target) {
  if (100 * a < target * n) return 0;
  return Math.floor((100 * a - target * n) / target);
}
/** Consecutive classes you must attend to reach target. 0 if already there. Infinity if target >= 100. */
export function needed(a, n, target) {
  if (100 * a >= target * n) return 0;
  if (target >= 100) return Infinity;
  return Math.ceil((target * n - 100 * a) / (100 - target));
}
export function statusOf(a, n, target) {
  if (!n) return STATUS.NONE;
  if (100 * a < target * n) return STATUS.BELOW;
  const m = missable(a, n, target);
  if (m >= SAFE_MIN_MISSABLE) return STATUS.SAFE;
  if (m >= NEAR_MIN_MISSABLE) return STATUS.NEAR;
  return STATUS.RISK;
}
export const STATUS_LABEL = { none: 'No data', safe: 'Safe', near: 'Near target', risk: 'At risk', below: 'Below target' };

export function measure(a, n, target) {
  return { a, n, absent: n - a, pct: percent(a, n), status: statusOf(a, n, target), missable: missable(a, n, target), needed: needed(a, n, target) };
}
export const project = (a, n, attend, miss) => ({ a: a + attend, n: n + attend + miss });

/** Manual adjustment is only valid while the portal total is unchanged since it was made. */
export function validAdjustment(adj, rawN) {
  return adj && adj.base === rawN && (adj.att > 0 || adj.miss > 0) ? adj : null;
}
