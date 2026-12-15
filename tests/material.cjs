const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const L=require('../learning.js');
const sandbox={window:{}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','assets','material.js'),'utf8'),sandbox);
const book=JSON.parse(JSON.stringify(sandbox.window.LEILA_BOOK));
assert.equal(book.length,60);assert.equal(book.reduce((sum,t)=>sum+t.parts.length,0),210);
if(process.argv[2])assert.deepEqual(book,JSON.parse(fs.readFileSync(process.argv[2],'utf8').replace(/^\uFEFF/,'')),'A beépített anyag eltér a megadott forrástól.');
let parts=0,variants=0;
for(const topic of book){
 assert.deepEqual(topic.parts.map(p=>p.label),['a','b','c','d'].slice(0,topic.parts.length));
 for(const part of topic.parts){
  for(const key of ['title','text','definition','keywords','question','answer','example'])assert.ok(part[key]?.trim());
  parts++;
  assert.equal(new Set([0,1,2].map(n=>L.normalize(L.cloze(part,n).term))).size,3,topic.number+part.label+' ismétlődő kiegészítések');
  for(let round=0;round<6;round++){
   const word=L.cloze(part,round);assert.equal(word.before+word.term+word.after,word.text);assert.ok([part.definition,part.text,part.answer,part.example].some(text=>text.includes(word.text)));assert.ok(word.term.length>=3);assert.ok(!L.normalize(word.before+' '+word.after).includes(L.normalize(word.term)));assert.equal(L.normalize(word.term),L.normalize(word.term.toLocaleUpperCase('hu')));
   for(const field of ['title','definition']){const choices=L.choices(topic,part,field,topic.number*137+round);assert.ok(choices.length>=2);assert.equal(choices.filter(c=>c.id===part.label).length,1);assert.equal(new Set(choices.map(c=>c.text)).size,choices.length);for(const choice of choices)assert.equal(choice.text,topic.parts.find(p=>p.label===choice.id)[field]);}
   const words=L.wordChoices(topic,part,round,topic.number*137+round);assert.ok(words.length>=2);assert.equal(words.filter(w=>w.id==='a').length,1);assert.equal(L.normalize(words.find(w=>w.id==='a').text),L.normalize(word.term));assert.equal(new Set(words.map(w=>w.text)).size,words.length);for(const option of words)assert.ok(option.id==='a'||topic.parts.some(p=>L.phrases(p).some(item=>item.term===option.text)));
   const matching=L.matching(topic,part,topic.number*137+part.label.charCodeAt(0)*17+round*29);assert.ok(matching.length>=2);assert.equal(new Set(matching.map(p=>L.normalize(p.title))).size,matching.length);assert.equal(new Set(matching.map(p=>p.definition)).size,matching.length);for(const row of matching)assert.ok(!L.normalize(row.definition).includes(L.normalize(row.title))&&[part.definition,part.text,part.answer,part.example].some(text=>text.includes(row.definition.replace(' ___ ',row.title))));variants++;
  }
  const chunks=L.chunks(part);assert.ok(chunks.length>=2);assert.ok([part.answer,part.definition].map(s=>s.replace(/\s+/g,' ')).includes(chunks.join(' ')));
 }
}
const question6a=L.cloze(book[5].parts[0]);
assert.equal(question6a.term,'IX. cikke');
assert.equal(question6a.base,'IX. cikk');
assert.equal(question6a.before,'Az Alaptörvény ');
assert.equal(question6a.after,' védi a véleménynyilvánítás és a sajtó szabadságát, valamint a sajtó sokszínűségét.');
const start=Date.UTC(2026,0,1),e=L.create();e.step=8;L.finish(e,start);assert.equal(e.successDays,1);assert.equal(e.dueAt,start+86400000);
L.restart(e);e.step=8;L.finish(e,start+1000);assert.equal(e.successDays,1);
L.restart(e);e.step=8;L.finish(e,start+2*86400000);assert.equal(e.successDays,2);assert.equal(e.dueAt,start+5*86400000);
e.weak=[1,4];L.restart(e,true);assert.deepEqual(L.tasks(e),[1,4,7]);assert.equal(e.step,0);
e.weak=[1];L.finish(e,start);assert.equal(e.dueAt,start+15*60000);
const helped=L.create();helped.weak=[1];L.finish(helped,start);L.restart(helped,true);L.finish(helped,start+1000);assert.equal(helped.successDays,1);
assert.equal(L.clean({step:1}).expandedWords,false);assert.equal(L.clean(L.create()).expandedWords,true);
const cleaned=L.clean({step:99,selection:{'__proto__':'x',pick:'z',a:'b'},draft:'x'.repeat(800),order:[0,0],weak:[1,1,99]});assert.equal(cleaned.step,0);assert.equal(cleaned.draft.length,500);assert.deepEqual(cleaned.weak,[1]);assert.deepEqual(cleaned.order,[]);assert.deepEqual(cleaned.selection,{a:'b'});
console.log(`PASS: 60 source topics / 210 parts; ${parts} extended parts, ${parts*8} exercise stages, ${variants} round variants; exact source preservation, unique answer choices, source-based clozes and sentence assembly, sanitization and spaced review.`);
