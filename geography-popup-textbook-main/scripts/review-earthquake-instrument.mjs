import assert from 'node:assert/strict';
import { mkdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const url = process.argv[2] || 'http://127.0.0.1:4183';
const dir = resolve('_render-temp/earthquake-instrument');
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

  await page.goto(url + '/?3d&inspect&figure=earthquake', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.textbookDebug?.museum && !window.textbookDiagnostics.figureBusy, null, { timeout: 90000 });
  const frames = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  const shot = async name => {
    await frames();
    const out = join(dir, name + '.png');
    await page.screenshot({ path: out });
    assert((await stat(out)).size > 20_000, `Empty screenshot ${out}`);
  };

  await page.waitForTimeout(450);
  await shot('detail');

  await page.keyboard.press('Enter');
  await page.waitForTimeout(450);
  await shot('book');

  await page.keyboard.press('Enter');
  await page.waitForTimeout(450);

  // Switch to `震后预警` (far warning) and inspect lead time + shaking states
  const warnBtn = page.locator('button:has-text("震后预警")').first();
  if (await warnBtn.isVisible().catch(() => false)) {
    await warnBtn.click();
  }
  await page.locator('#phase').evaluate(input => {
    input.value = '420';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(220);
  await shot('warning_lead');
  const leadCheck = await page.evaluate(() => {
    const sc = window.textbookDebug.museum.scene;
    return {
      plumbVisible: sc.getObjectByName('QUAKE_PlumbRod')?.visible,
      commVisible: sc.getObjectByName('QUAKE_CommArc')?.visible,
      drumX: sc.getObjectByName('QUAKE_Drum')?.rotation?.x,
      pVisible: sc.getObjectByName('QUAKE_PWaveFront')?.visible,
      sVisible: sc.getObjectByName('QUAKE_SWaveFront')?.visible,
    };
  });

  await page.locator('#phase').evaluate(input => {
    input.value = '800';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(220);
  await shot('warning_shake');
  const shakeCheck = await page.evaluate(() => {
    const sc = window.textbookDebug.museum.scene;
    return {
      drumX: sc.getObjectByName('QUAKE_Drum')?.rotation?.x,
      stylusZ: sc.getObjectByName('QUAKE_Stylus')?.rotation?.z,
    };
  });

  // Switch to `近场对照`
  const nearBtn = page.locator('button:has-text("近场对照")').first();
  if (await nearBtn.isVisible().catch(() => false)) {
    await nearBtn.click();
  }
  await page.locator('#phase').evaluate(input => {
    input.value = '300';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(220);
  await shot('near_hit');

  const check = await page.evaluate(() => {
    const m = window.textbookDebug.museum;
    return {
      footprint: m.scene.getObjectByName('WalnutBase')?.userData?.footprint,
      side: m.side,
      pages: window.textbookDiagnostics.pages,
    };
  });

  assert.deepEqual(check.footprint, [0.164, 0.094]);
  assert.equal(check.side, 'right');
  assert.equal(leadCheck.plumbVisible, false, 'Plumb rod should hide in warning view');
  assert.equal(leadCheck.commVisible, true, 'Comm arc should appear after P-wave detection');
  assert.ok(shakeCheck.drumX > leadCheck.drumX, 'Seismograph drum did not advance');
  assert.equal(external.length, 0, `External requests: ${external.join(', ')}`);
  assert.equal(errors.length, 0, `Errors occurred: ${errors.join('; ')}`);
  console.log('EARTHQUAKE REVIEW PASSED:', JSON.stringify({ check, leadCheck, shakeCheck }));
} finally {
  await browser.close();
}
