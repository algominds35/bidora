import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const OUT = "/cursor/stores/self/media/phase5";
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  executablePath: "/usr/local/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

async function shot(name) {
  const file = path.join(OUT, name);
  await page.screenshot({ path: file, fullPage: false });
  console.log("wrote", file);
}

await page.goto("http://127.0.0.1:3000/", { waitUntil: "networkidle" });
await page.waitForTimeout(600);
await shot("01-marketing-hero.png");
await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight * 0.45));
await page.waitForTimeout(400);
await shot("02-marketing-pricing-roi.png");

await page.goto("http://127.0.0.1:3000/login", { waitUntil: "networkidle" });
await page.fill('input[name="email"]', "demo@bidora.local");
await page.fill('input[name="password"]', "demo-password-123");
await Promise.all([
  page.waitForURL(/\/(overview|onboarding|packages)/),
  page.click('button[type="submit"]'),
]);
await page.waitForTimeout(700);

await page.goto("http://127.0.0.1:3000/opportunities?view=kanban", {
  waitUntil: "networkidle",
});
await page.waitForTimeout(700);
await shot("03-pipeline-kanban.png");

const firstOpp = page.locator('a[href^="/opportunities/"]').first();
if (await firstOpp.count()) {
  const href = await firstOpp.getAttribute("href");
  if (href) {
    await page.goto(`http://127.0.0.1:3000${href}?tab=collab`, {
      waitUntil: "networkidle",
    });
    await page.waitForTimeout(600);
    await shot("04-collab.png");
  }
}

await page.goto("http://127.0.0.1:3000/notifications", {
  waitUntil: "networkidle",
});
await page.waitForTimeout(600);
await shot("05-notifications.png");

await page.goto("http://127.0.0.1:3000/settings/billing", {
  waitUntil: "networkidle",
});
await page.waitForTimeout(600);
await shot("06-billing.png");

await page.goto("http://127.0.0.1:3000/assistant", { waitUntil: "networkidle" });
await page.waitForTimeout(600);
await shot("07-assistant.png");

await page.goto("http://127.0.0.1:3000/onboarding/wizard?step=firm", {
  waitUntil: "networkidle",
});
await page.waitForTimeout(600);
await shot("08-onboarding-wizard.png");

await page.goto("http://127.0.0.1:3000/settings", { waitUntil: "networkidle" });
await page.waitForTimeout(600);
await shot("09-admin-team.png");

await page.goto("http://127.0.0.1:3000/settings/integrations", {
  waitUntil: "networkidle",
});
await page.waitForTimeout(600);
await shot("10-integrations.png");

await browser.close();
console.log("done");
