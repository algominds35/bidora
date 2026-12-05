/**
 * Evidence harness for live SAM.gov + OpenAI calls.
 * Writes JSON under media/live-intel-evidence/ — never prints secret values.
 *
 * Usage: node scripts/live-api-evidence.mjs
 */
import fs from "fs";
import path from "path";

const OUT_DIR =
  process.env.EVIDENCE_DIR ||
  "/cursor/stores/self/media/live-intel-evidence";

fs.mkdirSync(OUT_DIR, { recursive: true });

function redact(s) {
  if (!s) return null;
  return `${String(s).slice(0, 4)}…(${String(s).length} chars)`;
}

async function testSam() {
  const key = process.env.SAM_GOV_API_KEY?.trim();
  const base =
    process.env.SAM_GOV_API_BASE?.trim() ||
    "https://api.sam.gov/opportunities/v2/search";
  if (!key) {
    return {
      ok: false,
      skipped: true,
      reason: "SAM_GOV_API_KEY not set in this environment",
    };
  }
  const params = new URLSearchParams({
    api_key: key,
    limit: "5",
    offset: "0",
    postedFrom: "01/01/2024",
    postedTo: "12/31/2026",
    title: "architecture",
  });
  const url = `${base}?${params.toString()}`;
  const started = Date.now();
  const res = await fetch(url);
  const ms = Date.now() - started;
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* ignore */
  }
  const ops = json?.opportunitiesData || json?.data || [];
  const sample = Array.isArray(ops)
    ? ops.slice(0, 3).map((o) => ({
        noticeId: o.noticeId || o.opportunityId || null,
        title: o.title || null,
        type: o.type || o.noticeType || null,
        postedDate: o.postedDate || null,
        isSynthetic: false,
      }))
    : [];
  return {
    ok: res.ok,
    skipped: false,
    status: res.status,
    latencyMs: ms,
    keyFingerprint: redact(key),
    totalRecords: json?.totalRecords ?? json?.totalCount ?? sample.length,
    sample,
    errorBody: res.ok ? null : text.slice(0, 400),
  };
}

async function testOpenAI() {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) {
    return {
      ok: false,
      skipped: true,
      reason: "OPENAI_API_KEY not set in this environment",
    };
  }
  const started = Date.now();
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      temperature: 0,
      messages: [
        {
          role: "system",
          content:
            "Reply with JSON {\"ping\":\"pong\",\"source\":\"openai\"} only.",
        },
        { role: "user", content: "ping" },
      ],
      response_format: { type: "json_object" },
    }),
  });
  const ms = Date.now() - started;
  const text = await res.text();
  let content = null;
  try {
    const json = JSON.parse(text);
    content = json.choices?.[0]?.message?.content || null;
  } catch {
    /* ignore */
  }
  return {
    ok: res.ok,
    skipped: false,
    status: res.status,
    latencyMs: ms,
    keyFingerprint: redact(key),
    content,
    errorBody: res.ok ? null : text.slice(0, 400),
  };
}

async function testNeon() {
  const url = process.env.DATABASE_URL?.trim() || "";
  if (!url.startsWith("postgres://") && !url.startsWith("postgresql://")) {
    return {
      ok: false,
      skipped: true,
      reason: "DATABASE_URL is not a postgres URI (Neon preferred)",
    };
  }
  let host = null;
  try {
    host = new URL(url).host;
  } catch {
    host = null;
  }
  const started = Date.now();
  try {
    const { neon } = await import("@neondatabase/serverless");
    const sql = neon(url);
    const rows = await sql`select 1::int as ok`;
    return {
      ok: Array.isArray(rows) && Number(rows[0]?.ok) === 1,
      skipped: false,
      latencyMs: Date.now() - started,
      host,
    };
  } catch (err) {
    return {
      ok: false,
      skipped: false,
      latencyMs: Date.now() - started,
      host,
      error: err instanceof Error ? err.message.slice(0, 200) : "neon probe failed",
    };
  }
}

async function main() {
  const sam = await testSam();
  const openai = await testOpenAI();
  const neonDb = await testNeon();
  const report = {
    generatedAt: new Date().toISOString(),
    environment: {
      nodeEnv: process.env.NODE_ENV || null,
      vercel: process.env.VERCEL || null,
      databaseDriver: process.env.DATABASE_DRIVER || "sqlite",
      supabaseConfigured: Boolean(
        process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
          process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim(),
      ),
      authSecretPresent: Boolean(process.env.AUTH_SECRET?.trim()),
    },
    samGov: sam,
    openai,
    neon: neonDb,
    howToSetSecretsOnVercel: [
      "Vercel → Project → Settings → Environment Variables",
      "Add SAM_GOV_API_KEY (Production + Preview)",
      "Add OPENAI_API_KEY (Production + Preview)",
      "Add DATABASE_URL = Neon pooled postgresql://… URI",
      "Add DATABASE_DRIVER=postgres (marks durable preference)",
      "Add AUTH_SECRET (≥32 chars, non-default)",
      "Optional: NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_ANON_KEY",
      "Redeploy. Never paste secret values into chat or commits.",
    ],
  };
  const file = path.join(OUT_DIR, `evidence-${Date.now()}.json`);
  fs.writeFileSync(file, JSON.stringify(report, null, 2));
  const latest = path.join(OUT_DIR, "latest.json");
  fs.writeFileSync(latest, JSON.stringify(report, null, 2));
  console.log(
    JSON.stringify(
      {
        written: file,
        samOk: sam.ok,
        openaiOk: openai.ok,
        neonOk: neonDb.ok,
        samSkipped: sam.skipped,
        openaiSkipped: openai.skipped,
        neonSkipped: neonDb.skipped,
      },
      null,
      2,
    ),
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
