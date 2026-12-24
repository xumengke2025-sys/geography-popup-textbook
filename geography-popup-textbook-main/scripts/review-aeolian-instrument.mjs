import assert from 'node:assert/strict';
import { mkdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const url = process.argv[2] || 'http://127.0.0.1:4183';
const dir = resolve('_render-temp/aeolian-instrument');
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

  await page.goto(url + '/?3d&inspect&figure=aeolian', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.textbookDebug?.museum && !window.textbookDiagnostics.figureBusy, null, { timeout: 90000 });
  const frames = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  const shot = async name => {
    await frames();
    const out = join(dir, name + '.png');
    await page.screenshot({ path: out });
    assert((await stat(out)).size > 20_000, `Empty screenshot ${out}`);
  };

  await page.locator('#phase').evaluate(input => {
    input.value = '750';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(450);
  await shot('detail');

  await page.keyboard.press('Enter');
  await page.waitForTimeout(450);
  await shot('book');

  await page.keyboard.press('Enter');
  await page.waitForTimeout(450);

  const states = {};
  for (const [idx, label, tag] of [[0, '风蚀蘑菇', 'mushroom'], [1, '雅丹', 'yardang'], [2, '新月形沙丘', 'barchan'], [3, '植被固沙', 'stabilized']]) {
    const btn = page.locator(`button:has-text("${label}")`).first();
    if (await btn.isVisible().catch(() => false)) {
      await btn.click();
    }
    await page.locator('#phase').evaluate(input => {
      input.value = '750';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.waitForTimeout(220);
    await shot(tag);
    states[tag] = await page.evaluate(sel => {
      const sc = window.textbookDebug.museum.scene;
      return {
        visibleSpecimens: [0, 1, 2, 3].map(i => sc.getObjectByName(`AEOLIAN_Specimen_${i}`)?.visible),
        keyY: sc.getObjectByName(`AEOLIAN_Key_${sel}`)?.position?.y,
        crankX: sc.getObjectByName('AEOLIAN_Crank')?.rotation?.x,
        impellerZ: sc.getObjectByName('AEOLIAN_Impeller')?.rotation?.z,
        gaugeY: sc.getObjectByName('AEOLIAN_AnemoPointer')?.rotation?.y,
      };
    }, idx);
  }

  const check = await page.evaluate(() => {
    const m = window.textbookDebug.museum;
    return {
      footprint: m.scene.getObjectByName('WalnutBase')?.userData?.footprint,
      side: m.side,
      pages: window.textbookDiagnostics.pages,
    };
  });

  assert.deepEqual(check.footprint, [0.164, 0.092]);
  assert.equal(check.side, 'right');
  assert.deepEqual(states.mushroom.visibleSpecimens, [true, false, false, false]);
  assert.deepEqual(states.yardang.visibleSpecimens, [false, true, false, false]);
  assert.deepEqual(states.barchan.visibleSpecimens, [false, false, true, false]);
  assert.deepEqual(states.stabilized.visibleSpecimens, [false, false, false, true]);
  assert.ok(states.mushroom.crankX > 10 && Math.abs(states.mushroom.impellerZ) > 10, 'Crank and impeller did not rotate');
  assert.equal(external.length, 0, `External requests: ${external.join(', ')}`);
  assert.equal(errors.length, 0, `Errors occurred: ${errors.join('; ')}`);
  console.log('AEOLIAN REVIEW PASSED:', JSON.stringify({ check, states }));
} finally {
  await browser.close();
}
