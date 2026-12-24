import assert from 'node:assert/strict';
import { mkdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const url = process.argv[2] || 'http://127.0.0.1:4183';
const dir = resolve('_render-temp/strata-instrument');
await mkdir(join(dir, 'tmp'), { recursive: true });
for (const key of ['TEMP', 'TMP', 'TMPDIR']) process.env[key] = join(dir, 'tmp');

const browser = await chromium.launch({ channel: 'msedge' });
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, reducedMotion: 'reduce' });
  const errors = [];
  const external = [];
  page.on('pageerror', e => { errors.push(e.message); console.error('PAGEERROR:', e.message); });
  page.on('console', m => { if (m.type() === 'error') { errors.push(m.text()); console.error('CONSOLE:', m.text()); } });
  page.on('request', req => {
    const u = req.url();
    if (/^https?:/i.test(u) && !u.startsWith(url)) external.push(u);
  });

  await page.goto(url + '/?3d&inspect&figure=history', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.textbookDebug?.museum && !window.textbookDiagnostics.figureBusy, null, { timeout: 90000 });
  const frames = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  const shot = async name => {
    await frames();
    const out = join(dir, name + '.png');
    await page.screenshot({ path: out });
    assert((await stat(out)).size > 20_000, `Empty screenshot ${out}`);
  };

  const readPose = async () => page.evaluate(() => {
    const sc = window.textbookDebug.museum.scene;
    return {
      layer2Y: sc.getObjectByName('STRATA_Layer_2')?.position?.y,
      layer0Y: sc.getObjectByName('STRATA_Layer_0')?.position?.y,
      wire0Vis: sc.getObjectByName('STRATA_Wire_0')?.visible,
      wire1Vis: sc.getObjectByName('STRATA_Wire_1')?.visible,
    };
  });

  const stacked = await readPose();
  await shot('detail');

  await page.locator('button:has-text("分层查看")').first().click();
  await page.locator('#phase').evaluate(input => {
    input.value = '1000';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(300);
  const separated = await readPose();
  await shot('separated');

  await page.keyboard.press('Enter');
  await page.waitForTimeout(450);
  await shot('book');

  const check = await page.evaluate(() => {
    const m = window.textbookDebug.museum;
    return {
      footprint: m.scene.getObjectByName('WalnutBase')?.userData?.footprint,
      side: m.side,
    };
  });

  assert.deepEqual(check.footprint, [0.168, 0.094]);
  assert.equal(check.side, 'right');
  assert.ok(stacked.layer2Y < 0.001, 'Stacked bed A-upper should start at offsetY = 0');
  assert.ok(separated.layer2Y > 0.015, `Separated bed A-upper did not lift vertically: ${separated.layer2Y}`);
  assert.ok(separated.wire0Vis && separated.wire1Vis, 'Correlation brass sight-rods must be visible');
  assert.equal(external.length, 0, `External requests: ${external.join(', ')}`);
  assert.equal(errors.length, 0, `Errors occurred: ${errors.join('; ')}`);
  console.log('STRATA REVIEW PASSED:', JSON.stringify({ check, stacked, separated }));
} finally {
  await browser.close();
}
