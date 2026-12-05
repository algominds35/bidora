# Bidora — Deployment

How to run Bidora beyond this cloud VM. Written 2026-12-05 (Europe/Paris).

## 1. Prerequisites

- Node 20+ and `pnpm`
- **Neon Postgres** recommended for durable production (SQLite remains local / Vercel `/tmp` fallback)
- Optional credentials listed in §3

## 2. Vercel secrets (do this in the dashboard — never paste values into chat)

**Vercel → Project → Settings → Environment Variables** (Production + Preview):

| Variable | Required for | Notes |
|----------|--------------|-------|
| `AUTH_SECRET` | All prod | ≥32 chars, **not** the example default |
| `NEXT_PUBLIC_APP_URL` | Prod | e.g. `https://bidora-henna.vercel.app` |
| `SAM_GOV_API_KEY` | Live Discover | Without it, only labeled demo/manual notices |
| `OPENAI_API_KEY` | Live extract / assistant | Without it, heuristic + retrieval-only |
| `DATABASE_URL` | Durable DB | Neon **pooled** `postgresql://…` URI |
| `DATABASE_DRIVER` | Durable DB | Set to `postgres` when Neon URL is set |
| `NEXT_PUBLIC_SUPABASE_URL` | Prod auth | With anon key enables Supabase Auth |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Prod auth | Browser-safe anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server auth admin | Server only |
| `COOKIE_SECURE` | HTTPS | `true` behind Vercel HTTPS |
| Stripe / email keys | Billing / invites | See `.env.example` |

After saving env vars: **Redeploy**.

### Neon setup (preferred durable path)

Step-by-step (no secrets in chat): **[docs/VERCEL_DB.md](./docs/VERCEL_DB.md)**.

1. Create a project at [neon.tech](https://neon.tech).
2. Copy the **pooled** connection string (`postgresql://…`) in the Neon console only.
3. In Vercel → Settings → Environment Variables, set `DATABASE_URL` and `DATABASE_DRIVER=postgres` (never paste those values into chat).
4. **Redeploy** Production.
5. Open **Settings → Integrations** in Bidora — Neon should show **Reachable**; Database query path should say **Neon**.
6. Discover + SAM sync then **read/write Neon** so notices survive across instances. Other modules still use SQLite until full cutover.

### SAM.gov ingest (bulk extract + API)

Discover **Sync** prefers the public **Contract Opportunities** daily CSV from
[SAM Data Services](https://sam.gov/data-services) (no API key, no Opportunities
API daily quota). The keyed [Opportunities API](https://open.gsa.gov/api/get-opportunities-public-api/)
is a fallback only — that API has role-based per-day request limits (exact
numbers are account-specific; HTTP **429** means quota exhausted).

If Sync still shows `HTTP 429`, it hit the API fallback. Wait, or retry after
deploy of bulk-first Sync; use **Load sample notices** meanwhile.

### Verify live APIs (CI / agent)

```bash
# With secrets in the environment (Vercel or local .env.local — never commit):
pnpm evidence:live
# Writes media/live-intel-evidence/latest.json (no secret values)
```

## 3. Local development

```bash
cp .env.example .env.local
# Leave DATABASE_DRIVER=sqlite for local
pnpm install
pnpm db:setup
pnpm dev
```

Demo: `/login` → **Enter demo workspace** (`demo@bidora.local` / `demo-password-123`).

## 4. Scoring definitions (product)

| Metric | Meaning | Where |
|--------|---------|--------|
| **Fit** | Stored library/project match on the opportunity record | Overview, Pipeline, Discover |
| **Match** | Discover profile/filter keyword score | Discover only when filters/saved search active |

Strong fit KPIs use **Fit ≥ 70** everywhere. Discover “Strong match” appears only with active filters.

## 5. Build & test

```bash
pnpm typecheck && pnpm lint && pnpm build
pnpm test:unit
pnpm evidence:live
```

## 6. What not to claim

Do **not** claim live SAM coverage, AI extraction, or durable multi-instance data without the corresponding Vercel secrets and green evidence JSON.
