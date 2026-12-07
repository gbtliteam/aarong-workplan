# Aarong Center Workplan

Simple public workplan viewer + one-admin editor.

- **View:** `/`
- **Admin:** `/admin` (one password, no user signup)

Excel columns shown: SL, Work Location, Description, Manpower, Engineer, Start, End, Days, % Done.

## Local run

```bash
cd web
npm install
npm run dev
```

Open:

- View: http://localhost:3000
- Admin: http://localhost:3000/admin

Default password (from `.env.local`): `admin123`

## Vercel deploy

1. Deploy the `web` folder to Vercel (Root Directory = `web`).
2. Set env vars:
   - `ADMIN_PASSWORD`
   - `ADMIN_SECRET`
   - `UPSTASH_REDIS_REST_URL`
   - `UPSTASH_REDIS_REST_TOKEN`
3. Admin saves persist in Upstash Redis (no GitHub token needed).
4. Optional fallback: `GITHUB_TOKEN` if you prefer GitHub file storage instead of Redis.

## Notes

- No multi-user system
- No roles / permissions
- One admin password only
