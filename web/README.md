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

1. Deploy the `web` folder to Vercel.
2. Set env vars:
   - `ADMIN_PASSWORD`
   - `ADMIN_SECRET`
   - `UPSTASH_REDIS_REST_URL`
   - `UPSTASH_REDIS_REST_TOKEN`
3. Create a free Redis database on [Upstash](https://upstash.com) (needed so admin edits persist on Vercel).

Without Upstash, the public view still works from the seeded Excel data, but admin saves will not persist on Vercel.

## Notes

- No multi-user system
- No roles / permissions
- One admin password only
