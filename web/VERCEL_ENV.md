# Vercel Environment Variables

Root Directory: `web`

Add these in **Settings → Environment Variables** (Hobby plan works):

```
ADMIN_PASSWORD=your-admin-password
ADMIN_SECRET=any-long-random-string
UPSTASH_REDIS_REST_URL=https://welcomed-jawfish-119224.upstash.io
UPSTASH_REDIS_REST_TOKEN=paste-your-upstash-token
```

Then Redeploy.

Do not commit real tokens into git.
