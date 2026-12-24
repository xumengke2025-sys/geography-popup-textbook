import assert from 'node:assert/strict';
import { mkdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const url = process.argv[2] || 'http://127.0.0.1:4183';
const dir = resolve('_render-temp/typhoon-instrument');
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

  await page.goto(url + '/?3d&inspect&figure=typhoon', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.textbookDebug?.museum && !window.textbookDiagnostics.figureBusy, null, { timeout: 90000 });
  const frames = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  const shot = async name => {
    await frames();
    const out = join(dir, name + '.png');
    await page.screenshot({ path: out });
    assert((await stat(out)).size > 20_000, `Empty screenshot ${out}`);
  };

  const setStop = async label => {
    const btn = page.locator(`button:has-text("${label}")`).first();
    if (await btn.isVisible().catch(() => false)) await btn.click();
    await page.waitForTimeout(300);
    return page.evaluate(() => {
      const sc = window.textbookDebug.museum.scene;
      return {
        cursorX: sc.getObjectByName('TYPHOON_Cursor')?.position?.x,
        crankX: sc.getObjectByName('TYPHOON_Crank')?.rotation?.x,
        eyeArrowVis: sc.getObjectByName('TYPHOON_Arrow_eye-descent')?.visible,
        inflowArrowVis: sc.getObjectByName('TYPHOON_Arrow_column-0-inflow')?.visible,
      };
    });
  };

  const sInflow = await setStop('低层辐合');
  await shot('detail');
  const sAscent = await setStop('眼墙上升');
  await shot('ascent');
  const sOutflow = await setStop('高空辐散');
  await shot('outflow');
  const sEye = await setStop('眼内下沉');
  await shot('eye');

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
  assert.ok(sInflow.inflowArrowVis && !sInflow.eyeArrowVis, 'Only inflow should be revealed at stage 0');
  assert.ok(sEye.eyeArrowVis, 'Eye subsidence arrow must reveal in 眼内下沉 stage');
  assert.ok(sEye.cursorX - sInflow.cursorX > 0.05, 'Typhoon slider carriage did not advance');
  assert.equal(external.length, 0, `External requests: ${external.join(', ')}`);
  assert.equal(errors.length, 0, `Errors occurred: ${errors.join('; ')}`);
  console.log('TYPHOON REVIEW PASSED:', JSON.stringify({ check, sInflow, sAscent, sOutflow, sEye }));
} finally {
  await browser.close();
}
