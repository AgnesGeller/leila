(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const installedKey = 'leila.installed.v1';
  const standalone = matchMedia('(display-mode: standalone)');
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let installPrompt, registration, refreshing = false, installing = false;
  const supportsDirectInstall=()=>typeof navigator.install==='function';
  function installStatus(message){const status=$('#install-status');status.textContent=message;status.hidden=!message;}
  function updateInstallButton() {
    let installed = standalone.matches || navigator.standalone === true;
    try { installed ||= localStorage.getItem(installedKey) === 'yes'; } catch { /* Tiltott tárhely mellett is használható. */ }
    $('#install-app').hidden = installed;
    $('#install-app span').textContent=installing?'Telepítés…':'Telepítés';
    $('#install-app').setAttribute('aria-label','LEILA alkalmazás telepítése');
    $('#install-app').setAttribute('aria-disabled',String(installing));
    const retry=$('#install-native');
    retry.hidden=!(supportsDirectInstall()||installPrompt);retry.disabled=installing;
  }
  function rememberInstall() {
    try { localStorage.setItem(installedKey,'yes'); } catch { /* Az aktuális ablakban így is rejtve marad a gomb. */ }
    $('#install-app').hidden = true;
    installPrompt = null;
    if ($('#install-dialog').open) $('#install-dialog').close();
    installStatus('A LEILA telepítve van. A saját ikonjával is megnyithatod.');
  }
  window.addEventListener('beforeinstallprompt',event => { event.preventDefault(); installPrompt = event; updateInstallButton(); });
  window.addEventListener('appinstalled',rememberInstall);
  standalone.addEventListener('change',() => { if (standalone.matches) rememberInstall(); else updateInstallButton(); });
  if (standalone.matches || navigator.standalone === true) rememberInstall();
  updateInstallButton();
  $('#close-install').onclick = () => $('#install-dialog').close();
  async function installApp(){
    if(installing)return;
    if(!supportsDirectInstall()&&!installPrompt){showInstallHelp();return;}
    installing=true;updateInstallButton();installStatus('A böngésző telepítőablakában hagyd jóvá a LEILA telepítését.');
    try{
      // Mindkét API-t közvetlenül a kattintásból hívjuk: megmarad a felhasználói aktiválás.
      if(supportsDirectInstall()){
        await navigator.install();
        rememberInstall();
      }else{
        const prompt=installPrompt;installPrompt=null;
        await prompt.prompt();const choice=await prompt.userChoice;
        if(choice.outcome==='accepted')rememberInstall();
        else installStatus('A telepítést megszakítottad. Az alkalmazást tovább használhatod.');
      }
    }catch(error){
      if(error.name==='AbortError')installStatus('A telepítés nem fejeződött be. Később újra próbálhatod.');
      else {installStatus('A böngésző nem tudta elindítani a telepítést. Nyisd meg az oldalt Chrome vagy Edge normál ablakában.');showInstallHelp();}
    }finally{installing=false;updateInstallButton();}
  }
  $('#install-app').onclick=installApp;
  $('#install-native').onclick=installApp;
  function showInstallHelp() {
    $('#install-instructions').innerHTML = ios
      ? '<p>Safariban: <strong>Megosztás → Főképernyőhöz adás.</strong></p>'
      : '<p>A valódi alkalmazástelepítéshez nyisd meg a LEILA oldalát <strong>Chrome vagy Edge normál ablakában</strong>. A böngésző előkészítése után itt is megjelenik a telepítési lehetőség.</p>';
    updateInstallButton();
    if(!$('#install-dialog').open)$('#install-dialog').showModal();
  }
  const registrationReady = 'serviceWorker' in navigator && location.protocol !== 'file:'
    ? navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(value => { registration = value; return value; }).catch(() => null)
    : Promise.resolve(null);
  function waitForWorker(worker) {
    return new Promise((resolve,reject) => {
      const timeout = setTimeout(() => finish(Error('timeout')),12000);
      const changed = () => { if (worker.state === 'activated') finish(); else if (worker.state === 'redundant') finish(Error('worker')); };
      function finish(error) { clearTimeout(timeout); worker.removeEventListener('statechange',changed); error ? reject(error) : resolve(); }
      worker.addEventListener('statechange',changed); changed();
      if (worker.state === 'installed') worker.postMessage({type:'SKIP_WAITING'});
    });
  }
  async function checkForUpdate() {
    const reg = registration || await registrationReady;
    if (reg) {
      await reg.update();
      const worker = reg.installing || reg.waiting;
      if (worker) await waitForWorker(worker);
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(),12000);
    try {
      const response = await fetch(new URL('./index.html',location.href),{cache:'no-store',signal:controller.signal});
      if (!response.ok) throw Error('network');
    } finally { clearTimeout(timeout); }
  }
  $('#close-refresh').onclick = () => $('#refresh-dialog').close();
  $('#refresh-dialog').addEventListener('cancel',event => { if (refreshing) event.preventDefault(); });
  $('#refresh-app').onclick = async () => {
    if (refreshing) return;
    refreshing = true;
    document.dispatchEvent(new Event('leila:save'));
    const dialog = $('#refresh-dialog');
    $('#refresh-title').textContent = 'Egy pillanat, felfrissülünk.';
    $('#refresh-message').textContent = 'Megőrizzük a haladásodat, és megnézzük a legújabb változatot.';
    $('#close-refresh').hidden = true;
    dialog.classList.add('is-refreshing');
    $('#refresh-app').disabled = true;
    dialog.showModal();
    let updateTimeout;
    try {
      if (!navigator.onLine) throw Error('offline');
      await Promise.race([checkForUpdate(),new Promise((_,reject) => { updateTimeout = setTimeout(() => reject(Error('timeout')),15000); })]);
      $('#refresh-title').textContent = 'Minden naprakész. ♡';
      $('#refresh-message').textContent = 'Máris folytatjuk onnan, ahol tartottál.';
      if (document.body.dataset.motion !== 'off' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        await $('.refresh-emblem').animate([{transform:'perspective(600px) rotateY(-12deg) scale(.95)'},{transform:'perspective(600px) rotateY(0) scale(1)'}],{duration:500,easing:'ease-out'}).finished;
      }
      location.reload();
    } catch {
      $('#refresh-title').textContent = 'Most nem sikerült frissíteni.';
      $('#refresh-message').textContent = 'Ellenőrizd az internetkapcsolatot, majd próbáld újra. A haladásod és a jegyzeteid megmaradtak az alkalmazásban; a megnyitott változatot tovább használhatod.';
      $('#close-refresh').hidden = false;
      $('#close-refresh').focus();
    } finally {
      clearTimeout(updateTimeout);
      refreshing = false; $('#refresh-app').disabled = false; dialog.classList.remove('is-refreshing');
    }
  };
})();
