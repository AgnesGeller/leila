const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname,'..');
let workerRevision='';
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
const server = http.createServer(async (req,res) => {
  try {
    const url = new URL(req.url,'http://localhost');
    const requestPath=url.pathname.replace(/^\/leila\//,'/');
    const file = path.resolve(root,'.'+decodeURIComponent(requestPath === '/' ? '/index.html' : requestPath));
    if (!file.startsWith(root+path.sep)) throw Error('path');
    res.setHeader('Content-Type',types[path.extname(file)] || 'application/octet-stream');
    const content=await fs.readFile(file);
    res.end(path.basename(file)==='sw.js'&&workerRevision?content.toString().replace('leila-v12','leila-v12-'+workerRevision):content);
  } catch { res.statusCode = 404; res.end('Not found'); }
});
function attachMock(context){
  let state={step:0,done:[],mistakes:[],drafts:{},thesis:{},oralPhase:0,order:[2,0,3,1]},teacherState=structuredClone(state),revision=0;
  const devices=new Map();
  return context.route('**/functions/v1/leila-sync',async route=>{
    const body=route.request().postDataJSON();
    if(body.action==='login'){devices.set(body.device,body.role);await route.fulfill({json:{role:body.role,shared:true,revision,data:body.role==='manager'?{...teacherState,thesis:state.thesis}:state,student_data:body.role==='manager'?state:null}});return;}
    const role=devices.get(body.device)||'student';
    if(body.action==='logout'){devices.delete(body.device);await route.fulfill({json:{ok:true}});return;}
    if(body.action==='activity'){await route.fulfill({json:{ok:true}});return;}
    if(body.action==='stats'){await route.fulfill({json:{days:[]}});return;}
    if(body.action==='write'){
      if(body.revision!==revision){await route.fulfill({json:{role,shared:true,revision,data:state,conflict:true}});return;}
      if(role==='manager'){teacherState=body.data;if(JSON.stringify(state.thesis)!==JSON.stringify(body.data.thesis)){state={...state,thesis:body.data.thesis};revision++;}}else{state=body.data;revision++;}
    }
    await route.fulfill({json:{role,shared:true,revision,data:role==='manager'?{...teacherState,thesis:state.thesis}:state,student_data:role==='manager'?state:null}});
  });
}
async function login(page,role='student'){
  await page.selectOption('#login-role',role);await page.fill('#login-pin','123456');await page.click('#login-button');await page.locator('#main').waitFor({state:'visible'});
}
(async () => {
  await fs.mkdir(path.join(__dirname,'artifacts'),{recursive:true});
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  const browser = await chromium.launch({channel:'chrome',headless:true});
  const context = await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,acceptDownloads:true,reducedMotion:'reduce'});
  await attachMock(context);
  const page = await context.newPage();
  const errors = [], failed = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) failed.push(r.url()+' '+r.status()); });
  page.on('dialog', d => d.accept());
  const url = `http://127.0.0.1:${server.address().port}/leila/`;
  const submit = () => page.locator('#exercise button[type=submit]').click();
  const next = async () => { await page.locator('#next-step').click(); };
  const pass = async () => { await submit(); await page.locator('#feedback.success').waitFor(); await next(); };
  const choose = (name,value) => page.locator(`input[name="${name}"][value="${value}"]`).check();
  async function noOverflow(label, target = page) {
    const sizes = await target.evaluate(() => ({width:innerWidth,scroll:document.documentElement.scrollWidth}));
    assert.ok(sizes.scroll <= sizes.width,`${label}: horizontal overflow ${JSON.stringify(sizes)}`);
  }
  try {
    await page.goto(url); await login(page); await page.goto(url+'#elso-kor'); await page.locator('.notes-part').first().waitFor();
    assert.equal(await page.locator('.notes-part').count(),4);assert.ok(await page.locator('#sound').isChecked());assert.ok(await page.locator('#motion').isChecked());assert.ok(await page.locator('#vibration').isChecked());
    await page.screenshot({path:path.join(__dirname,'artifacts','mobile-start.png'),fullPage:true});
    await noOverflow('mobile start');
    await page.click('#practice-mode');
    await submit(); // 1 introduction advances with one click
    await submit(); assert.ok(await page.locator('#feedback:not(.success)').isVisible());
    await page.selectOption('#radio','audio'); await page.selectOption('#tv','av'); await page.selectOption('#podcast','ondemand'); await pass(); // 2 matching
    await page.reload(); await page.click('#practice-mode'); assert.match(await page.locator('.step-type').innerText(),/03/);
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
    await page.reload(); await page.click('#practice-mode'); assert.equal(await page.locator('.keywords').count(),0);
    for (const box of await page.locator('input[name=oral]').all()) await box.check();
    await pass(); // 14 oral, both phases
    assert.match(await page.locator('#lesson h2').innerText(),/Ma is/);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('leila.v1')));
    assert.equal(saved.done.length,14); assert.equal(saved.step,14); assert.ok(saved.mistakes.includes(1)); assert.ok(saved.mistakes.includes(10));
    await page.reload(); await page.click('#practice-mode'); assert.match(await page.locator('#lesson h2').innerText(),/Ma is/);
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
        await layout.route('**/functions/v1/leila-sync',route=>route.abort());
        await layout.setViewportSize({width,height:900});
        await layout.addInitScript(step => { const s=JSON.parse(localStorage.getItem('leila.v1')); s.step=step; s.done=[]; localStorage.setItem('leila.v1',JSON.stringify(s)); },step);
        await layout.goto(url+'#elso-kor'); await layout.click('#practice-mode'); await layout.locator('#exercise').waitFor(); await noOverflow(`width ${width} step ${step+1}`,layout);
        if (step === 9 && [320,768,1440].includes(width)) await layout.screenshot({path:path.join(__dirname,'artifacts',`layout-${width}.png`),fullPage:true});
        await layout.close();
      }
      await page.setViewportSize({width,height:900});
      await page.click('#nav-thesis'); await page.locator('.thesis-chapter').nth(1).locator('summary').click(); await noOverflow(`width ${width} thesis`);
    }
    await page.goto(url); await page.setViewportSize({width:1440,height:1000});
    await page.screenshot({path:path.join(__dirname,'artifacts','desktop.png'),fullPage:true});
    const features=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1',reducedMotion:'no-preference'});await attachMock(features);
    const feature=await features.newPage();feature.on('pageerror',e=>errors.push(e.message));feature.on('dialog',d=>d.accept());
    await feature.goto(url);await login(feature);await feature.goto(url+'#elso-kor');await feature.click('#practice-mode');
    const transform=await feature.locator('.lesson').evaluate(el=>{const animation=el.getAnimations()[0];if(animation){animation.pause();animation.currentTime=180;}return getComputedStyle(el).transform;});assert.match(transform,/matrix3d/);
    await feature.click('#settings-toggle');await feature.uncheck('#motion');await feature.uncheck('#sound');await feature.uncheck('#vibration');await feature.check('#dark-mode');
    assert.equal(await feature.locator('html').getAttribute('data-theme'),'dark');
    await feature.reload();assert.equal(await feature.locator('#auth-section').isVisible(),false);assert.equal(await feature.locator('html').getAttribute('data-theme'),'dark');assert.equal(await feature.locator('#sound').isChecked(),false);assert.equal(await feature.locator('#vibration').isChecked(),false);
    await feature.click('#practice-mode');assert.equal(await feature.locator('.lesson').evaluate(el=>getComputedStyle(el).animationName),'none');
    await feature.click('#settings-toggle');await feature.check('#motion');await feature.click('#settings-toggle');await feature.locator('#exercise button[type=submit]').click();
    await feature.selectOption('#radio','audio');await feature.selectOption('#tv','av');await feature.selectOption('#podcast','ondemand');await feature.locator('#exercise button[type=submit]').click();assert.equal(await feature.locator('.heart').count(),5);
    await feature.emulateMedia({reducedMotion:'reduce'});assert.equal(await feature.locator('.heart').first().evaluate(el=>getComputedStyle(el).display),'none');
    await feature.click('#nav-thesis');await feature.locator('.thesis-chapter').first().locator('summary').click();await feature.fill('#note-0-0','Frissítésen át megőrzött jegyzet.');
    await feature.evaluate(async()=>{await navigator.serviceWorker.ready;});workerRevision='refresh-test';
    await Promise.all([feature.waitForNavigation(),feature.click('#refresh-app')]);await feature.locator('.thesis-chapter').first().locator('summary').click();assert.match(await feature.inputValue('#note-0-0'),/megőrzött/);
    assert.ok(await feature.evaluate(async()=> (await caches.keys()).includes('leila-v12-refresh-test')));
    await features.setOffline(true);await feature.click('#refresh-app');await feature.locator('#close-refresh').waitFor();assert.match(await feature.locator('#refresh-title').innerText(),/nem sikerült/);await feature.click('#close-refresh');await features.setOffline(false);
    await feature.evaluate(()=>Object.defineProperty(navigator,'install',{configurable:true,value:undefined}));
    await feature.click('#install-app');await feature.locator('#install-dialog').waitFor();await feature.click('#close-install');assert.ok(await feature.locator('#install-app').isVisible());
    await feature.evaluate(()=>{const event=new Event('beforeinstallprompt',{cancelable:true});Object.defineProperties(event,{prompt:{value:async()=>{}},userChoice:{value:Promise.resolve({outcome:'dismissed'})}});dispatchEvent(event);});
    await feature.click('#install-app');assert.ok(await feature.locator('#install-app').isVisible());
    await feature.evaluate(()=>{Object.defineProperty(navigator,'getInstalledRelatedApps',{configurable:true,value:async()=>[{platform:'webapp',id:new URL('./',location.href).href,url:new URL('manifest.webmanifest',location.href).href}]});dispatchEvent(new Event('appinstalled'));});assert.equal(await feature.locator('#install-app').isVisible(),false);await feature.addInitScript(()=>Object.defineProperty(navigator,'getInstalledRelatedApps',{configurable:true,value:async()=>[{platform:'webapp',id:new URL('./',location.href).href,url:new URL('manifest.webmanifest',location.href).href}]}));await feature.reload();assert.equal(await feature.locator('#install-app').isVisible(),false);
    await feature.evaluate(()=>scrollTo(0,document.body.scrollHeight));const refreshBox=await feature.locator('#refresh-app').boundingBox();assert.ok(refreshBox.y>=0&&refreshBox.y<200);
    await feature.screenshot({path:path.join(__dirname,'artifacts','mobile-dark.png'),fullPage:true});await noOverflow('dark mobile',feature);
    await features.close();
    const teachers=await browser.newContext({viewport:{width:320,height:900},reducedMotion:'reduce'});await attachMock(teachers);const teacher=await teachers.newPage();teacher.on('pageerror',e=>errors.push(e.message));
    await teacher.goto(url);await login(teacher,'manager');await teacher.locator('.stats-table').first().waitFor();assert.ok(await teacher.locator('#manager-link').isVisible());await noOverflow('teacher 320px',teacher);await teacher.screenshot({path:path.join(__dirname,'artifacts','teacher-mobile.png'),fullPage:true});
    await teacher.evaluate(()=>{const event=new Event('beforeinstallprompt',{cancelable:true});Object.defineProperty(event,'prompt',{value:async()=>{throw Error('Native install unavailable in test');}});dispatchEvent(event);});
    await teacher.evaluate(()=>Object.defineProperty(navigator,'install',{configurable:true,value:async()=>{throw new DOMException('Cancelled','AbortError');}}));
    let downloads=0;teacher.on('download',()=>downloads++);await teacher.click('#install-app');await teacher.waitForFunction(()=>document.querySelector('#install-status').textContent.includes('nem fejeződött'));assert.equal(downloads,0);assert.ok(await teacher.locator('#install-app').isVisible());
    await teacher.evaluate(()=>Object.defineProperty(navigator,'install',{configurable:true,value:async(options)=>{window.installActive=navigator.userActivation.isActive;window.installOptions=options;}}));await teacher.click('#install-app');await teacher.waitForFunction(()=>document.querySelector('#install-status').textContent.includes('még nem sikerült igazolni'));assert.ok(await teacher.locator('#install-app').isVisible());assert.equal(await teacher.evaluate(()=>window.installActive),true);assert.deepEqual(await teacher.evaluate(()=>window.installOptions),{manifest:new URL('manifest.webmanifest',url).href,manifestId:url});assert.equal(downloads,0);await teacher.evaluate(()=>dispatchEvent(new Event('appinstalled')));assert.equal(await teacher.locator('#install-app').isVisible(),false);

    await teacher.goto(url+'#elso-kor');await teacher.locator('.notes-part').first().waitFor();await teacher.click('#practice-mode');await teacher.locator('#exercise button[type=submit]').click();
    await teacher.waitForFunction(()=>JSON.parse(localStorage.getItem('leila.sync.v1')).dirty===false);assert.match(await teacher.locator('.step-type').innerText(),/02/);
    await teacher.selectOption('#radio','audio');await teacher.selectOption('#tv','av');await teacher.selectOption('#podcast','ondemand');await teacher.locator('#exercise button[type=submit]').click();
    await teacher.waitForFunction(()=>JSON.parse(localStorage.getItem('leila.sync.v1')).dirty===false);assert.ok(await teacher.locator('#next-step').isVisible());
    await teacher.click('#next-step');await teacher.waitForFunction(()=>JSON.parse(localStorage.getItem('leila.sync.v1')).dirty===false);assert.match(await teacher.locator('.step-type').innerText(),/03/);
    await teacher.reload();await teacher.click('#practice-mode');assert.match(await teacher.locator('.step-type').innerText(),/03/);
    await teacher.click('#manager-link');await teacher.locator('.stats-table').first().waitFor();assert.match(await teacher.locator('.manager-summary').innerText(),/0 \/ 14/);assert.ok(await teacher.locator('#logout').isVisible());await teacher.click('#logout');await teacher.locator('#auth-section').waitFor({state:'visible'});await teachers.close();
    // Denied storage must leave the app usable and explain how to export progress.
    const blocked = await context.newPage();
    await blocked.addInitScript(() => { localStorage.clear(); Storage.prototype.setItem = () => { throw new DOMException('Denied','QuotaExceededError'); }; });
    await blocked.goto(url); await blocked.fill('#login-pin','123456');await blocked.click('#login-button');
    assert.match(await blocked.locator('#login-status').innerText(),/nem engedi a helyi mentést/); await blocked.close();
    assert.deepEqual(errors,[],'Browser errors'); assert.deepEqual(failed,[],'Failed assets');
    console.log('PASS: all 14 steps, incorrect answers, selective hints, both oral phases, reload/resume, notes, thesis, export, invalid import, offline reload, denied storage, and 320/375/390/768/1024/1440px overflow checks.');
  } finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }
})().catch(error => { console.error(error); process.exitCode = 1; server.close(); });
