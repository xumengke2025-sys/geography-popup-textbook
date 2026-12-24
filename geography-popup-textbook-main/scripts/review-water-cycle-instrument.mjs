import assert from 'node:assert/strict';
import { mkdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const url = process.argv[2] || 'http://127.0.0.1:4183';
const dir = resolve('_render-temp/water-cycle-instrument');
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

  await page.goto(url + '/?3d&inspect&figure=water', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.textbookDebug?.museum && !window.textbookDiagnostics.figureBusy, null, { timeout: 90000 });
  const frames = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  const shot = async name => {
    await frames();
    const out = join(dir, name + '.png');
    await page.screenshot({ path: out });
    assert((await stat(out)).size > 20_000, `Empty screenshot ${out}`);
  };

  const setCyclePhase = async (label, pVal) => {
    const btn = page.locator(`button:has-text("${label}")`).first();
    if (await btn.isVisible().catch(() => false)) await btn.click();
    await page.locator('#phase').evaluate((input, val) => {
      input.value = String(val);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }, pVal);
    await page.waitForTimeout(260);
    return page.evaluate(() => {
      const sc = window.textbookDebug.museum.scene;
      return {
        cursorX: sc.getObjectByName('WATER_Cursor')?.position?.x,
        landCloudVis: sc.getObjectByName('WATER_LandCloud')?.visible,
        seaCloudVis: sc.getObjectByName('WATER_SeaCloud')?.visible,
      };
    });
  };

  const sBigCloud = await setCyclePhase('海陆间循环', 480);
  await shot('detail');
  const sLandCloud = await setCyclePhase('陆地内循环', 520);
  await shot('land');
  const sSeaCloud = await setCyclePhase('海上内循环', 520);
  await shot('sea');
  const sEnd = await setCyclePhase('海陆间循环', 1000);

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

  assert.deepEqual(check.footprint, [0.168, 0.098]);
  assert.equal(check.side, 'right');
  assert.ok(sBigCloud.landCloudVis && !sBigCloud.seaCloudVis, 'Land cloud should appear in 海陆间循环 condensation');
  assert.ok(sLandCloud.landCloudVis && !sLandCloud.seaCloudVis, 'Land cloud should appear in 陆地内循环');
  assert.ok(sSeaCloud.seaCloudVis && !sSeaCloud.landCloudVis, 'Sea cloud should appear in 海上内循环');
  assert.ok(sEnd.cursorX - sBigCloud.cursorX > 0.03, 'Water slider cursor did not advance across phase');
  assert.equal(external.length, 0, `External requests: ${external.join(', ')}`);
  assert.equal(errors.length, 0, `Errors occurred: ${errors.join('; ')}`);
  console.log('WATER CYCLE REVIEW PASSED:', JSON.stringify({ check, sBigCloud, sLandCloud, sSeaCloud, sEnd }));
} finally {
  await browser.close();
}
