(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const installedKey = 'leila.installed.v1';
  const standalone = matchMedia('(display-mode: standalone)');
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const desktop = !ios && !/Android|Mobile/i.test(navigator.userAgent);
  let installPrompt, registration, refreshing = false;
  function updateInstallButton() {
    let installed = standalone.matches || navigator.standalone === true;
    try { installed ||= localStorage.getItem(installedKey) === 'yes'; } catch { /* Tiltott tárhely mellett is használható. */ }
    $('#install-app').hidden = installed;
    $('#install-app span').textContent=desktop&&!installPrompt?'Letöltés':'Telepítés';
    $('#install-app').setAttribute('aria-label',desktop&&!installPrompt?'LEILA-indítóoldal letöltése':'LEILA telepítése');
  }
  function rememberInstall() {
    try { localStorage.setItem(installedKey,'yes'); } catch { /* Az aktuális ablakban így is rejtve marad a gomb. */ }
    $('#install-app').hidden = true;
    installPrompt = null;
    if ($('#install-dialog').open) $('#install-dialog').close();
  }
  window.addEventListener('beforeinstallprompt',event => { event.preventDefault(); installPrompt = event; updateInstallButton(); });
  window.addEventListener('appinstalled',rememberInstall);
  standalone.addEventListener('change',() => { if (standalone.matches) rememberInstall(); else updateInstallButton(); });
  if (standalone.matches || navigator.standalone === true) rememberInstall();
  updateInstallButton();
  $('#close-install').onclick = () => $('#install-dialog').close();
  $('#install-app').onclick = async () => {
    if (installPrompt) {
      const prompt = installPrompt; installPrompt = null;
      try { await prompt.prompt(); await prompt.userChoice; }
      catch { desktop?downloadLauncher():showInstallHelp(); }
      updateInstallButton();
      // Csak az appinstalled esemény vagy az önálló ablak igazolja a telepítést.
    } else if(desktop)downloadLauncher();else showInstallHelp();
  };
  function downloadLauncher(){
    const url=new URL('./',location.href),target=url.href.replace(/&/g,'&amp;').replace(/"/g,'&quot;');
    const content=`<!doctype html><html lang="hu"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="refresh" content="0;url=${target}"><title>LEILA megnyitása</title><link rel="icon" href="${new URL('assets/favicon.ico',url).href}"><style>body{background:#fff0ee;color:#593d49;font:18px/1.7 'Segoe UI',sans-serif;max-width:500px;margin:15vh auto;padding:24px}a{color:#a4406b}</style><h1>LEILA</h1><p>A tanulószigeted megnyílik.</p><a href="${target}">Megnyitom a LEILA alkalmazást →</a></html>`;
    const blob=new Blob([content],{type:'text/html;charset=utf-8'}),href=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=href;link.download='LEILA.html';link.click();setTimeout(()=>URL.revokeObjectURL(href),1000);
    const notice=$('#storage-status'),message='A LEILA.html indítóoldal letöltése elindult. Megnyitásakor az alkalmazás indul el.';
    notice.textContent=message;notice.hidden=false;setTimeout(()=>{if(notice.textContent===message)notice.hidden=true;},7000);
  }
  function showInstallHelp() {
    $('#install-instructions').innerHTML = ios
      ? '<p>Safariban: <strong>Megosztás → Főképernyőhöz adás.</strong></p>'
      : '<p>A böngésző menüjében: <strong>Hozzáadás a kezdőképernyőhöz.</strong> Chrome-ban a közvetlen telepítés is elérhető lehet.</p>';
    $('#install-dialog').showModal();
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
