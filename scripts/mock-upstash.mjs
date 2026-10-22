// LOCAL TESTING ONLY — a tiny stand-in for Upstash Redis' REST API (the few commands the site uses).
// Run:  MOCK_FILE=/tmp/mock.json node scripts/mock-upstash.mjs   then point UPSTASH_REDIS_REST_URL at http://localhost:4010
// Never deployed; not a substitute for a real database.
import http from 'node:http'; import fs from 'node:fs';
const FILE = process.env.MOCK_FILE, PORT = +process.env.MOCK_PORT || 4010, TOKEN = process.env.MOCK_TOKEN || 'test-token';
let db = FILE && fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
const save = () => FILE && fs.writeFileSync(FILE, JSON.stringify(db));
const get = (k) => { const e = db[k]; if (e && e.exp && e.exp < Date.now()) { delete db[k]; return undefined; } return e; };
function run(cmd) {
  const [c, ...a] = cmd.map(String);
  switch (c.toUpperCase()) {
    case 'GET': { const e = get(a[0]); return e ? e.val : null; }
    case 'SET': { const [k, v, ...o] = a, up = o.map((s) => s.toUpperCase()); if (up.includes('NX') && get(k)) return null;
      const i = up.indexOf('EX'); db[k] = { val: v, exp: i >= 0 ? Date.now() + +o[i + 1] * 1000 : 0 }; return 'OK'; }
    case 'INCR': { const e = get(a[0]); const v = (e ? +e.val : 0) + 1; db[a[0]] = { val: String(v), exp: e ? e.exp : 0 }; return v; }
    default: throw new Error('ERR unknown command ' + c);
  }
}
http.createServer((req, res) => {
  if (req.headers.authorization !== 'Bearer ' + TOKEN) { res.statusCode = 401; return res.end('{"error":"Unauthorized"}'); }
  let b = ''; req.on('data', (c) => b += c); req.on('end', () => {
    const wrap = (cmd) => { try { return { result: run(cmd) }; } catch (e) { return { error: e.message }; } };
    const body = JSON.parse(b || '[]'); const out = req.url.startsWith('/pipeline') ? body.map(wrap) : wrap(body);
    save(); res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(out));
  });
}).listen(PORT, () => console.log('mock upstash on :' + PORT));
