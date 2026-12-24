import assert from 'node:assert/strict';
import { mkdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const url = process.argv[2] || 'http://127.0.0.1:4183';
const dir = resolve('_render-temp/breeze-instrument');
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

  await page.goto(url + '/?3d&inspect&figure=breeze', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.textbookDebug?.museum && !window.textbookDiagnostics.figureBusy, null, { timeout: 90000 });
  const frames = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  const shot = async name => {
    await frames();
    const out = join(dir, name + '.png');
    await page.screenshot({ path: out });
    assert((await stat(out)).size > 20_000, `Empty screenshot ${out}`);
  };

  const setStop = async (label, pVal) => {
    const btn = page.locator(`button:has-text("${label}")`).first();
    if (await btn.isVisible().catch(() => false)) await btn.click();
    await page.locator('#phase').evaluate((input, val) => {
      input.value = String(val);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }, pVal);
    await page.waitForTimeout(650);
    return page.evaluate(() => {
      const sc = window.textbookDebug.museum.scene;
      return {
        flagRotY: sc.getObjectByName('BREEZE_Flag')?.rotation?.y,
        solarRotZ: sc.getObjectByName('BREEZE_SolarArm')?.rotation?.z,
        mercLandScaleY: sc.getObjectByName('BREEZE_MercuryLand')?.scale?.y,
        mercSeaScaleY: sc.getObjectByName('BREEZE_MercurySea')?.scale?.y,
        noteVisible: !document.getElementById('process-note')?.hidden,
        noteTitle: document.getElementById('process-title')?.textContent,
      };
    });
  };

  const sDay = await setStop('白天', 500);
  await shot('detail');
  const sNight = await setStop('夜晚', 0);
  await shot('night');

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
  assert.ok(sDay.noteVisible && sDay.noteTitle === '海风吹向陆地', `Day process note wrong: ${JSON.stringify(sDay)}`);
  assert.ok(sNight.noteVisible && sNight.noteTitle === '陆风吹向海洋', `Night process note wrong: ${JSON.stringify(sNight)}`);
  assert.ok(Math.abs(sDay.flagRotY - Math.PI) < 0.05 && Math.abs(sNight.flagRotY) < 0.05, 'Flag did not flip between sea & land breeze');
  assert.ok(sNight.mercLandScaleY > sDay.mercLandScaleY + 0.3, 'Land mercury pressure column must be taller at night');
  assert.equal(external.length, 0, `External requests: ${external.join(', ')}`);
  assert.equal(errors.length, 0, `Errors occurred: ${errors.join('; ')}`);
  console.log('BREEZE REVIEW PASSED:', JSON.stringify({ check, sDay, sNight }));
} finally {
  await browser.close();
}
