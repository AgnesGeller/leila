(() => {
  'use strict';
  const KEY = 'leila.v1';
  const $ = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const stable = value => JSON.stringify(value,(_,item)=>item&&typeof item==='object'&&!Array.isArray(item)?Object.fromEntries(Object.entries(item).sort(([a],[b])=>a.localeCompare(b))):item);
  const fresh = () => ({version:1, preferencesVersion:2, selectedTopic:1, activeParts:{}, courses:{}, step:0, done:[], mistakes:[], drafts:{}, thesis:{}, theme:'light', motion:true, sound:true, vibration:true, oralPhase:0, order:[2,0,3,1], updated:null});
  function validate(raw) {
    if (!raw || raw.version !== 1 || !Number.isInteger(raw.step) || raw.step < 0 || raw.step > 14) throw Error('format');
    const result = fresh();
    result.selectedTopic=Number.isInteger(raw.selectedTopic)&&raw.selectedTopic>=1&&raw.selectedTopic<=60?raw.selectedTopic:1;
    for(const topic of window.LEILA_BOOK){
      const active=raw.activeParts?.[topic.number];if(topic.parts.some(p=>p.label===active))result.activeParts[topic.number]=active;
      for(const part of topic.parts)if(raw.courses?.[topic.number]?.[part.label]){result.courses[topic.number]||={};result.courses[topic.number][part.label]=window.LeilaLearning.clean(raw.courses[topic.number][part.label]);}
    }
    result.step = raw.step;
    for (const key of ['done','mistakes']) result[key] = [...new Set((Array.isArray(raw[key]) ? raw[key] : []).filter(n => Number.isInteger(n) && n >= 0 && n < 14))];
    for (const [key,value] of Object.entries(raw.drafts || {})) if (/^[a-z0-9-]{1,40}$/.test(key) && typeof value === 'string') result.drafts[key] = value.slice(0,8000);
    for (const [key,value] of Object.entries(raw.thesis || {})) if (/^\d-\d{1,2}$/.test(key) && value && typeof value === 'object') result.thesis[key] = {note:typeof value.note === 'string' ? value.note.slice(0,8000) : '', done:value.done === true};
    result.theme = raw.theme === 'dark' ? 'dark' : 'light';
    const currentPreferences = raw.preferencesVersion === 2;
    result.motion = !currentPreferences || raw.motion !== false; result.sound = !currentPreferences || raw.sound !== false; result.vibration = !currentPreferences || raw.vibration !== false;
    result.oralPhase = raw.oralPhase === 1 ? 1 : 0;
    if (Array.isArray(raw.order) && raw.order.length === 4 && new Set(raw.order).size === 4 && raw.order.every(n => Number.isInteger(n) && n >= 0 && n < 4)) result.order = raw.order;
    result.updated = typeof raw.updated === 'string' ? raw.updated.slice(0,40) : null;
    return result;
  }
  let state = fresh(), mode = 'notes', saveTimer, storageFailed = false, syncRole = 'student', syncReady = false, managerStats = [], studentState = null;
  try { const saved = localStorage.getItem(KEY); if (saved) state = validate(JSON.parse(saved)); }
  catch { notice('A korábbi mentést nem sikerült beolvasni. Tanulhatsz tovább; a fontos jegyzeteidről készíts fájlmentést.'); }
  function notice(message) { const el = $('#storage-status'); el.textContent = message; el.hidden = false; }
  function save(remote = false) {
    state.updated = new Date().toISOString();
    try { localStorage.setItem(KEY, JSON.stringify(state)); $('#save-status').textContent = 'Elmentve ezen az eszközön ♡'; if (storageFailed) { $('#storage-status').hidden = true; storageFailed = false; } }
    catch { storageFailed = true; $('#save-status').textContent = 'A mentés nem sikerült'; notice('A böngésző nem engedi a helyi mentést, vagy megtelt a tárhely. A Beállítások → Mentés fájlba gombbal megőrizheted a haladásodat.'); }
    if (!remote) document.dispatchEvent(new Event('leila:changed'));
  }
  function scheduleSave() { document.dispatchEvent(new Event('leila:changed')); clearTimeout(saveTimer); saveTimer = setTimeout(save,300); }
  function applyTheme() {
    document.documentElement.dataset.theme = state.theme;
    document.documentElement.dataset.bsTheme = state.theme;
    $('meta[name="theme-color"]').content = state.theme === 'dark' ? '#211c24' : '#f6e8e5';
    $('#dark-mode').checked = state.theme === 'dark';
  }
  const parts = window.LEILA_MATERIAL.parts;
  const chapters = window.LEILA_THESIS;
  const steps = ['Ráhangolódás','Párosítás','Két nézőpont','Szókiegészítés','Hibavadászat','Hétköznapi döntés','Egy kis visszahívás','Kérdésválogatás','Mondatépítés','Képes párosítás','Fogalomfelidézés','Vegyes visszatérés','Saját mondat','Szóbeli lezárás'];
  const instructions = [
    'Olvasd el a rövid magyarázatot. Ha kész vagy, az „Elolvastam, jöhet a párosítás” gombbal lépj tovább.',
    'Mindhárom médium mellett nyisd le a listát, és válaszd ki a hozzá tartozó közlési formát. Ha mindhárom kész, nyomd meg az Ellenőrzöm gombot.',
    'Két helyes állítást keresünk. Koppints mindkettőre, hogy pipa legyen mellettük, majd nyomd meg az Ellenőrzöm gombot.',
    'Írd a mezőbe az ügyfélkapcsolat-kezelés hárombetűs rövidítését, majd nyomd meg az Ellenőrzöm gombot.',
    'Írd át az idézett mondatot úgy, hogy igaz legyen. A Megnézem a javítást gomb után hasonlítsd össze a mondatodat a magyarázattal.',
    'Válassz egyet a két válasz közül: koppints a helyesnek gondolt mondatra, majd nyomd meg az Ellenőrzöm gombot.',
    'Koppints a megfelelő hozzáférési módra, majd nyomd meg az Ellenőrzöm gombot. Most egyetlen választ jelölj.',
    'Koppints arra a kérdésre, amelyik jobban feltárja az ember személyiségét, majd nyomd meg az Ellenőrzöm gombot.',
    'A sorok melletti ↑ és ↓ gombokkal rendezd időrendbe a lépéseket. Legfelül legyen az első, legalul az utolsó. Utána nyomd meg az Ellenőrzöm gombot.',
    'Mindhárom rajz mellett nyisd le a listát, és válaszd ki, mire szolgál az adott alkalmazás. Ha mindhárom pár kész, nyomd meg az Ellenőrzöm gombot.',
    'Írd a mezőbe a leírt megoldás nevét, majd nyomd meg az Ellenőrzöm gombot. Egyetlen szakkifejezést keresünk.',
    'Mindhárom kérdés alatt válassz egy választ a listából. Az Ellenőrzöm gomb mindhármat ellenőrzi. Amelyik még nem sikerül, annál segítség jelenik meg.',
    'Írj egy helyalapú szolgáltatást, majd egy hozzá kapcsolódó adatvédelmi kockázatot. Az összehasonlítás gomb után ellenőrizd a saját példádat.',
    'Mondd el hangosan mind a négy témakör rövid feleletét. Minden elmondott rész után pipáld ki az alatta lévő négyzetet. Ha mind a négy kész, nyomd meg az alsó gombot.'
  ];
  const successes = ['Kezdjük egy könnyű kapcsolással!','Megtaláltad az összetartozókat! ♡','Igen! A technológia és a műsorrend két külön szempont.','CRM — ezt már elő is hívtad!','Jó irány: stratégia és szervezeti folyamat is.','Pontosan: a vásárlás önmagában nem az.','Lekérhető! Másképp kérdeztük, mégis felismerted.','Ez már történetet és motivációt nyit meg.','Összeállt az interjú gondolatmenete.','A helyadatból hasznos szolgáltatás lett.','Geofencing! Ezt a nehezebb szót is eltaláltad.','Három témát is visszahívtál, új megfogalmazásban.','A példádat már az adatvédelemmel is összekapcsoltad.','Ma ezeket már segítség nélkül is felidézted.'];
  const flower = '<svg class="intro-mark" viewBox="0 0 160 160" fill="none" aria-hidden="true"><g stroke="currentColor" stroke-width="1"><ellipse cx="80" cy="56" rx="17" ry="37"/><ellipse cx="80" cy="56" rx="17" ry="37" transform="rotate(60 80 80)"/><ellipse cx="80" cy="56" rx="17" ry="37" transform="rotate(120 80 80)"/><ellipse cx="80" cy="56" rx="17" ry="37" transform="rotate(180 80 80)"/><ellipse cx="80" cy="56" rx="17" ry="37" transform="rotate(240 80 80)"/><ellipse cx="80" cy="56" rx="17" ry="37" transform="rotate(300 80 80)"/><circle cx="80" cy="80" r="9"/></g></svg>';
  function option(name, value, text, type = 'radio') { return `<label class="option"><input type="${type}" name="${name}" value="${value}"><span>${text}</span></label>`; }
  function select(id, label, options) { return `<label class="match-row" for="${id}"><span class="match-name">${label}</span><select id="${id}" class="form-select" data-draft="${id}"><option value="">Válassz…</option>${options.map(([v,t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>`; }
  function field(id,label) { return `<label for="${id}" class="mini-label">${label}</label><input id="${id}" class="form-control" data-draft="${id}" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="120">`; }
  function textarea(id,label) { return `<label for="${id}" class="mini-label">${label}</label><textarea id="${id}" class="form-control" data-draft="${id}" maxlength="8000" rows="4"></textarea>`; }
  function checkButton(label = 'Ellenőrzöm') { return `<div class="actions"><button class="btn btn-leila" type="submit">${label} <span aria-hidden="true">↗</span></button></div>`; }
  const icon = type => `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">${type === 0 ? '<path d="M24 5 7 39l17-9 17 9Z"/><path d="M24 5v25"/>' : type === 1 ? '<path d="M4 13h25v23H4zM29 22h8l7 8v6H29"/><circle cx="12" cy="37" r="4"/><circle cx="36" cy="37" r="4"/><path d="M10 20h12M10 26h8"/>' : '<path d="M10 34V10h28v28H14" stroke-dasharray="4 3"/><path d="M4 25h20m-6-6 6 6-6 6"/><circle cx="34" cy="12" r="7"/>'}</svg>`;
  function render() {
    if(location.hash==='#kezelo'&&syncReady&&syncRole!=='manager')history.replaceState(null,'',location.pathname+location.search+'#tetelek');
    for (const [id,hash] of [['nav-topics','#tetelek'],['nav-thesis','#szakdolgozat'],['manager-link','#kezelo']]) {
      if ((location.hash || '#tetelek') === hash) $('#'+id).setAttribute('aria-current','page'); else $('#'+id).removeAttribute('aria-current');
    }
    if (location.hash === '#kezelo') { renderManager(); return; }
    const thesis = location.hash === '#szakdolgozat';
    $('#nav-topics').toggleAttribute('aria-current', !thesis); $('#nav-thesis').toggleAttribute('aria-current', thesis);
    (thesis ? $('#nav-thesis') : $('#nav-topics')).setAttribute('aria-current','page');
    $('#motion').checked = state.motion; document.body.dataset.motion = state.motion ? 'on' : 'off';
    applyTheme();
    $('#sound').checked = state.sound; $('#vibration').checked = state.vibration;
    if (thesis) { renderThesis(); return; }
    if(location.hash!=='#elso-kor'){
      $('#main').innerHTML=`<section class="intro"><p class="eyebrow">A te kis tanulószigeted</p><h1>Tanulj a saját ritmusodban.</h1><p>Válassz tételt, majd részkérdést. Először a tananyagot olvasd el, utána jöhet a rövid gyakorlókör.</p></section>${renderTopicChooser()}<div id="extended-course"></div>`;
      bindTopicChooser();
      window.LeilaCourses.mount({root:$('#extended-course'),topic:window.LEILA_BOOK[state.selectedTopic-1],state,save,celebrate,openCatalog,onOpen:openQuestion});
      return;
    }
    $('#main').innerHTML = `<section class="intro"><p class="eyebrow">A te kis tanulószigeted</p><h1>Tanulj a saját ritmusodban.</h1><p>Először olvasd el a tananyagot, aztán próbáld ki magad a gyakorlásban. A haladásodat megőrizzük.</p>${flower}</section>${renderTopicChooser()}
      <div class="workspace"><aside class="sidebar" aria-label="Az első tétel témakörei"><h2 class="sidebar-title">01 / Az első tétel</h2><div class="topic-links">${parts.map((p,i) => `<a class="topic-link ${mode === 'practice' && topicForStep(state.step) === i ? 'active' : ''}" href="#anyag-${p.label}" data-part="${p.label}"><b>${p.label.toUpperCase()} / ${['Elektronikus médiumok','CRM és adatvédelem','Portréinterjú','Helyalapú szolgáltatások'][i]}</b>${['Hang, kép és hozzáférés','Kapcsolatok, tudatosan','A történet mögötti ember','Amikor számít a hely'][i]}</a>`).join('')}</div><p class="sidebar-note">Négy témakör, egy tanulási kör.<br>Az ismétlés segít, hogy a tudás a sajátod legyen.</p></aside>
      <section class="study-sheet" aria-label="Tanulás"><div class="sheet-top"><div class="mode-nav" aria-label="Tanulási mód"><button id="notes-mode" class="${mode === 'notes' ? 'active' : ''}" aria-pressed="${mode === 'notes'}">1. Tananyag</button><button id="practice-mode" class="${mode === 'practice' ? 'active' : ''}" aria-pressed="${mode === 'practice'}">2. Gyakorlás</button></div>${mode === 'practice' ? `<div class="progress-row"><span>${state.step < 14 ? `${String(state.step + 1).padStart(2,'0')} / 14 lépés` : '14 / 14 lépés'}</span><span>${state.done.length} teljesítve</span></div><div class="progress-track" role="progressbar" aria-label="A tanulási kör haladása" aria-valuemin="0" aria-valuemax="14" aria-valuenow="${state.done.length}"><div class="progress-fill" style="width:${state.done.length / 14 * 100}%"></div></div>` : ''}</div><div class="lesson" id="lesson"></div><div class="sheet-bottom"><span>1. tétel · a–d</span><span>${mode === 'practice' ? 'Nyugodtan megállhatsz. Innen folytatjuk.' : 'A kidolgozott tananyag alapján'}</span></div></section></div>`;
    $('#practice-mode').onclick = () => { mode = 'practice'; render(); };
    $('#notes-mode').onclick = () => { mode = 'notes'; render(); };
    all('[data-part]').forEach(a => a.onclick = e => { e.preventDefault(); mode = 'notes'; render(); const target = $(`#anyag-${a.dataset.part}`); target.scrollIntoView({block:'start'}); target.querySelector('h3').focus(); });
    if (mode === 'notes') renderNotes(); else renderStep();
    bindTopicChooser();
  }
  function practicedCount(progress,topic){const count=topic.parts.filter(p=>progress.courses?.[topic.number]?.[p.label]?.cycles>0).length;return topic.number===1&&progress.done.length===14?topic.parts.length:count;}
  function renderTopicChooser(){
    const practiced=window.LEILA_BOOK.reduce((sum,t)=>sum+practicedCount(state,t),0);
    const due=window.LEILA_BOOK.flatMap(t=>t.parts.map(p=>({topic:t.number,label:p.label,title:p.title,entry:state.courses[t.number]?.[p.label]}))).filter(item=>item.entry?.cycles>0&&item.entry.dueAt<=Date.now());
    return `<details class="topic-library" id="topic-library"><summary><span>${state.selectedTopic}. tétel · Másik tételt választok</span><small>${practiced} / 210 részkérdést gyakoroltál${due.length?` · ${due.length} ismétlés esedékes`:''}</small></summary><div class="library-inner"><label class="mini-label" for="topic-search">Keress tételszámra vagy témára</label><input id="topic-search" class="form-control" type="search" autocomplete="off" maxlength="120"><p class="small mt-2" id="topic-search-count" role="status">60 tétel</p>${due.length?`<details class="due-reviews"><summary>Esedékes ismétlések (${due.length})</summary>${due.map(item=>`<button class="due-review" data-review-topic="${item.topic}" data-review-part="${item.label}">${item.topic}. tétel ${item.label}) — ${escape(item.title)}</button>`).join('')}</details>`:''}<div class="topic-list">${window.LEILA_BOOK.map(topic=>`<button class="topic-row ${topic.number===state.selectedTopic?'active':''}" data-topic="${topic.number}" ${topic.number===state.selectedTopic?'aria-current="true"':''}><span class="topic-number">${String(topic.number).padStart(2,'0')}</span><span><strong>${topic.number}. tétel</strong><span>${topic.parts.map(p=>escape(p.label+') '+p.title)).join(' · ')}</span><small>${practicedCount(state,topic)} / ${topic.parts.length} rész gyakorolva</small></span></button>`).join('')}</div></div></details>`;
  }
  function chooseTopic(number){history.replaceState(null,'',location.pathname+location.search+'#tetelek');state.selectedTopic=number;mode='notes';window.LeilaCourses.reset();save();render();const target=$('#course-body .task-instruction')||$('#course-body h2')||$('#lesson h2');if(target){target.setAttribute('tabindex','-1');target.focus({preventScroll:true});target.scrollIntoView({block:'start'});}}
  function openQuestion(number,label){state.activeParts[number]=label;chooseTopic(number);}
  function openCatalog(){const library=$('#topic-library');if(library){library.open=true;library.scrollIntoView({block:'start'});$('#topic-search').focus({preventScroll:true});}}
  function bindTopicChooser(){
    all('[data-topic]').forEach(button=>button.onclick=()=>chooseTopic(Number(button.dataset.topic)));
    if($('#topic-search'))$('#topic-search').oninput=event=>{const query=window.LeilaLearning.normalize(event.target.value);let count=0;all('[data-topic]').forEach(button=>{const match=window.LeilaLearning.normalize(button.textContent).includes(query);button.hidden=!match;if(match)count++;});$('#topic-search-count').textContent=count?`${count} tétel található`:'Nincs ilyen tétel. Próbálj másik szót vagy tételszámot.';};
    all('[data-review-topic]').forEach(button=>button.onclick=()=>{const n=Number(button.dataset.reviewTopic),label=button.dataset.reviewPart,entry=state.courses[n][label];if(entry.step>=window.LeilaLearning.tasks(entry).length)window.LeilaLearning.restart(entry,entry.weak.length>0);state.activeParts[n]=label;chooseTopic(n);});
  }
  function renderCourseReport(progress){
    const count=window.LEILA_BOOK.reduce((sum,t)=>sum+practicedCount(progress,t),0);
    return `<section class="course-report"><h2>A teljes tételgyűjtemény</h2><p><strong>${count} / 210</strong> részkérdésből zárult le legalább egy teljes gyakorlókör.</p><details class="daily-stats"><summary>Mind a 60 tétel haladása</summary><div class="stats-table-wrap"><table class="stats-table"><thead><tr><th>Tétel</th><th>Gyakorolt részek</th><th>Utolsó saját válaszok</th></tr></thead><tbody>${window.LEILA_BOOK.map(topic=>`<tr><th>${topic.number}.</th><td>${practicedCount(progress,topic)} / ${topic.parts.length}</td><td>${topic.parts.filter(p=>progress.courses?.[topic.number]?.[p.label]?.lastAnswer).map(p=>`<details><summary>${escape(p.label+') '+p.title)}</summary><p>${escape(progress.courses[topic.number][p.label].lastAnswer)}</p></details>`).join('')||'Még nincs mentett saját válasz.'}</td></tr>`).join('')}</tbody></table></div></details></section>`;
  }
  function topicForStep(step) { return step <= 2 || step === 6 ? 0 : step <= 5 ? 1 : step <= 8 ? 2 : 3; }
  function renderManager() {
    const progress = studentState || fresh();
    applyTheme();
    $('#motion').checked=state.motion; document.body.dataset.motion=state.motion?'on':'off';
    $('#sound').checked=state.sound; $('#vibration').checked=state.vibration;
    $('#main').innerHTML = `<section class="intro"><p class="eyebrow">Ági tanári oldala</p><h1>Együtt haladunk.</h1><p>Leila megosztott haladása és aktív tanulási ideje. Az összesítések budapesti idő szerint készülnek.</p></section>${syncRole === 'manager' ? `<section class="manager-summary">${renderStats()}${renderCourseReport(progress)}<h2>1. tétel · a–d</h2><p><strong>${progress.done.length} / 14</strong> teljesített lépés · ${progress.step === 14 ? 'A tanulási kör lezárva.' : `Következő lépés: ${progress.step+1}. — ${steps[progress.step]}`}</p><p>${progress.mistakes.length} lépésnél volt újrapróbálás vagy pontosítás.</p><p class="small">A szabad szöveges és szóbeli feladatok önellenőrzéssel zárulnak. A teljesített kör nem jelent automatikusan tartósan elsajátított tudást.</p><div class="actions mb-4"><a class="btn btn-leila" href="#tetelek">Saját gyakorlás</a><a class="btn btn-outline-leila" href="#szakdolgozat">Szakdolgozati jegyzetek</a></div><h3>A kör lépései</h3>${steps.map((title,i) => `<div class="done-topic"><span>${progress.done.includes(i) ? '✓' : '○'}</span>${i+1}. ${title}${progress.mistakes.includes(i) ? ' — újrapróbálással' : ''}</div>`).join('')}</section>` : '<p>Ehhez a nézethez Ági hozzáférésével lépj be.</p>'}`;
  }
  function renderStats() {
    const today = new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Budapest',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    const monday = new Date(today+'T12:00:00Z'); monday.setUTCDate(monday.getUTCDate()-((monday.getUTCDay()+6)%7));
    const time = seconds => {const minutes=Math.floor(seconds/60);return minutes>=60 ? `${Math.floor(minutes/60)} óra ${minutes%60} perc` : `${minutes} perc ${seconds%60} mp`;};
    const rows = [['Ma',today],['Ezen a héten',monday.toISOString().slice(0,10)],['Ebben a hónapban',today.slice(0,7)+'-01']].map(([label,start])=>{const values=managerStats.filter(d=>d.day>=start&&d.day<=today);return {label,seconds:values.reduce((n,d)=>n+Number(d.seconds),0),success:values.reduce((n,d)=>n+Number(d.success),0),retries:values.reduce((n,d)=>n+Number(d.retries),0)};});
    return `<h2>Tanulási összesítő</h2><div class="stats-table-wrap"><table class="stats-table"><thead><tr><th>Időszak</th><th>Aktív idő</th><th>Lezárt feladat</th><th>Újrapróbálás</th></tr></thead><tbody>${rows.map(r=>`<tr><th>${r.label}</th><td>${time(r.seconds)}</td><td>${r.success}</td><td>${r.retries}</td></tr>`).join('')}</tbody></table></div><p class="small">Csak a látható, aktív tanulói lapot mérjük. Egy perc művelet nélküli idő után az időmérés szünetel. Ági előnézete nem növeli Leila használati idejét. A korábbi, mérés előtti használatot nem becsüljük meg.</p><details class="daily-stats"><summary>Napi bontás</summary>${managerStats.length ? `<div class="stats-table-wrap"><table class="stats-table"><thead><tr><th>Nap</th><th>Aktív idő</th><th>Lezárás</th><th>Újrapróbálás</th></tr></thead><tbody>${managerStats.slice(-31).reverse().map(d=>`<tr><th>${escape(d.day)}</th><td>${time(Number(d.seconds))}</td><td>${Number(d.success)}</td><td>${Number(d.retries)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="small mt-3">Még nincs rögzített tanulási esemény. Az első gyakorlás után itt jelenik meg a napi bontás.</p>'}</details>`;
  }
  function renderNotes() {
    $('#lesson').innerHTML = '<p class="step-type">Először a tananyag</p><h2>1. tétel — Tananyag</h2>' + parts.map(p => `<article class="notes-part" id="anyag-${p.label}"><h3 tabindex="-1">${p.label}) ${escape(p.title)}</h3><p>${escape(p.text)}</p><p class="keywords">${escape(p.keywords)}</p><details><summary>Példa és ellenőrző kérdés</summary><p>${escape(p.example)}</p><p><strong>${escape(p.question)}</strong></p><p>${escape(p.answer)}</p><p class="small">${escape(p.anchor)}</p></details></article>`).join('') + '<div class="actions"><button class="btn btn-leila" id="return-practice">Jöhet a gyakorlás ↗</button></div>';
    $('#return-practice').onclick = () => { mode = 'practice'; render(); focusLesson(); };
  }
  function renderStep() {
    const s = state.step;
    if (s === 14) { renderComplete(); return; }
    let body = '';
    switch (s) {
      case 0: body = `<h2>Kezdjük egy könnyű kapcsolással!</h2><p class="lead-copy">Képzeld el, hogy reggel rádiót hallgatsz, este pedig megnézel egy műsort. Mindkettő elektronikus médium: elektronikus technológiával készít, továbbít vagy jelenít meg információt.</p><div class="analogy">A rádió <strong>hanggal</strong>, a televízió <strong>hanggal és képpel</strong> mesél. De más kérdés az, <em>hogyan működik</em>, és az, <em>mikor indíthatod el</em>.</div><p>Az analóg vagy digitális a technológiát jelöli. A lineáris műsor kötött rendben érkezik; a lekérhetőt te indítod el. Ugyanazt a rádióadást élőben és később podcastként is hallgathatod: ez a médiakonvergencia egyik példája.</p>${checkButton('Elolvastam, jöhet a párosítás')}`; break;
      case 1: body = `<h2>Mi mivel mesél?</h2><p>Párosítsd a médiumot a legjellemzőbb közlési formájával.</p>${select('radio','Rádió',[['av','Hang és kép'],['ondemand','Jellemzően lekérhető hang'],['audio','Hang']])}${select('tv','Televízió',[['audio','Hang'],['av','Hang és kép'],['ondemand','Jellemzően lekérhető hang']])}${select('podcast','Podcast',[['av','Hang és kép'],['audio','Kötött műsorrendű hang'],['ondemand','Jellemzően lekérhető hang']])}${checkButton()}`; break;
      case 2: body = `<h2>Lehet egy rádióadás egyszerre digitális és lineáris?</h2><p>Jelöld meg az összes helyes állítást. Két jó válasz van.</p><div class="options">${option('dimensions','yes','Igen, mert ez két külön osztályozási szempont.','checkbox')}${option('dimensions','no','Nem, a digitális mindig lekérhető.','checkbox')}${option('dimensions','schedule','A digitális a technológiát, a lineáris a kötött műsorrendet jelöli.','checkbox')}</div>${checkButton()}`; break;
      case 3: body = `<h2>Három betű, sok kapcsolat.</h2><p class="lead-copy">Az ügyfélkapcsolat-kezelés rövidítése: <strong>___</strong>.</p>${field('crm','Írd be a rövidítést!')}${checkButton()}`; break;
      case 4: body = `<h2>Egy mondatba hiba csúszott.</h2><div class="analogy">„A CRM kizárólag egy számítógépes program.”</div><p>Javítsd ki a saját szavaiddal!</p>${textarea('crm-correction','Mit foglal még magában a CRM?')}${checkButton('Megnézem a javítást')}`; break;
      case 5: body = `<h2>Vásároltál egy webshopban.</h2><p class="lead-copy">Ez automatikusan hírlevélengedély?</p><div class="options">${option('consent','yes','Igen, hiszen már megadtam az e-mail-címemet.')}${option('consent','no','Nem. A vásárlás önmagában nem ad általános hírlevélengedélyt.')}</div>${checkButton()}`; break;
      case 6: body = `<h2>Akkor indítom el, amikor szeretném.</h2><p>Milyen hozzáférést jelent ez? Kicsit másképp kérdezzük, de már találkoztál vele.</p><div class="options">${option('access','linear','Lineáris')}${option('access','ondemand','Lekérhető')}${option('access','digital','Digitális')}</div>${checkButton()}`; break;
      case 7: body = `<h2>Melyik kérdés rajzol személyiséget?</h2><p>Egy portréinterjúban az életút mögötti motivációt szeretnéd megérteni.</p><div class="options">${option('portrait','date','Mikor születtél?')}${option('portrait','decision','Melyik döntésed változtatta meg a pályádat?')}</div>${checkButton()}`; break;
      case 8: body = `<h2>Hogyan áll össze a portréinterjú?</h2><p>Rendezd sorba a felkészüléstől a történet kibontásáig vezető lépéseket. A nyilakkal mozgathatod őket.</p><ol class="order-list" id="order-list"></ol>${checkButton()}`; break;
      case 9: body = `<h2>Amikor a helyadat segít.</h2><p>Kapcsold a három helyzetet a megfelelő szolgáltatáshoz.</p>${select('location-nav',icon(0)+'Navigáció',[['tracking','Futár helyzetének követése'],['route','Útvonal a helyzetedhez'],['fence','Értesítés területhatárnál']])}${select('location-courier',icon(1)+'Futárkövetés',[['fence','Értesítés területhatárnál'],['route','Útvonal a helyzetedhez'],['tracking','Futár helyzetének követése']])}${select('location-fence',icon(2)+'Területhatár',[['tracking','Futár helyzetének követése'],['fence','Értesítés területhatárnál'],['route','Útvonal a helyzetedhez']])}<p class="small mt-3">Mindhárom helyalapú szolgáltatás: a helyadatból lesz hasznos információ.</p>${checkButton()}`; break;
      case 10: body = `<h2>Van rá egy pontos kifejezés.</h2><p class="lead-copy">Virtuális területhatár átlépése indít értesítést: <strong>___</strong>.</p>${field('geofencing','Hogy nevezzük ezt?')}${checkButton()}`; break;
      case 11: body = `<h2>Térjünk vissza három ismerős gondolathoz.</h2><p>Most új helyzetekben keresd meg ugyanazokat az összefüggéseket.</p><div class="inline-question"><label for="mixed-media">1. Egy digitális rádió hírműsora kötött időpontban kezdődik. Milyen a hozzáférése?</label><select class="form-select" id="mixed-media" data-draft="mixed-media"><option value="">Válassz…</option><option value="ondemand">Lekérhető</option><option value="linear">Lineáris</option></select><p class="hint" id="hint-media" hidden>A kötött műsorrendre figyelj, ne a technológiára.</p></div><div class="inline-question"><label for="mixed-crm">2. Ügyfélnyilvántartás, panaszkezelés, személyre szabott kiszolgálás. Mi kapcsolja össze őket?</label><select class="form-select" id="mixed-crm" data-draft="mixed-crm"><option value="">Válassz…</option><option value="crm">CRM</option><option value="geo">Geofencing</option></select><p class="hint" id="hint-crm" hidden>Az ügyfélkapcsolatok tudatos kezelése a közös pont.</p></div><div class="inline-question"><label for="mixed-portrait">3. Egy színész pályaválasztását meghatározó döntéséről és indítékairól kérdezel. Mi a cél?</label><select class="form-select" id="mixed-portrait" data-draft="mixed-portrait"><option value="">Válassz…</option><option value="facts">Csak az életrajzi dátumok összegyűjtése</option><option value="person">A személyiség és a motivációk feltárása</option></select><p class="hint" id="hint-portrait" hidden>A portréinterjú az embert és a döntései hátterét mutatja meg.</p></div>${checkButton()}`; break;
      case 12: body = `<h2>Most kösd a saját világodhoz.</h2><p class="lead-copy">Mondj egy helyalapú alkalmazást, és egy adatvédelmi kockázatát.</p>${textarea('own-example','A te példád és a hozzá kapcsolódó kockázat')}${checkButton('Összehasonlítom a kapaszkodóval')}`; break;
      case 13: body = renderOral(); break;
    }
    const task = state.done.includes(s) && s>0 ? 'Ezt a feladatot már teljesítetted. A Következő feladat gombbal folytasd, vagy az Előző lépés gombbal nézd át újra a korábbi részt.' : instructions[s];
    $('#lesson').innerHTML = `<p class="step-type">${String(s+1).padStart(2,'0')} / ${steps[s]}</p><div class="task-instruction"><strong>Mit csinálj?</strong><p>${task}</p></div><form id="exercise" novalidate>${body}</form><div id="feedback" class="feedback" role="status" hidden></div>${s > 0 ? '<button class="text-button mt-3" id="back-step">← Előző lépés</button>' : ''}`;
    restoreDrafts();
    if (s === 8) renderOrder();
    $('#exercise').onsubmit = e => { e.preventDefault(); submitStep(); };
    if ($('#back-step')) $('#back-step').onclick = () => { state.step--; save(); render(); focusLesson(); };
    if (state.done.includes(s) && s>0) { feedback(true,successes[s],true); lockExercise(); }
  }
  function restoreDrafts() {
    all('[data-draft]').forEach(el => { el.value = state.drafts[el.dataset.draft] || ''; el.addEventListener('input', () => { state.drafts[el.dataset.draft] = el.value; scheduleSave(); }); });
    all('input[type=radio],input[type=checkbox]', $('#exercise') || $('#main')).forEach(el => {
      if (!el.name) return;
      el.checked = (state.drafts['choice-'+el.name] || '').split(',').includes(el.value);
      el.addEventListener('change', () => { state.drafts['choice-'+el.name] = all(`input[name="${el.name}"]:checked`).map(x => x.value).join(','); scheduleSave(); });
    });
  }
  const orderLabels = ['Felkészülés az interjúalany életútjából','Nyitott kérdés megfogalmazása','Aktív figyelem a válaszra','Visszakérdezés egy konkrét történetre'];
  function renderOrder() {
    $('#order-list').innerHTML = state.order.map((id,i) => `<li><span>${orderLabels[id]}</span><button type="button" data-move="${i}" data-direction="-1" aria-label="${escape(orderLabels[id])}: feljebb" ${i === 0 ? 'disabled' : ''}>↑</button><button type="button" data-move="${i}" data-direction="1" aria-label="${escape(orderLabels[id])}: lejjebb" ${i === 3 ? 'disabled' : ''}>↓</button></li>`).join('');
    all('[data-move]').forEach(b => b.onclick = () => { const i = Number(b.dataset.move), j = i + Number(b.dataset.direction); [state.order[i],state.order[j]] = [state.order[j],state.order[i]]; save(); renderOrder(); const next = $(`[data-move="${j}"][data-direction="${b.dataset.direction}"]`); if (!next.disabled) next.focus(); else $(`[data-move="${j}"]:not(:disabled)`).focus(); });
  }
  function feedback(ok,message,next = false) {
    const box = $('#feedback'); box.hidden = false; box.className = 'feedback' + (ok ? ' success' : '');
    box.innerHTML = `<p>${escape(message)}</p>${next ? `<button type="button" class="btn btn-leila" id="next-step">${state.step === 13 ? 'Befejezem a kört' : 'Következő feladat'} →</button>` : ''}`;
    if (next) $('#next-step').onclick = () => { state.step++; save(); render(); focusLesson(); };
  }
  function focusLesson() { const target = $('#lesson h2') || $('#main h1'); target.setAttribute('tabindex','-1'); target.focus({preventScroll:true}); if (window.innerWidth < 768) ($('.task-instruction', $('#lesson')) || target).scrollIntoView({block:'start',behavior:'instant'}); }
  function lockExercise() { all('input,select,textarea,button', $('#exercise')).forEach(el => el.disabled = true); }
  function pass(message = successes[state.step]) { if (!state.done.includes(state.step)) { state.done.push(state.step); document.dispatchEvent(new CustomEvent('leila:activity',{detail:{kind:'success',seconds:0,step:state.step}})); } save(); celebrate(); lockExercise(); feedback(true,message,true); $('.progress-fill').style.width = `${state.done.length/14*100}%`; $('[role=progressbar]').setAttribute('aria-valuenow',state.done.length); $('.progress-row span:last-child').textContent = `${state.done.length} teljesítve`; }
  function fail(message) { document.dispatchEvent(new CustomEvent('leila:activity',{detail:{kind:'retry',seconds:0,step:state.step}})); if (!state.mistakes.includes(state.step)) state.mistakes.push(state.step); save(); feedback(false,message); }
  const selected = name => $(`input[name="${name}"]:checked`)?.value;
  const normalized = value => value.trim().toLocaleLowerCase('hu').replace(/[.!?\s-]/g,'');
  function submitStep() {
    switch (state.step) {
      case 0:
        if(!state.done.includes(0)){state.done.push(0);document.dispatchEvent(new CustomEvent('leila:activity',{detail:{kind:'success',seconds:0,step:0}}));}
        state.step=1;save();render();focusLesson();break;
      case 1: if ($('#radio').value === 'audio' && $('#tv').value === 'av' && $('#podcast').value === 'ondemand') pass(); else fail('Nézd meg még egyszer: a rádió hangot közvetít, a televízió hangot és képet. A podcastot jellemzően te indítod el.'); break;
      case 2: if (all('input[name=dimensions]:checked').map(e => e.value).sort().join(',') === 'schedule,yes') pass(); else fail('Két állítás helyes. A digitális technológiát jelent; ettől még kötött műsorrendben is szólhat az adás.'); break;
      case 3: if (normalized($('#crm').value) === 'crm') pass(); else fail('Az angol Customer Relationship Management három kezdőbetűjét keressük. Próbáld újra!'); break;
      case 4:
        if ($('#crm-correction').value.trim().length < 12) { fail('Írj egy rövid javított mondatot, aztán hasonlítsd össze a magyarázattal.'); break; }
        compare('A CRM stratégia, szervezeti folyamat és informatikai támogatás együttese. A szoftver csak az egyik része.', 'A mondatomban a stratégia és a szervezeti folyamat is szerepel.'); break;
      case 5: if (selected('consent') === 'no') pass(); else fail('Az e-mail-cím megadása a rendeléshez önmagában nem általános hírlevélengedély. A reklámlevél küldésének feltételeit és a szükséges hozzájárulást külön kell vizsgálni.'); break;
      case 6: if (selected('access') === 'ondemand') pass(); else fail('Azt keresd, amikor a tartalom indításáról te döntesz. Ez a lekérhető hozzáférés.'); break;
      case 7: if (selected('portrait') === 'decision') pass(); else fail('A születési dátum adat. A pályát megváltoztató döntés történetet nyit meg, és a motivációkról is mesél.'); break;
      case 8: if (state.order.join(',') === '0,1,2,3') pass(); else fail('Előbb felkészülünk az életútból, majd nyitott kérdéssel indítunk. A figyelmesen meghallgatott válasz alapján kérdezünk vissza egy konkrét történetre.'); break;
      case 9: if ($('#location-nav').value === 'route' && $('#location-courier').value === 'tracking' && $('#location-fence').value === 'fence') pass(); else fail('A navigáció útvonalat ad, a futárkövetés helyzetet mutat, a területhatár átlépése értesítést indíthat.'); break;
      case 10: if (normalized($('#geofencing').value) === 'geofencing') pass(); else fail('A fogalom: geofencing. A „geo” a földrajzi helyre, a „fencing” a határra utal. Írd be még egyszer!'); break;
      case 11: {
        const checks = [['media','linear'],['crm','crm'],['portrait','person']]; let correct = true;
        checks.forEach(([id,value]) => { const wrong = $('#mixed-'+id).value !== value; $('#hint-'+id).hidden = !wrong; if (wrong) correct = false; });
        if (correct) pass(); else fail('A még bizonytalan válaszok alatt találsz egy-egy kapaszkodót. A többit már jól kapcsoltad össze.'); break;
      }
      case 12:
        if ($('#own-example').value.trim().length < 15) { fail('Írj egy alkalmazást vagy szolgáltatást, és fogalmazd meg a hozzá kapcsolódó kockázatot is.'); break; }
        compare('Például: a futáralkalmazás megmutatja a kézbesítő helyzetét. A korlátlanul megőrzött helyadatból feltérképezhetők a mozgási szokásai. A szükséges pontosságot, megőrzést és hozzáférést korlátozni kell.', 'A példám helyalapú szolgáltatás, és konkrét adatvédelmi kockázatot is megneveztem.'); break;
      case 13: {
        const checked = all('input[name=oral]:checked').length;
        if (checked !== 4) { fail('Haladj végig mind a négy témán, és csak azt jelöld, amelyiket már elmondtad. Bármikor visszaléphetsz a tananyaghoz.'); break; }
        if (state.oralPhase === 0) { state.oralPhase = 1; state.drafts['choice-oral'] = ''; save(); render(); focusLesson(); }
        else pass(); break;
      }
    }
  }
  function compare(solution,criterion) {
    const box = $('#feedback'); box.hidden = false; box.className = 'feedback';
    box.innerHTML = `<p><strong>Így ellenőrizd a válaszodat</strong></p><p class="mt-2">${escape(solution)}</p><p class="small mt-3">Olvasd vissza a saját válaszodat. Ha a következő állítás igaz rá, pipáld ki, és nyomd meg a Megvan az összefüggés gombot. Ha még hiányos, javítsd a szövegmezőben. Nem kell szó szerint egyeznie a példával.</p><label class="check-row"><input type="checkbox" id="self-check"><span>${escape(criterion)}</span></label><div class="actions"><button class="btn btn-leila" id="self-pass">Megvan az összefüggés</button><button class="text-button" id="self-retry">Pontosítom a válaszom</button></div>`;
    $('#self-pass').onclick = () => { if (!$('#self-check').checked) { $('#self-check').focus(); return; } pass(); };
    $('#self-retry').onclick = () => { if (!state.mistakes.includes(state.step)) state.mistakes.push(state.step); save(); $('textarea', $('#exercise')).focus(); };
  }
  function renderOral() {
    return `<h2>${state.oralPhase === 0 ? 'Először néhány kulcsszóval.' : 'Most már a saját szavaiddal.'}</h2><p>${state.oralPhase === 0 ? 'Mondd el hangosan a négy rövid feleletet. A kulcsszavak segítenek elindulni.' : 'A kulcsszavakat elrejtettük. Mondj minden témáról egy rövid, önálló feleletet, és jelöld, amikor sikerült.'} Hangfelvétel nem készül.</p>${parts.map((p,i) => `<div class="oral-topic"><h3>${p.label}) ${escape(p.title)}</h3>${state.oralPhase === 0 ? `<p class="keywords">${escape(p.keywords)}</p>` : ''}<label class="check-row"><input type="checkbox" name="oral" value="${i}"><span>${state.oralPhase === 0 ? 'Elmondtam a kulcsszavak segítségével.' : 'Segítség nélkül is elmondtam.'}</span></label></div>`).join('')}${checkButton(state.oralPhase === 0 ? 'Elrejtem a kulcsszavakat' : 'Befejeztem a feleletet')}`;
  }
  function renderComplete() {
    $('#lesson').innerHTML = `<p class="step-type">A mai kör végére értél</p><div class="end-heart" aria-hidden="true">♡</div><h2>Ma is tettél magadért.</h2><p>Végigértél a négy témakörön: kapcsoltál, felidéztél, javítottál és saját mondatokat alkottál.</p>${parts.map(p => `<div class="done-topic"><span aria-hidden="true">✓</span>${escape(p.title)}</div>`).join('')}<p class="mt-4 small">${state.mistakes.length ? `${state.mistakes.length} lépésnél újrapróbáltál vagy pontosítottál. A gyakorlás része, hogy ezekre is visszatérsz.` : 'A következő ismétlésnél figyeld meg, mi jut eszedbe segítség nélkül.'} A szabad szöveges és szóbeli részeket önellenőrzéssel zártad le.</p><div class="actions"><button class="btn btn-leila" id="repeat">Újra gyakorlom ↻</button><button class="btn btn-outline-leila" id="read-notes">Átnézem a tananyagot</button></div>`;
    $('#repeat').onclick = () => { if (!confirm('Új tanulási kört kezdesz? Az előző kör válaszai és jelölései törlődnek. A szakdolgozati jegyzeteid megmaradnak.')) return; state.step = 0; state.done = []; state.mistakes = []; state.drafts = {}; state.oralPhase = 0; state.order = [2,0,3,1]; save(); render(); focusLesson(); };
    $('#read-notes').onclick = () => { mode = 'notes'; render(); focusLesson(); };
  }
  function celebrate() {
    if (state.motion && !matchMedia('(prefers-reduced-motion: reduce)').matches) for (let i=0;i<5;i++) { const heart = document.createElement('span'); heart.className = 'heart'; heart.textContent = '♥'; heart.style.left = `${38+i*6}%`; heart.style.setProperty('--heart-drift',`${(i-2)*12}px`); heart.style.animationDelay = `${i*.08}s`; $('#hearts').append(heart); setTimeout(() => heart.remove(),2200); }
    if (state.vibration && navigator.vibrate) navigator.vibrate(35);
    if (state.sound) playSound();
  }
  let audio;
  function playSound() {
    try { const Audio = window.AudioContext || window.webkitAudioContext; if (!Audio) return; audio ||= new Audio(); audio.resume().catch(() => {}); [523.25,659.25,783.99].forEach((frequency,i) => { const oscillator = audio.createOscillator(), gain = audio.createGain(), start = audio.currentTime+i*.1; oscillator.type = 'sine'; oscillator.frequency.value = frequency; gain.gain.setValueAtTime(0,start); gain.gain.linearRampToValueAtTime(.055,start+.02); gain.gain.exponentialRampToValueAtTime(.001,start+.32); oscillator.connect(gain); gain.connect(audio.destination); oscillator.start(start); oscillator.stop(start+.35); }); }
    catch { notice('A hangjelzés most nem érhető el ebben a böngészőben. A gyakorlást folytathatod.'); }
  }
  function renderThesis() {
    const total = chapters.reduce((n,c) => n+c.sections.length,0);
    let done = 0; chapters.forEach((c,i) => c.sections.forEach((_,j) => { if (state.thesis[`${i}-${j}`]?.done) done++; }));
    $('#main').innerHTML = `<section class="intro thesis-heading"><p class="eyebrow">A gondolataidnak is legyen helye</p><h1>A szakdolgozatod, lépésről lépésre.</h1><p>Online könyvajánlások a YouTube-on – Az EsztiHobbik csatorna könyves videóinak tartalomelemzése</p></section><div class="thesis-list"><p class="small">A tervezett tartalomjegyzéked alapján · 40 oldal a jegyzékek és mellékletek nélkül</p><div class="thesis-progress"><p id="thesis-count">${done} / ${total} rész késznek jelölve</p><div class="progress-track" role="progressbar" aria-label="A szakdolgozat készültsége" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${done}"><div class="progress-fill" style="width:${done/total*100}%"></div></div></div>${chapters.map((c,i) => `<details class="thesis-chapter"><summary><span class="chapter-number">${i < 5 ? '0'+(i+1) : '＋'}</span><span class="chapter-title">${escape(c.title)}</span><span class="chapter-pages">${c.pages ? c.pages+' oldal' : ''} <svg class="chapter-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v16m-6-6 6 6 6-6"/></svg></span></summary><div class="chapter-inner">${c.sections.map((s,j) => { const id = `${i}-${j}`, entry = state.thesis[id] || {}; return `<section class="section-note"><label class="check-row"><input type="checkbox" data-thesis-done="${id}" ${entry.done ? 'checked' : ''}><span>${i < 5 ? `${i+1}.${j+1}. ` : ''}${escape(s)}</span></label><label class="mini-label" for="note-${id}">Saját jegyzet</label><textarea class="form-control" rows="3" maxlength="8000" id="note-${id}" data-thesis-note="${id}">${escape(entry.note || '')}</textarea></section>`; }).join('')}</div></details>`).join('')}<p class="small mt-4">A pipák a saját készültségjelöléseid. A vázlathoz saját jegyzetet adhatsz; kidolgozott szakdolgozati szöveget a forrás nem tartalmaz.</p></div>`;
    all('[data-thesis-done]').forEach(el => el.onchange = () => { const id = el.dataset.thesisDone; state.thesis[id] ||= {note:'',done:false}; state.thesis[id].done = el.checked; save(); const count = all('[data-thesis-done]:checked').length; $('#thesis-count').textContent = `${count} / ${total} rész késznek jelölve`; $('.progress-fill').style.width = `${count/total*100}%`; $('[role=progressbar]').setAttribute('aria-valuenow',count); });
    all('[data-thesis-note]').forEach(el => el.oninput = () => { const id = el.dataset.thesisNote; state.thesis[id] ||= {note:'',done:false}; state.thesis[id].note = el.value; scheduleSave(); });
  }
  function closeSettings(focus=false){$('#settings').hidden=true;$('#settings-toggle').setAttribute('aria-expanded','false');if(focus)$('#settings-toggle').focus();}
  $('#settings-toggle').onclick = () => { const panel = $('#settings'); panel.hidden = !panel.hidden; $('#settings-toggle').setAttribute('aria-expanded',!panel.hidden); };
  $('#settings-close').onclick=()=>closeSettings(true);
  $('#nav-topics').addEventListener('click',()=>{mode='notes';window.LeilaCourses.reset();if(location.hash==='#tetelek')render();});
  document.addEventListener('click',event=>{if(!$('#settings').hidden&&!$('#settings').contains(event.target)&&!$('#settings-toggle').contains(event.target))closeSettings();});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!$('#settings').hidden)closeSettings(true);});
  $('#motion').onchange = e => { state.motion = e.target.checked; document.body.dataset.motion = state.motion ? 'on' : 'off'; if (!state.motion) $('#hearts').replaceChildren(); save(); };
  $('#dark-mode').onchange = e => { state.theme = e.target.checked ? 'dark' : 'light'; applyTheme(); save(); };
  $('#sound').onchange = e => { state.sound = e.target.checked; save(); if (state.sound) playSound(); };
  $('#vibration').onchange = e => { state.vibration = e.target.checked; save(); if (state.vibration && !navigator.vibrate) notice('Ez a böngésző nem támogatja a rezgést. A vizuális visszajelzések továbbra is működnek.'); };
  $('#export').onclick = () => { save(); const blob = new Blob([JSON.stringify(state,null,2)],{type:'application/json'}), url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = `leila-mentes-${new Date().toISOString().slice(0,10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url),1000); };
  $('#import').onchange = async e => { const file = e.target.files[0]; if (!file) return; try { if (file.size > 2000000) throw Error('size'); const imported = validate(JSON.parse(await file.text())); if (!confirm('A fájlban lévő mentés lecseréli az itteni haladásodat és jegyzeteidet. Folytatod?')) return; clearTimeout(saveTimer); state = imported; save(); render(); notice('A mentést betöltöttük. Innen folytathatod.'); } catch { notice('Ezt a fájlt nem sikerült betölteni. Válassz egy LEILA-mentést tartalmazó JSON-fájlt (legfeljebb 2 MB). A jelenlegi haladásod megmaradt.'); } finally { e.target.value = ''; } };
  window.addEventListener('hashchange',()=>{closeSettings();render();});
  document.addEventListener('leila:save',() => { clearTimeout(saveTimer); save(); });
  document.addEventListener('leila:sync-read',event => {
    event.detail.data = Object.fromEntries(['step','done','mistakes','drafts','thesis','oralPhase','order','courses'].map(key => [key,structuredClone(state[key])]));
  });
  document.addEventListener('leila:sync-role',event => {
    syncRole=event.detail.role;
    syncReady=event.detail.ready===true;
    if (location.hash === '#kezelo') render();
  });
  document.addEventListener('leila:student-state',event=>{studentState=validate({...fresh(),...event.detail.data});if(location.hash==='#kezelo')renderManager();});
  document.addEventListener('leila:stats',event => {managerStats=Array.isArray(event.detail.days)?event.detail.days:[];if(location.hash==='#kezelo')renderManager();});
  document.addEventListener('leila:sync-reset',()=>{const preferences={theme:state.theme,motion:state.motion,sound:state.sound,vibration:state.vibration};state={...fresh(),...preferences};managerStats=[];clearTimeout(saveTimer);save(true);render();});
  document.addEventListener('leila:sync-apply',event => {
    const incoming = event.detail.data;
    const allowed = Object.fromEntries(['step','done','mistakes','drafts','thesis','oralPhase','order','courses'].filter(key=>incoming[key]!==undefined).map(key => [key,incoming[key]]));
    const previous = Object.fromEntries(Object.keys(allowed).map(key=>[key,state[key]]));
    if (stable(allowed) === stable(previous)) return;
    state = validate({...state,...allowed}); clearTimeout(saveTimer); save(true); render();
  });
  window.addEventListener('pagehide',() => { clearTimeout(saveTimer); save(); });
  document.addEventListener('visibilitychange',() => { if (document.hidden) { clearTimeout(saveTimer); save(); } });
  window.addEventListener('offline',() => notice('Most nincs internetkapcsolat. A már betöltött tanulási kör és a helyi mentés továbbra is használható.'));
  window.addEventListener('online',() => { if (!storageFailed) $('#storage-status').hidden = true; });
  render();
})();
