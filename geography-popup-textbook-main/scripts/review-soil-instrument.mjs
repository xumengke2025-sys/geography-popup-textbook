import assert from 'node:assert/strict';
import { mkdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const url = process.argv[2] || 'http://127.0.0.1:4183';
const dir = resolve('_render-temp/soil-instrument');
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

  await page.goto(url + '/?3d&inspect&figure=soil-composition', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.textbookDebug?.museum && !window.textbookDiagnostics.figureBusy, null, { timeout: 90000 });
  const frames = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  const shot = async name => {
    await frames();
    const out = join(dir, name + '.png');
    await page.screenshot({ path: out });
    assert((await stat(out)).size > 20_000, `Empty screenshot ${out}`);
  };

  // Inspect view (`detail`) and wide left-page spread (`book`)
  await page.waitForTimeout(500);
  await shot('detail');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(450);
  await shot('book');

  // Return to inspect view and verify 3 moisture states: 较干 (0), 适中 (1), 较湿 (2)
  await page.keyboard.press('Enter');
  await page.waitForTimeout(450);
  const needleAngles = [];
  for (const [label, outName] of [['较干', 'dry'], ['适中', 'mid'], ['较湿', 'wet']]) {
    const btn = page.locator(`button:has-text("${label}")`).first();
    if (await btn.isVisible().catch(() => false)) {
      await btn.click();
    }
    await page.waitForTimeout(200);
    await shot(outName);
    needleAngles.push(await page.evaluate(() => window.textbookDebug.museum.scene.getObjectByName('SOIL_GaugePointer')?.rotation.y));
  }

  // Test continuous phase infiltration scrub
  await page.locator('#phase').evaluate(input => {
    input.value = '750';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(200);
  await shot('phase_high');
  const scrubbedNeedle = await page.evaluate(() => window.textbookDebug.museum.scene.getObjectByName('SOIL_GaugePointer')?.rotation.y);

  const check = await page.evaluate(() => {
    const m = window.textbookDebug.museum;
    return {
      footprint: m.scene.getObjectByName('WalnutBase')?.userData?.footprint,
      side: m.side,
      pages: window.textbookDiagnostics.pages,
      hasSoil: !!m.scene.getObjectByName('SOIL_Block')?.material,
      plaques: [0, 1, 2, 3].map(i => !!m.scene.getObjectByName(`SOIL_Plaque_${i}`)),
    };
  });

  assert.deepEqual(check.footprint, [0.146, 0.068]);
  assert.equal(check.side, 'left');
  assert.ok(check.pages.includes(93) || check.pages.includes(92), `Unexpected pages ${check.pages}`);
  assert.ok(check.hasSoil && check.plaques.every(Boolean), 'Missing soil parts');
  assert.ok(needleAngles[0] > needleAngles[1] && needleAngles[1] > needleAngles[2], `Moisture gauge did not sweep across dry/mid/wet: ${needleAngles}`);
  assert.ok(typeof scrubbedNeedle === 'number' && Math.abs(scrubbedNeedle) > 0.2);
  assert.equal(external.length, 0, `External requests: ${external.join(', ')}`);
  assert.equal(errors.length, 0, `Errors occurred: ${errors.join('; ')}`);
  console.log('SOIL REVIEW PASSED:', JSON.stringify({ ...check, needleAngles, scrubbedNeedle }));
} finally {
  await browser.close();
}
