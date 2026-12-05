import { chromium } from "@playwright/test";
import fs from "fs";
import path from "path";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const OUT = process.env.OUT_DIR || "/cursor/stores/self/media/final-ui-refine";

fs.mkdirSync(OUT, { recursive: true });

async function shot(page, name) {
  const file = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: file, fullPage: true });
  console.log("saved", file);
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });

  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await shot(page, "01-login");

  const demo = page.getByRole("button", { name: /enter demo|try demo|demo workspace/i });
  if (await demo.count()) {
    await demo.first().click();
  } else {
    // fallback: form submit labeled demo
    const alt = page.locator("form").filter({ hasText: /demo/i }).locator("button").first();
    await alt.click();
  }
  await page.waitForURL(/overview|opportunities|onboarding/, { timeout: 30000 });
  await page.waitForTimeout(800);

  // Ensure overview
  await page.goto(`${BASE}/overview`, { waitUntil: "networkidle" });
  await page.waitForTimeout(500);
  await shot(page, "02-overview");

  await page.goto(`${BASE}/opportunities`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  await shot(page, "03-pipeline");

  // Open first kanban card detail panel
  const card = page.locator('[role="button"]').filter({ hasText: /SAM\.gov|DEMO-SAM/i }).first();
  if (await card.count()) {
    await card.click();
    await page.waitForTimeout(600);
    await page.getByText("Opportunity detail").waitFor({ timeout: 5000 }).catch(() => {});
    await shot(page, "04-pipeline-detail");
  }

  await page.goto(`${BASE}/opportunities/discover`, { waitUntil: "networkidle" });
  await page.waitForTimeout(500);
  await shot(page, "05-discover");

  await page.goto(`${BASE}/projects`, { waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  await shot(page, "06-projects");

  await page.goto(`${BASE}/people`, { waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  await shot(page, "07-people");

  await page.goto(`${BASE}/packages`, { waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  await shot(page, "08-packages");

  await page.goto(`${BASE}/assistant`, { waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  await shot(page, "09-assistant");

  // Count opportunity cards / KPI text for seed verification
  await page.goto(`${BASE}/opportunities`, { waitUntil: "networkidle" });
  const body = await page.locator("main").innerText();
  const totalMatch = body.match(/Total Opportunities[\s\S]{0,40}?(\d+)/i);
  console.log("kpi_total_hint", totalMatch?.[1] || "n/a");
  console.log("body_snippet", body.slice(0, 400).replace(/\n/g, " | "));

  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
