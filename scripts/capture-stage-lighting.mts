/**
 * Captures verification screenshots for the editor viewport.
 * Usage: npx tsx scripts/capture-stage-lighting.mts [baseUrl]
 */
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const baseUrl = process.argv[2] ?? "http://localhost:3010";
const outDir = "/opt/cursor/artifacts";

async function dismissSafety(page: import("playwright").Page) {
  const understood = page.getByRole("button", { name: /i understand/i });
  if (await understood.isVisible().catch(() => false)) {
    await understood.click();
  }
}

async function openWarehouseEditor(page: import("playwright").Page) {
  await page.goto(`${baseUrl}/`, { waitUntil: "networkidle" });
  await dismissSafety(page);
  await page.getByRole("button", { name: /create project/i }).click();
  await page.waitForURL(/\/editor\//, { timeout: 120_000 });
  await page.waitForTimeout(2000);
}

async function settleViewport(page: import("playwright").Page) {
  await page.waitForTimeout(3500);
}

async function clickCamera(page: import("playwright").Page, label: string) {
  await page.evaluate((cameraLabel) => {
    const target = cameraLabel.toLowerCase();
    const button = [...document.querySelectorAll("button")].find(
      (node) => node.textContent?.trim().toLowerCase() === target,
    );
    button?.click();
  }, label);
  await page.waitForTimeout(1200);
}

async function main() {
  await mkdir(outDir, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on("console", (msg) => {
    const text = msg.text();
    if (/webgl|shader|error/i.test(text) && msg.type() === "error") {
      console.error("[page]", text);
    }
  });
  await openWarehouseEditor(page);
  await settleViewport(page);
  await clickCamera(page, "Persp");
  await page.screenshot({ path: `${outDir}/stage-lighting-wide.png` });
  await clickCamera(page, "Side");
  await page.screenshot({ path: `${outDir}/stage-lighting-close.png` });
  await browser.close();
  console.log(`Saved wide and close screenshots to ${outDir}`);
}

await main();