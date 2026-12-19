# Superkevin Profile Site

Personal profile site for **Lyavala Kevin ("Superkevin")**.

**One Cloudflare Worker** serves everything:
- static frontend from `frontend/` (Workers Static Assets)
- API at `/api/*` (Supabase Auth/Postgres/Storage)
- dynamic `/sitemap.xml` and OG/meta injection for `/` and `/article?slug=...`

One URL after deploy: `https://superkevin-profile.<your-subdomain>.workers.dev` (then optional custom domain).

## Project layout

- `frontend/` — static HTML/CSS/vanilla JS (no framework). `marked` + `DOMPurify` are self-hosted in `frontend/js/vendor/`.
- `backend/` — Cloudflare Worker (`src/worker.js`) + `wrangler.toml` + seed script.
- `backend/supabase/profile-only.sql` — standalone `public.profile` row (`id=1`) with JSONB arrays (`skills`, `projects`, `articles`, `certificates`, `statuses`).

## 1) Supabase setup

1. Create a Supabase project.
2. In SQL Editor, run `backend/supabase/profile-only.sql`.
3. Authentication → Providers → Email: **disable public sign-ups** (admin is created by the seed script).
4. Confirm the `media` bucket exists and is public (the SQL creates it).

## 2) Configure Worker

From `backend/`:

```bash
cd backend
cp .dev.vars.example .dev.vars
```

Fill `backend/.dev.vars` (local dev + seed):

```env
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
ADMIN_EMAIL=lyavalakevin@gmail.com
ADMIN_PASSWORD=your-strong-password   # used by seed only
SITE_URL=http://127.0.0.1:8788
```

Login to Cloudflare:

```bash
npx wrangler login
```

Set production secrets (run from `backend/`):

```bash
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
# paste the service role key
```

`SUPABASE_URL`, `ADMIN_EMAIL`, and `SITE_URL` are non-secret vars in `backend/wrangler.toml` (update them before deploy).

## 3) Seed admin + profile

From `backend/` (reads `backend/.dev.vars`):

```bash
npm install
npm run seed
```

Seed is idempotent: it creates the admin user only if missing and **never resets an existing password**. It seeds/merges `public.profile` row 1.

## 4) Run locally (one URL)

From `backend/`:

```bash
npm run dev
```

Open `http://127.0.0.1:8788` (site and `/api/*` on the same origin).
- Admin: `http://127.0.0.1:8788/admin/login`
- Health: `http://127.0.0.1:8788/api/health`

## 5) Deploy (one final link)

From `backend/`:

```bash
npm run deploy
```

Copy the deployed URL (`https://superkevin-profile.<your-subdomain>.workers.dev`), set it as `SITE_URL` in `backend/wrangler.toml` (and update `frontend/robots.txt` sitemap URL), then deploy again:

```bash
npm run deploy
```

That same URL serves the website pages and the API.

## Custom domain (optional)

1. Cloudflare dashboard → Workers & Pages → `superkevin-profile` → Settings → Domains & Routes → Add custom domain.
2. Update `SITE_URL` in `backend/wrangler.toml` to your final domain.
3. Update the `Sitemap:` line in `frontend/robots.txt`.
4. Redeploy: `npm run deploy`.

## Security notes

- Service role key is a Worker secret only; it never appears in `frontend/`.
- Admin session is an httpOnly, Secure, SameSite=Lax cookie (`sb_token`).
- All state-changing requests require `X-Requested-With: fetch`; unauthenticated admin writes return 401/403.
- Supabase RLS allows public reads only; writes go through the Worker with service role.
- `/admin/*` and `/api/*` are `no-store` and admin pages are `noindex`.
- Rate limiting: the Worker supports a Cloudflare Rate Limiting binding named `RATE_LIMITER` (see `wrangler.toml` comment) and/or add a WAF rate-limit rule for `POST /api/auth/login` and `POST /api/messages`. Do not use in-memory counters in production.
- The homepage offers the uploaded CV separately from a generated CV. The generated version reads the public profile, skills, projects and certificates at download time; visitors can save it as PDF from the browser print dialog.

## Content Kevin still needs to upload

- DP and banner images
- CV PDF (enables Download CV)
- Real certificates (image/PDF) and credential URLs
- Articles (Markdown) and covers
- Real repo/live/project image URLs
- Optional LinkedIn/WhatsApp

## Useful checks

```bash
# after npm run dev
curl -s http://127.0.0.1:8788/api/health
curl -s http://127.0.0.1:8788/api/profile
curl -s -o /dev/null -w "%{http_code}" -X POST http://127.0.0.1:8788/api/profile -d '{"name":"x"}'
curl -s "http://127.0.0.1:8788/article?slug=some-slug" | grep -i "og:"
```
