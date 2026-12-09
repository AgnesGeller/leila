(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const installedKey = 'leila.installed.v1';
  const standalone = matchMedia('(display-mode: standalone)');
  let installPrompt, registration, refreshing = false;
  function updateInstallButton() {
    let installed = standalone.matches || navigator.standalone === true;
    try { installed ||= localStorage.getItem(installedKey) === 'yes'; } catch { /* Tiltott tárhely mellett is használható. */ }
    $('#install-app').hidden = installed;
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
      catch { showInstallHelp(); }
      // Csak az appinstalled esemény vagy az önálló ablak igazolja a telepítést.
    } else showInstallHelp();
  };
  function showInstallHelp() {
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    $('#install-instructions').innerHTML = ios
      ? '<p><strong>iPhone vagy iPad:</strong> nyisd meg Safariban, koppints a Megosztás gombra, majd válaszd a „Főképernyőhöz adás” lehetőséget.</p>'
      : '<p><strong>Chrome vagy Edge:</strong> a böngésző menüjében keresd az „Alkalmazás telepítése” vagy a „Hozzáadás a kezdőképernyőhöz” lehetőséget. Számítógépen a címsorban is megjelenhet a telepítés ikonja.</p><p class="small">Ha nem találod ezt a lehetőséget, nyisd meg közvetlenül Chrome-ban vagy Edge-ben. A telepítés elérhetősége a böngészőtől függ.</p>';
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
