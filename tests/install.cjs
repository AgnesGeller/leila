const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.wav':'audio/wav','.css':'text/css','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml','.ttf':'font/ttf'};
const server=http.createServer(async(req,res)=>{try{const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/^\/leila\//,'/').replace(/\/$/,'/index.html'));if(!file.startsWith(root+path.sep))throw Error();res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');res.end(await fs.readFile(file));}catch{res.statusCode=404;res.end();}});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const browser=await chromium.launch({channel:'chrome',headless:true});const context=await browser.newContext();
 await context.addInitScript(()=>{
  localStorage.setItem('leila.installed.v1','yes');localStorage.setItem('install-test-preserved','tanulási adatok');
  window.relatedApps=[{platform:'webapp',id:location.origin+'/',url:location.origin+'/other.webmanifest'}];
  Object.defineProperty(navigator,'getInstalledRelatedApps',{configurable:true,value:async()=>window.relatedApps});
  Object.defineProperty(navigator,'install',{configurable:true,value:async options=>{window.installOptions=options;window.wasActive=navigator.userActivation.isActive;if(window.installError)throw new DOMException('Cancelled','AbortError');}});
  const original=matchMedia;window.matchMedia=query=>{const media=original(query);if(query==='(display-mode: standalone)')Object.defineProperty(media,'matches',{value:true});return media;};
 });
 await context.route('**/functions/v1/leila-sync',route=>route.abort());const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));let downloads=0;page.on('download',()=>downloads++);
 const url=`http://127.0.0.1:${server.address().port}/leila/`;
 try{
  await page.goto(url);await page.locator('#install-app').waitFor();await page.waitForFunction(()=>localStorage.getItem('leila.installed.v1')===null);assert.equal(await page.evaluate(()=>localStorage.getItem('install-test-preserved')),'tanulási adatok');
  const cdp=await context.newCDPSession(page);const manifest=await cdp.send('Page.getAppManifest');assert.deepEqual(manifest.errors,[]);const data=JSON.parse(manifest.data);assert.match(data.name,/^LEILA/);assert.equal(new URL(data.id,manifest.url).href,url);assert.equal(manifest.manifest.id,url,'A Chrome által feldolgozott appazonosító is a LEILA útvonala legyen.');assert.equal(new URL(data.scope,manifest.url).href,url);assert.equal(data.related_applications[0].id,'https://agnesgeller.github.io/leila/');
  await page.click('#install-app');await page.waitForFunction(()=>document.querySelector('#install-status').textContent.includes('még nem sikerült igazolni'));assert.deepEqual(await page.evaluate(()=>window.installOptions),{manifest:url+'manifest.webmanifest',manifestId:url});assert.equal(await page.evaluate(()=>window.wasActive),true);assert.ok(await page.locator('#install-app').isVisible());
  await page.evaluate(()=>window.installError=true);await page.click('#install-app');await page.waitForFunction(()=>document.querySelector('#install-status').textContent.includes('nem fejeződött'));assert.ok(await page.locator('#install-app').isVisible());
  await page.evaluate(()=>{window.installError=false;window.relatedApps=[{platform:'webapp',id:new URL('./',location.href).href,url:new URL('manifest.webmanifest',location.href).href}];});await page.click('#install-app');await page.waitForFunction(()=>document.querySelector('#install-app').hidden);assert.equal(await page.evaluate(()=>localStorage.getItem('leila.installed.v2')),url);
  await page.evaluate(()=>{window.relatedApps=[];document.dispatchEvent(new Event('visibilitychange'));});await page.locator('#install-app').waitFor();
  await page.evaluate(()=>{Object.defineProperty(navigator,'install',{configurable:true,value:undefined});const event=new Event('beforeinstallprompt',{cancelable:true});Object.defineProperties(event,{prompt:{value:async()=>{}},userChoice:{value:Promise.resolve({outcome:'accepted'})}});dispatchEvent(event);});await page.click('#install-app');await page.waitForFunction(()=>document.querySelector('#install-status').textContent.includes('még nem sikerült igazolni'));assert.ok(await page.locator('#install-app').isVisible());await page.evaluate(()=>dispatchEvent(new Event('appinstalled')));assert.equal(await page.locator('#install-app').isVisible(),false);
  await page.reload();await page.locator('#install-app').waitFor();assert.equal(await page.evaluate(()=>localStorage.getItem('leila.installed.v2')),null);assert.equal(downloads,0);assert.deepEqual(errors,[]);
  console.log('PASS: Chrome manifest identity/scope; explicit LEILA target; legacy marker recovery without data loss; unrelated installed app and standalone window; resolved-but-unconfirmed install; cancellation; confirmed own identity; removal; classic appinstalled; no HTML download.');
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;server.close();});
