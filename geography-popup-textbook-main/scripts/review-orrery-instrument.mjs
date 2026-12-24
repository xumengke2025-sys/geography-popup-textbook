import assert from 'node:assert/strict';
import { mkdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const url = process.argv[2] || 'http://127.0.0.1:4183';
const dir = resolve('_render-temp/orrery-instrument');
await mkdir(join(dir, 'tmp'), { recursive: true });
for (const key of ['TEMP', 'TMP', 'TMPDIR']) process.env[key] = join(dir, 'tmp');

const browser = await chromium.launch({ channel: 'msedge' });
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', e => { errors.push(e.message); console.error('PAGEERROR:', e.message); });
  page.on('console', m => { if (m.type() === 'error') { errors.push(m.text()); console.error('CONSOLE:', m.text()); } });

  await page.goto(url + '/?3d&inspect&figure=solar', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.textbookDebug?.museum && !window.textbookDiagnostics.figureBusy, null, { timeout: 90000 });
  const frames = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  const shot = async name => {
    await frames();
    const out = join(dir, name + '.png');
    await page.screenshot({ path: out });
    assert((await stat(out)).size > 20_000, `Empty screenshot ${out}`);
  };

  // Initial inspect pose (`detail`), then click `#model-inspect` (`部位`) -> `轮系剖视` for gear-tower close-up
  await shot('detail');
  await page.click('#model-inspect');
  await page.locator('button:has-text("轮系剖视")').click().catch(() => {});
  await page.waitForTimeout(600);
  await shot('mechanism');

  // Return to full `整座行星仪` inspect pose, scrub phase, and select 土星 (selection = 6)
  await page.locator('button:has-text("整座行星仪")').click().catch(() => page.click('#model-inspect'));
  await page.waitForTimeout(550);
  await page.locator('#phase').evaluate(input => {
    input.value = '350';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.locator('button:has-text("土星")').first().click();
  await shot('selected');

  // Wide book spread view
  await page.keyboard.press('Enter');
  await page.waitForTimeout(450);
  await shot('book');

  const check = await page.evaluate(() => {
    const b = window.textbookDebug;
    const m = b.museum;
    const part = name => m.scene.getObjectByName(name);
    const carriers = Array.from({ length: 8 }, (_, i) => part('ORRERY_Carrier_' + i)?.rotation.y);
    const planet = part('ORRERY_Planet_5');
    return {
      footprint: m.scene.getObjectByName('WalnutBase')?.userData?.footprint,
      carriers,
      crankRotX: part('ORRERY_Crank')?.rotation.x,
      pointerRotY: part('ORRERY_SelectorPointer')?.rotation.y,
      saturnChildren: planet?.children?.map(c => c.name),
      pages: window.textbookDiagnostics.pages,
    };
  });

  assert.deepEqual(check.pages, [7, 8]);
  assert.ok(check.carriers.every(v => typeof v === 'number' && Math.abs(v) > 0.01), 'Orbits did not advance');
  assert.ok(Math.abs(check.crankRotX) > 1.0, 'Crank did not turn');
  assert.ok(Math.abs(check.pointerRotY + (-0.78 * Math.PI + 6 * 1.56 * Math.PI / 8)) < 1e-4, 'Dial pointer did not select Saturn (6)');
  assert.equal(errors.length, 0, `Errors occurred: ${errors.join('; ')}`);
  console.log('ORRERY REVIEW PASSED:', JSON.stringify(check));
} finally {
  await browser.close();
}
