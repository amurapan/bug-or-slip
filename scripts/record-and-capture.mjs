import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const PROD_URL = 'https://bug-or-slip.vercel.app';
const SCREENSHOTS_DIR = resolve(process.cwd(), 'submission/screenshots');
const VIDEO_TMP_DIR = resolve(process.cwd(), 'submission/video-raw');

mkdirSync(SCREENSHOTS_DIR, { recursive: true });
mkdirSync(VIDEO_TMP_DIR, { recursive: true });

async function main() {
  const browser = await chromium.launch({
    executablePath: '/run/current-system/sw/bin/google-chrome-stable',
  });

  // 1. Clean desktop verification + screenshots
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();
  const consoleErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

  await page.goto(PROD_URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await page.screenshot({ path: resolve(SCREENSHOTS_DIR, '01-home-evidence.png') });

  // Preset 2: Says one thing, does another
  await page.getByRole('button', { name: 'Says one thing, does another' }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: resolve(SCREENSHOTS_DIR, '03-words-disagree.png') });

  // Preset 3: Just slips
  await page.getByRole('button', { name: 'Just slips' }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: resolve(SCREENSHOTS_DIR, '04-just-slips.png') });

  // Try to fool it -> Confirmed
  await page.getByRole('button', { name: 'Run hidden rule' }).click();
  await page.waitForTimeout(400);
  for (let i = 0; i < 6; i++) {
    const btn = page.getByRole('button', { name: 'Let simulated child answer' });
    if (await btn.isVisible()) {
      await btn.click();
      await page.waitForTimeout(350);
    } else {
      break;
    }
  }
  await page.waitForTimeout(1000);
  await page.screenshot({ path: resolve(SCREENSHOTS_DIR, '05-try-to-fool-it.png') });

  // Confirmed view on preset 4 (Two bugs at once -> verify)
  await page.getByRole('button', { name: 'Two bugs at once' }).click();
  await page.waitForTimeout(500);
  const verifyInput = page.locator('#verify-ans');
  if (await verifyInput.isVisible()) {
    // Click predicted answer or read it
    const text = await page.locator('text=/locked at \\d+/').textContent();
    const m = text?.match(/locked at (\d+)/);
    if (m) {
      await verifyInput.fill(m[1]);
      await page.getByRole('button', { name: 'Verify' }).click();
      await page.waitForTimeout(1500);
    }
  }
  await page.screenshot({ path: resolve(SCREENSHOTS_DIR, '02-confirmed-diagnosis.png') });

  // Mobile 360px check
  await page.setViewportSize({ width: 360, height: 800 });
  await page.waitForTimeout(300);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth
  );
  console.log('Mobile 360px overflow:', overflow);
  console.log('Production console errors:', consoleErrors);

  await context.close();

  // 2. Record 1920x1080 video walkthrough for ffmpeg assembly
  const videoCtx = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    recordVideo: { dir: VIDEO_TMP_DIR, size: { width: 1920, height: 1080 } },
  });
  const vpage = await videoCtx.newPage();
  await vpage.goto(PROD_URL, { waitUntil: 'networkidle' });
  await vpage.waitForTimeout(2500);

  // Show 50-38=28 -> expand crossed-out rules
  const showCrossed = vpage.getByRole('button', { name: /crossed-out rules/ });
  if (await showCrossed.isVisible()) {
    await showCrossed.click();
    await vpage.waitForTimeout(2000);
  }

  // Click Two bugs at once and verify locked prediction -> Confirmed
  await vpage.getByRole('button', { name: 'Two bugs at once' }).click();
  await vpage.waitForTimeout(2000);
  const vVerify = vpage.locator('#verify-ans');
  if (await vVerify.isVisible()) {
    const text = await vpage.locator('text=/locked at \\d+/').textContent();
    const m = text?.match(/locked at (\d+)/);
    if (m) {
      await vVerify.fill(m[1]);
      await vpage.waitForTimeout(800);
      await vpage.getByRole('button', { name: 'Verify' }).click();
      await vpage.waitForTimeout(2500);
    }
  }

  // Says one thing, does another
  await vpage.getByRole('button', { name: 'Says one thing, does another' }).click();
  await vpage.waitForTimeout(2500);

  // Just slips
  await vpage.getByRole('button', { name: 'Just slips' }).click();
  await vpage.waitForTimeout(2500);

  await videoCtx.close();
  await browser.close();
  console.log('Done capturing screenshots and raw video.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
