# Bidora — Deployment

How to run Bidora beyond this cloud VM. Written 2026-12-05 (Europe/Paris).

## 1. Prerequisites

- Node 20+ and `pnpm`
- Optional: Postgres 15+ (recommended for production; SQLite is the local fallback)
- Optional credentials listed in §5

## 2. First-time GitHub push

This workspace often has **no remote**. To publish:

```bash
cd /agent/bidora
git remote add origin git@github.com:<ORG_OR_USER>/bidora.git
# or HTTPS: https://github.com/<ORG_OR_USER>/bidora.git
git push -u origin cursor/phase6-hardening-6bde
# then open a PR into main, or:
git checkout -b main   # if creating main from current tip
git push -u origin main
```

Create the empty GitHub repo first (no README) so the push succeeds. Protect `main` and require PR reviews for team use.

## 3. Environment variables

Copy `.env.example` → `.env.local` (or platform secrets).

| Variable | Required locally | Production | Notes |
|----------|------------------|------------|-------|
| `DATABASE_DRIVER` | no (`sqlite`) | `postgres` recommended | |
| `DATABASE_URL` | `file:./data/bidora.sqlite` | Postgres URL | |
| `AUTH_SECRET` | yes (≥32 chars) | yes | Session JWT signing |
| `COOKIE_SECURE` | no | `true` behind HTTPS | |
| `NEXT_PUBLIC_APP_URL` | for Stripe redirects | yes | e.g. `https://app.example.com` |
| `NEXT_PUBLIC_SUPABASE_URL` / `ANON_KEY` | no | recommended | Enables Supabase Auth |
| `SUPABASE_SERVICE_ROLE_KEY` | no | if Supabase | Server only |
| `STRIPE_SECRET_KEY` | no | for billing | |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | no | for billing | |
| `STRIPE_WEBHOOK_SECRET` | no | for billing | Endpoint `/api/stripe/webhook` |
| `STRIPE_PRICE_ID` / `STRIPE_PRICE_STARTER` / `_PRO` / `_ENTERPRISE` | no | for Checkout | |
| `SAM_GOV_API_KEY` | no | for live Discover | Never invents live notices without key |
| `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` | no | for live AI | Retrieval fallback otherwise |
| `RESEND_API_KEY` / `EMAIL_FROM` | no | for invites | Outbox blocked without |
| `SMTP_HOST` / `SMTP_USER` / `SMTP_PASS` | no | alt email | Resend preferred |

## 4. Vercel today (easiest) vs durable Postgres

### 4a. Easiest now (no Supabase Auth required)

On Vercel, Bidora auto-uses **`/tmp/bidora.sqlite`** and bootstraps a minimal demo user on cold start (`demo@bidora.local` / `demo-password-123`).

- You do **not** need Supabase Auth for this.
- Data in `/tmp` can reset when serverless instances recycle — fine for demos, not durable multi-user production.
- Keep `SAM_GOV_API_KEY` and `OPENAI_API_KEY` in Vercel env; leave `DATABASE_DRIVER` unset (sqlite).

### 4b. Durable path (Neon **or** Supabase **Postgres**)

Supabase is optional. If you use it, you only need its **Postgres connection string** (Auth can stay Local Dev Auth).

1. Create a free DB: [Neon](https://neon.tech) or Supabase → Project Settings → Database → URI.
2. In Vercel → Environment Variables:
   - `DATABASE_URL` = `postgresql://...` (use the pooled URI when offered)
   - Later: `DATABASE_DRIVER=postgres` once the Postgres driver PR is merged
3. Redeploy.
4. Enable RLS per `SECURITY.md` when on shared Postgres.
5. Move uploads/exports from local disk to object storage for multi-instance.

Until the Postgres driver cutover ships, production remains on the Vercel `/tmp` SQLite bootstrap.

## 5. Credentials checklist (honest states)

- [ ] Auth: Local Dev Auth **or** Supabase keys
- [ ] Stripe secret + publishable + webhook secret + price IDs
- [ ] SAM.gov API key (else Discover stays demo/manual)
- [ ] AI key (else assistant/retrieval labeled offline)
- [ ] Email Resend or SMTP (else invites show blocked outbox)
- [ ] `AUTH_SECRET` rotated from the example value
- [ ] HTTPS terminator + `COOKIE_SECURE=true`

The UI **must not** show fake “connected” toggles when keys are missing.

## 6. Build & migrate

```bash
pnpm install
pnpm db:setup          # migrate + seed (SQLite)
pnpm typecheck && pnpm lint && pnpm build
pnpm test:unit
pnpm test:e2e          # builds then Playwright against next start
pnpm start             # production server
```

## 7. Stripe webhook

Point Stripe to `https://<host>/api/stripe/webhook`. Without `STRIPE_WEBHOOK_SECRET`, the route returns **503** and does not apply events.

## 8. What not to claim

Do **not** claim SOC 2, FedRAMP, live SAM coverage, or guaranteed win rates without the corresponding controls and evidence.
