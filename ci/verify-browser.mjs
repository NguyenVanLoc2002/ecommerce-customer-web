import assert from 'node:assert/strict';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const require = createRequire(import.meta.url);
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const lock = readJson(new URL('../package-lock.json', import.meta.url));
const core = require('playwright-core/package.json');
assert.equal(core.version, lock.packages['node_modules/playwright-core'].version);
const registry = readJson(new URL('../node_modules/playwright-core/browsers.json', import.meta.url)).browsers;
const lockedChromium = registry.find(({ name }) => name === 'chromium');
const lockedFfmpeg = registry.find(({ name }) => name === 'ffmpeg');

const scratch = await mkdtemp(join(tmpdir(), 'customer-browser-'));
try {
  const browser = await chromium.launch();
  try {
    assert.equal(browser.version(), lockedChromium.browserVersion);
    console.log(`Playwright ${core.version}, Chromium ${browser.version()} (revision ${lockedChromium.revision})`);
    const context = await browser.newContext({ recordVideo: { dir: scratch, size: { width: 320, height: 240 } } });
    const page = await context.newPage();
    await page.setContent('<main>Browser encoder check</main>');
    const video = page.video();
    assert.ok(video);
    await context.close();
    assert.ok((await stat(await video.path())).size > 0, 'Expected FFmpeg to encode a nonempty video');
    console.log(`Playwright FFmpeg revision ${lockedFfmpeg.revision} encoded video`);
  } finally {
    await browser.close();
  }
} finally {
  await rm(scratch, { recursive: true, force: true });
}
