import assert from 'node:assert/strict';
import { mkdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const url = process.argv[2] || 'http://127.0.0.1:4183';
const dir = resolve('_render-temp/river-instrument');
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

  await page.goto(url + '/?3d&inspect&figure=river', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.textbookDebug?.museum && !window.textbookDiagnostics.figureBusy, null, { timeout: 90000 });
  const frames = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  const shot = async name => {
    await frames();
    const out = join(dir, name + '.png');
    await page.screenshot({ path: out });
    assert((await stat(out)).size > 20_000, `Empty screenshot ${out}`);
  };

  const setPhase = async p => {
    await page.locator('#phase').evaluate((input, val) => {
      input.value = String(val);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }, p);
    await page.waitForTimeout(260);
    return page.evaluate(() => {
      const sc = window.textbookDebug.museum.scene;
      return {
        cursorX: sc.getObjectByName('RIVER_Cursor')?.position?.x,
        crankX: sc.getObjectByName('RIVER_Crank')?.rotation?.x,
        pinVis: sc.getObjectByName('RIVER_NeckPin')?.visible,
        ringVis: sc.getObjectByName('RIVER_LakeRing')?.visible,
      };
    });
  };

  const sMeander = await setPhase(120);
  await shot('detail');
  const sBreach = await setPhase(560);
  await shot('breach');
  const sOxbow = await setPhase(950);
  await shot('oxbow');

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
  assert.equal(check.side, 'left');
  assert.ok(sMeander.pinVis && !sMeander.ringVis, 'Neck pin should be visible during meander');
  assert.ok(!sOxbow.pinVis && sOxbow.ringVis, 'Oxbow ring caliper should show once cutoff isolates');
  assert.ok(sOxbow.cursorX - sMeander.cursorX > 0.04, 'Survey vernier cursor did not advance across phase rail');
  assert.equal(external.length, 0, `External requests: ${external.join(', ')}`);
  assert.equal(errors.length, 0, `Errors occurred: ${errors.join('; ')}`);
  console.log('RIVER REVIEW PASSED:', JSON.stringify({ check, sMeander, sBreach, sOxbow }));
} finally {
  await browser.close();
}
