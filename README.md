# Bingo Caller

PWA bingo number caller with live multi-phone sync via Supabase.

- **Master** (this app): draws numbers, shows draw count, QR code for joining mobiles.
- **Viewers** (`?join=<word>`): read-only displays of the current number, one draw behind the master.

## Run locally

```sh
pnpm install
cp .env.example .env   # fill in your Supabase keys
pnpm dev
```

## Supabase setup (once)

1. Create a Supabase project.
2. SQL Editor → run `supabase/schema.sql` (creates `games` table, RLS, realtime).
3. Settings → API → copy the **publishable** (or legacy anon) key into `.env`.
   Never put a `sb_secret_` key in `.env` — browsers reject it.

## GitHub Pages

The site deploys from `main` via `.github/workflows/deploy.yml` to
https://bingorezende.github.io/ (repo is a `*.github.io` site, so it serves at root — no `base` path needed).

One-time repo setup:

1. Settings → Pages → Source: **GitHub Actions**.
2. Settings → Secrets and variables → Actions, add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`

Without the secrets the site still builds, but sync stays disabled client-side.

## Tests

```sh
pnpm test
```