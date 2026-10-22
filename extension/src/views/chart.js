import { svg } from '../dom.js';

/** Compact line chart. points: [{t,v}] with >=2 entries. Draws a dashed target line. */
export function sparkline(points, target, { width = 348, height = 76, label = 'Attendance trend' } = {}) {
  const pad = { l: 4, r: 8, t: 8, b: 8 };
  const vals = points.map((p) => p.v).concat(target);
  const lo = Math.min(...vals) - 2, hi = Math.max(...vals) + 2;
  const t0 = points[0].t, t1 = points[points.length - 1].t || t0 + 1;
  const x = (t) => pad.l + ((t - t0) / Math.max(1, t1 - t0)) * (width - pad.l - pad.r);
  const y = (v) => pad.t + (1 - (v - lo) / (hi - lo)) * (height - pad.t - pad.b);
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
  const last = points[points.length - 1];
  return svg('svg', { class: 'spark', viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': `${label}: ${points.length} readings, latest ${last.v.toFixed(1)}%, target ${target}%` },
    svg('line', { class: 'target', x1: pad.l, x2: width - pad.r, y1: y(target), y2: y(target) }),
    svg('path', { class: 'line', d }),
    ...points.map((p) => svg('circle', { class: 'pt', cx: x(p.t), cy: y(p.v), r: 2 })),
    svg('circle', { class: 'dot', cx: x(last.t), cy: y(last.v), r: 3.5 }));
}
