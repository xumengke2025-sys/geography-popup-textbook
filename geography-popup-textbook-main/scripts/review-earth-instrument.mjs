import assert from 'node:assert/strict';
import { mkdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const url = process.argv[2] || 'http://127.0.0.1:4183';
const dir = resolve('_render-temp/earth-instrument');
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

  await page.goto(url + '/?3d&inspect&figure=earth', { waitUntil: 'domcontentloaded' });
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
  for (const [idx, label, tag] of [[0, '完整', 'all'], [1, '地壳', 'crust'], [2, '地幔', 'mantle'], [3, '地核', 'core']]) {
    const btn = page.locator(`button:has-text("${label}")`).first();
    if (await btn.isVisible().catch(() => false)) {
      await btn.click();
    }
    await page.waitForTimeout(260);
    await shot(tag);
    states[tag] = await page.evaluate(sel => {
      const sc = window.textbookDebug.museum.scene;
      const crust = sc.getObjectByName('EARTH_Crust');
      const mantle = sc.getObjectByName('EARTH_Mantle');
      const outerCore = sc.getObjectByName('EARTH_OuterCore');
      const innerCore = sc.getObjectByName('EARTH_InnerCore');
      const carriage = sc.getObjectByName('EARTH_Carriage');
      return {
        crustVis: crust?.visible,
        mantleVis: mantle?.visible,
        coreVis: outerCore?.visible && innerCore?.visible,
        crustX: crust?.position?.x,
        mantleX: mantle?.position?.x,
        carriageX: carriage?.position?.x,
        keyY: sc.getObjectByName(`EARTH_Key_${sel}`)?.position?.y,
        ptrY: sc.getObjectByName('EARTH_SelectorPointer')?.rotation?.y,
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

  assert.deepEqual(check.footprint, [0.164, 0.094]);
  assert.equal(check.side, 'left');
  assert.ok(states.all.crustVis && states.all.mantleVis && states.all.coreVis);
  assert.ok(states.crust.crustVis && states.crust.crustX > states.all.crustX + 0.04, 'Crust did not extract');
  assert.ok(!states.mantle.crustVis && states.mantle.mantleVis && states.mantle.mantleX > states.all.mantleX + 0.04, 'Mantle did not extract');
  assert.ok(!states.core.crustVis && !states.core.mantleVis && states.core.coreVis, 'Core view still shows outer shells');
  assert.equal(external.length, 0, `External requests: ${external.join(', ')}`);
  assert.equal(errors.length, 0, `Errors occurred: ${errors.join('; ')}`);
  console.log('EARTH REVIEW PASSED:', JSON.stringify({ check, states }));
} finally {
  await browser.close();
}
