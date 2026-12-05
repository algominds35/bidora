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

1. Create a project at [neon.tech](https://neon.tech).
2. Copy the **pooled** connection string (`postgresql://…`).
3. Set `DATABASE_URL` + `DATABASE_DRIVER=postgres` in Vercel.
4. Open **Settings → Integrations** in Bidora — Neon row should show **Reachable** and schema `neon_core_v1`.
5. Request-path queries still use SQLite until the async query cutover; Neon is probed/bootstrapped now so production durability is ready.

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
