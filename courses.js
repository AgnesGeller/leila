(() => {
  'use strict';
  const L=window.LeilaLearning;
  const openNotes=new Map();
  const $=(selector,root=document)=>root.querySelector(selector);
  const all=(selector,root=document)=>[...root.querySelectorAll(selector)];
  const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let ctx,view='notes',number=0,sectionMode='notes',cheatOpen=false;
  const guide=[
    'Olvasd el a témacímet. Koppints arra az egy magyarázatra, amelyik ehhez tartozik, majd nyomd meg az Ellenőrzöm gombot.',
    'A tananyag egyik szava vagy kifejezése hiányzik a mondatból. Írd a mezőbe, mi kerül a vonal helyére, majd nyomd meg az Ellenőrzöm gombot.',
    'Olvasd el a példát. Koppints arra a témára, amelyet a példa szemléltet, majd nyomd meg az Ellenőrzöm gombot.',
    'A ↑ és ↓ gombokkal tedd sorrendbe a mondatrészleteket. Építsd össze a tananyagban szereplő választ, majd nyomd meg az Ellenőrzöm gombot.',
    'Írj rövid választ a kérdésre a saját szavaiddal. Utána a Megnézem a megoldást gombbal hasonlítsd össze a tananyag válaszával. Itt te ellenőrzöd a megfogalmazásodat.',
    'Mindegyik mondatból egy kulcsszó hiányzik. A mondat alatti listából válaszd ki az odaillő szót. Csak ennek az egy részkérdésnek a szavait kapcsoljuk össze. Ha mindegyik kész, nyomd meg az Ellenőrzöm gombot.',
    'Írd a mezőbe a vonal helyére illő szót vagy kifejezést, majd nyomd meg az Ellenőrzöm gombot.',
    'Olvasd el a hiányos mondatot. Válaszd ki az alatta felsorolt szavak közül azt, amelyik a vonal helyére illik. Nyomd meg az Ellenőrzöm gombot.'
  ];
  const part=()=>ctx.topic.parts.find(p=>p.label===(ctx.state.activeParts[number]||'a'))||ctx.topic.parts[0];
  function entry(){ctx.state.courses[number]||={};return ctx.state.courses[number][part().label]||=(L.create());}
  const current=()=>L.tasks(entry())[entry().step];
  const seed=()=>number*137+part().label.charCodeAt(0)*17+entry().round*29;
  function neighbors(){const list=window.LEILA_BOOK.flatMap(t=>t.parts.map(p=>({number:t.number,label:p.label,title:p.title}))),index=list.findIndex(item=>item.number===number&&item.label===part().label);return {previous:list[index-1],next:list[index+1]};}
  function navigation(){const nearby=neighbors();return `<div class="question-nav"><button class="btn btn-outline-leila" data-question-nav="previous" ${nearby.previous?'':'disabled'}>${nearby.previous?'← '+nearby.previous.number+nearby.previous.label:'A gyűjtemény eleje'}</button><button class="btn btn-outline-leila" data-question-nav="next" ${nearby.next?'':'disabled'}>${nearby.next?nearby.next.number+nearby.next.label+' →':'A gyűjtemény vége'}</button></div>`;}
  function bindNavigation(){all('[data-question-nav]',ctx.root).forEach(button=>button.onclick=()=>{const target=neighbors()[button.dataset.questionNav];if(target)ctx.onOpen(target.number,target.label);});}
  function activity(kind){document.dispatchEvent(new CustomEvent('leila:activity',{detail:{kind,seconds:0,step:current(),topic:number,part:part().label}}));}
  function focus(){const el=$('#course-body h2'),body=$('#course-body');if(el&&body){el.setAttribute('tabindex','-1');if($('#course-instructions'))el.setAttribute('aria-describedby','course-instructions');el.focus({preventScroll:true});body.style.scrollMarginTop=(document.querySelector('.topbar').getBoundingClientRect().height+(document.querySelector('.catalog-back')?.getBoundingClientRect().height||0)+16)+'px';body.scrollIntoView({block:'start',behavior:'instant'});}}

  function render(){
    const p=part(),saved=ctx.state.courses[number]?.[p.label],tasks=saved?L.tasks(saved):L.kinds.map((_,i)=>i);
    ctx.root.innerHTML=`<section class="study-sheet course-sheet" data-part-color="${p.label}" data-mode="${sectionMode}"><div class="sheet-top">${sectionMode==='practice'&&view!=='setup'?'<button class="text-button" id="back-formats">← Feladatformák</button>':''}<p class="eyebrow">${number}. tétel · ${sectionMode==='practice'?'gyakorlás':'tanulás'}</p><div class="part-tabs" role="group" aria-label="Részkérdések">${ctx.topic.parts.map(item=>`<button class="part-tab ${item.label===p.label?'active':''}" data-course-part="${item.label}" data-part-color="${item.label}" aria-pressed="${item.label===p.label}" aria-label="${esc(item.label+') '+item.title)}">${number}${item.label}</button>`).join('')}</div>${sectionMode==='notes'?navigation():''}<p class="selected-part-title">${number}${p.label} — ${esc(p.title)}</p>${view==='practice'?`<div class="progress-row"><span>${Math.min((saved?.step||0)+1,tasks.length)} / ${tasks.length} lépés</span><span>${saved?.cycles||0} lezárt kör</span></div><div class="progress-track" role="progressbar" aria-label="A részkérdés gyakorlása" aria-valuemin="0" aria-valuemax="${tasks.length}" aria-valuenow="${saved?.step||0}"><div class="progress-fill" style="width:${(saved?.step||0)/tasks.length*100}%"></div></div>`:''}</div><div class="lesson" id="course-body"></div><div class="sheet-bottom"><span>${number}. tétel · ${p.label})</span></div></section>`;
    all('[data-course-part]',ctx.root).forEach(button=>button.onclick=()=>{ctx.state.activeParts[number]=button.dataset.coursePart;view=sectionMode==='practice'?'setup':'notes';ctx.save();render();});
    if(view==='notes')renderNotes();else if(view==='setup')renderSetup();else if(entry().step>=L.tasks(entry()).length)renderComplete();else renderTask();bindNavigation();bindPracticePicker();if($('#back-formats'))$('#back-formats').onclick=showSetup;
  }
  const formatNames=['Választós kérdés','Szókiegészítés','Példa felismerése','Mondatépítés','Saját válasz','Párosítás','Ismétlő szókiegészítés','Hiányzó szó kiválasztása'];
  function practicePicker(){return `<fieldset class="practice-picker" id="practice-format"><legend>Mivel gyakorolnál?</legend><p class="small">Pipálj ki egyet vagy többet.</p><label class="format-all"><input type="checkbox" id="all-formats"> Mind a nyolc</label><div class="format-list">${formatNames.map((label,i)=>`<label class="format-option"><input type="checkbox" name="practice-kind" value="${i}"><span>${label}</span></label>`).join('')}</div><button class="btn btn-leila" id="start-format" disabled>Indítás →</button></fieldset>`;}
  function bindPracticePicker(){if(!$('#start-format'))return;const inputs=all('[name=practice-kind]');const update=()=>{const count=inputs.filter(i=>i.checked).length;$('#all-formats').checked=count===8;$('#all-formats').indeterminate=count>0&&count<8;$('#start-format').disabled=!count;};inputs.forEach(input=>input.onchange=update);$('#all-formats').onchange=event=>{inputs.forEach(input=>input.checked=event.target.checked);update();};$('#start-format').onclick=()=>{const selected=inputs.filter(input=>input.checked).map(input=>Number(input.value));if(!selected.length)return;const e=entry();L.restart(e);e.review=selected.length===8?[]:selected;view='practice';ctx.save();render();focus();};}
  function showSetup(){view='setup';render();window.scrollTo({top:0,behavior:'instant'});}
  function storeTask(){const e=entry();e.frames||={};e.completed||=[];if(e.passed&&!e.completed.includes(current()))e.completed.push(current());e.frames[current()]=Object.fromEntries(['draft','selection','order','oralPhase','help','passed'].map(key=>[key,structuredClone(e[key])]));}
  function moveTask(target){const e=entry(),tasks=L.tasks(e);storeTask();if(target>=tasks.length){if(!tasks.every(kind=>e.completed.includes(kind))){feedback('Még nem mindegyik feladat kész. A nyilakkal visszatérhetsz hozzájuk, vagy választhatsz másik gyakorlást.');return;}e.step=tasks.length;if(!e.finished){L.finish(e);e.finished=true;}}else{e.step=Math.max(0,target);Object.assign(e,{draft:'',selection:{},order:[],oralPhase:0,help:0,passed:false},e.frames[tasks[e.step]]||{});}ctx.save();render();focus();}
  function taskNavigation(){const e=entry();return `<nav class="exercise-nav" aria-label="Feladatok közötti léptetés"><button class="btn btn-outline-leila" id="task-previous" ${e.step===0?'disabled':''}>← Előző</button><button class="btn btn-outline-leila" id="task-forward">${e.step===L.tasks(e).length-1?'Befejezés ✓':'Következő →'}</button></nav>`;}
  function jumpPicker(){return `<label class="mini-label" for="task-jump">Másik feladat választása</label><select class="form-select" id="task-jump">${formatNames.map((name,kind)=>`<option value="${kind}" ${current()===kind?'selected':''}>${esc(name)}</option>`).join('')}</select>`;}
  function jumpToKind(kind){if(!Number.isInteger(kind)||kind<0||kind>7)return;const e=entry(),tasks=L.tasks(e);let target=tasks.indexOf(kind);if(target<0){e.review=[...tasks,kind];target=e.review.length-1;}moveTask(target);}
  function cheatSheet(){const p=part();return `<details class="cheat-sheet" id="course-cheat" ${cheatOpen?'open':''}><summary>Puska – tétel olvasása</summary><div class="cheat-scroll" tabindex="0" role="region" aria-label="${number}${p.label} tananyaga"><h3>${number}${p.label} — ${esc(p.title)}</h3><p>${esc(p.definition)}</p><p class="course-material">${esc(p.text)}</p><p><strong>Kulcsszavak:</strong> ${esc(p.keywords)}</p><p><strong>Példa:</strong> ${esc(p.example)}</p><p><strong>${esc(p.question)}</strong></p><p>${esc(p.answer)}</p></div></details>`;}
  function renderNotes(){
    const p=part(),noteKey=number+p.label;
    $('#course-body').innerHTML=`<div class="task-instruction"><strong>Először olvasd el</strong><p>Ez a ${number}. tétel ${p.label}) kérdése. Olvasd el a magyarázatot és a példát. A fenti gombokkal szabadon válthatsz a részkérdések között. Feladatokhoz a menüben válaszd a Gyakorlás pontot.</p></div><h2>${number}${p.label} — ${esc(p.title)}</h2><p class="course-material">${esc(p.text)}</p><p class="keywords">${esc(p.keywords)}</p><div class="analogy"><strong>Egy példa</strong><p class="mb-0 mt-2">${esc(p.example)}</p></div><details class="notes-part" id="course-note-answer" ${openNotes.get(noteKey)?'open':''}><summary>Ellenőrző kérdés és válasz</summary><p class="mt-3"><strong>${esc(p.question)}</strong></p><p>${esc(p.answer)}</p><p class="small">${esc(p.anchor||'')}</p></details>`;
    $('#course-note-answer').ontoggle=event=>openNotes.set(noteKey,event.target.open);
  }
  function renderSetup(){
    const e=ctx.state.courses[number]?.[part().label]||L.create(),unfinished=e.step<L.tasks(e).length;
    $('#course-body').innerHTML=`<h2>${number}${part().label} gyakorlása</h2>${practicePicker()}${unfinished&&(e.round>0||e.step>0||e.passed||e.draft)?'<button class="btn btn-leila" id="course-resume">Folytatom a megkezdett kört →</button>':''}${!unfinished?'<button class="btn btn-outline-leila" id="course-results">Az előző kör eredménye</button>':''}`;
    if($('#course-resume'))$('#course-resume').onclick=()=>{view='practice';render();};
    if($('#course-results'))$('#course-results').onclick=()=>{view='practice';render();};
  }

  function picks(options){return `<div class="options">${options.map(o=>`<label class="option"><input type="radio" name="course-choice" value="${o.id}" ${entry().selection.pick===o.id?'checked':''}><span>${esc(o.text)}</span></label>`).join('')}</div>`;}
  function submitButton(label='Ellenőrzöm'){return `<div class="actions"><button class="btn btn-leila" type="submit">${label} →</button></div>`;}
  function renderTask(){
    const p=part(),e=entry(),kind=current();let body='';
    if(kind===0)body=`<h2>${e.round%2?'Melyik magyarázat illik ide?':'Ismerd fel a gondolatot.'}</h2><p><strong>${esc(p.title)}</strong></p>${picks(L.choices(ctx.topic,p,'definition',seed()))}${submitButton()}`;
    if(kind===1||kind===6){const item=L.cloze(p,e.round+(kind===6?1:0),e.expandedWords);body=`<h2>${kind===1?'Mi hiányzik a mondatból?':'Térjünk vissza egy kulcsszóhoz.'}</h2><div class="analogy">${esc(item.before)}<strong class="missing-word"> ___ </strong>${esc(item.after)}</div><label class="mini-label" for="course-word">A hiányzó szó vagy kifejezés</label><input id="course-word" class="form-control" value="${esc(e.draft)}" maxlength="120" autocomplete="off" autocapitalize="off" spellcheck="false">${submitButton()}`;}
    if(kind===2)body=`<h2>${e.round%2?'Melyik témát szemlélteti ez a helyzet?':'Kapcsold a példát a fogalomhoz.'}</h2><div class="analogy">${esc(p.example)}</div>${picks(L.choices(ctx.topic,p,'title',seed()+41))}${submitButton()}`;
    if(kind===3){const text=L.chunks(p);if(e.order.length!==text.length||e.order.some(i=>i>=text.length)){e.order=L.shuffle(text.map((_,i)=>i),seed()+13);if(e.order.every((id,i)=>id===i))e.order.push(e.order.shift());}body=`<h2>Építsd össze a feleletet.</h2><p class="small">A kérdés: ${esc(p.question)}</p><ol class="order-list">${e.order.map((id,i)=>`<li><span>${esc(text[id])}</span><button type="button" data-course-move="${i}" data-direction="-1" aria-label="${i+1}. részlet feljebb" ${i===0?'disabled':''}>↑</button><button type="button" data-course-move="${i}" data-direction="1" aria-label="${i+1}. részlet lejjebb" ${i===text.length-1?'disabled':''}>↓</button></li>`).join('')}</ol>${submitButton()}`;}
    if(kind===4)body=`<h2>Most a saját szavaiddal.</h2><p class="lead-copy">${esc(p.question)}</p><label class="mini-label" for="course-answer">A rövid válaszod — legfeljebb 500 karakter</label><textarea class="form-control" id="course-answer" maxlength="500" rows="4">${esc(e.draft)}</textarea>${submitButton('Megnézem a megoldást')}`;
    if(kind===5){const rows=L.matching(ctx.topic,p,seed());body=`<h2>Válaszd ki a mondatok kulcsszavait.</h2>${rows.map((row,i)=>`<div class="course-match"><label for="course-match-${row.label}"><span class="mini-label">${i+1}. magyarázat</span>${esc(row.definition)}</label><select class="form-select mt-3" id="course-match-${row.label}" data-course-match="${row.label}"><option value="">Válassz kulcsszót…</option>${L.shuffle(rows,seed()+i).map(option=>`<option value="${option.label}" ${e.selection[row.label]===option.label?'selected':''}>${esc(option.label+') '+option.title)}</option>`).join('')}</select><p class="small mt-2 mb-0" data-selected-title="${row.label}">${esc(rows.find(r=>r.label===e.selection[row.label])?.title||'')}</p></div>`).join('')}${submitButton()}`;}
    if(kind===7){const item=L.cloze(p,e.round+2,e.expandedWords);body=`<h2>Melyik szó hiányzik?</h2><div class="analogy">${esc(item.before)}<strong class="missing-word"> ___ </strong>${esc(item.after)}</div>${picks(L.wordChoices(ctx.topic,p,e.round+2,seed(),e.expandedWords))}${submitButton()}`;}

    const task=e.passed?'Ezt a feladatot már teljesítetted. Az alsó nyíllal léphetsz tovább.':guide[kind];
    $('#course-body').innerHTML=`${jumpPicker()}<p class="practice-badge">Gyakorlás · ${number}${p.label}</p><p class="step-type">${e.step+1}. lépés · ${L.labels[kind]}</p><div class="task-instruction" id="course-instructions"><strong>Mit csinálj?</strong><p>${task}</p></div>${cheatSheet()}<form id="course-exercise" novalidate>${body}</form><div id="course-feedback" class="feedback" role="status" hidden></div>${taskNavigation()}`;
    $('#task-jump').onchange=event=>jumpToKind(Number(event.target.value));$('#course-cheat').ontoggle=event=>{cheatOpen=event.target.open;};
    $('#course-exercise').onsubmit=event=>{event.preventDefault();check();};
    all('input[name=course-choice]').forEach(input=>input.onchange=()=>{e.selection.pick=input.value;ctx.save();});
    for(const id of ['course-word','course-answer'])if($('#'+id))$('#'+id).oninput=event=>{e.draft=event.target.value;ctx.save();};
    all('[data-course-match]').forEach(select=>select.onchange=()=>{e.selection[select.dataset.courseMatch]=select.value;const chosen=L.matching(ctx.topic,p,seed()).find(item=>item.label===select.value);$(`[data-selected-title="${select.dataset.courseMatch}"]`).textContent=chosen?.title||'';ctx.save();});
    all('[data-course-move]').forEach(button=>button.onclick=()=>{const from=Number(button.dataset.courseMove),to=from+Number(button.dataset.direction);[e.order[from],e.order[to]]=[e.order[to],e.order[from]];ctx.save();renderTask();const next=$(`[data-course-move="${to}"][data-direction="${button.dataset.direction}"]:not(:disabled)`);(next||$(`[data-course-move="${to}"]:not(:disabled)`))?.focus();});
    $('#task-previous').onclick=()=>moveTask(e.step-1);$('#task-forward').onclick=()=>moveTask(e.step+1);
    if(e.passed)showSuccess();
  }
  function feedback(message){const box=$('#course-feedback');box.hidden=false;box.className='feedback';box.textContent=message;}
  function wrong(message){const e=entry();if(!e.weak.includes(current()))e.weak.push(current());e.help=Math.min(3,e.help+1);ctx.save();activity('retry');feedback(message);}
  function check(){
    const p=part(),e=entry(),kind=current();
    if(kind===0||kind===2){if(!e.selection.pick){feedback('Előbb koppints az egyik válaszra.');return;}if(e.selection.pick===p.label)pass();else wrong(kind===0?`Olvasd össze a címet ezzel a meghatározással: ${p.definition} Válassz újra!`:`A tananyag ezt a példát a következő témához kapcsolja: ${p.title}. Jelöld meg ezt a címet!`);}
    if(kind===1||kind===6){const item=L.cloze(p,e.round+(kind===6?1:0),e.expandedWords);if(!e.draft.trim()){feedback('Írd a hiányzó szót vagy kifejezést a mezőbe.');$('#course-word').focus();return;}if([item.term,item.base].some(answer=>answer&&L.normalize(e.draft)===L.normalize(answer)))pass();else wrong(e.help?`A keresett kifejezés: ${item.term}. Írd be még egyszer, hogy felidézd!`:`Egy kis segítség: a keresett kifejezés első betűje „${item.term[0]}”. Olvasd el újra a mondatot, és próbáld meg!`);}
    if(kind===3){const text=L.chunks(p);if(e.order.map(i=>text[i]).join(' ')===text.join(' '))pass();else wrong(e.help?`Az eredeti válasz így hangzik: ${text.join(' ')} Rendezd át ennek megfelelően a részleteket!`:`A mondat első részlete: „${text[0]}”. Ezzel kezdd, majd tedd sorba a folytatást!`);}
    if(kind===4){if(e.draft.trim().length<3){feedback('Előbb írj egy rövid választ a szövegmezőbe.');$('#course-answer').focus();return;}compare();}
    if(kind===5){const rows=L.matching(ctx.topic,p,seed());if(rows.some(row=>!e.selection[row.label])){feedback('Minden mondat alatt válassz egy kulcsszót a listából.');return;}if(rows.every(row=>e.selection[row.label]===row.label))pass();else wrong('Még nem minden szó illik a mondatába. Olvasd össze a mondatokat a választott szavakkal. A Puskában megkeresheted az eredeti szöveget.');}
    if(kind===7){if(!e.selection.pick){feedback('Előbb válassz egy szót a mondat alatt.');return;}if(e.selection.pick==='a')pass();else wrong(`A mondatból ez a kifejezés hiányzik: ${L.cloze(p,e.round+2,e.expandedWords).term}. Válaszd ki a felsoroltak közül!`);}

  }
  function compare(){
    const box=$('#course-feedback');box.hidden=false;box.className='feedback';box.innerHTML=`<p><strong>Hasonlítsd össze a saját válaszoddal</strong></p><p class="mt-2">${esc(part().answer)}</p><p class="small mt-3">Nem kell szó szerint egyeznie. Nézd meg, hogy a válaszod tartalmazza-e ezt az összefüggést. Ha igen, pipáld ki, majd válaszd ki, mennyi segítség kellett.</p><label class="check-row"><input id="course-self-check" type="checkbox"><span>A válaszom tartalmazza a mintaválasz lényegét.</span></label><div class="actions"><button class="btn btn-leila" id="course-self-pass">Önállóan is ment</button><button class="btn btn-outline-leila" id="course-self-help">Segítséggel állt össze</button><button class="text-button" id="course-self-edit">Még pontosítok</button></div>`;
    const accept=help=>{if(!$('#course-self-check').checked){$('#course-self-check').focus();return;}const e=entry();e.lastAnswer=e.draft;if(help&&!e.weak.includes(current()))e.weak.push(current());pass();};
    $('#course-self-pass').onclick=()=>accept(false);$('#course-self-help').onclick=()=>accept(true);$('#course-self-edit').onclick=()=>$('#course-answer').focus();
  }
  function pass(){
    if(entry().passed)return;
    entry().passed=true;
    storeTask();
    ctx.save();
    activity('success');
    showSuccess();
    const feedbackBox=$('#course-feedback');
    const bounds=feedbackBox.getBoundingClientRect();
    const stickyBar=document.querySelector('.catalog-back');
    const visibleTop=(stickyBar?.getBoundingClientRect().bottom??0)+12;
    if(bounds.bottom>innerHeight-12){
      window.scrollBy({top:bounds.bottom-innerHeight+12,behavior:'instant'});
    }else if(bounds.top<visibleTop){
      window.scrollBy({top:bounds.top-visibleTop,behavior:'instant'});
    }
    ctx.celebrate();
  }
  function showSuccess(){
    const box=$('#course-feedback');box.hidden=false;box.className='feedback success';box.innerHTML=current()===4?'<p><strong>Feladat kész! ♡</strong></p>':'<p><strong>Helyes válasz! ♡</strong></p>';const next=$('#task-forward')||$('#course-next');next.id='course-next';next.className='btn btn-leila';
    all('input,textarea,select,button',$('#course-exercise')).forEach(input=>input.disabled=true);
    $('#course-next').textContent=entry().step===L.tasks(entry()).length-1?'Lezárom ezt a kört →':'Következő feladat →';
    $('#course-next').onclick=()=>moveTask(entry().step+1);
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
  window.LeilaCourses={mount(options){ctx=options;if(number!==ctx.topic.number||sectionMode!==ctx.mode){number=ctx.topic.number;cheatOpen=false;sectionMode=ctx.mode||'notes';view=sectionMode==='practice'?'setup':'notes';}render();},reset(){view='notes';number=0;}};
})();
