import assert from 'node:assert/strict';
import { mkdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const url = process.argv[2] || 'http://127.0.0.1:4183';
const dir = resolve('_render-temp/karst-instrument');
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

  await page.goto(url + '/?3d&inspect&figure=karst', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.textbookDebug?.museum && !window.textbookDiagnostics.figureBusy, null, { timeout: 90000 });
  const frames = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  const shot = async name => {
    await frames();
    const out = join(dir, name + '.png');
    await page.screenshot({ path: out });
    assert((await stat(out)).size > 20_000, `Empty screenshot ${out}`);
  };

  await page.locator('#phase').evaluate(input => {
    input.value = '550';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(350);
  await shot('detail');

  await page.keyboard.press('Enter');
  await page.waitForTimeout(450);
  await shot('book');

  await page.keyboard.press('Enter');
  await page.waitForTimeout(450);

  // Verify monotonic height dissolution on Runnel (`溶沟`) from phase 0 -> phase 0.85
  const hAt0 = await page.evaluate(() => {
    const pos = window.textbookDebug.museum.scene.getObjectByName('KARST_Rock_0').geometry.attributes.position;
    let sumY = 0;
    for (let i = 0; i < pos.count; i++) sumY += pos.getY(i);
    return sumY / pos.count;
  });

  const states = {};
  const specs = [
    [0, '溶沟', 'runnel'],
    [1, '洼地', 'doline'],
    [2, '峰丛', 'cluster'],
    [3, '峰林', 'forest'],
    [4, '孤峰', 'tower'],
    [5, '残丘', 'hill'],
  ];
  for (const [idx, label, tag] of specs) {
    const btn = page.locator(`button:has-text("${label}")`).first();
    if (await btn.isVisible().catch(() => false)) {
      await btn.click();
    }
    await page.locator('#phase').evaluate(input => {
      input.value = '650';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.waitForTimeout(240);
    await shot(tag);
    states[tag] = await page.evaluate(sel => {
      const sc = window.textbookDebug.museum.scene;
      const pos = sc.getObjectByName(`KARST_Rock_${sel}`).geometry.attributes.position;
      let sumY = 0;
      for (let i = 0; i < pos.count; i++) sumY += pos.getY(i);
      return {
        visibleSpecimens: [0, 1, 2, 3, 4, 5].map(i => sc.getObjectByName(`KARST_Specimen_${i}`)?.visible),
        meanY: sumY / pos.count,
        valveZ: sc.getObjectByName('KARST_Valve')?.rotation?.z,
        dialY: sc.getObjectByName('KARST_DialPointer')?.rotation?.y,
        keyY: sc.getObjectByName(`KARST_Key_${sel}`)?.position?.y,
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

  assert.deepEqual(check.footprint, [0.166, 0.098]);
  assert.equal(check.side, 'right');
  for (const [, , tag] of specs) {
    const idx = specs.findIndex(s => s[2] === tag);
    assert.deepEqual(states[tag].visibleSpecimens, [0, 1, 2, 3, 4, 5].map(i => i === idx));
  }
  assert.ok(states.runnel.meanY < hAt0, `Karst runnel did not dissolve lower (${states.runnel.meanY} vs ${hAt0})`);
  assert.ok(states.runnel.valveZ > 5, 'Valve did not rotate');
  assert.equal(external.length, 0, `External requests: ${external.join(', ')}`);
  assert.equal(errors.length, 0, `Errors occurred: ${errors.join('; ')}`);
  console.log('KARST REVIEW PASSED:', JSON.stringify({ check, hAt0, states }));
} finally {
  await browser.close();
}
