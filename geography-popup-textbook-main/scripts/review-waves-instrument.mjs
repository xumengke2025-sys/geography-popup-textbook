import assert from 'node:assert/strict';
import { mkdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const url = process.argv[2] || 'http://127.0.0.1:4183';
const dir = resolve('_render-temp/waves-instrument');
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

  await page.goto(url + '/?3d&inspect&figure=waves', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.textbookDebug?.museum && !window.textbookDiagnostics.figureBusy, null, { timeout: 90000 });
  const frames = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  const shot = async name => {
    await frames();
    const out = join(dir, name + '.png');
    await page.screenshot({ path: out });
    assert((await stat(out)).size > 20_000, `Empty screenshot ${out}`);
  };

  await page.locator('#phase').evaluate(input => {
    input.value = '250';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(350);
  await shot('detail');

  await page.keyboard.press('Enter');
  await page.waitForTimeout(450);
  await shot('book');

  await page.keyboard.press('Enter');
  await page.waitForTimeout(450);

  const readAtPhase = async (pVal, label) => {
    const btn = page.locator(`button:has-text("${label}")`).first();
    if (await btn.isVisible().catch(() => false)) {
      await btn.click();
    }
    await page.locator('#phase').evaluate((input, val) => {
      input.value = String(val);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }, pVal);
    await page.waitForTimeout(220);
    return page.evaluate(() => {
      const sc = window.textbookDebug.museum.scene;
      const orb = sc.getObjectByName('WAVES_ParticleOrb');
      const rad = sc.getObjectByName('WAVES_OrbitRadius');
      return {
        orbX: orb?.position?.x,
        orbY: orb?.position?.y,
        radVis: rad?.visible,
        crankX: sc.getObjectByName('WAVES_Crank')?.rotation?.x,
      };
    });
  };

  const s0 = await readAtPhase(0, '整体');
  await shot('overview');
  const sTrack25 = await readAtPhase(250, '追踪水质点');
  await shot('track');
  const sTrack50 = await readAtPhase(500, '追踪水质点');
  await shot('crest');
  const sTrack100 = await readAtPhase(1000, '追踪水质点');

  const check = await page.evaluate(() => {
    const m = window.textbookDebug.museum;
    return {
      footprint: m.scene.getObjectByName('WalnutBase')?.userData?.footprint,
      side: m.side,
    };
  });

  assert.deepEqual(check.footprint, [0.166, 0.092]);
  assert.equal(check.side, 'right');
  assert.ok(!s0.radVis && sTrack25.radVis, 'Orbit radius vector did not highlight in 追踪水质点 mode');
  assert.ok(Math.abs(sTrack25.orbY - sTrack50.orbY) > 0.004, 'Water particle did not orbit vertically across wave cycle');
  assert.ok(Math.hypot(sTrack100.orbX - s0.orbX, sTrack100.orbY - s0.orbY) < 1e-4, 'Orbital particle did not close cleanly after 1 cycle');
  assert.equal(external.length, 0, `External requests: ${external.join(', ')}`);
  assert.equal(errors.length, 0, `Errors occurred: ${errors.join('; ')}`);
  console.log('WAVES REVIEW PASSED:', JSON.stringify({ check, s0, sTrack25, sTrack50, sTrack100 }));
} finally {
  await browser.close();
}
