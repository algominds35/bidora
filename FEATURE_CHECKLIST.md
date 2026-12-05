# Bidora — Feature checklist

Only mark **works** when verified in this codebase (demo/local). Credentials-gated features are **blocked until keyed**, not fake-done.

Legend: ✅ works offline/demo · 🔑 needs credentials · 🚧 partial · ❌ not built

## Foundation

| Feature | Status | Notes |
|---------|--------|-------|
| Local Dev Auth login/signup | ✅ | Labeled; not Supabase |
| Supabase Auth | 🔑 | When URL + anon key set |
| Multi-tenant orgs + RBAC | ✅ | App-layer `org_id`; SQLite has no RLS |
| Onboarding (basic) | ✅ | |
| Assisted onboarding wizard | ✅ | `/onboarding/wizard` |
| Firm profile (UEI/CAGE/SAM/certs) | ✅ | |
| Team invites + roles | ✅ / 🔑 | Invite recorded; email send 🔑 |
| Audit log baseline | ✅ | |

## Opportunities

| Feature | Status | Notes |
|---------|--------|-------|
| Pipeline Kanban + table | ✅ | |
| Assignments / tasks / comments | ✅ | |
| Customizable stage labels | ✅ | |
| Discover + search profiles | ✅ | Keyword/structured + content-aware scoring |
| Live SAM.gov ingest | 🔑 | Honest empty/blocked without key |
| Manual / invited RFPs | ✅ | |
| Document upload + parse jobs | ✅ | Local disk; heuristic extract; AI pending |
| Pursuit brief (Core Eight) | ✅ | `/opportunities/[id]?tab=brief` |
| Core Eight status page | ✅ | `/settings/core-eight` |
| Amendment events + notifications | ✅ | From stored events; not live portal sync |

## Company intelligence

| Feature | Status | Notes |
|---------|--------|-------|
| Projects / people CRUD | ✅ | |
| Completeness scoring | ✅ | Deterministic |
| CSV import → review queue | ✅ | |
| Matching + explainability | ✅ | Structured/keyword; not vector semantic |
| Go/No-Go eligibility | ✅ | Mandatory failures explicit |

## Applications

| Feature | Status | Notes |
|---------|--------|-------|
| SF 330 Part I/II workspace | ✅ | |
| Populate from verified library | ✅ | Never invents quals/signatures |
| Compliance matrix | ✅ | |
| Human APPROVE → finalize | ✅ | |
| Versioned PDF / ZIP export | ✅ | Signature blank |
| Partners/subconsultants hooks | ✅ | |

## Commercial

| Feature | Status | Notes |
|---------|--------|-------|
| Stripe Checkout / Portal / webhook | 🔑 | UI shows setup state otherwise |
| Plans Starter/Pro/Enterprise | ✅ | List prices; Checkout needs price IDs |
| Transactional email adapter | 🔑 | Blocked outbox without Resend/SMTP |
| In-app notifications | ✅ | |
| Industry AI assistant | ✅ / 🔑 | Retrieval offline; live model 🔑 |
| Marketing + ROI calculator | ✅ | No fabricated claims/logos |

## Hardening

| Feature | Status | Notes |
|---------|--------|-------|
| Unit tests (eligibility, match, SAM, Stripe, tenant, Core Eight) | ✅ | `pnpm test:unit` (30) |
| Playwright demo + Core Eight e2e | ✅ | `pnpm test:e2e` |
| Security headers | ✅ | CSP still allows inline for Next |
| Postgres RLS / SSO / MFA | ❌ | Documented path only |
| SOC 2 / FedRAMP | ❌ | **Do not claim** |
