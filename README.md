# Bidora

**Win more. Bid smarter.**

US A/E public-procurement win platform for mid-size architecture & engineering firms. Brand colors: Forest `#102F29` · Mint `#9CE6B8` · Cloud `#F5F7F6` · Charcoal `#182220`.

This repository currently holds **Phase 1** — foundation, design system, Local Dev Auth / multi-tenant orgs, onboarding, and an overview dashboard with DB-backed empty/loading states plus an isolated demo workspace.

## Stack

- Next.js App Router + TypeScript (strict)
- Tailwind CSS v4 + Bidora design tokens + shadcn-style UI
- Drizzle ORM schema (SQLite **local fallback** — see below)
- Zod · TanStack Table · jose session cookies

## Database note (important)

This cloud VM has **no Docker and no PostgreSQL**. Phase 1 therefore runs on **SQLite** via `better-sqlite3`, with a schema that mirrors [`DATABASE_SCHEMA.md`](../cursor/stores/…) / Project docs (orgs, members, opportunities, projects, employees, applications, audit logs, subscriptions).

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

### Scripts

| Script | Purpose |
|--------|---------|
| `pnpm dev` | Next.js dev server |
| `pnpm build` / `pnpm start` | Production build |
| `pnpm lint` | ESLint |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm db:migrate` | Apply SQLite schema |
| `pnpm db:seed` | Seed Northridge demo org |
| `pnpm db:setup` | migrate + seed |

### Demo login

- Email: `demo@bidora.local`
- Password: `demo-password-123`
- Or use **Open demo workspace** on the marketing / login pages.

## Auth modes

| Mode | When | Behavior |
|------|------|----------|
| **Local Dev Auth** | `NEXT_PUBLIC_SUPABASE_URL` / `ANON_KEY` unset | Real email/password accounts in SQLite; UI labeled “Local Dev Auth” |
| **Supabase Auth** | Both keys set | Intended production path (wire client when keys available) |

Sessions are signed JWTs in an HttpOnly cookie (`bidora_session`) with org + RBAC claims.

## What works in Phase 1

- Marketing landing with Bidora brand + tagline
- Collapsible app shell nav: Overview, Opportunities, Projects, People, Packages, Settings
- Sign up / sign in / sign out (local)
- Org onboarding (firm name, UEI, HQ, disciplines)
- Overview dashboard with real DB queries + empty/loading states
- Isolated demo workspace (synthetic Northridge Collaborative data)
- Settings: firm profile, team roles, billing/integrations **connection states**
- Opportunities table (TanStack) for demo data

## Blocked on credentials

| Integration | Env vars | Status without keys |
|-------------|----------|---------------------|
| Supabase Auth | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Local Dev Auth used instead |
| Stripe | `STRIPE_*`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Billing shows “not connected”; no fake Checkout |
| SAM.gov | `SAM_GOV_API_KEY` | Ingest blocked (Phase 2); demo/manual rows only |

## Repo layout

```
src/
  app/(marketing)   # Landing
  app/(auth)        # Login / signup
  app/(app)         # Authenticated shell
  components/       # UI + shell + brand
  lib/auth/         # Session, RBAC, actions
  lib/db/           # Schema, migrate, seed
  lib/queries/      # Dashboard queries
drizzle.config.ts
.env.example
```

## Git

Git is **local-only** until you create a GitHub remote and push. Suggested first remote:

```bash
git remote add origin git@github.com:<you>/bidora.git
git push -u origin main
```

## Product docs (Project store)

Canonical specs live in the Bidora Project store under `docs/` (`PRODUCT_SPEC`, `ARCHITECTURE`, `DATABASE_SCHEMA`, `IMPLEMENTATION_PLAN`, `SECURITY`, `COMPETITOR_PARITY`).
