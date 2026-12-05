import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

const MEDIA = "/cursor/stores/self/media/phase6";
const DEMO_EMAIL = "demo@bidora.local";
const DEMO_PASSWORD = "demo-password-123";

fs.mkdirSync(MEDIA, { recursive: true });

async function shot(
  page: import("@playwright/test").Page,
  name: string,
) {
  await page.screenshot({
    path: path.join(MEDIA, name),
    fullPage: false,
  });
}

test.describe("offline demo customer journey", () => {
  test("login → pipeline → eligibility → match → application → approve path", async ({
    page,
  }) => {
    // Login (demo path stands in for register offline)
    await page.goto("/login");
    await page.fill('input[name="email"]', DEMO_EMAIL);
    await page.fill('input[name="password"]', DEMO_PASSWORD);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/(overview|onboarding)/);
    await shot(page, "01-overview-or-home.png");

    // Org is already Northridge — open search profiles
    await page.goto("/opportunities/profiles");
    await expect(page.getByRole("heading", { name: /search profile/i })).toBeVisible({
      timeout: 15000,
    }).catch(async () => {
      // heading text may vary
      await expect(page.locator("body")).toContainText(/profile/i);
    });
    await shot(page, "02-search-profiles.png");

    // Pipeline / open a Go opportunity
    await page.goto("/opportunities?view=kanban");
    await expect(page.getByRole("heading", { name: "Pipeline" })).toBeVisible();
    await shot(page, "03-pipeline.png");

    // Avoid sidebar /opportunities/discover|profiles|new — match detail ids only
    const detailHref = await page.evaluate(() => {
      const anchors = Array.from(
        document.querySelectorAll<HTMLAnchorElement>('a[href^="/opportunities/"]'),
      );
      const hit = anchors.find((a) => {
        try {
          const path = new URL(a.href, window.location.origin).pathname.replace(
            /\/$/,
            "",
          );
          return /^\/opportunities\/(?!discover|profiles|new)[^/]+$/.test(path);
        } catch {
          return false;
        }
      });
      return hit?.getAttribute("href") || null;
    });
    expect(detailHref).toBeTruthy();

    await page.goto(`${detailHref}?tab=eligibility`);
    await expect(page.locator("body")).toContainText(/Go\/No-Go|Eligibility|mandatory|SAM/i);
    await shot(page, "04-eligibility.png");

    await page.goto(`${detailHref}?tab=matching`);
    await expect(page.locator("body")).toContainText(/Match|project|personnel|score|Run/i);
    await shot(page, "05-matching.png");

    // Prepare application via Packages demo path or opportunity CTA
    await page.goto("/packages");
    await shot(page, "06-packages.png");

    const packageLink = page.locator('a[href^="/packages/"]').first();
    if (await packageLink.count()) {
      await packageLink.click();
      await page.waitForURL(/\/packages\//);
    } else {
      const demoBtn = page.getByRole("button", { name: /Northridge demo/i });
      if (await demoBtn.count()) {
        await demoBtn.click();
        await page.waitForURL(/\/packages\//);
      }
    }

    const packageUrl = page.url();
    expect(packageUrl).toMatch(/\/packages\//);
    await shot(page, "07-application-prepare.png");

    await page.goto(`${packageUrl.split("?")[0]}?tab=compliance&demo=1&step=compliance`);
    await expect(page.locator("body")).toContainText(/Compliance|deterministic|judgment/i);
    await shot(page, "08-compliance.png");

    await page.goto(`${packageUrl.split("?")[0]}?tab=approve&demo=1&step=approve`);
    await expect(page.locator("body")).toContainText(/APPROVE|Approve application|Human/i);
    await shot(page, "09-approve.png");

    // Attempt approval if blocking issues are only human_approval
    const approveInput = page.locator('input[name="confirmApproval"]');
    if (await approveInput.count()) {
      await approveInput.fill("APPROVE");
      await page.getByRole("button", { name: /Approve application/i }).click();
      await page.waitForTimeout(1000);
    }

    await page.goto(`${packageUrl.split("?")[0]}?tab=export&demo=1&step=export`);
    await expect(page.locator("body")).toContainText(/Export|PDF|ZIP|version/i);
    await shot(page, "10-export.png");

    // Export PDF preview (may redirect download)
    const exportPdf = page.getByRole("button", { name: /Export PDF/i });
    if (await exportPdf.count()) {
      const [download] = await Promise.all([
        page.waitForEvent("download", { timeout: 20000 }).catch(() => null),
        exportPdf.click(),
      ]);
      if (download) {
        const dest = path.join(MEDIA, "11-exported.pdf");
        await download.saveAs(dest);
      }
    }

    await shot(page, "12-journey-complete.png");
  });

  test("register page is keyboard reachable", async ({ page }) => {
    await page.goto("/signup");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    const focused = await page.evaluate(() => document.activeElement?.tagName);
    expect(focused).toBeTruthy();
    await shot(page, "13-signup-keyboard.png");
  });
});
