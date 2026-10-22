'use strict';
// GET /api/download — counts one download *request* (not an install), then redirects to the ZIP.
// The redirect always happens, even if counting fails or storage isn't configured.
const { configured, redis, clientHash, KEYS } = require('./_lib');

const TARGET = '/downloads/newton-attendance.zip';
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|monitor/i;

module.exports = async (req, res) => {
  try {
    const h = req.headers || {};
    const prefetch = /prefetch|prerender/i.test(String(h['sec-purpose'] || h.purpose || ''));
    if (req.method === 'GET' && configured() && !prefetch && !BOT.test(String(h['user-agent'] || ''))) {
      // Every request counts; only a rapid repeat from the same client (double-click, browser retry) within 30s is ignored.
      const [first] = await redis([['SET', KEYS.dlSeen + clientHash(req), '1', 'NX', 'EX', '30']]);
      if (first === 'OK') await redis([['INCR', KEYS.downloads]]);
    }
  } catch (e) {
    console.error('download count failed:', e.message);
  }
  res.statusCode = 302;
  res.setHeader('Location', TARGET);
  res.setHeader('Cache-Control', 'no-store');
  res.end();
};
