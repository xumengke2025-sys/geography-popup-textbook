import assert from 'node:assert/strict';
import { mkdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const url = process.argv[2] || 'http://127.0.0.1:4183';
const dir = resolve('_render-temp/soil-profile-instrument');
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

  await page.goto(url + '/?3d&inspect&figure=soil', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.textbookDebug?.museum && !window.textbookDiagnostics.figureBusy, null, { timeout: 90000 });
  const frames = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  const shot = async name => {
    await frames();
    const out = join(dir, name + '.png');
    await page.screenshot({ path: out });
    assert((await stat(out)).size > 20_000, `Empty screenshot ${out}`);
  };

  await page.locator('#phase').evaluate(input => {
    input.value = '650';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(350);
  await shot('detail');

  await page.keyboard.press('Enter');
  await page.waitForTimeout(450);
  await shot('book');

  await page.keyboard.press('Enter');
  await page.waitForTimeout(450);

  const states = {};
  states.full = await page.evaluate(() => {
    const sc = window.textbookDebug.museum.scene;
    return {
      drawerXs: [0, 1, 2, 3, 4, 5].map(i => sc.getObjectByName(`SOIL6_Drawer_${i}`)?.position?.x),
      dialY: sc.getObjectByName('SOIL6_DialPointer')?.rotation?.y,
    };
  });
  await shot('full');

  for (const [idx, label, tag] of [[2, '淋溶层', 'leach'], [3, '淀积层', 'deposit'], [5, '母岩层', 'bedrock']]) {
    const btn = page.locator(`button:has-text("${label}")`).first();
    if (await btn.isVisible().catch(() => false)) {
      await btn.click();
    }
    await page.locator('#phase').evaluate(input => {
      input.value = '820';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.waitForTimeout(260);
    await shot(tag);
    states[tag] = await page.evaluate(sel => {
      const sc = window.textbookDebug.museum.scene;
      return {
        drawerXs: [0, 1, 2, 3, 4, 5].map(i => sc.getObjectByName(`SOIL6_Drawer_${i}`)?.position?.x),
        keyY: sc.getObjectByName(`SOIL6_Key_${sel}`)?.position?.y,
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
  const baseX = states.full.drawerXs[0];
  assert.ok(states.full.drawerXs.every(x => Math.abs(x - baseX) < 1e-4), 'Drawers should sit flush in default full-column view');
  assert.ok(states.leach.drawerXs[2] > baseX + 0.018 && Math.abs(states.leach.drawerXs[3] - baseX) < 1e-4, 'Drawer 2 did not pull out cleanly');
  assert.ok(states.deposit.drawerXs[3] > baseX + 0.018 && Math.abs(states.deposit.drawerXs[2] - baseX) < 1e-4, 'Drawer 3 did not pull out cleanly');
  assert.ok(states.bedrock.drawerXs[5] > baseX + 0.018, 'Drawer 5 did not pull out cleanly');
  assert.equal(external.length, 0, `External requests: ${external.join(', ')}`);
  assert.equal(errors.length, 0, `Errors occurred: ${errors.join('; ')}`);
  console.log('SOIL PROFILE REVIEW PASSED:', JSON.stringify({ check, states }));
} finally {
  await browser.close();
}
