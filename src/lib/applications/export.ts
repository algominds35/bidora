import fs from "node:fs";
import path from "node:path";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import JSZip from "jszip";
import { and, asc, desc, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db } from "@/lib/db";
import {
  applicationSections,
  applicationVersions,
  applications,
  opportunities,
  orgs,
} from "@/lib/db/schema";
import { SF330_SECTIONS } from "./sf330";

function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function exportsDir(): string {
  const dir = path.join(process.cwd(), "data", "exports");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    const next = current ? `${current} ${w}` : w;
    if (next.length > maxChars) {
      if (current) lines.push(current);
      current = w;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [""];
}

/**
 * Generate a versioned SF 330 PDF preview.
 * Signature and qualifications are never invented — blank signature + verified data only.
 */
export async function exportApplicationPdf(opts: {
  applicationId: string;
  orgId: string;
  userId: string;
  note?: string;
}): Promise<{ versionId: string; version: number; storageKey: string; absolutePath: string }> {
  const app = db
    .select()
    .from(applications)
    .where(
      and(
        eq(applications.id, opts.applicationId),
        eq(applications.orgId, opts.orgId),
      ),
    )
    .get();
  if (!app) throw new Error("Application not found");

  const org = db.select().from(orgs).where(eq(orgs.id, opts.orgId)).get();
  const opp = app.opportunityId
    ? db
        .select()
        .from(opportunities)
        .where(eq(opportunities.id, app.opportunityId))
        .get()
    : null;

  const sections = db
    .select()
    .from(applicationSections)
    .where(eq(applicationSections.applicationId, opts.applicationId))
    .orderBy(asc(applicationSections.sortOrder))
    .all();

  const last = db
    .select()
    .from(applicationVersions)
    .where(eq(applicationVersions.applicationId, opts.applicationId))
    .orderBy(desc(applicationVersions.version))
    .get();
  const nextVersion = (last?.version || 0) + 1;

  const payload = {
    formType: app.formType,
    title: app.title,
    status: app.status,
    opportunity: opp
      ? {
          id: opp.id,
          title: opp.title,
          agency: opp.agency,
          isSynthetic: opp.isSynthetic,
        }
      : null,
    firm: org
      ? { name: org.name, uei: org.uei, cage: org.cageCode }
      : null,
    sections: sections.map((s) => ({
      key: s.sectionKey,
      title: s.title,
      verificationStatus: s.verificationStatus,
      source: s.source,
      content: parseJson(s.content, {}),
    })),
    exportMeta: {
      generatedAt: new Date().toISOString(),
      version: nextVersion,
      disclaimer:
        "Bidora export — data from verified library / firm profile only. Signature blank. Qualifications not fabricated.",
    },
  };

  const pdfBytes = await renderSf330Pdf(payload);
  const filename = `sf330-${opts.applicationId.slice(0, 8)}-v${nextVersion}.pdf`;
  const absolutePath = path.join(exportsDir(), filename);
  fs.writeFileSync(absolutePath, pdfBytes);
  const storageKey = `exports/${filename}`;

  const versionId = nanoid();
  db.insert(applicationVersions)
    .values({
      id: versionId,
      applicationId: opts.applicationId,
      version: nextVersion,
      payload: JSON.stringify(payload),
      exportStorageKey: storageKey,
      createdBy: opts.userId,
      note: opts.note || `PDF export v${nextVersion}`,
    })
    .run();

  db.update(applications)
    .set({ updatedAt: new Date().toISOString() })
    .where(eq(applications.id, opts.applicationId))
    .run();

  return { versionId, version: nextVersion, storageKey, absolutePath };
}

async function renderSf330Pdf(payload: {
  title: string;
  firm: { name: string; uei: string | null; cage: string | null } | null;
  opportunity: { title: string; agency: string | null; isSynthetic: boolean } | null;
  sections: Array<{
    key: string;
    title: string;
    verificationStatus: string;
    source: string;
    content: Record<string, unknown>;
  }>;
  exportMeta: { generatedAt: string; version: number; disclaimer: string };
}): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const margin = 50;
  const pageWidth = 612;
  const pageHeight = 792;
  let page = doc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const ensureSpace = (needed: number) => {
    if (y - needed < margin) {
      page = doc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
  };

  const drawLine = (text: string, opts?: { bold?: boolean; size?: number; color?: ReturnType<typeof rgb> }) => {
    const size = opts?.size ?? 10;
    ensureSpace(size + 6);
    // Helvetica/WinAnsi cannot encode arrows or fancy dashes from UI copy.
    const safe = text
      .replace(/[→←↔⇒⇔]/g, "->")
      .replace(/[—–]/g, "-")
      .replace(/[“”]/g, '"')
      .replace(/[‘’]/g, "'")
      .replace(/[^\x09\x0A\x0D\x20-\x7E]/g, "?");
    page.drawText(safe.slice(0, 110), {
      x: margin,
      y,
      size,
      font: opts?.bold ? fontBold : font,
      color: opts?.color ?? rgb(0.1, 0.15, 0.14),
    });
    y -= size + 6;
  };

  drawLine("STANDARD FORM 330 — Architect-Engineer Qualifications", {
    bold: true,
    size: 14,
    color: rgb(0.06, 0.18, 0.16),
  });
  drawLine(`Package: ${payload.title}`, { bold: true, size: 11 });
  drawLine(`Version: ${payload.exportMeta.version}  ·  Generated: ${payload.exportMeta.generatedAt}`);
  if (payload.firm) {
    drawLine(
      `Firm: ${payload.firm.name}  ·  UEI: ${payload.firm.uei || "(missing)"}  ·  CAGE: ${payload.firm.cage || "(missing)"}`,
    );
  }
  if (payload.opportunity) {
    drawLine(
      `Opportunity: ${payload.opportunity.title}${payload.opportunity.agency ? ` (${payload.opportunity.agency})` : ""}${payload.opportunity.isSynthetic ? " [SYNTHETIC DEMO]" : ""}`,
    );
  }
  y -= 8;
  for (const line of wrapText(payload.exportMeta.disclaimer, 95)) {
    drawLine(line, { size: 8, color: rgb(0.35, 0.4, 0.38) });
  }
  y -= 10;

  for (const section of payload.sections) {
    const def = SF330_SECTIONS.find((s) => s.key === section.key);
    ensureSpace(40);
    drawLine(section.title, { bold: true, size: 11 });
    drawLine(
      `Verification: ${section.verificationStatus}  ·  Source: ${section.source}${def ? `  ·  Part ${def.part}` : ""}`,
      { size: 8, color: rgb(0.3, 0.35, 0.33) },
    );

    const lines = sectionToLines(section.key, section.content);
    for (const line of lines) {
      for (const wrapped of wrapText(line, 98)) {
        drawLine(wrapped, { size: 9 });
      }
    }
    y -= 8;
  }

  // Explicit blank signature block — never auto-filled
  ensureSpace(80);
  drawLine("AUTHORIZED REPRESENTATIVE SIGNATURE", { bold: true, size: 11 });
  drawLine("Name: ________________________________________");
  drawLine("Title: ________________________________________");
  drawLine("Date: ________________________________________");
  drawLine("Signature: ___________________________________");
  drawLine(
    "LEFT BLANK BY BIDORA — human signature required; qualifications not fabricated.",
    { size: 8, color: rgb(0.45, 0.2, 0.15) },
  );

  return doc.save();
}

function sectionToLines(
  key: string,
  content: Record<string, unknown>,
): string[] {
  const lines: string[] = [];
  if (key === "sf330_a") {
    lines.push(`1. Title and Location: ${content.titleAndLocation || content.projectTitle || "(missing)"}`);
    lines.push(`2. Public Notice Date: ${content.publicNoticeDate || "(missing)"}`);
    lines.push(`3. Solicitation or Project Number: ${content.solicitationNumber || "(missing)"}`);
    lines.push(`Agency: ${content.agency || "(missing)"}`);
    lines.push(`Due: ${content.dueAt || "(none)"}`);
    if (content.projectLimit) {
      lines.push(
        `Example project limit: ${content.projectLimit} (${content.projectLimitSource || "gsa_default"})`,
      );
    }
    if (content.isSyntheticOpportunity) {
      lines.push("[SYNTHETIC DEMO opportunity — not a live SAM notice]");
    }
  } else if (key === "sf330_b") {
    lines.push(`4. Name: ${content.contactName || "(missing)"}`);
    lines.push(`5. Title: ${content.title || "(missing)"}`);
    lines.push(`6. Firm: ${content.firmName || content.office || "(missing)"}`);
    lines.push(`7. Telephone: ${content.phone || "(missing)"}`);
    lines.push(`8. E-mail: ${content.email || "(missing)"}`);
  } else if (key === "sf330_c") {
    lines.push(`Prime: ${content.primeFirm || "(missing)"}`);
    lines.push(`Address: ${content.address || "(missing)"}`);
    lines.push(`Role: ${content.roleInContract || "Prime"}`);
    const partners = (content.partners as Array<{ partnerName: string; role: string }>) || [];
    if (partners.length === 0) {
      lines.push("Partners/subconsultants: none listed");
    } else {
      for (const p of partners) {
        lines.push(`  · ${p.partnerName} (${p.role})`);
      }
    }
  } else if (key === "sf330_d") {
    const roles =
      (content.roles as Array<{ name: string; title: string; role?: string; firmName?: string }>) ||
      [];
    if (roles.length === 0) lines.push("(No organizational chart roles drafted)");
    for (const r of roles) {
      lines.push(
        `  · ${r.name} — ${r.role || r.title || "(role missing)"}${r.firmName ? ` @ ${r.firmName}` : ""}`,
      );
    }
    if (content.note) lines.push(String(content.note));
  } else if (key === "sf330_e") {
    const personnel =
      (content.personnel as Array<{
        fullName: string;
        roleInContract?: string | null;
        title: string;
        yearsExperience: number | null;
        yearsWithFirm?: number | null;
        firmName?: string;
        firmLocation?: string;
        education?: string | null;
        currentRegistration?: string | null;
        otherQualifications?: string | null;
        verificationStatus: string;
        missingFields: string[];
        licenses: unknown[];
        relevantProjects?: Array<{
          titleAndLocation: string;
          yearCompleted: number | null;
          roleOnProject: string | null;
        }>;
        isSynthetic?: boolean;
      }>) || [];
    if (personnel.length === 0) lines.push("(No key personnel selected)");
    personnel.forEach((p, i) => {
      lines.push(`Resume ${i + 1}${p.isSynthetic ? " [SYNTHETIC DEMO]" : ""}`);
      lines.push(`  12. Name: ${p.fullName}`);
      lines.push(`  13. Role in this contract: ${p.roleInContract || p.title || "(missing)"}`);
      lines.push(
        `  14. Years experience: ${p.yearsExperience ?? "(missing)"} · With firm: ${p.yearsWithFirm ?? "(missing)"}`,
      );
      lines.push(
        `  15. Firm: ${p.firmName || "(missing)"}${p.firmLocation ? ` — ${p.firmLocation}` : ""}`,
      );
      lines.push(`  16. Education: ${p.education || "(missing — not invented)"}`);
      lines.push(
        `  17. Current registration: ${p.currentRegistration || (p.licenses?.length ? JSON.stringify(p.licenses) : "NONE on file — not invented")}`,
      );
      lines.push(
        `  18. Other qualifications: ${p.otherQualifications || "(missing)"}`,
      );
      if (p.relevantProjects?.length) {
        lines.push("  19. Relevant projects (verified links):");
        for (const rp of p.relevantProjects) {
          lines.push(
            `     · ${rp.titleAndLocation} · ${rp.yearCompleted || "?"} · ${rp.roleOnProject || "(role missing)"}`,
          );
        }
      } else {
        lines.push("  19. Relevant projects: none linked — not invented");
      }
      if (p.missingFields?.length) {
        lines.push(`    Missing/unverified fields: ${p.missingFields.join(", ")}`);
      }
    });
  } else if (key === "sf330_f") {
    const projects =
      (content.projects as Array<{
        keyNumber?: number;
        name: string;
        titleAndLocation?: string;
        ownerClient: string | null;
        completionYear: number | null;
        yearCompletedServices?: number | null;
        location: string;
        firmRole: string | null;
        verificationStatus: string;
        missingFields: string[];
        scopeSummary: string | null;
        isSynthetic?: boolean;
      }>) || [];
    if (content.projectLimitNote) lines.push(String(content.projectLimitNote));
    if (projects.length === 0) lines.push("(No example projects selected)");
    for (const p of projects) {
      lines.push(
        `Example ${p.keyNumber || "?"} — ${p.titleAndLocation || p.name}${p.isSynthetic ? " [SYNTHETIC DEMO]" : ""}`,
      );
      lines.push(`  Owner: ${p.ownerClient || "(missing)"}`);
      lines.push(
        `  Year completed: ${p.yearCompletedServices ?? p.completionYear ?? "(missing)"}`,
      );
      if (p.firmRole) lines.push(`  Firm role: ${p.firmRole}`);
      if (p.scopeSummary) lines.push(`  Description: ${String(p.scopeSummary).slice(0, 280)}`);
      if (p.missingFields?.length) {
        lines.push(`  Missing/unverified fields: ${p.missingFields.join(", ")}`);
      }
    }
  } else if (key === "sf330_g") {
    const grid =
      (content.grid as Array<{
        name: string;
        roleInContract: string | null;
        marks: Array<{ projectKey: number; participates: boolean }>;
      }>) || [];
    const projectKeys =
      (content.projectKeys as Array<{ keyNumber: number; title: string }>) || [];
    if (!grid.length) {
      lines.push(String(content.note || "(No participation matrix)"));
    } else {
      if (content.note) lines.push(String(content.note));
      for (const row of grid) {
        const xs = row.marks
          .filter((m) => m.participates)
          .map((m) => String(m.projectKey))
          .join(", ");
        lines.push(
          `  · ${row.name} (${row.roleInContract || "role?"}) -> projects: ${xs || "(none verified)"}`,
        );
      }
      if (projectKeys.length) {
        lines.push("29. Example projects key:");
        for (const pk of projectKeys) lines.push(`  ${pk.keyNumber}. ${pk.title}`);
      }
    }
  } else if (key === "sf330_h") {
    const narrative = String(content.narrative || "").trim();
    lines.push(narrative || "(Section H narrative empty — human must author; not auto-generated as qualification claims.)");
    if (content.disclaimer) lines.push(String(content.disclaimer));
  } else if (key === "sf330_i") {
    lines.push(`33. Name: ${content.representativeName || "(missing)"}`);
    lines.push(`33. Title: ${content.representativeTitle || "(missing)"}`);
    lines.push("31–32. Signature / date: BLANK — never fabricated by Bidora");
    if (content.signatureNote) lines.push(String(content.signatureNote));
  } else if (key === "sf330_part2") {
    lines.push(`Legal name: ${content.legalName || "(missing)"}`);
    lines.push(`UEI: ${content.uei || "(missing)"}  CAGE: ${content.cageCode || "(missing)"}`);
    lines.push(
      `Established: ${content.yearEstablished || "(missing)"}  Entity: ${content.legalEntityType || "(missing)"}  Staff band: ${content.employeeCountBand || "(missing)"}`,
    );
    const discs = (content.disciplines as string[]) || [];
    lines.push(`Disciplines: ${discs.length ? discs.join(", ") : "(missing)"}`);
    lines.push(
      `SAM: ${content.samStatus || "(missing)"}${content.samExpiration ? ` (exp ${content.samExpiration})` : ""}`,
    );
    const offices =
      (content.offices as Array<{ name: string; city: string | null; state: string | null }>) ||
      [];
    for (const o of offices) {
      lines.push(`  Office: ${o.name} — ${[o.city, o.state].filter(Boolean).join(", ")}`);
    }
    const sig = content.signature as { note?: string; signed?: boolean } | undefined;
    lines.push(
      `Signature status: ${sig?.signed ? "SIGNED" : "BLANK"} — ${sig?.note || "left blank"}`,
    );
  } else {
    lines.push(JSON.stringify(content).slice(0, 400));
  }
  return lines;
}

/**
 * Zip all versioned PDFs + a checklist JSON for package export.
 * Requires human approval for "final" status packages; drafts may still export as draft zip.
 */
export async function exportApplicationPackageZip(opts: {
  applicationId: string;
  orgId: string;
  userId: string;
}): Promise<{ absolutePath: string; storageKey: string; versionCount: number }> {
  const app = db
    .select()
    .from(applications)
    .where(
      and(
        eq(applications.id, opts.applicationId),
        eq(applications.orgId, opts.orgId),
      ),
    )
    .get();
  if (!app) throw new Error("Application not found");

  // Ensure at least one PDF version exists
  let versions = db
    .select()
    .from(applicationVersions)
    .where(eq(applicationVersions.applicationId, opts.applicationId))
    .orderBy(asc(applicationVersions.version))
    .all();

  if (versions.length === 0) {
    await exportApplicationPdf({
      applicationId: opts.applicationId,
      orgId: opts.orgId,
      userId: opts.userId,
      note: "Auto-generated before package zip",
    });
    versions = db
      .select()
      .from(applicationVersions)
      .where(eq(applicationVersions.applicationId, opts.applicationId))
      .orderBy(asc(applicationVersions.version))
      .all();
  }

  const zip = new JSZip();
  zip.file(
    "README.txt",
    [
      `Bidora application package — ${app.title}`,
      `Status: ${app.status}`,
      `Approved: ${app.approvedAt || "NOT APPROVED"}`,
      `Generated: ${new Date().toISOString()}`,
      "",
      "Contents are versioned exports from verified library/profile data.",
      "Signatures and qualifications are NOT fabricated.",
      app.approvedAt
        ? "Human approval recorded — package may be treated as ready for external sign/submit."
        : "Draft package — human approval still required before finalize.",
    ].join("\n"),
  );

  zip.file(
    "checklist.json",
    app.checklist || JSON.stringify([]),
  );

  const dir = exportsDir();
  for (const v of versions) {
    if (!v.exportStorageKey) continue;
    const filename = path.basename(v.exportStorageKey);
    const abs = path.join(dir, filename);
    if (fs.existsSync(abs)) {
      zip.file(`pdfs/${filename}`, fs.readFileSync(abs));
    }
    zip.file(`versions/v${v.version}.json`, v.payload);
  }

  const zipBytes = await zip.generateAsync({ type: "nodebuffer" });
  const zipName = `package-${opts.applicationId.slice(0, 8)}.zip`;
  const absolutePath = path.join(dir, zipName);
  fs.writeFileSync(absolutePath, zipBytes);

  return {
    absolutePath,
    storageKey: `exports/${zipName}`,
    versionCount: versions.length,
  };
}

export function resolveExportAbsolutePath(storageKey: string): string | null {
  if (!storageKey.startsWith("exports/")) return null;
  const abs = path.join(exportsDir(), path.basename(storageKey));
  return fs.existsSync(abs) ? abs : null;
}
