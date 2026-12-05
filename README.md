# Bidora

**Win more. Bid smarter.**

US A/E public-procurement win platform for mid-size architecture & engineering firms. Brand colors: Forest `#102F29` · Mint `#9CE6B8` · Cloud `#F5F7F6` · Charcoal `#182220`.

Phases **1–2** are implemented locally: foundation/tenancy plus Discover Opportunities, SAM.gov adapter (live only with API key), search profiles, opportunity detail workspace, and document ingest jobs.

## Stack

- Next.js App Router + TypeScript (strict)
- Tailwind CSS v4 + Bidora design tokens + shadcn-style UI
- Drizzle ORM schema (SQLite **local fallback** — see below)
- Zod · TanStack Table · jose session cookies
- Modular procurement source adapters (`src/lib/integrations/procurement`)

## Database note (important)

This cloud VM has **no Docker and no PostgreSQL**. The app runs on **SQLite** via `better-sqlite3`, with a schema that mirrors Project `DATABASE_SCHEMA.md` (orgs, opportunities, search profiles, documents, chunks, requirements, events, jobs, …).

To move to Postgres later:

1. Provision Postgres (Neon / Supabase / RDS / Docker).
2. Set `DATABASE_DRIVER=postgres` and `DATABASE_URL=postgresql://…`.
3. Switch Drizzle dialect + regenerate migrations (Postgres + pgvector for Phase 3+).

## Quick start

```bash
cd bidora
cp .env.example .env.local
# AUTH_SECRET must be ≥32 chars (a local default exists for bootstrapping)

pnpm install
pnpm db:setup          # migrate + seed demo workspace
pnpm dev               # http://localhost:3000
```

### Demo login

- Email: `demo@bidora.local`
- Password: `demo-password-123`
- Or use **Open demo workspace** on the marketing / login pages.
- Demo opportunities are **`is_synthetic` / labeled** — never presented as live SAM.gov.

## What works (Phase 1–2)

- Local Dev Auth + multi-tenant orgs + onboarding + app shell
- **Pipeline** (`/opportunities`) with stage counts, save/dismiss
- **Discover** (`/opportunities/discover`) filters + search profiles + source connection states
- **SAM.gov adapter**: auth header, pagination, retries/backoff, duplicate upsert, amendment/deadline events — **refuses live fetch without `SAM_GOV_API_KEY`**
- Manual / invited opportunity create
- Opportunity detail tabs: Overview, Documents, Requirements, Updates, Jobs
- Document upload (PDF/DOCX/TXT) → local `data/uploads` → async parse/extract jobs (heuristic requirements when no AI key)

## Blocked on credentials

| Integration | Env vars | Without keys |
|-------------|----------|--------------|
| Supabase Auth | `NEXT_PUBLIC_SUPABASE_*`, `SUPABASE_SERVICE_ROLE_KEY` | Local Dev Auth |
| Stripe | `STRIPE_*`, publishable key | Billing “not connected” |
| SAM.gov | `SAM_GOV_API_KEY` | No live notices; synthetic/manual only |
| AI extraction | `OPENAI_API_KEY` or `ANTHROPIC_API_KEY` | Heuristic extraction only |

## Git

Git is **local-only** until you create a GitHub remote and push.
