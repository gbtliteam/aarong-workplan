# Aarong Center Workplan

Simple public workplan viewer + one-admin editor.

- **View:** `/`
- **Admin:** `/admin` (one password, no signup)

Excel-style columns: SL, Work Location, Description, Manpower, Engineer, Start, End, Days, % Done.

Click a task progress bar to see completed / remaining work details.

## Local run

```bash
cd web
npm install
npm run dev
```

- View: http://localhost:3000
- Admin: http://localhost:3000/admin

Copy `.env.example` to `.env.local` and fill values.

## Vercel deploy

Repo: https://github.com/gbtliteam/aarong-workplan

1. Import project in Vercel
2. Root Directory = `web`
3. Environment variables:

```
ADMIN_PASSWORD=your-password
ADMIN_SECRET=any-long-random-string
UPSTASH_REDIS_REST_URL=https://welcomed-jawfish-119224.upstash.io
UPSTASH_REDIS_REST_TOKEN=your-upstash-token
```

4. Deploy

Admin saves persist in Upstash Redis.

## Notes

- No multi-user system
- No roles / permissions
- One admin password only
