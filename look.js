// node look.js    (needs Playwright, which is not part of the tool)
// Opens the finished program in a real browser, does one exercise of each kind with mouse and keyboard and saves pictures in shots/.
// Fails on an error in the program, a refused connection, a wrong score or a page that is wider than the screen.
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const TOOL = require('./tool.js');
(async () => {
  execFileSync(process.execPath, [`${__dirname}/build.js`]);
  const browser = await chromium.launch(), problems = [];
  for (const [locale, colorScheme, width, height] of [['nl-NL', 'light', 1280, 800], ['en-GB', 'dark', 1280, 800], ['nl-NL', 'dark', 390, 844], ['en-GB', 'light', 390, 844]]) {
    const name = `${locale.slice(0, 2)}-${colorScheme}-${width}`;
    const context = await browser.newContext({ locale, colorScheme, viewport: { width, height }, deviceScaleFactor: 2 });
    await context.route(/^https?:/, (r) => r.abort()); // no real requests during a test
    const page = await context.newPage();
    page.on('pageerror', (e) => problems.push(`${name}: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) problems.push(`${name}: ${m.text()}`); });
    await page.goto(`file://${__dirname}/dist/${TOOL.file}`);
    const shot = async (part) => {
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (over > 0) problems.push(`${name} ${part}: ${over} px too wide`);
      await page.waitForTimeout(60);
      await page.screenshot({ path: `${__dirname}/shots/${name}-${part}.png`, fullPage: width < 900 });
    };
    const check = (ok, what) => { if (!ok) problems.push(`${name}: ${what}`); };
    const load = async (code) => { await page.fill('#code', code); await page.press('#code', 'Enter'); await page.waitForFunction((c) => ex.code === c, code); };
    const see = (v) => page.evaluate((k) => t('view_' + k), v).then((text) => page.locator('#views').getByRole('button', { name: text, exact: true }).click());
    const pick = (key) => page.evaluate((k) => t(k), key).then((text) => page.locator('#task').getByRole('button', { name: text, exact: true }).last().click());
    // A hair: measure with the mouse, then answer everything correctly.
    await load('H1-0011');
    const h = await page.evaluate(() => ({ human: ex.human, group: ex.group, root: ex.f.root, index: ex.f.medulla.index, d: ex.f.d, ppu: Exercise.lens(ex, 'light')[1] }));
    const drag = async (um) => { await page.locator('#field').scrollIntoViewIfNeeded(); const r = await page.locator('#field').boundingBox(), long = (um * h.ppu * r.width) / 800 / 2; await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2 - long); await page.mouse.down(); await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2 + long, { steps: 3 }); await page.mouse.up(); };
    const use = (n) => page.locator('.widths button').nth(n).click();
    await drag(h.d * h.index); await use(0); await drag(h.d); await use(1);
    await shot('hair');
    await pick('check');
    await pick(h.human ? 'o_human' : 'o_animal'); await pick(`g_${h.group}`);
    if (h.human) await pick(`r_${h.root}`);
    check(await page.locator('#task p.good').count() === (h.human ? 4 : 3), 'hair: not everything was correct');
    for (const v of ['cast', 'section', 'root']) if (v !== 'root' || h.root) { await see(v); await shot(`hair-${v}`); }
    // A fibre between crossed polars, with a wrong answer first.
    await load('F2-0003');
    await see('polar');
    await page.locator('#stage').fill('45');
    await page.locator('#plate').check();
    await shot('fibre');
    const f = await page.evaluate(() => ({ band: ex.band, sign: ex.sign, type: ex.f.type }));
    await pick(f.band === 'low' ? 'b_high' : 'b_low'); await pick(`s_${f.sign}`); await pick(`f_${f.type}`);
    check(await page.locator('#task p.good').count() === 2 && await page.locator('#task p.bad').count() === 1, 'fibre: wrong score');
    // A comparison with a difference.
    await load('V2-0013');
    await shot('compare');
    await page.click('#knownNext');
    const key = await page.evaluate(() => ex.key);
    for (const [k, v] of Object.entries(key)) if (v !== null) await page.locator(`input[name=${k}]`).nth(v ? 1 : 0).check({ force: true });
    await pick('k_excluded');
    check(await page.locator('.features p.good').count() === Object.values(key).filter((v) => v !== null).length, 'compare: features not all correct');
    await shot('compare-done');
    // The keyboard alone also measures.
    await page.focus('#field');
    for (const k of ['Enter', 'Shift+ArrowDown', 'Enter', '+']) await page.keyboard.press(k);
    check(await page.evaluate(() => measured > 0 && look.zoom > 1), 'keyboard: nothing measured');
    await page.click('#help');
    await shot('help');
    await context.close();
  }
  await browser.close();
  console.log(problems.length ? problems.join('\n') : 'No problems. Now look at the pictures in shots/.');
  process.exitCode = problems.length ? 1 : 0;
})();
