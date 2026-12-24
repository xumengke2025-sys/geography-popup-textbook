import assert from 'node:assert/strict';
import { mkdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const url = process.argv[2] || 'http://127.0.0.1:4183';
const dir = resolve('_render-temp/thermal-instrument');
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

  await page.goto(url + '/?3d&inspect&figure=thermal', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.textbookDebug?.museum && !window.textbookDiagnostics.figureBusy, null, { timeout: 90000 });
  const frames = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  const shot = async name => {
    await frames();
    const out = join(dir, name + '.png');
    await page.screenshot({ path: out });
    assert((await stat(out)).size > 20_000, `Empty screenshot ${out}`);
  };

  // Start paused at full circulation (`phase = 1.0`) for crisp inspection + book wide view
  await page.locator('#phase').evaluate(input => {
    input.value = '1000';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(450);
  await shot('detail');

  await page.keyboard.press('Enter');
  await page.waitForTimeout(450);
  await shot('book');

  await page.keyboard.press('Enter');
  await page.waitForTimeout(450);

  // Verify stages: uniform (0), pressure (740), circulation (1000)
  const metrics = {};
  for (const [val, tag] of [['0', 'uniform'], ['740', 'pressure'], ['1000', 'circulation']]) {
    await page.locator('#phase').evaluate((input, v) => {
      input.value = v;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }, val);
    await page.waitForTimeout(220);
    await shot(tag);
    metrics[tag] = await page.evaluate(() => {
      const sc = window.textbookDebug.museum.scene;
      const flame = sc.getObjectByName('THERMAL_Flame');
      const lowA = sc.getObjectByName('THERMAL_LowPointer_A');
      const lowB = sc.getObjectByName('THERMAL_LowPointer_B');
      const highA = sc.getObjectByName('THERMAL_HighPointer_A');
      return {
        flameVisible: flame?.visible,
        flameScaleY: flame?.scale?.y,
        lowA: lowA?.rotation?.y,
        lowB: lowB?.rotation?.y,
        highA: highA?.rotation?.y,
      };
    });
  }

  const check = await page.evaluate(() => {
    const m = window.textbookDebug.museum;
    return {
      footprint: m.scene.getObjectByName('WalnutBase')?.userData?.footprint,
      side: m.side,
      pages: window.textbookDiagnostics.pages,
      hasFlame: !!m.scene.getObjectByName('THERMAL_Flame'),
      hasBarometers: ['B', 'A', 'C'].every(c => !!m.scene.getObjectByName(`THERMAL_LowPointer_${c}`) && !!m.scene.getObjectByName(`THERMAL_HighPointer_${c}`)),
    };
  });

  assert.deepEqual(check.footprint, [0.156, 0.082]);
  assert.equal(check.side, 'left');
  assert.ok(check.hasFlame && check.hasBarometers, 'Missing thermal parts');
  assert.equal(metrics.uniform.flameVisible, false, 'Flame should be off at uniform phase 0');
  assert.equal(metrics.pressure.flameVisible, true, 'Flame should burn at pressure stage');
  assert.ok(metrics.pressure.lowA > 0.3 && metrics.pressure.lowB < -0.3, `Near-surface pressure dials invalid: ${JSON.stringify(metrics.pressure)}`);
  assert.ok(metrics.pressure.highA < -0.3, `Upper pressure dial invalid: ${JSON.stringify(metrics.pressure)}`);
  assert.equal(external.length, 0, `External requests: ${external.join(', ')}`);
  assert.equal(errors.length, 0, `Errors occurred: ${errors.join('; ')}`);
  console.log('THERMAL REVIEW PASSED:', JSON.stringify({ check, metrics }));
} finally {
  await browser.close();
}
