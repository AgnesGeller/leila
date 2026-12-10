(() => {
  'use strict';
  const L=window.LeilaLearning;
  const $=(selector,root=document)=>root.querySelector(selector);
  const all=(selector,root=document)=>[...root.querySelectorAll(selector)];
  const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let ctx,view='notes',number=0,sectionMode='notes';
  const guide=[
    'Olvasd el a témacímet. Koppints arra az egy magyarázatra, amelyik ehhez tartozik, majd nyomd meg az Ellenőrzöm gombot.',
    'A tananyag egyik szava vagy kifejezése hiányzik a mondatból. Írd a mezőbe, mi kerül a vonal helyére, majd nyomd meg az Ellenőrzöm gombot.',
    'Olvasd el a példát. Koppints arra a témára, amelyet a példa szemléltet, majd nyomd meg az Ellenőrzöm gombot.',
    'A ↑ és ↓ gombokkal tedd sorrendbe a mondatrészleteket. A tananyag válaszának eredeti mondatát építsd össze, majd nyomd meg az Ellenőrzöm gombot.',
    'Írj rövid választ a kérdésre a saját szavaiddal. Utána a Megnézem a megoldást gombbal hasonlítsd össze a tananyag válaszával. Itt te ellenőrzöd a megfogalmazásodat.',
    'Mindegyik mondatból egy kulcsszó hiányzik. A mondat alatti listából válaszd ki az odaillő szót. Csak ennek az egy részkérdésnek a szavait kapcsoljuk össze. Ha mindegyik kész, nyomd meg az Ellenőrzöm gombot.',
    'Egy korábbi fogalom most másik mondatból hiányzik. Idézd fel a vonal helyére illő szót vagy kifejezést, írd a mezőbe, majd nyomd meg az Ellenőrzöm gombot.',
    'Mondd el hangosan a kérdésre adott rövid feleletet. Először használhatod a kulcsszavakat. Pipáld ki, ha elmondtad; utána az alsó gomb elrejti a kulcsszavakat, és még egyszer elmondhatod segítség nélkül.'
  ];
  const part=()=>ctx.topic.parts.find(p=>p.label===(ctx.state.activeParts[number]||'a'))||ctx.topic.parts[0];
  function entry(){ctx.state.courses[number]||={};return ctx.state.courses[number][part().label]||=(L.create());}
  const current=()=>L.tasks(entry())[entry().step];
  const seed=()=>number*137+part().label.charCodeAt(0)*17+entry().round*29;
  function neighbors(){const list=window.LEILA_BOOK.flatMap(t=>t.parts.map(p=>({number:t.number,label:p.label,title:p.title}))),index=list.findIndex(item=>item.number===number&&item.label===part().label);return {previous:list[index-1],next:list[index+1]};}
  function navigation(){const nearby=neighbors();return `<div class="question-nav"><button class="btn btn-outline-leila" data-question-nav="previous" ${nearby.previous?'':'disabled'}>${nearby.previous?'← '+nearby.previous.number+nearby.previous.label:'A gyűjtemény eleje'}</button><button class="btn btn-outline-leila" data-question-nav="next" ${nearby.next?'':'disabled'}>${nearby.next?nearby.next.number+nearby.next.label+' →':'A gyűjtemény vége'}</button></div>`;}
  function bindNavigation(){all('[data-question-nav]',ctx.root).forEach(button=>button.onclick=()=>{const target=neighbors()[button.dataset.questionNav];if(target)ctx.onOpen(target.number,target.label);});}
  function activity(kind){document.dispatchEvent(new CustomEvent('leila:activity',{detail:{kind,seconds:0,step:current(),topic:number,part:part().label}}));}
  function focus(){const el=$('#course-body h2');if(el){el.setAttribute('tabindex','-1');if($('#course-instructions'))el.setAttribute('aria-describedby','course-instructions');el.focus({preventScroll:true});if(innerWidth<768)($('#course-body .task-instruction')||el).scrollIntoView({block:'start',behavior:'instant'});}}
  function render(){
    const p=part(),saved=ctx.state.courses[number]?.[p.label],tasks=saved?L.tasks(saved):L.kinds.map((_,i)=>i);
    ctx.root.innerHTML=`<section class="study-sheet course-sheet" data-part-color="${p.label}" data-mode="${sectionMode}"><div class="sheet-top"><p class="eyebrow">${number}. tétel · válassz részkérdést</p><div class="part-tabs" role="group" aria-label="Részkérdések">${ctx.topic.parts.map(item=>`<button class="part-tab ${item.label===p.label?'active':''}" data-course-part="${item.label}" data-part-color="${item.label}" aria-pressed="${item.label===p.label}" aria-label="${esc(item.label+') '+item.title)}">${number}${item.label}</button>`).join('')}</div>${navigation()}<p class="selected-part-title">${number}${p.label} — ${esc(p.title)}</p>${view==='practice'?`<details class="practice-change"><summary>Másik feladatformát választok</summary>${practicePicker()}</details><div class="progress-row"><span>${Math.min((saved?.step||0)+1,tasks.length)} / ${tasks.length} lépés</span><span>${saved?.cycles||0} lezárt kör</span></div><div class="progress-track" role="progressbar" aria-label="A részkérdés gyakorlása" aria-valuemin="0" aria-valuemax="${tasks.length}" aria-valuenow="${saved?.step||0}"><div class="progress-fill" style="width:${(saved?.step||0)/tasks.length*100}%"></div></div>`:''}</div><div class="lesson" id="course-body"></div><div class="sheet-bottom"><span>${number}. tétel · ${p.label})</span><span>Innen folytatjuk, ha megállsz.</span></div></section>`;
    all('[data-course-part]',ctx.root).forEach(button=>button.onclick=()=>{ctx.state.activeParts[number]=button.dataset.coursePart;view=sectionMode==='practice'?'setup':'notes';ctx.save();render();});
    if(view==='notes')renderNotes();else if(view==='setup')renderSetup();else if(entry().step>=L.tasks(entry()).length)renderComplete();else renderTask();bindNavigation();bindPracticePicker();
  }
  function practicePicker(button=true){return `<div class="practice-picker"><label class="mini-label" for="practice-format">Hogyan szeretnél gyakorolni?</label><select class="form-select" id="practice-format"><option value="all">Teljes kör · minden feladatforma</option>${L.labels.map((label,i)=>`<option value="${i}" ${entry().review.length===1&&entry().review[0]===i?'selected':''}>${esc(label)}</option>`).join('')}</select>${button?'<button class="btn btn-outline-leila" id="start-format">Új gyakorlás indítása →</button>':''}<p class="small">Az indítás új kört kezd a kiválasztott formában. A korábbi lezárt körök megmaradnak.</p></div>`;}
  function bindPracticePicker(){if(!$('#start-format'))return;$('#start-format').onclick=()=>{const choice=$('#practice-format').value,e=entry();L.restart(e);if(choice!=='all')e.review=[Number(choice)];view='practice';ctx.save();render();focus();};}
  function renderNotes(){
    const p=part(),e=ctx.state.courses[number]?.[p.label];
    $('#course-body').innerHTML=`<div class="task-instruction"><strong>Először olvasd el</strong><p>Ez a ${number}. tétel ${p.label}) kérdése. Olvasd el a magyarázatot és a példát. A fenti gombokkal szabadon válthatsz a részkérdések között. Feladatokhoz a menüben válaszd a Gyakorlás pontot.</p></div><h2>${number}${p.label} — ${esc(p.title)}</h2><p class="course-material">${esc(p.text)}</p><p class="keywords">${esc(p.keywords)}</p><div class="analogy"><strong>Egy példa</strong><p class="mb-0 mt-2">${esc(p.example)}</p></div><details class="notes-part"><summary>Ellenőrző kérdés és válasz</summary><p class="mt-3"><strong>${esc(p.question)}</strong></p><p>${esc(p.answer)}</p><p class="small">${esc(p.anchor||'')}</p></details>`;
  }
  function renderSetup(){
    const e=entry(),unfinished=e.step<L.tasks(e).length;
    $('#course-body').innerHTML=`<h2>${number}${part().label} gyakorlása</h2><p>Válassz egy feladatformát, vagy járd végig a teljes kört mind a nyolc formában.</p>${practicePicker()}${unfinished&&(e.step>0||e.passed||e.draft)?'<button class="btn btn-leila" id="course-resume">Folytatom a megkezdett kört →</button>':''}${!unfinished?'<button class="btn btn-outline-leila" id="course-results">Az előző kör eredménye</button>':''}`;
    if($('#course-resume'))$('#course-resume').onclick=()=>{view='practice';render();};
    if($('#course-results'))$('#course-results').onclick=()=>{view='practice';render();};
  }

  function picks(options){return `<div class="options">${options.map(o=>`<label class="option"><input type="radio" name="course-choice" value="${o.id}" ${entry().selection.pick===o.id?'checked':''}><span>${esc(o.text)}</span></label>`).join('')}</div>`;}
  function submitButton(label='Ellenőrzöm'){return `<div class="actions"><button class="btn btn-leila" type="submit">${label} →</button></div>`;}
  function renderTask(){
    const p=part(),e=entry(),kind=current();let body='';
    if(kind===0)body=`<h2>${e.round%2?'Melyik magyarázat illik ide?':'Ismerd fel a gondolatot.'}</h2><p><strong>${esc(p.title)}</strong></p>${picks(L.choices(ctx.topic,p,'definition',seed()))}${submitButton()}`;
    if(kind===1||kind===6){const item=L.cloze(p,e.round+(kind===6?1:0));body=`<h2>${kind===1?'Mi hiányzik a mondatból?':'Térjünk vissza egy kulcsszóhoz.'}</h2><div class="analogy">${esc(item.before)}<strong class="missing-word"> ___ </strong>${esc(item.after)}</div><label class="mini-label" for="course-word">A hiányzó szó vagy kifejezés</label><input id="course-word" class="form-control" value="${esc(e.draft)}" maxlength="120" autocomplete="off" autocapitalize="off" spellcheck="false">${submitButton()}`;}
    if(kind===2)body=`<h2>${e.round%2?'Melyik témát szemlélteti ez a helyzet?':'Kapcsold a példát a fogalomhoz.'}</h2><div class="analogy">${esc(p.example)}</div>${picks(L.choices(ctx.topic,p,'title',seed()+41))}${submitButton()}`;
    if(kind===3){const text=L.chunks(p);if(e.order.length!==text.length||e.order.some(i=>i>=text.length)){e.order=L.shuffle(text.map((_,i)=>i),seed()+13);if(e.order.every((id,i)=>id===i))e.order.push(e.order.shift());}body=`<h2>Építsd össze a feleletet.</h2><p class="small">A kérdés: ${esc(p.question)}</p><ol class="order-list">${e.order.map((id,i)=>`<li><span>${esc(text[id])}</span><button type="button" data-course-move="${i}" data-direction="-1" aria-label="${i+1}. részlet feljebb" ${i===0?'disabled':''}>↑</button><button type="button" data-course-move="${i}" data-direction="1" aria-label="${i+1}. részlet lejjebb" ${i===text.length-1?'disabled':''}>↓</button></li>`).join('')}</ol>${submitButton()}`;}
    if(kind===4)body=`<h2>Most a saját szavaiddal.</h2><p class="lead-copy">${esc(p.question)}</p><label class="mini-label" for="course-answer">A rövid válaszod — legfeljebb 500 karakter</label><textarea class="form-control" id="course-answer" maxlength="500" rows="4">${esc(e.draft)}</textarea>${submitButton('Megnézem a megoldást')}`;
    if(kind===5){const rows=L.matching(ctx.topic,p,seed());body=`<h2>Válaszd ki a mondatok kulcsszavait.</h2>${rows.map((row,i)=>`<div class="course-match"><label for="course-match-${row.label}"><span class="mini-label">${i+1}. magyarázat</span>${esc(row.definition)}</label><select class="form-select mt-3" id="course-match-${row.label}" data-course-match="${row.label}"><option value="">Válassz kulcsszót…</option>${L.shuffle(rows,seed()+i).map(option=>`<option value="${option.label}" ${e.selection[row.label]===option.label?'selected':''}>${esc(option.label+') '+option.title)}</option>`).join('')}</select><p class="small mt-2 mb-0" data-selected-title="${row.label}">${esc(rows.find(r=>r.label===e.selection[row.label])?.title||'')}</p></div>`).join('')}${submitButton()}`;}
    if(kind===7)body=`<h2>${e.oralPhase?'Mondd el kapaszkodó nélkül.':'Először kulcsszavakkal.'}</h2><p class="lead-copy">${esc(p.question)}</p>${e.oralPhase?'':`<p class="keywords">${esc(p.keywords)}</p>`}<p class="small">Nem készül hangfelvétel. Mondd el hangosan a választ, majd jelöld, ha kész vagy.</p><label class="check-row"><input id="course-oral" type="checkbox" ${e.selection.pick==='a'?'checked':''}><span>${e.oralPhase?'Elmondtam segítség nélkül.':'Elmondtam a kulcsszavak segítségével.'}</span></label>${submitButton(e.oralPhase?'Befejeztem a feleletet':'Elrejtem a kulcsszavakat')}${e.oralPhase?'<button class="text-button" type="button" id="course-oral-help">Még kérek kulcsszavakat</button>':''}`;
    const task=e.passed?'Ezt a feladatot már teljesítetted. Az alsó Következő feladat gombbal folytasd.':guide[kind];
    $('#course-body').innerHTML=`<p class="practice-badge">Gyakorlás · ${number}${p.label}</p><p class="step-type">${e.step+1}. lépés · ${L.labels[kind]}</p><div class="task-instruction" id="course-instructions"><strong>Mit csinálj?</strong><p>${task}</p></div><form id="course-exercise" novalidate>${body}</form><div id="course-feedback" class="feedback" role="status" hidden></div>`;
    $('#course-exercise').onsubmit=event=>{event.preventDefault();check();};
    all('input[name=course-choice]').forEach(input=>input.onchange=()=>{e.selection.pick=input.value;ctx.save();});
    for(const id of ['course-word','course-answer'])if($('#'+id))$('#'+id).oninput=event=>{e.draft=event.target.value;ctx.save();};
    all('[data-course-match]').forEach(select=>select.onchange=()=>{e.selection[select.dataset.courseMatch]=select.value;const chosen=L.matching(ctx.topic,p,seed()).find(item=>item.label===select.value);$(`[data-selected-title="${select.dataset.courseMatch}"]`).textContent=chosen?.title||'';ctx.save();});
    all('[data-course-move]').forEach(button=>button.onclick=()=>{const from=Number(button.dataset.courseMove),to=from+Number(button.dataset.direction);[e.order[from],e.order[to]]=[e.order[to],e.order[from]];ctx.save();renderTask();const next=$(`[data-course-move="${to}"][data-direction="${button.dataset.direction}"]:not(:disabled)`);(next||$(`[data-course-move="${to}"]:not(:disabled)`))?.focus();});
    if($('#course-oral'))$('#course-oral').onchange=event=>{e.selection.pick=event.target.checked?'a':'';ctx.save();};
    if($('#course-oral-help'))$('#course-oral-help').onclick=()=>{if(!e.weak.includes(7))e.weak.push(7);e.oralPhase=0;e.selection={};ctx.save();renderTask();};
    if(e.passed)showSuccess();
  }
  function feedback(message){const box=$('#course-feedback');box.hidden=false;box.className='feedback';box.textContent=message;}
  function wrong(message){const e=entry();if(!e.weak.includes(current()))e.weak.push(current());e.help=Math.min(3,e.help+1);ctx.save();activity('retry');feedback(message);}
  function check(){
    const p=part(),e=entry(),kind=current();
    if(kind===0||kind===2){if(!e.selection.pick){feedback('Előbb koppints az egyik válaszra.');return;}if(e.selection.pick===p.label)pass();else wrong(kind===0?`Olvasd össze a címet ezzel a meghatározással: ${p.definition} Válassz újra!`:`A tananyag ezt a példát a következő témához kapcsolja: ${p.title}. Jelöld meg ezt a címet!`);}
    if(kind===1||kind===6){const item=L.cloze(p,e.round+(kind===6?1:0));if(!e.draft.trim()){feedback('Írd a hiányzó szót vagy kifejezést a mezőbe.');$('#course-word').focus();return;}if(L.normalize(e.draft)===L.normalize(item.term))pass();else wrong(e.help?`A keresett kifejezés: ${item.term}. Írd be még egyszer, hogy felidézd!`:`Egy kis segítség: a keresett kifejezés első betűje „${item.term[0]}”. Olvasd el újra a mondatot, és próbáld meg!`);}
    if(kind===3){const text=L.chunks(p);if(e.order.map(i=>text[i]).join(' ')===text.join(' '))pass();else wrong(e.help?`Az eredeti válasz így hangzik: ${text.join(' ')} Rendezd át ennek megfelelően a részleteket!`:`A mondat első részlete: „${text[0]}”. Ezzel kezdd, majd tedd sorba a folytatást!`);}
    if(kind===4){if(e.draft.trim().length<3){feedback('Előbb írj egy rövid választ a szövegmezőbe.');$('#course-answer').focus();return;}compare();}
    if(kind===5){const rows=L.matching(ctx.topic,p,seed());if(rows.some(row=>!e.selection[row.label])){feedback('Minden mondat alatt válassz egy kulcsszót a listából.');return;}if(rows.every(row=>e.selection[row.label]===row.label))pass();else wrong('Még nem minden szó illik a mondatába. Olvasd össze a mondatot a választott szóval; a Tananyag fülön is visszanézheted őket.');}
    if(kind===7){if(e.selection.pick!=='a'){feedback('Előbb mondd el a rövid feleletet, majd pipáld ki a négyzetet.');return;}if(!e.oralPhase){e.oralPhase=1;e.selection={};ctx.save();renderTask();focus();}else pass();}
  }
  function compare(){
    const box=$('#course-feedback');box.hidden=false;box.className='feedback';box.innerHTML=`<p><strong>Hasonlítsd össze a saját válaszoddal</strong></p><p class="mt-2">${esc(part().answer)}</p><p class="small mt-3">Nem kell szó szerint egyeznie. Nézd meg, hogy a válaszod tartalmazza-e ezt az összefüggést. Ha igen, pipáld ki, majd válaszd ki, mennyi segítség kellett.</p><label class="check-row"><input id="course-self-check" type="checkbox"><span>A saját válaszom lényegében megmagyarázza a fenti választ.</span></label><div class="actions"><button class="btn btn-leila" id="course-self-pass">Önállóan is ment</button><button class="btn btn-outline-leila" id="course-self-help">Segítséggel állt össze</button><button class="text-button" id="course-self-edit">Még pontosítok</button></div>`;
    const accept=help=>{if(!$('#course-self-check').checked){$('#course-self-check').focus();return;}const e=entry();e.lastAnswer=e.draft;if(help&&!e.weak.includes(current()))e.weak.push(current());pass();};
    $('#course-self-pass').onclick=()=>accept(false);$('#course-self-help').onclick=()=>accept(true);$('#course-self-edit').onclick=()=>$('#course-answer').focus();
  }
  function pass(){entry().passed=true;ctx.save();activity('success');ctx.celebrate();showSuccess();}
  function showSuccess(){
    const box=$('#course-feedback');box.hidden=false;box.className='feedback success';box.innerHTML='<p>Összeállt! Ezt a gondolatot más helyzetben is visszahívjuk. ♡</p><button class="btn btn-leila mt-3" id="course-next">Következő feladat →</button>';
    all('input,textarea,select,button',$('#course-exercise')).forEach(input=>input.disabled=true);
    $('#course-next').textContent=entry().step===L.tasks(entry()).length-1?'Lezárom ezt a kört →':'Következő feladat →';
    $('#course-next').onclick=()=>{const e=entry();e.step++;e.passed=false;e.draft='';e.selection={};e.order=[];e.oralPhase=0;e.help=0;if(e.step>=L.tasks(e).length)L.finish(e);ctx.save();render();focus();};
  }
  function renderComplete(){
    const e=entry(),p=part(),next=ctx.topic.parts.find(item=>!(ctx.state.courses[number]?.[item.label]?.cycles>0));
    const due=new Intl.DateTimeFormat('hu-HU',{month:'long',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(e.dueAt));
    $('#course-body').innerHTML=`<p class="step-type">${number}. tétel · ${p.label}) · kör lezárva</p><div class="end-heart" aria-hidden="true">♡</div><h2>Ma ezzel is közelebb kerültél.</h2><p>${esc(p.title)}</p><p>${e.weak.length?`${e.weak.length} feladattípusnál jól jön még egy visszatérés. Most röviden csak ezeket is gyakorolhatod.`:'Végigértél a kiválasztott feladatokon. Egy későbbi ismétléssel figyelheted meg, mi maradt meg önállóan is.'}</p><p class="small">Következő javasolt ismétlés: ${esc(due)}. Ez javaslat; korábban is visszatérhetsz.</p>${e.lastAnswer?`<details class="notes-part"><summary>Az utolsó saját válaszod</summary><p class="mt-3">${esc(e.lastAnswer)}</p></details>`:''}<div class="actions">${e.weak.length?'<button class="btn btn-leila" id="course-review-weak">A bizonytalan részeket ismétlem</button>':''}<button class="btn btn-outline-leila" id="course-repeat">Új kör, más megfogalmazásban</button>${next?'<button class="btn btn-leila" id="course-next-part">Jöhet a következő részkérdés →</button>':'<button class="btn btn-leila" id="course-next-topic">Másik tételt választok →</button>'}</div>`;
    const restart=weakOnly=>{L.restart(e,weakOnly);ctx.save();render();focus();};
    $('#course-repeat').onclick=()=>restart(false);if($('#course-review-weak'))$('#course-review-weak').onclick=()=>restart(true);
    if($('#course-next-part'))$('#course-next-part').onclick=()=>{ctx.state.activeParts[number]=next.label;view=sectionMode==='practice'?'setup':'notes';ctx.save();render();focus();};
    if($('#course-next-topic'))$('#course-next-topic').onclick=ctx.openCatalog;
  }
  window.LeilaCourses={mount(options){ctx=options;if(number!==ctx.topic.number||sectionMode!==ctx.mode){number=ctx.topic.number;sectionMode=ctx.mode||'notes';view=sectionMode==='practice'?'setup':'notes';}render();},reset(){view='notes';number=0;}};
})();
