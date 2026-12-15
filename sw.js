const CACHE = 'leila-v22';
const FILES = ['./','./index.html','./styles.css','./appearance.js','./app.js','./learning.js','./courses.js','./controls.js','./sync.js','./activity.js','./assets/material.js','./assets/thesis.js','./assets/favicon.svg','./assets/favicon.ico','./assets/icon.png','./assets/icon-192.png','./assets/share.png','./assets/success.wav','./assets/fonts/Allura-Regular.ttf','./manifest.webmanifest','./vendor/bootstrap.min.css'];
const knownFiles = new Set(FILES.map(file => new URL(file,self.location.href).pathname));
self.addEventListener('install',event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES.map(file => new Request(file,{cache:'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('message',event => { if (event.data?.type === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('activate',event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('leila-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
async function serveSound(request){
  const cache=await caches.open(CACHE);
  const cached=await cache.match(request.url);
  if(!cached)return fetch(request);
  const range=request.headers.get('Range');
  if(!range)return cached;
  const bytes=await cached.arrayBuffer();
  const match=/^bytes=(\d*)-(\d*)$/.exec(range);
  const invalid=()=>new Response(null,{status:416,headers:{'Content-Range':`bytes */${bytes.byteLength}`}});
  if(!match||(!match[1]&&!match[2]))return invalid();
  const start=match[1]?Number(match[1]):Math.max(0,bytes.byteLength-Number(match[2]));
  const end=match[1]&&match[2]?Math.min(Number(match[2]),bytes.byteLength-1):bytes.byteLength-1;
  if(start>end||start>=bytes.byteLength)return invalid();
  return new Response(bytes.slice(start,end+1),{status:206,headers:{
    'Content-Type':'audio/wav','Accept-Ranges':'bytes','Content-Length':String(end-start+1),
    'Content-Range':`bytes ${start}-${end}/${bytes.byteLength}`
  }});
}
self.addEventListener('fetch',event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || !knownFiles.has(url.pathname)) return;
  if(url.pathname.endsWith('/assets/success.wav')){event.respondWith(serveSound(event.request));return;}
  if (event.request.cache === 'no-store') { event.respondWith(fetch(event.request)); return; }
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const controller = new AbortController(), timeout = setTimeout(() => controller.abort(),5000);
    try {
      const response = await fetch(event.request,{signal:controller.signal});
      if (!response.ok) throw Error('network');
      await cache.put(url.pathname,response.clone());
      return response;
    } catch {
      const cached = await cache.match(url.pathname);
      if (cached) return cached;
      throw Error('offline');
    } finally { clearTimeout(timeout); }
  })());
});
