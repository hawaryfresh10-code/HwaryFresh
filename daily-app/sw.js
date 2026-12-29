const CACHE='daily-ledger-shell-v79';
const CORE=[
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png'
];
const CDN_HOSTS=new Set([
  'www.gstatic.com',
  'apis.google.com',
  'cdnjs.cloudflare.com',
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'cdn.jsdelivr.net'
]);
self.addEventListener('install',event=>{
  event.waitUntil(
    caches.open(CACHE)
      .then(cache=>Promise.all(CORE.map(url=>cache.add(url).catch(error=>{
        console.warn('Daily app precache failed:',url,error);
        return false;
      }))))
      .then(()=>self.skipWaiting())
  );
});
self.addEventListener('activate',event=>{
  event.waitUntil(
    caches.keys()
      .then(keys=>Promise.all(keys.filter(key=>key.startsWith('daily-ledger-shell-')&&key!==CACHE).map(key=>caches.delete(key))))
      .then(()=>self.clients.claim())
  );
});
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.origin===self.location.origin){
    if(req.mode==='navigate'){
      event.respondWith(
        fetch(req,{cache:'no-store'}).then(response=>{
          if(response.ok)caches.open(CACHE).then(cache=>cache.put(req,response.clone()));
          return response;
        }).catch(()=>caches.match(req).then(response=>response||caches.match('./index.html')))
      );
      return;
    }
    event.respondWith(
      caches.match(req).then(response=>response||fetch(req).then(result=>{
        if(result.ok)caches.open(CACHE).then(cache=>cache.put(req,result.clone()));
        return result;
      }))
    );
    return;
  }
  // Firebase Auth and its SDK modules must remain available offline after
  // the first successful online visit, so the saved Firebase session can restore.
  if(CDN_HOSTS.has(url.hostname)){
    event.respondWith(
      caches.match(req).then(cached=>{
        const network=fetch(req).then(response=>{
          if(response&&(response.ok||response.type==='opaque')){
            const copy=response.clone();
            caches.open(CACHE).then(cache=>cache.put(req,copy));
          }
          return response;
        });
        return cached||network.catch(error=>{throw error});
      })
    );
  }
});
