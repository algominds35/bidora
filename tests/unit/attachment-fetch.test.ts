import { describe, expect, it } from "vitest";
import {
  extractAttachmentUrlsFromHtml,
  isAllowedAttachmentHost,
} from "@/lib/documents/attachment-fetch";

describe("attachment-fetch allowlist", () => {
  it("allows sam.gov and rejects random hosts", () => {
    expect(isAllowedAttachmentHost("sam.gov")).toBe(true);
    expect(isAllowedAttachmentHost("api.sam.gov")).toBe(true);
    expect(isAllowedAttachmentHost("evil.example.com")).toBe(false);
  });

  it("extracts pdf hrefs from notice HTML", () => {
    const html = `
      <a href="/api/prod/opportunities/v1/noticedoc?noticeid=X&file=RFP.pdf">RFP</a>
      <a href="https://evil.example.com/secret.pdf">bad</a>
      <a href="https://sam.gov/files/solicitation.docx">doc</a>
    `;
    const urls = extractAttachmentUrlsFromHtml(html, "https://sam.gov/opp/abc");
    expect(urls.some((u) => u.includes("sam.gov"))).toBe(true);
    expect(urls.every((u) => !u.includes("evil.example.com"))).toBe(true);
  });
});
