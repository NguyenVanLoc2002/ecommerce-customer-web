import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from '@playwright/test';

const require = createRequire(import.meta.url);
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const lock = readJson(new URL('../package-lock.json', import.meta.url));
const core = require('playwright-core/package.json');
assert.equal(core.version, lock.packages['node_modules/playwright-core'].version);
const registry = readJson(new URL('../node_modules/playwright-core/browsers.json', import.meta.url)).browsers;
const lockedChromium = registry.find(({ name }) => name === 'chromium');
const browser = await chromium.launch();
try {
  assert.equal(browser.version(), lockedChromium.browserVersion);
  console.log(`Playwright ${core.version}, Chromium ${browser.version()} (revision ${lockedChromium.revision})`);
} finally {
  await browser.close();
}
const installed = execFileSync('npx', ['--no-install', 'playwright', 'install', '--dry-run', 'chromium'], { encoding: 'utf8' });
const ffmpeg = installed.match(/^Install location:\s*(.+[/\\]ffmpeg-\d+)\s*$/m)?.[1];
assert.ok(ffmpeg, 'Expected Playwright FFmpeg install path');
assert.match(execFileSync(`${ffmpeg}/ffmpeg-linux`, ['-version'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }), /ffmpeg version/i);
console.log(`Playwright FFmpeg ${ffmpeg.split('/').at(-1)} executable verified`);
