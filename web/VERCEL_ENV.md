# Vercel Environment Variables

**Root Directory:** `web`

Add in **Settings → Environment Variables** (or during Create Project):

| Key | Example |
|-----|---------|
| `ADMIN_PASSWORD` | your admin login password |
| `ADMIN_SECRET` | any long random string |
| `UPSTASH_REDIS_REST_URL` | `https://welcomed-jawfish-119224.upstash.io` |
| `UPSTASH_REDIS_REST_TOKEN` | your Upstash REST token |

Enable for Production + Preview + Development, then Deploy / Redeploy.

`GITHUB_TOKEN` is optional when Upstash is configured.
