'use strict';
// Shared helpers for the serverless functions. Files starting with "_" are not routes on Vercel.
// Storage: an Upstash Redis REST endpoint (Vercel Marketplace → Upstash Redis).
const crypto = require('crypto');

// Accepts the standard names, and also names with a custom prefix (e.g. STORAGE_KV_REST_API_URL).
const envLike = (re) => { const k = Object.keys(process.env).find((n) => re.test(n) && process.env[n]); return k ? process.env[k] : ''; };
const url = () => process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || envLike(/(UPSTASH_REDIS_REST_URL|KV_REST_API_URL)$/);
const token = () => process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || envLike(/(UPSTASH_REDIS_REST_TOKEN|KV_REST_API_TOKEN)$/);
const configured = () => Boolean(url() && token());

const KEYS = { downloads: 'na:downloads', dlSeen: 'na:dl:seen:' };

// Runs commands in one round trip. Throws on any Redis error; times out so a download never hangs.
async function redis(commands) {
  const r = await fetch(url().replace(/\/$/, '') + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
    signal: AbortSignal.timeout(3000)
  });
  if (!r.ok) throw new Error('redis http ' + r.status);
  const out = await r.json();
  return out.map((x) => { if (x && x.error) throw new Error(x.error); return x.result; });
}

// Salted hash of the caller's IP, used only to ignore rapid repeat requests. Raw IPs are never stored.
function clientHash(req) {
  const h = req.headers || {};
  const ip = String(h['x-forwarded-for'] || h['x-real-ip'] || (req.socket && req.socket.remoteAddress) || 'unknown').split(',')[0].trim();
  return crypto.createHash('sha256').update((process.env.IP_HASH_SALT || 'newton-attendance') + '|' + ip).digest('hex').slice(0, 24);
}

function send(res, status, obj) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}

module.exports = { configured, redis, clientHash, send, KEYS };
