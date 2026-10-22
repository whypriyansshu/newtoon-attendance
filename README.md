# Newton Attendance — landing page

Static site (HTML/CSS/vanilla JS) + two tiny Vercel serverless functions in `api/` (no npm dependencies).

```
public/                 deployed site: index.html, styles.css, app.js, config.js, downloads/newton-attendance.zip
api/download.js         records one download *request*, then 302-redirects to the ZIP (always redirects, even if counting fails)
api/downloads.js        GET → { configured, count }  (also says what's wrong if setup is incomplete)
extension/              unpacked extension source the ZIP is built from
scripts/                package-extension.sh · dev.mjs (local server) · mock-upstash.mjs (TEST-ONLY fake Redis)
vercel.json  package.json  .env.example
```

## Downloads counter — setup required (≈ 3 minutes)
The "Downloads" figure under the hero buttons is the real total stored in **Upstash Redis**. Until Redis is connected the indicator is **hidden** (no placeholder number) and downloads still work.

1. Deploy to Vercel (below).
2. Vercel dashboard → your project → **Storage** → **Upstash Redis** → create (free plan is fine) → **Connect to project** (Production).
   This adds `KV_REST_API_URL` + `KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`); custom prefixes like `STORAGE_KV_REST_API_URL` are detected too.
   *(It needs the REST variables — a plain `REDIS_URL` alone won't work.)*
3. Optional: add `IP_HASH_SALT` = any long random string.
4. **Redeploy** (env vars only apply to new deployments).
5. Check: open `https://YOUR-SITE/api/downloads`
   - `{"configured":true,"count":0}` → working (a brand-new database starts at 0).
   - `{"configured":false,"reason":"missing_env"}` → variables not on this deployment (steps 2 & 4).
   - `{"error":"storage_error","detail":"redis http 401"}` → credentials rejected; reconnect the database.

**How it counts:** every request to `/api/download` adds one, except HEAD/prefetch requests, bots, and an immediate repeat from the same visitor within 30 seconds (double-clicks / retries).
It counts download *requests*, not confirmed installs. Visitor IPs are salted-hashed, kept for 30 s, never stored raw. To start from a number other than 0, set the key `na:downloads` yourself in the Upstash console.

## Run locally
```bash
node scripts/dev.mjs                      # http://localhost:3000 — counter hidden until Redis env vars are set
MOCK_FILE=/tmp/mock.json node scripts/mock-upstash.mjs &      # optional: local stand-in for Upstash
UPSTASH_REDIS_REST_URL=http://localhost:4010 UPSTASH_REDIS_REST_TOKEN=test-token node scripts/dev.mjs
```
(`vercel dev` also works. `python -m http.server` can't run `/api`.)

## Deploy
Push to Git and import in Vercel (Framework **Other**, no build command, output directory `public` — set in `vercel.json`), or `npm i -g vercel && vercel --prod`.

## Config (`public/config.js`)
`downloadUrl` (the counted endpoint), `downloadFilename`, `communityUrl` (WhatsApp invite), `chromeWebStoreUrl`, `supportUrl` / `feedbackUrl`, `siteUrl`.

## Updating the extension
Edit `extension/`, run `./scripts/package-extension.sh` (rebuilds `public/downloads/newton-attendance.zip`, `manifest.json` at the root), redeploy.
