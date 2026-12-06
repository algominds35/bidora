export type AuthMode = "local" | "supabase";

export function getAuthMode(): AuthMode {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (url && anon) return "supabase";
  return "local";
}

export function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET?.trim();
  if (!secret || secret.length < 32) {
    return "bidora-local-dev-secret-change-me-32c";
  }
  return secret;
}

export function supabaseConfigured(): boolean {
  return getAuthMode() === "supabase";
}

export function stripeConfigured(): boolean {
  return Boolean(
    process.env.STRIPE_SECRET_KEY?.trim() &&
      process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.trim(),
  );
}

export function samGovConfigured(): boolean {
  return Boolean(process.env.SAM_GOV_API_KEY?.trim());
}

/** True when any AI provider key is present (legacy / chat-adjacent surfaces). */
export function aiConfigured(): boolean {
  return Boolean(
    process.env.OPENAI_API_KEY?.trim() || process.env.ANTHROPIC_API_KEY?.trim(),
  );
}

/** True only when live OpenAI extraction/chat can run. */
export function openaiConfigured(): boolean {
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}

export function emailConfigured(): boolean {
  return Boolean(
    process.env.RESEND_API_KEY?.trim() ||
      (process.env.SMTP_HOST?.trim() && process.env.SMTP_USER?.trim()),
  );
}

export function integrationStatus() {
  return {
    authMode: getAuthMode(),
    supabase: supabaseConfigured(),
    stripe: stripeConfigured(),
    samGov: samGovConfigured(),
    ai: aiConfigured(),
    openai: openaiConfigured(),
    email: emailConfigured(),
  };
}
