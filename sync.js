(() => {
  'use strict';
  const ENDPOINT='https://cszsxjsiwaaibrocibyd.supabase.co/functions/v1/leila-sync', KEY='leila.sync.v1';
  const $=selector=>document.querySelector(selector);
  let session, timer, busy=false, generation=0, conflict=null, lastLocal='', sending=false;
  const status=text=>{ $('#sync-status').textContent=text; };
  function snapshot(){const detail={};document.dispatchEvent(new CustomEvent('leila:sync-read',{detail}));return detail.data;}
  function adopt(data,studentData){if(studentData)document.dispatchEvent(new CustomEvent('leila:student-state',{detail:{data:studentData}}));document.dispatchEvent(new CustomEvent('leila:sync-apply',{detail:{data}}));lastLocal=JSON.stringify(snapshot());}
  function persist(){localStorage.setItem(KEY,JSON.stringify(session));}
  function newSession(){return {device:crypto.randomUUID(),key:Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join(''),ready:false,revision:0,dirty:false,role:'student',shared:true};}
  function announce(){
    document.dispatchEvent(new CustomEvent('leila:sync-role',{detail:{role:session?.role||'student',shared:!!session?.ready,ready:!!session?.ready}}));
    $('#manager-link').hidden=session?.role!=='manager';
    $('#auth-section').hidden=!!session?.ready;$('#main').hidden=!session?.ready;
    $('#logout').hidden=!session?.ready;
    $('#account-name').textContent=session?.ready?(session.role==='manager'?'Ági':'Leila'):'';
  }
  async function request(action,extra={}){
    const response=await fetch(ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',signal:AbortSignal.timeout(12000),body:JSON.stringify({action,device:session.device,key:session.key,...extra})});
    const value=await response.json();if(!response.ok||value.error)throw Error(value.error||'network');return value;
  }
  function describe(error){
    if(error.message==='invalid_login')return 'A belépési adatok nem megfelelőek, vagy átmenetileg zároltuk a belépést. Ellenőrizd a kiválasztott nevet és a PIN-t. Több hibás próbálkozás után várj 15 percet.';
    if(error.message==='unauthorized')return 'Ez a hozzáférés már nem érvényes. Lépj be újra a PIN-nel.';
    if(error.message==='rate_limit')return 'Most túl sok kérés érkezett. Kicsit később próbáld újra.';
    return 'Most nem sikerült kapcsolódni. Ellenőrizd az internetkapcsolatot. A helyi mentést tovább használhatod.';
  }
  function meaningful(data){return data.step>0||data.done?.length>0||Object.keys(data.drafts||{}).length>0||Object.values(data.thesis||{}).some(e=>e.done||e.note)||Object.values(data.courses||{}).some(parts=>Object.values(parts).some(e=>e.step>0||e.cycles>0||e.draft||e.lastAnswer));}
  function showConflict(remote){
    conflict={remote,local:snapshot()};$('#sync-conflict').hidden=false;$('#sync-alert').hidden=false;
    status('Két eltérő mentés vár egyeztetésre. A Beállításokban válaszd ki, melyikkel folytasd.');
    try{localStorage.setItem('leila.sync.backup.v1',JSON.stringify(conflict));}catch{/* A fájlmentés továbbra is használható. */}
  }
  function backup(data,label){
    const preferences=JSON.parse(localStorage.getItem('leila.v1')||'{}'),blob=new Blob([JSON.stringify({...preferences,...data,version:1},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download=`leila-${label}-mentes.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  async function loadStats(){if(session?.role==='manager'&&location.hash==='#kezelo'){const result=await request('stats');document.dispatchEvent(new CustomEvent('leila:stats',{detail:result}));}}
  async function synchronize(){
    if(busy||conflict||!navigator.onLine||!session?.ready)return;
    busy=true;const atStart=generation,local=snapshot();
    try{
      const result=await request(session.dirty?'write':'read',{data:local,revision:session.revision});
      session.role=result.role;session.shared=true;session.revision=result.revision;announce();
      if(result.conflict){session.dirty=true;persist();showConflict(result);return;}
      if(generation===atStart){adopt(result.data,result.student_data);session.dirty=false;}else session.dirty=true;
      persist();status('Mentve. Innen bármikor folytathatod.');
      await loadStats();flushActivity();
    }catch(error){status(describe(error));if(error.message==='unauthorized'){session.ready=false;persist();announce();}}
    finally{busy=false;if(generation!==atStart&&!conflict)schedule();}
  }
  function schedule(){clearTimeout(timer);timer=setTimeout(synchronize,1500);}
  document.addEventListener('leila:changed',()=>{
    if(!session?.ready)return;const current=JSON.stringify(snapshot());if(current===lastLocal)return;lastLocal=current;
    session.dirty=true;generation++;try{persist();schedule();}catch{status('A szinkronhoz engedélyezd a böngésző helyi tárhelyét.');}
  });
  $('#login-form').onsubmit=async event=>{
    event.preventDefault();const button=$('#login-button'),pin=$('#login-pin').value,role=$('#login-role').value;
    if(!/^[0-9]{6}$/.test(pin)){$('#login-status').textContent='Add meg a hatjegyű PIN-t.';return;}
    button.disabled=true;$('#login-status').textContent='Kapcsolódunk a tanulószigetedhez…';session=newSession();
    try{
      localStorage.setItem('leila.storage-test','ok');localStorage.removeItem('leila.storage-test');
      const local=snapshot(),result=await request('login',{data:{pin},role});
      Object.assign(session,{ready:true,role:result.role,revision:result.revision});
      $('#login-pin').value='';$('#login-status').textContent='';
      if(result.role==='student'&&!meaningful(result.data)&&meaningful(local)){session.dirty=true;lastLocal=JSON.stringify(local);}else adopt(result.data,result.student_data);
      persist();announce();location.hash=result.role==='manager'?'#kezelo':'#tetelek';
      await synchronize();
    }catch(error){$('#login-pin').value='';session=null;$('#login-status').textContent=['QuotaExceededError','SecurityError'].includes(error.name)?'A böngésző nem engedi a helyi mentést. Engedélyezd a tárhelyet a megjegyzett belépéshez.':describe(error);announce();}
    finally{button.disabled=false;}
  };
  $('#logout').onclick=async()=>{
    if(!session?.ready)return;
    await synchronize();
    if(session.dirty||conflict){status('Kijelentkezés előtt szinkronizálj, vagy mentsd fájlba a még nem egyeztetett változtatásokat.');return;}
    try{await request('logout');localStorage.removeItem(KEY);session=null;document.dispatchEvent(new Event('leila:sync-reset'));announce();location.hash='#tetelek';}
    catch(error){status(describe(error));}
  };
  $('#backup-local').onclick=()=>{if(conflict)backup(snapshot(),'itteni');};
  $('#backup-remote').onclick=()=>{if(conflict)backup(conflict.remote.data,'masik');};
  $('#use-local').onclick=async()=>{if(!conflict||!confirm('Az itteni változat lecseréli a közös mentést. Elmentetted a másikat, ha szükséged van rá?'))return;session.revision=conflict.remote.revision;session.dirty=true;conflict=null;$('#sync-conflict').hidden=true;$('#sync-alert').hidden=true;persist();await synchronize();};
  $('#use-remote').onclick=()=>{if(!conflict||!confirm('A közös mentés lecseréli az itteni változatot. Elmentetted az ittenit, ha szükséged van rá?'))return;session.revision=conflict.remote.revision;adopt(conflict.remote.data);session.dirty=false;conflict=null;$('#sync-conflict').hidden=true;$('#sync-alert').hidden=true;persist();status('A közös mentést betöltöttük.');};
  $('#sync-alert').onclick=event=>{event.stopPropagation();$('#settings').hidden=false;$('#settings-toggle').setAttribute('aria-expanded','true');$('#sync-conflict').scrollIntoView({block:'center'});$('#use-local').focus({preventScroll:true});};
  function queueKey(){return 'leila.activity.'+session.device;}
  function queue(){try{return JSON.parse(localStorage.getItem(queueKey())||'[]');}catch{return [];}}
  document.addEventListener('leila:activity',event=>{
    if(!session?.ready||session.role!=='student')return;
    try{const items=queue();if(items.length>=2000){status('Sok offline használati adat vár feltöltésre. Kapcsolódj az internetre a teljes statisztikához.');return;}items.push({...event.detail,id:crypto.randomUUID(),at:new Date().toISOString()});localStorage.setItem(queueKey(),JSON.stringify(items));if(items.length===1)flushActivity();}catch{status('A használati idő mentése nem sikerült.');}
  });
  async function flushActivity(){
    if(sending||!session?.ready||session.role!=='student'||!navigator.onLine)return;sending=true;
    try{for(let n=0;n<5;n++){const items=queue();if(!items.length)break;const item=items[0];await request('activity',{data:item});const latest=queue().filter(e=>e.id!==item.id);localStorage.setItem(queueKey(),JSON.stringify(latest));}}
    catch{/* A sorban maradt adatok a következő kapcsolódáskor újrapróbálhatók. */}
    finally{sending=false;}
  }
  window.addEventListener('online',synchronize);window.addEventListener('focus',synchronize);
  window.addEventListener('hashchange',()=>{if(location.hash==='#kezelo')synchronize();});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)synchronize();});
  setInterval(()=>{if(!document.hidden)synchronize();},10000);
  try{
    session=JSON.parse(localStorage.getItem(KEY)||'null');
    if(!session?.ready||!/^[a-f0-9]{64}$/.test(session.key)||!/^[a-f0-9-]{36}$/.test(session.device))session=null;
    lastLocal=JSON.stringify(snapshot());announce();if(session)synchronize();
  }catch{session=null;announce();status('A helyi tárhely most nem érhető el. Engedélyezd a böngészőben a belépés megjegyzéséhez.');}
})();
