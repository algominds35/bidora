import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

const MEDIA = "/cursor/stores/self/media/core-eight";
const DEMO_EMAIL = "demo@bidora.local";
const DEMO_PASSWORD = "demo-password-123";

fs.mkdirSync(MEDIA, { recursive: true });

async function shot(page: import("@playwright/test").Page, name: string) {
  await page.screenshot({
    path: path.join(MEDIA, name),
    fullPage: false,
  });
}

test.describe("Core Eight offline path", () => {
  test("eight capabilities are reachable and labeled honestly", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.fill('input[name="email"]', DEMO_EMAIL);
    await page.fill('input[name="password"]', DEMO_PASSWORD);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/(overview|onboarding)/);

    // 1–2: Core Eight status + search profiles + discover
    await page.goto("/settings/core-eight");
    await expect(page.locator("body")).toContainText(
      /Core Eight capabilities|SAM\.gov opportunity discovery/i,
    );
    await expect(page.locator("body")).toContainText(/Works offline|Partial|Needs credentials/i);
    await shot(page, "01-core-eight-status.png");

    await page.goto("/opportunities/profiles");
    await expect(page.locator("body")).toContainText(/profile/i);
    await shot(page, "02-search-profiles.png");

    await page.goto("/opportunities/discover");
    await expect(page.getByRole("heading", { name: /Discover/i })).toBeVisible();
    await shot(page, "03-discover-sam.png");

    // Find DEMO-SAM medical opportunity for brief / analysis / match / eligibility
    await page.goto("/opportunities");
    const detailHref = await page.evaluate(() => {
      const anchors = Array.from(
        document.querySelectorAll<HTMLAnchorElement>('a[href^="/opportunities/"]'),
      );
      const hit = anchors.find((a) => {
        try {
          const p = new URL(a.href, window.location.origin).pathname.replace(
            /\/$/,
            "",
          );
          return /^\/opportunities\/(?!discover|profiles|new)[^/]+$/.test(p);
        } catch {
          return false;
        }
      });
      return hit?.getAttribute("href") || null;
    });
    expect(detailHref).toBeTruthy();

    // Prefer medical/VA opportunity if listed in page text links
    const medicalHref = await page.evaluate(() => {
      const anchors = Array.from(
        document.querySelectorAll<HTMLAnchorElement>("a"),
      );
      const hit = anchors.find((a) =>
        /medical|VA|Regional Medical/i.test(a.textContent || ""),
      );
      if (!hit) return null;
      try {
        const p = new URL(hit.href, window.location.origin).pathname;
        if (/^\/opportunities\/(?!discover|profiles|new)[^/]+$/.test(p)) {
          return p;
        }
      } catch {
        /* ignore */
      }
      return null;
    });
    const oppPath = medicalHref || detailHref!;

    // 3: Solicitation analysis / brief
    await page.goto(`${oppPath}?tab=brief`);
    await expect(page.locator("body")).toContainText(/Pursuit brief|Knockout|evaluation/i);
    await shot(page, "04-pursuit-brief.png");

    await page.goto(`${oppPath}?tab=requirements`);
    await expect(page.locator("body")).toContainText(/requirement|SAM|SF 330|heuristic|seed|KO/i);
    await shot(page, "05-requirements.png");

    // 4: Eligibility
    await page.goto(`${oppPath}?tab=eligibility`);
    await expect(page.locator("body")).toContainText(/Go\/No-Go|Eligibility|mandatory|UEI|SAM/i);
    await shot(page, "06-eligibility.png");

    // 5–6: Project + employee matching
    await page.goto(`${oppPath}?tab=matching`);
    await expect(page.locator("body")).toContainText(/Match|project|personnel|Run/i);
    const runBtn = page.getByRole("button", { name: /Run match|Run matching|Match/i });
    if (await runBtn.count()) {
      await runBtn.first().click();
      await page.waitForTimeout(800);
    }
    await shot(page, "07-matching.png");

    // 7–8: SF 330 + compliance
    await page.goto("/packages");
    await expect(page.locator("body")).toContainText(/package|SF 330|application/i);
    await shot(page, "08-packages.png");

    const packageHref = await page.evaluate(() => {
      const a = document.querySelector<HTMLAnchorElement>('a[href^="/packages/"]');
      return a?.getAttribute("href") || null;
    });
    expect(packageHref).toBeTruthy();
    await page.goto(packageHref!);
    await expect(page.locator("body")).toContainText(/SF 330|Section|compliance|Prepare|Approve/i);
    await shot(page, "09-sf330-workspace.png");

    const compliancePath = packageHref!.split("?")[0] + "?tab=compliance";
    await page.goto(compliancePath);
    await expect(page.locator("body")).toContainText(
      /compliance|deterministic|judgment|block|warn|pass|fail/i,
    );
    await shot(page, "10-compliance.png");
  });
});
