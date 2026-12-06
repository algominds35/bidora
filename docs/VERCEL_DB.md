# Vercel + Neon database (durable Discover)

Bidora on Vercel currently defaults to **SQLite under `/tmp`**. That file is
**per server instance** and is wiped often — Sync can succeed on one instance
and look empty (or crash) on the next. **Neon Postgres** is the durable fix
for Discover + SAM.gov sync.

Do **not** paste connection strings or API keys into chat. Set them only in
the Vercel dashboard (or your password manager → Vercel).

## 1. Create a Neon project

1. Open [https://console.neon.tech](https://console.neon.tech) and sign in.
2. **Create project** (any name, e.g. `bidora-prod`).
3. In the project, open **Connection details**.
4. Choose the **pooled** connection string (host often contains `-pooler`).
5. Copy the URI that starts with `postgresql://` — keep it private.

## 2. Add env vars in Vercel

1. Open your Bidora project on Vercel → **Settings** → **Environment Variables**.
2. Add (Production + Preview):

| Name | Value | Notes |
|------|--------|--------|
| `DATABASE_URL` | your Neon pooled `postgresql://…` URI | Never commit this |
| `DATABASE_DRIVER` | `postgres` | Turns on durable Discover/SAM path |
| `AUTH_SECRET` | random ≥32 characters | Required for prod sessions |
| `SAM_GOV_API_KEY` | your SAM key | Live Sync (rate-limited by SAM) |
| `OPENAI_API_KEY` | optional | Live extract / assistant |

3. **Save**, then **Redeploy** the latest production deployment
   (Deployments → … → Redeploy). Env changes do not apply until redeploy.

## 3. Confirm it worked

1. Sign in → **Settings → Integrations**.
2. **Neon Postgres** should show **Reachable** and schema
   `neon_opportunities_v2` (or `neon_core_v1` + opportunities).
3. **Database (query path)** label should read **Neon**.
4. Open **Discover** → wait if you recently hit SAM **429** → **Sync SAM.gov** once.
5. Reload Discover on a hard refresh — rows should still be there (unlike `/tmp`).

## 4. Nationwide SAM Sync (bulk CSV)

Discover **Sync** and the daily cron (`/api/cron/sam-sync` in `vercel.json`,
06:00 UTC) pull the public Contract Opportunities CSV extract — **not** the
Opportunities API — and upsert up to **3,000** active A/E-relevant notices into
Neon. Customer keyword/state/NAICS search runs against Postgres only (50 per page).

Optional: set `CRON_SECRET` and send `Authorization: Bearer …` on cron routes.
Daily crons (Hobby-compatible): `sam-sync` at 06:00 UTC also drains analyze;
`analyze-opportunities` at 06:30 UTC. Heuristic first; OpenAI capped per org/day.

## 5. SAM.gov HTTP 429 (API fallback only)

`SAM.gov request failed… (HTTP 429)` means the **SAM.gov API rate-limited**
your key. Primary Sync no longer depends on that API.

- Prefer **Sync SAM.gov** (daily extract) — no API quota.
- If you still use the API path elsewhere, wait **1–2 minutes** and try once.
- Broader or fewer Syncs reduce 429s.

## 6. Local development

Leave `DATABASE_DRIVER=sqlite` (or unset) in `.env.local`. Neon is for
Vercel durability; local SQLite is fine for day-to-day coding.
