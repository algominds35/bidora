import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const OUT = "/cursor/stores/self/media/phase4";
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

await page.goto("http://127.0.0.1:3000/login", { waitUntil: "networkidle" });
await page.fill('input[name="email"]', "demo@bidora.local");
await page.fill('input[name="password"]', "demo-password-123");
await Promise.all([
  page.waitForURL(/\/(overview|onboarding|packages)/),
  page.click('button[type="submit"]'),
]);
await page.waitForTimeout(800);

await page.goto("http://127.0.0.1:3000/packages", { waitUntil: "networkidle" });
await page.waitForTimeout(500);
await shot("01-packages.png");

// Open first package or start demo
const first = page.locator('a[href^="/packages/"]').first();
if (await first.count()) {
  await first.click();
  await page.waitForURL(/\/packages\//);
} else {
  const demoBtn = page.getByRole("button", { name: /Northridge demo/i });
  if (await demoBtn.count()) {
    await demoBtn.click();
    await page.waitForURL(/\/packages\//);
  }
}
await page.waitForTimeout(800);
await shot("02-prepare.png");

const id = page.url().match(/\/packages\/([^?/]+)/)?.[1];
if (!id) throw new Error("No application id");

await page.goto(`http://127.0.0.1:3000/packages/${id}?tab=sections&demo=1&step=prepare`, {
  waitUntil: "networkidle",
});
await page.waitForTimeout(600);
await shot("03-sf330-preview.png");

await page.goto(`http://127.0.0.1:3000/packages/${id}?tab=compliance&demo=1&step=compliance`, {
  waitUntil: "networkidle",
});
await page.waitForTimeout(600);
await shot("04-compliance.png");

await page.goto(`http://127.0.0.1:3000/packages/${id}?tab=approve&demo=1&step=approve`, {
  waitUntil: "networkidle",
});
await page.waitForTimeout(600);
await shot("05-approve.png");

await page.goto(`http://127.0.0.1:3000/packages/${id}?tab=export&demo=1&step=export`, {
  waitUntil: "networkidle",
});
await page.waitForTimeout(600);
await shot("06-export.png");

await page.goto(`http://127.0.0.1:3000/packages/${id}?tab=partners`, {
  waitUntil: "networkidle",
});
await page.waitForTimeout(600);
await shot("07-partners.png");

await page.goto(`http://127.0.0.1:3000/packages/${id}?demo=1&step=prepare&tab=prepare`, {
  waitUntil: "networkidle",
});
await page.waitForTimeout(600);
await shot("08-demo-path.png");

await browser.close();
console.log("done");
