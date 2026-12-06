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
   - `GITHUB_TOKEN` (GitHub token with repo Contents read/write)
   - optional: `GITHUB_REPO`, `GITHUB_DATA_PATH`, `GITHUB_BRANCH`
3. Admin saves write into `web/data/workplan.json` on GitHub, so updates persist without Redis.

## Notes

- No multi-user system
- No roles / permissions
- One admin password only
