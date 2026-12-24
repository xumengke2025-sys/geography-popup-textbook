import assert from 'node:assert/strict';
import { mkdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const url = process.argv[2] || 'http://127.0.0.1:4183';
const dir = resolve('_render-temp/book-craft');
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

  const frames = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  const shot = async name => {
    await frames();
    const out = join(dir, name + '.png');
    await page.screenshot({ path: out });
    assert((await stat(out)).size > 20_000, `Empty screenshot ${out}`);
  };

  // 1. Closed cover (`spread 0`): brass corner clasps, plate foil, gold-tooled leather pad
  await page.goto(url + '/?3d&inspect', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.textbookDiagnostics?.ready && !window.textbookDiagnostics.turning, null, { timeout: 60000 });
  await page.waitForTimeout(550);
  await shot('cover');

  const coverCheck = await page.evaluate(() => {
    const b = window.textbookDebug.book;
    return {
      frontClasps: b.parts.frontBoard.children.filter(c => c.name?.startsWith('BookBrassCorner_')).length,
      backClasps: b.parts.backBoard.children.filter(c => c.name?.startsWith('BookBrassCorner_')).length,
      ribbonVisibleAtCover: b.parts.ribbon.mesh.visible,
    };
  });
  assert.equal(coverCheck.frontClasps, 2, 'Front board missing 2 brass corner clasps');
  assert.equal(coverCheck.backClasps, 2, 'Back board missing 2 brass corner clasps');

  // 2. Open reading spread (`page 36` -> spread 21): rag paper, gutter shade, edges, silk ribbon & unified UI
  await page.goto(url + '/?3d&inspect&page=36', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.textbookDiagnostics?.ready && window.textbookDiagnostics.spread === 21 && !window.textbookDiagnostics.turning, null, { timeout: 60000 });
  await page.waitForTimeout(650);
  await shot('spread');
  const spreadRibbonVisible = await page.evaluate(() => window.textbookDebug.book.parts.ribbon.mesh.visible);
  assert.equal(spreadRibbonVisible, true, 'Silk bookmark ribbon should be visible during pure reading');

  // Open Contents -> 立体演示 tab and verify `data-museum="true"` seals
  await page.locator('#cContents').click();
  await page.locator('#contents-models').click();
  await page.waitForTimeout(250);
  await shot('contents_models');
  const museumRows = await page.locator('#model-contents [data-museum="true"]').count();
  assert.equal(museumRows, 6, `Expected 6 museum rows in directory, got ${museumRows}`);

  // 3. Legacy 3D exhibit (`breeze`): antique brass label slips, warmed SpecimenLighting & walnut process placard
  await page.goto(url + '/?3d&inspect&figure=breeze', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.textbookDiagnostics?.render?.modelState === 'live' && !window.textbookDiagnostics.figureBusy, null, { timeout: 60000 });
  await page.waitForTimeout(800);
  await shot('legacy_breeze');
  const breezeCheck = await page.evaluate(() => ({
    ribbonVisibleInLegacy: window.textbookDebug.book.parts.ribbon.mesh.visible,
    labelCount: window.textbookDiagnostics.render?.labels?.length ?? 0,
    noteVisible: !document.querySelector('#process-note')?.hidden,
  }));
  assert.equal(breezeCheck.ribbonVisibleInLegacy, false, 'Silk ribbon should hide when legacy 3D exhibit opens');
  assert.ok(breezeCheck.labelCount > 0, 'Expected legacy 3D labels on breeze');
  assert.equal(breezeCheck.noteVisible, true, 'Expected dark walnut process note visible on legacy breeze exhibit');

  // 3b. Legacy exhibit with standalone 3D label slips (`river`): verify bronze-and-gold engraved label slips
  await page.goto(url + '/?3d&inspect&figure=river', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.textbookDiagnostics?.render?.modelState === 'live' && !window.textbookDiagnostics.figureBusy, null, { timeout: 60000 });
  await page.waitForTimeout(750);
  await shot('legacy_river');

  // 4. Museum GLB exhibit (`thermal`): verify ribbon hides & book craft harmonizes with Cycles GLB
  await page.goto(url + '/?3d&inspect&figure=thermal', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.textbookDebug?.museum && !window.textbookDiagnostics.figureBusy, null, { timeout: 90000 });
  await page.waitForTimeout(450);
  await shot('museum_thermal');
  const thermalRibbon = await page.evaluate(() => window.textbookDebug.book.parts.ribbon.mesh.visible);
  assert.equal(thermalRibbon, false, 'Silk ribbon should hide when museum exhibit opens');

  assert.equal(external.length, 0, `External requests: ${external.join(', ')}`);
  assert.equal(errors.length, 0, `Errors occurred: ${errors.join('; ')}`);
  console.log('BOOK CRAFT & PHASE 5 REVIEW PASSED:', JSON.stringify({ coverCheck, spreadRibbonVisible, museumRows, breezeCheck, thermalRibbon }));
} finally {
  await browser.close();
}
