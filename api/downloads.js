'use strict';
// GET /api/downloads → { configured, count }. If something is wrong it says what (no secrets), so you can diagnose from a browser:
//   { configured:false, reason:'missing_env' }  → Redis env vars not set on this deployment
//   { error:'storage_error', detail:'redis http 401' } → credentials rejected / database unreachable
const { configured, redis, send, KEYS } = require('./_lib');

module.exports = async (req, res) => {
  if (req.method !== 'GET') return send(res, 405, { error: 'method_not_allowed' });
  if (!configured()) return send(res, 200, { configured: false, reason: 'missing_env' });
  try {
    const [n] = await redis([['GET', KEYS.downloads]]);
    send(res, 200, { configured: true, count: Number(n) || 0 });
  } catch (e) {
    console.error('downloads read failed:', e.message);
    send(res, 502, { error: 'storage_error', detail: e.message });
  }
};
