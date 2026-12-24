import assert from 'node:assert/strict';
import { mkdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const url = process.argv[2] || 'http://127.0.0.1:4183';
const dir = resolve('_render-temp/atmosphere-instrument');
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

  await page.goto(url + '/?3d&inspect&figure=atmosphere', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.textbookDebug?.museum && !window.textbookDiagnostics.figureBusy, null, { timeout: 90000 });
  const frames = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  const shot = async name => {
    await frames();
    const out = join(dir, name + '.png');
    await page.screenshot({ path: out });
    assert((await stat(out)).size > 20_000, `Empty screenshot ${out}`);
  };

  await page.waitForTimeout(300);
  await shot('detail');

  await page.keyboard.press('Enter');
  await page.waitForTimeout(450);
  await shot('book');

  await page.keyboard.press('Enter');
  await page.waitForTimeout(450);

  const states = {};
  for (const [idx, label, tag] of [[0, '对流层', 'troposphere'], [1, '平流层', 'stratosphere'], [2, '高层大气', 'upper']]) {
    const btn = page.locator(`button:has-text("${label}")`).first();
    if (await btn.isVisible().catch(() => false)) {
      await btn.click();
    }
    await page.waitForTimeout(240);
    await shot(tag);
    states[tag] = await page.evaluate(sel => {
      const sc = window.textbookDebug.museum.scene;
      return {
        carriageY: sc.getObjectByName('ATMOS_ProbeCarriage')?.position?.y,
        beadX: sc.getObjectByName('ATMOS_TempBead')?.position?.x,
        beadY: sc.getObjectByName('ATMOS_TempBead')?.position?.y,
        hwX: sc.getObjectByName('ATMOS_Handwheel')?.rotation?.x,
        ptrY: sc.getObjectByName('ATMOS_TempPointer')?.rotation?.y,
        keyY: sc.getObjectByName(`ATMOS_Key_${sel}`)?.position?.y,
      };
    }, idx);
  }

  const check = await page.evaluate(() => {
    const m = window.textbookDebug.museum;
    return {
      footprint: m.scene.getObjectByName('WalnutBase')?.userData?.footprint,
      side: m.side,
    };
  });

  assert.deepEqual(check.footprint, [0.160, 0.094]);
  assert.equal(check.side, 'right');
  assert.ok(states.troposphere.carriageY < states.stratosphere.carriageY && states.stratosphere.carriageY < states.upper.carriageY, 'Sounding carriage did not ascend across layers');
  assert.ok(states.upper.beadX !== states.stratosphere.beadX, 'Temperature bead failed to track curve');
  assert.equal(external.length, 0, `External requests: ${external.join(', ')}`);
  assert.equal(errors.length, 0, `Errors occurred: ${errors.join('; ')}`);
  console.log('ATMOSPHERE REVIEW PASSED:', JSON.stringify({ check, states }));
} finally {
  await browser.close();
}
