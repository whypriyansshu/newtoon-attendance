// Zero-dependency local server: serves ./public and mounts ./api like Vercel does.
// Usage: node scripts/dev.mjs   (PORT=3000 by default). Set UPSTASH_* env vars to enable the download counter.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = path.join(root, 'public'); const require = createRequire(import.meta.url);
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.zip': 'application/zip', '.svg': 'image/svg+xml', '.json': 'application/json' };
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost'); let p = decodeURIComponent(u.pathname);
  if (p.startsWith('/api/')) {
    const name = p.slice(5).replace(/[^a-z0-9_-]/gi, ''); const file = path.join(root, 'api', name + '.js');
    if (!name || name.startsWith('_') || !fs.existsSync(file)) { res.statusCode = 404; return res.end('Not found'); }
    try { await require(file)(req, res); } catch (e) { console.error(e); res.statusCode = 500; res.end('error'); }
    return;
  }
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(pub, path.normalize(p));
  if (!f.startsWith(pub) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end('Not found'); }
  const ext = path.extname(f); res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
  if (ext === '.zip') res.setHeader('Content-Disposition', 'attachment; filename="newton-attendance.zip"'); // mirrors vercel.json
  res.setHeader('Content-Length', fs.statSync(f).size);
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(f).pipe(res);
}).listen(process.env.PORT || 3000, () => console.log('http://localhost:' + (process.env.PORT || 3000)));
