import assert from 'node:assert/strict';
import { mkdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const url = process.argv[2] || 'http://127.0.0.1:4183';
const dir = resolve('_render-temp/density-instrument');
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

  await page.goto(url + '/?3d&inspect&figure=density', { waitUntil: 'domcontentloaded' });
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
  for (const [idx, label, tag] of [[0, '相同条件', 'same'], [1, '只降低温度', 'cold'], [2, '只增加盐度', 'saline']]) {
    const btn = page.locator(`button:has-text("${label}")`).first();
    if (await btn.isVisible().catch(() => false)) {
      await btn.click();
    }
    await page.waitForTimeout(260);
    await shot(tag);
    states[tag] = await page.evaluate(sel => {
      const sc = window.textbookDebug.museum.scene;
      const beam = sc.getObjectByName('DENSITY_Beam');
      const pL = sc.getObjectByName('DENSITY_PanLeft');
      const pR = sc.getObjectByName('DENSITY_PanRight');
      const tokensR = Array.from({ length: 13 }, (_, k) => sc.getObjectByName(`DENSITY_TokenR_${k}`)?.visible).filter(Boolean).length;
      return {
        beamZ: beam?.rotation?.z,
        leftY: pL?.position?.y,
        rightY: pR?.position?.y,
        leftTilt: pL?.rotation?.z,
        rightTilt: pR?.rotation?.z,
        tokensR,
        coldVis: sc.getObjectByName('DENSITY_ColdProbe')?.visible,
        saltVis: sc.getObjectByName('DENSITY_SaltIndicator')?.visible,
        keyY: sc.getObjectByName(`DENSITY_Key_${sel}`)?.position?.y,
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

  assert.deepEqual(check.footprint, [0.164, 0.092]);
  assert.equal(check.side, 'right');
  assert.ok(Math.abs(states.same.beamZ) < 1e-4 && states.same.tokensR === 9);
  assert.ok(states.cold.beamZ < -0.10 && states.cold.rightY < states.cold.leftY && states.cold.leftTilt === 0 && states.cold.rightTilt === 0 && states.cold.tokensR === 13 && states.cold.coldVis && !states.cold.saltVis);
  assert.ok(states.saline.beamZ < -0.10 && states.saline.rightY < states.saline.leftY && states.saline.tokensR === 13 && !states.saline.coldVis && states.saline.saltVis);
  assert.equal(external.length, 0, `External requests: ${external.join(', ')}`);
  assert.equal(errors.length, 0, `Errors occurred: ${errors.join('; ')}`);
  console.log('DENSITY REVIEW PASSED:', JSON.stringify({ check, states }));
} finally {
  await browser.close();
}
