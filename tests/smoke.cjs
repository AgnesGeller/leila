const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname,'..');
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
const server = http.createServer(async (req,res) => {
  try {
    const url = new URL(req.url,'http://localhost');
    const file = path.resolve(root,'.'+decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
    if (!file.startsWith(root+path.sep)) throw Error('path');
    res.setHeader('Content-Type',types[path.extname(file)] || 'application/octet-stream');
    res.end(await fs.readFile(file));
  } catch { res.statusCode = 404; res.end('Not found'); }
});
(async () => {
  await fs.mkdir(path.join(__dirname,'artifacts'),{recursive:true});
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  const browser = await chromium.launch({channel:'chrome',headless:true});
  const context = await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,acceptDownloads:true,reducedMotion:'reduce'});
  const page = await context.newPage();
  const errors = [], failed = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) failed.push(r.url()+' '+r.status()); });
  page.on('dialog', d => d.accept());
  const url = `http://127.0.0.1:${server.address().port}/`;
  const submit = () => page.locator('#exercise button[type=submit]').click();
  const next = async () => { await page.locator('#next-step').click(); };
  const pass = async () => { await submit(); await page.locator('#feedback.success').waitFor(); await next(); };
  const choose = (name,value) => page.locator(`input[name="${name}"][value="${value}"]`).check();
  async function noOverflow(label, target = page) {
    const sizes = await target.evaluate(() => ({width:innerWidth,scroll:document.documentElement.scrollWidth}));
    assert.ok(sizes.scroll <= sizes.width,`${label}: horizontal overflow ${JSON.stringify(sizes)}`);
  }
  try {
    await page.goto(url); await page.locator('#exercise').waitFor();
    await page.screenshot({path:path.join(__dirname,'artifacts','mobile-start.png'),fullPage:true});
    await noOverflow('mobile start');
    await pass(); // 1 introduction
    await submit(); assert.ok(await page.locator('#feedback:not(.success)').isVisible());
    await page.selectOption('#radio','audio'); await page.selectOption('#tv','av'); await page.selectOption('#podcast','ondemand'); await pass(); // 2 matching
    await page.reload(); assert.match(await page.locator('.step-type').innerText(),/03/);
    await choose('dimensions','yes'); await choose('dimensions','schedule'); await pass(); // 3 multi-select
    await page.fill('#crm',' crm '); await pass(); // 4 input
    await page.fill('#crm-correction','A CRM stratégia, szervezeti folyamat és informatikai támogatás együttese.'); await submit(); await page.check('#self-check'); await page.click('#self-pass'); await next(); // 5 correction
    await choose('consent','no'); await pass(); // 6 consent
    await choose('access','ondemand'); await pass(); // 7 recall
    await choose('portrait','decision'); await pass(); // 8 portrait
    await page.click('[data-move="1"][data-direction="-1"]');
    await page.click('[data-move="3"][data-direction="-1"]');
    await page.click('[data-move="2"][data-direction="-1"]'); await pass(); // 9 sequence
    await noOverflow('mobile picture matching');
    await page.screenshot({path:path.join(__dirname,'artifacts','mobile-matching.png'),fullPage:true});
    await page.selectOption('#location-nav','route'); await page.selectOption('#location-courier','tracking'); await page.selectOption('#location-fence','fence'); await pass(); // 10 picture matching
    await page.fill('#geofencing','geo'); await submit(); assert.ok(await page.locator('#feedback:not(.success)').isVisible());
    await page.fill('#geofencing','Geofencing'); await pass(); // 11 term
    await submit(); assert.ok(await page.locator('#hint-media').isVisible());
    await page.selectOption('#mixed-media','linear'); await page.selectOption('#mixed-crm','crm'); await page.selectOption('#mixed-portrait','person'); await pass(); // 12 mixed
    await page.fill('#own-example','A futárkövetés helyadatot használ; a korlátlan megőrzés feltérképezhetővé teszi a mozgási szokásokat.'); await submit(); await page.check('#self-check'); await page.click('#self-pass'); await next(); // 13 own sentence
    assert.equal(await page.locator('.keywords').count(),4);
    for (const box of await page.locator('input[name=oral]').all()) await box.check();
    await submit(); assert.equal(await page.locator('.keywords').count(),0);
    await page.reload(); assert.equal(await page.locator('.keywords').count(),0);
    for (const box of await page.locator('input[name=oral]').all()) await box.check();
    await pass(); // 14 oral, both phases
    assert.match(await page.locator('#lesson h2').innerText(),/Ma is/);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('leila.v1')));
    assert.equal(saved.done.length,14); assert.equal(saved.step,14); assert.ok(saved.mistakes.includes(1)); assert.ok(saved.mistakes.includes(10));
    await page.reload(); assert.match(await page.locator('#lesson h2').innerText(),/Ma is/);
    await page.click('#notes-mode'); assert.equal(await page.locator('.notes-part').count(),4);
    await page.click('#nav-thesis'); await page.locator('.thesis-chapter').first().locator('summary').click();
    await page.fill('#note-0-0','A témaválasztás személyes indoklása. <script>alert(1)</script>'); await page.check('[data-thesis-done="0-0"]');
    await page.reload(); await page.locator('.thesis-chapter').first().locator('summary').click();
    assert.match(await page.inputValue('#note-0-0'),/<script>/); assert.ok(await page.isChecked('[data-thesis-done="0-0"]'));
    await noOverflow('mobile thesis');
    await page.screenshot({path:path.join(__dirname,'artifacts','mobile-thesis.png'),fullPage:true});
    await page.click('#settings-toggle');
    const downloadPromise = page.waitForEvent('download'); await page.click('#export'); const download = await downloadPromise; assert.match(download.suggestedFilename(),/^leila-mentes/);
    await page.setInputFiles('#import',{name:'wrong.json',mimeType:'application/json',buffer:Buffer.from('{"version":9}')}); await page.locator('#storage-status').filter({hasText:'nem sikerült betölteni'}).waitFor();
    await page.click('#settings-toggle');
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await context.setOffline(true); await page.reload(); await page.locator('.thesis-chapter').first().locator('summary').click(); assert.match(await page.inputValue('#note-0-0'),/témaválasztás/); await context.setOffline(false);
    // Test the longest layouts at every target width, including small phones.
    await page.goto(url);
    for (const width of [320,375,390,768,1024,1440]) {
      for (const step of [2,8,9,11,13]) {
        const layout = await context.newPage();
        await layout.setViewportSize({width,height:900});
        await layout.addInitScript(step => { const s=JSON.parse(localStorage.getItem('leila.v1')); s.step=step; s.done=[]; localStorage.setItem('leila.v1',JSON.stringify(s)); },step);
        await layout.goto(url); await layout.locator('#exercise').waitFor(); await noOverflow(`width ${width} step ${step+1}`,layout);
        if (step === 9 && [320,768,1440].includes(width)) await layout.screenshot({path:path.join(__dirname,'artifacts',`layout-${width}.png`),fullPage:true});
        await layout.close();
      }
      await page.setViewportSize({width,height:900});
      await page.click('#nav-thesis'); await page.locator('.thesis-chapter').nth(1).locator('summary').click(); await noOverflow(`width ${width} thesis`);
    }
    await page.goto(url); await page.setViewportSize({width:1440,height:1000});
    await page.screenshot({path:path.join(__dirname,'artifacts','desktop.png'),fullPage:true});
    // Denied storage must leave the app usable and explain how to export progress.
    const blocked = await context.newPage();
    await blocked.addInitScript(() => { localStorage.clear(); Storage.prototype.setItem = () => { throw new DOMException('Denied','QuotaExceededError'); }; });
    await blocked.goto(url); await blocked.locator('#exercise button[type=submit]').click();
    assert.match(await blocked.locator('#storage-status').innerText(),/nem engedi a helyi mentést/); await blocked.close();
    assert.deepEqual(errors,[],'Browser errors'); assert.deepEqual(failed,[],'Failed assets');
    console.log('PASS: all 14 steps, incorrect answers, selective hints, both oral phases, reload/resume, notes, thesis, export, invalid import, offline reload, denied storage, and 320/375/390/768/1024/1440px overflow checks.');
  } finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }
})().catch(error => { console.error(error); process.exitCode = 1; server.close(); });
