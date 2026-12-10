const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const vm=require('node:vm');
const {chromium}=require('playwright');
const L=require('../learning.js');
const root=path.resolve(__dirname,'..');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.ttf':'font/ttf','.webmanifest':'application/manifest+json'};
const server=http.createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost'),file=path.resolve(root,'.'+url.pathname.replace(/^\/leila\//,'/').replace(/\/$/,'/index.html'));if(!file.startsWith(root+path.sep))throw Error();res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');res.end(await fs.readFile(file));}catch{res.statusCode=404;res.end();}});
(async()=>{
 const sandbox={window:{}};vm.runInNewContext(await fs.readFile(path.join(root,'assets','material.js'),'utf8'),sandbox);const book=JSON.parse(JSON.stringify(sandbox.window.LEILA_BOOK));
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const context=await browser.newContext({viewport:{width:320,height:900},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 const errors=[];const responses=[];
 let serverData;
 await context.route('**/functions/v1/leila-sync',async route=>{const body=route.request().postDataJSON();if(body.action==='write'||!serverData)serverData=structuredClone(body.data);await route.fulfill({json:body.action==='activity'?{ok:true}:{role:'student',shared:true,revision:body.revision+(body.action==='write'?1:0),data:serverData}});});
 await context.addInitScript(()=>{
  if(!localStorage.getItem('leila.v1'))localStorage.setItem('leila.v1',JSON.stringify({version:1,preferencesVersion:2,selectedTopic:2,activeParts:{},courses:{},step:0,done:[],mistakes:[],drafts:{},thesis:{},sound:false,motion:false,vibration:false,oralPhase:0,order:[2,0,3,1]}));
  if(!localStorage.getItem('leila.sync.v1'))localStorage.setItem('leila.sync.v1',JSON.stringify({device:'11111111-1111-4111-8111-111111111111',key:'a'.repeat(64),ready:true,role:'student',revision:0,dirty:false}));
 });
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.stack));page.on('response',r=>{if(r.status()>=400)responses.push(r.url()+' '+r.status());});page.on('dialog',d=>d.accept());
 const url=`http://127.0.0.1:${server.address().port}/leila/`;
 const submit=()=>page.locator('#course-exercise button[type=submit]').click();
 const next=()=>page.click('#course-next');
 async function startAll(){await page.check('#all-formats');await page.click('#start-format');}
 async function noOverflow(label){const size=await page.evaluate(()=>({w:innerWidth,s:document.documentElement.scrollWidth}));assert.ok(size.s<=size.w,label+': '+JSON.stringify(size));}
 async function chooseTopic(n){await page.waitForTimeout(50);if(await page.locator('#back-topics').count())await page.click('#back-topics');await page.click(`[data-topic="${n}"]`);await page.locator('#course-body h2').waitFor();}
 async function solve(n,label,kind,round=0,help=false){
  const topic=book[n-1],part=topic.parts.find(p=>p.label===label);
  assert.ok(await page.locator('#course-instructions').isVisible());
  if(kind===0||kind===2)await page.check(`input[name=course-choice][value="${label}"]`);
  if(kind===1||kind===6)await page.fill('#course-word',L.cloze(part,round+(kind===6?1:0)).term);
  if(kind===3){const chunks=L.chunks(part);for(let target=0;target<chunks.length;target++){let values=await page.locator('.order-list li span').allTextContents(),at=values.findIndex((text,index)=>index>=target&&text===chunks[target]);while(at>target){await page.click(`[data-course-move="${at}"][data-direction="-1"]`);at--;}}}
  if(kind===4){await page.fill('#course-answer',part.answer);await submit();await page.check('#course-self-check');await page.click(help?'#course-self-help':'#course-self-pass');await next();return;}
  if(kind===5)for(const select of await page.locator('[data-course-match]').all())await select.selectOption(await select.getAttribute('data-course-match'));
  if(kind===7)await page.check('input[name=course-choice][value="a"]');
  await submit();await page.locator('#course-feedback.success').waitFor();await next();
 }
 try{
  await page.goto(url);assert.equal(await page.locator('[data-topic]').count(),60);await page.click('[data-topic="2"]');await page.locator('.course-material').waitFor();
  assert.equal(await page.locator('[data-topic]').count(),0);assert.equal(await page.locator('#practice-format').count(),0);assert.equal(await page.locator('#course-exercise').count(),0);assert.equal(await page.locator('.course-material').innerText(),book[1].parts[0].text);
  assert.equal(await page.evaluate(()=>scrollY),0);await page.waitForTimeout(600);assert.equal(await page.evaluate(()=>scrollY),0);
  await page.click('#course-note-answer summary');await page.waitForFunction(()=>document.querySelector('#course-note-answer').open);await page.waitForTimeout(20);
  await page.evaluate(()=>document.dispatchEvent(new CustomEvent('leila:sync-apply',{detail:{data:{step:1}}})));assert.equal(await page.locator('#course-note-answer').evaluate(el=>el.open),true);assert.doesNotMatch(await page.locator('body').innerText(),/Innen folytatjuk, ha megállsz/);
  assert.equal(await page.locator('[data-course-part="a"]').innerText(),'2a');
  await page.click('[data-question-nav="previous"]');assert.match(await page.locator('.selected-part-title').innerText(),/^1d/);await page.click('[data-question-nav="next"]');
  const colors=[];for(const label of ['a','b','c','d']){await page.click(`[data-course-part="${label}"]`);colors.push(await page.locator('.course-sheet').evaluate(el=>getComputedStyle(el).backgroundColor));}assert.equal(new Set(colors).size,4);
  await page.click('#settings-toggle');await page.click('#nav-practice');await page.locator('[data-topic]').first().waitFor();assert.equal(await page.locator('#settings').isVisible(),false);assert.equal(await page.locator('[data-topic]').count(),60);await chooseTopic(2);
  await page.check('[name=practice-kind][value="1"]');
  await page.evaluate(()=>{window.pickerBefore=document.querySelector('[name=practice-kind][value="1"]');document.dispatchEvent(new CustomEvent('leila:sync-apply',{detail:{data:{courses:{}}}}));});
  assert.ok(await page.locator('[name=practice-kind][value="1"]').isChecked());assert.equal(await page.evaluate(()=>window.pickerBefore.isConnected),true);
  await page.evaluate(()=>{const raw={courses:{2:{a:{step:0,round:0,cycles:0,passed:false,weak:[],review:[],draft:'',selection:{},order:[],oralPhase:0,help:0,lastAnswer:'',lastCompletedAt:0,dueAt:0,successDays:0}}}};document.dispatchEvent(new CustomEvent('leila:sync-apply',{detail:{data:raw}}));window.legacyRaw=raw;});
  await page.check('[name=practice-kind][value="1"]');await page.evaluate(()=>{window.pickerBefore=document.querySelector('[name=practice-kind][value="1"]');document.dispatchEvent(new CustomEvent('leila:sync-apply',{detail:{data:window.legacyRaw}}));});assert.ok(await page.locator('[name=practice-kind][value="1"]').isChecked());assert.equal(await page.evaluate(()=>window.pickerBefore.isConnected),true);await page.uncheck('[name=practice-kind][value="1"]');
  assert.equal(await page.locator('.course-material').count(),0);assert.equal(await page.locator('#course-exercise').count(),0);assert.ok(await page.locator('#practice-format').isVisible());await page.click('[data-course-part="a"]');await startAll();
  assert.match(await page.locator('.practice-badge').innerText(),/Gyakorlás · 2a/);await page.locator('input[name=course-choice]:not([value="a"])').first().check();await submit();assert.ok(await page.locator('#course-feedback:not(.success)').isVisible());await solve(2,'a',0,1);
  await page.fill('#course-word',L.cloze(book[1].parts[0],1).term);await page.reload();await page.click('#course-resume');assert.equal(await page.inputValue('#course-word'),L.cloze(book[1].parts[0],1).term);await solve(2,'a',1,1);
  for(let kind=2;kind<8;kind++)await solve(2,'a',kind,1,kind===4);
  await page.locator('#course-review-weak').waitFor();const finished=await page.evaluate(()=>JSON.parse(localStorage.getItem('leila.v1')).courses['2'].a);assert.equal(finished.cycles,1);assert.deepEqual(finished.weak,[0,4]);
  await page.click('#course-review-weak');for(const kind of [0,4,7])await solve(2,'a',kind,2);assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('leila.v1')).courses['2'].a.cycles),1);
  await chooseTopic(25);assert.equal(await page.locator('[data-course-part]').count(),3);await page.click('[data-course-part="c"]');await startAll();for(let kind=0;kind<8;kind++)await solve(25,'c',kind,1);
  await page.reload();await page.click('#course-results');await page.locator('#course-repeat').waitFor();
  await page.evaluate(async()=>{await navigator.serviceWorker.ready;});await context.setOffline(true);await page.reload();await page.click('#course-results');await page.locator('#course-repeat').waitFor();await context.setOffline(false);
  await page.click('#back-topics');assert.equal(await page.locator('[data-topic]:visible').count(),60);assert.equal(await page.locator('input[type=search]').count(),0);await noOverflow('catalog mobile');
  await chooseTopic(10);await page.check('[name=practice-kind][value="1"]');await page.click('#start-format');await solve(10,'a',1,1);assert.equal(await page.locator('#course-repeat').count(),1);assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('leila.v1')).courses['10'].a.cycles),0);
  await page.click('#back-formats');await page.check('[name=practice-kind][value="1"]');await page.click('#start-format');assert.equal(await page.locator('#task-jump option').count(),8);await page.selectOption('#task-jump','7');assert.match(await page.locator('.step-type').innerText(),/Hiányzó szó kiválasztása/i);assert.equal(await page.locator('#course-oral').count(),0);await submit();assert.match(await page.locator('#course-feedback').innerText(),/Előbb válassz/);await page.locator('input[name=course-choice]:not([value="a"])').first().check();await submit();assert.ok(await page.locator('#course-feedback:not(.success)').isVisible());await page.check('input[name=course-choice][value="a"]');await submit();await page.selectOption('#task-jump','3');assert.ok(await page.locator('.order-list').isVisible());await page.selectOption('#task-jump','7');assert.ok(await page.locator('#course-next').isVisible());
  // Multiple checked forms, free arrows, preserved drafts and no completion for skipped work.
  await chooseTopic(3);assert.equal(await page.locator('[name=practice-kind]:checked').count(),0);assert.ok(await page.locator('#start-format').isDisabled());await page.check('[name=practice-kind][value="1"]');await page.check('[name=practice-kind][value="4"]');await page.click('#start-format');
  await page.click('#course-cheat summary');assert.equal(await page.locator('.cheat-scroll .course-material').innerText(),book[2].parts[0].text);assert.ok(await page.locator('.cheat-scroll').isVisible());await noOverflow('cheat mobile');await page.fill('#course-word','megőrzött válasz');await page.selectOption('#task-jump','4');assert.ok(await page.locator('#course-answer').isVisible());await page.fill('#course-answer','Ezt is megőrizzük.');await page.click('#task-previous');assert.equal(await page.inputValue('#course-word'),'megőrzött válasz');await page.click('#task-forward');assert.equal(await page.inputValue('#course-answer'),'Ezt is megőrizzük.');await page.click('#task-forward');assert.match(await page.locator('#course-feedback').innerText(),/Még nem mindegyik/);assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('leila.v1')).courses['3'].a.cycles),0);
  await page.click('#back-formats');assert.ok(await page.locator('#practice-format').isVisible());await page.click('#course-resume');assert.equal(await page.inputValue('#course-answer'),'Ezt is megőrizzük.');await page.reload();await page.click('#course-resume');await page.click('#task-previous');assert.equal(await page.inputValue('#course-word'),'megőrzött válasz');await solve(3,'a',1,1);await solve(3,'a',4,1);assert.equal(await page.locator('#course-repeat').count(),1);await page.click('#back-formats');await page.click('#back-topics');assert.equal(await page.locator('[data-topic]').count(),60);
  await page.click('#nav-topics');await chooseTopic(10);assert.ok(await page.locator('.course-material').isVisible());assert.equal(await page.locator('#practice-format').count(),0);assert.equal(await page.locator('#course-exercise').count(),0);
  await page.click('#nav-practice');await chooseTopic(60);await startAll();await noOverflow('60. tétel mobile');await page.screenshot({path:path.join(__dirname,'artifacts','courses-mobile.png'),fullPage:true});
  // Every source part and every exercise type must render at the smallest supported width.
  await page.route('**/functions/v1/leila-sync',route=>route.abort());
  let rendered=0;
  for(const topic of (process.env.LEILA_SKIP_EXHAUSTIVE?[]:book)){
   await chooseTopic(topic.number);
   for(const part of topic.parts){
    await page.click(`[data-course-part="${part.label}"]`);await startAll();
    for(let kind=0;kind<8;kind++){
     await page.evaluate(({n,label,kind})=>{const data={};document.dispatchEvent(new CustomEvent('leila:sync-read',{detail:data}));const entry={step:kind,round:0,cycles:0,weak:[],review:[],selection:{},order:[],draft:'',passed:false};data.data.courses[n]||={};data.data.courses[n][label]=entry;document.dispatchEvent(new CustomEvent('leila:sync-apply',{detail:{data:data.data}}));},{n:topic.number,label:part.label,kind});
     await noOverflow(`${topic.number}${part.label} kind ${kind}`);assert.ok((await page.locator('#course-instructions').innerText()).length>40);rendered++;
    }
   }
  }
  for(const width of [375,390,768,1024,1440]){await page.setViewportSize({width,height:900});await chooseTopic(43);await startAll();const jump=await page.locator('#task-jump').boundingBox(),back=await page.locator('#back-topics').boundingBox();assert.ok(jump.y>=back.y+back.height,'Feladatváltó a rögzített gomb alatt');await noOverflow('responsive '+width);await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));const sticky=await page.locator('#back-topics').boundingBox();assert.ok(sticky.y>=0&&sticky.y+sticky.height<900,'Gyakorlás: Összes tétel látható '+width);await page.click('#nav-topics');await chooseTopic(43);await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));const readingBack=await page.locator('#back-topics').boundingBox();assert.ok(readingBack.y>=0&&readingBack.y+readingBack.height<900,'Tanulás: Összes tétel látható '+width);await page.click('#nav-practice');await page.locator('[data-topic]').first().waitFor();if(width===1440)await page.screenshot({path:path.join(__dirname,'artifacts','courses-desktop.png'),fullPage:true});}
  assert.deepEqual(errors,[]);assert.deepEqual(responses,[]);
  console.log(`PASS: complete 4-part and 3-part topic flows, wrong answers, weak-only review, checked keyword choice, resume, offline restart, numbered catalog and selected exercise format, ${rendered} exercise renders at 320px, plus 375–1440px layouts.`);
 }catch(error){const cdp=await context.newCDPSession(page);await cdp.send('Runtime.enable');const syntax=[];for(const file of ['assets/material.js','learning.js','courses.js','app.js','sync.js']){const text=await (await page.request.get(new URL(file,url).href)).text();const result=await cdp.send('Runtime.compileScript',{expression:text,sourceURL:file,persistScript:false});if(result.exceptionDetails)syntax.push({file,...result.exceptionDetails});}console.error(JSON.stringify({errors,responses,syntax,body:(await page.locator('body').innerText()).slice(0,2000)}));await page.screenshot({path:path.join(__dirname,'artifacts','courses-failure.png'),fullPage:true});throw error;}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;server.close();});
