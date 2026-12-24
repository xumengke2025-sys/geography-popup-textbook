import assert from 'node:assert/strict';
import { mkdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const url = process.argv[2] || 'http://127.0.0.1:4183';
const dir = resolve('_render-temp/salinity-instrument');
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

  await page.goto(url + '/?3d&inspect&figure=salinity', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.textbookDebug?.museum && !window.textbookDiagnostics.figureBusy, null, { timeout: 90000 });
  const frames = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  const shot = async name => {
    await frames();
    const out = join(dir, name + '.png');
    await page.screenshot({ path: out });
    assert((await stat(out)).size > 20_000, `Empty screenshot ${out}`);
  };

  const setModePhase = async (label, pVal) => {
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
        floatY: sc.getObjectByName('SAL_Float')?.position?.y,
        dialRotY: sc.getObjectByName('SAL_DialPointer')?.rotation?.y,
        plugVis: sc.getObjectByName('SAL_Plug')?.visible,
        src0Vis: sc.getObjectByName('SAL_Source_0')?.visible,
        src1Vis: sc.getObjectByName('SAL_Source_1')?.visible,
        src2Vis: sc.getObjectByName('SAL_Source_2')?.visible,
      };
    });
  };

  const sEvap0 = await setModePhase('蒸发增强', 0);
  await shot('detail');
  const sEvap1 = await setModePhase('蒸发增强', 1000);
  await shot('evap');
  const sRain1 = await setModePhase('降水增多', 1000);
  await shot('rain');
  const sRiver1 = await setModePhase('河流注入', 1000);
  await shot('river');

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
  assert.ok(sEvap1.floatY < sEvap0.floatY - 0.004, 'Evaporation must lower brine float level');
  assert.ok(sRain1.floatY > sEvap0.floatY + 0.004, 'Precipitation must raise brine float level');
  assert.ok(sEvap1.dialRotY < -0.5 && sRain1.dialRotY > 0.5, 'Salinometer dial needle must deflect opposite directions');
  assert.ok(sEvap1.plugVis && sRain1.plugVis && !sRiver1.plugVis, 'Inlet plug should remove only during 河流注入');
  assert.equal(external.length, 0, `External requests: ${external.join(', ')}`);
  assert.equal(errors.length, 0, `Errors occurred: ${errors.join('; ')}`);
  console.log('SALINITY REVIEW PASSED:', JSON.stringify({ check, sEvap0, sEvap1, sRain1, sRiver1 }));
} finally {
  await browser.close();
}
