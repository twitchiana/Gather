const CACHE='gather-v3';
const SHELL=['./index.html','./manifest.webmanifest','./icon.svg'];

self.addEventListener('install',event=>{
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE).then(cache=>cache.addAll(SHELL))
  );
});

self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  if(url.origin!==self.location.origin)return;

  const isFreshAsset=event.request.mode==='navigate' || ['script','style','worker'].includes(event.request.destination);
  if(isFreshAsset){
    event.respondWith((async()=>{
      try{
        const freshRequest=new Request(event.request,{cache:'reload'});
        const response=await fetch(freshRequest);
        if(response && response.ok){
          const cache=await caches.open(CACHE);
          cache.put(event.request,response.clone());
        }
        return response;
      }catch(e){
        return (await caches.match(event.request)) || (await caches.match('./index.html'));
      }
    })());
    return;
  }

  event.respondWith(fetch(event.request).then(async response=>{
    if(response && response.ok){
      const cache=await caches.open(CACHE);
      cache.put(event.request,response.clone());
    }
    return response;
  }).catch(()=>caches.match(event.request)));
});
