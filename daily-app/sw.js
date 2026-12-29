const CACHE='daily-ledger-shell-v82';
const CORE=[
  './',
  './index.html',
  './manifest.webmanifest',
  '../icons/sina-pure-icon-192.png',
  '../icons/sina-pure-icon-512.png',
  '../icons/sina-pure-icon-512-maskable.png',
  '../assets/hawary-logo.webp?v=1'
];
self.addEventListener('install',event=>{
  event.waitUntil(
    caches.open(CACHE)
      .then(cache=>Promise.all(CORE.map(url=>cache.add(url).catch(error=>{
        console.warn('Daily app optional precache failed:',url,error);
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
  if(event.request.method!=='GET') return;
  const url=new URL(event.request.url);
  if(url.origin!==self.location.origin) return;
  if(event.request.mode==='navigate'){
    event.respondWith(
      fetch(event.request,{cache:'no-store'}).then(response=>{
        if(response.ok) caches.open(CACHE).then(cache=>cache.put(event.request,response.clone()));
        return response;
      }).catch(()=>caches.match(event.request).then(response=>response||caches.match('./index.html')))
    );
    return;
  }
  event.respondWith(
    caches.match(event.request).then(response=>response||fetch(event.request).then(result=>{
      if(result.ok) caches.open(CACHE).then(cache=>cache.put(event.request,result.clone()));
      return result;
    }))
  );
});