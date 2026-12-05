import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db } from "@/lib/db";
import { emailOutbox } from "@/lib/db/schema";

export function emailConfigured(): boolean {
  return Boolean(
    process.env.RESEND_API_KEY?.trim() ||
      (process.env.SMTP_HOST?.trim() && process.env.SMTP_USER?.trim()),
  );
}

export function emailProviderLabel(): "resend" | "smtp" | "none" {
  if (process.env.RESEND_API_KEY?.trim()) return "resend";
  if (process.env.SMTP_HOST?.trim() && process.env.SMTP_USER?.trim()) return "smtp";
  return "none";
}

export type SendEmailResult = {
  id: string;
  status: "sent" | "blocked" | "failed" | "queued";
  error?: string;
};

/**
 * Transactional email adapter.
 * Without credentials: records outbox as blocked with honest error — never fakes delivery.
 */
export async function sendTransactionalEmail(opts: {
  orgId?: string | null;
  toEmail: string;
  subject: string;
  body: string;
}): Promise<SendEmailResult> {
  const id = nanoid();
  const provider = emailProviderLabel();

  if (provider === "none") {
    db.insert(emailOutbox)
      .values({
        id,
        orgId: opts.orgId || null,
        toEmail: opts.toEmail,
        subject: opts.subject,
        body: opts.body,
        status: "blocked",
        provider: "none",
        error:
          "Email not connected. Set RESEND_API_KEY (or SMTP_HOST + SMTP_USER) to enable delivery.",
      })
      .run();
    return {
      id,
      status: "blocked",
      error: "Email provider not configured",
    };
  }

  db.insert(emailOutbox)
    .values({
      id,
      orgId: opts.orgId || null,
      toEmail: opts.toEmail,
      subject: opts.subject,
      body: opts.body,
      status: "queued",
      provider,
    })
    .run();

  try {
    if (provider === "resend") {
      const from =
        process.env.EMAIL_FROM?.trim() || "Bidora <onboarding@resend.dev>";
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY!.trim()}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [opts.toEmail],
          subject: opts.subject,
          text: opts.body,
        }),
      });
      if (!res.ok) {
        const errText = await res.text();
        db.update(emailOutbox)
          .set({ status: "failed", error: errText.slice(0, 500) })
          .where(eq(emailOutbox.id, id))
          .run();
        return { id, status: "failed", error: errText.slice(0, 200) };
      }
    } else {
      db.update(emailOutbox)
        .set({
          status: "failed",
          error:
            "SMTP credentials present but SMTP transport not installed in this build. Use RESEND_API_KEY for live send.",
        })
        .where(eq(emailOutbox.id, id))
        .run();
      return {
        id,
        status: "failed",
        error: "SMTP transport not installed — use Resend",
      };
    }

    db.update(emailOutbox)
      .set({ status: "sent", sentAt: new Date().toISOString() })
      .where(eq(emailOutbox.id, id))
      .run();
    return { id, status: "sent" };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "send failed";
    db.update(emailOutbox)
      .set({ status: "failed", error: msg })
      .where(eq(emailOutbox.id, id))
      .run();
    return { id, status: "failed", error: msg };
  }
}
