const PREFIX='rutini-';
const CACHE=PREFIX+'v2'; // ارفع الرقم عند كل تحديث للملفات
const FILES=['./','index.html','app.js','study.js'];
const CDN=['cdn.jsdelivr.net','fonts.googleapis.com','fonts.gstatic.com'];

self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(async c=>{
  await c.addAll(FILES);
  await c.add('manifest.json').catch(()=>{});
  await c.add('https://cdn.jsdelivr.net/npm/lucide@0.469.0/dist/umd/lucide.min.js').catch(()=>{});
}).then(()=>self.skipWaiting())));

self.addEventListener('activate',e=>e.waitUntil(caches.keys()
  .then(k=>Promise.all(k.filter(n=>n.startsWith(PREFIX)&&n!==CACHE).map(n=>caches.delete(n))))
  .then(()=>self.clients.claim())));

self.addEventListener('fetch',e=>{
  const req=e.request,url=new URL(req.url);
  const local=url.origin===location.origin;
  if(req.method!=='GET'||(!local&&!CDN.includes(url.hostname)))return;
  e.respondWith(caches.open(CACHE).then(async c=>{
    const hit=await c.match(req);
    if(!local&&hit)return hit;
    try{
      const res=await fetch(req);
      if(res.ok||res.type==='opaque')c.put(req,res.clone());
      return res;
    }catch(err){
      return hit||(req.mode==='navigate'?c.match('index.html'):Response.error());
    }
  }));
});

self.addEventListener('notificationclick',e=>{
  e.notification.close();
  e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true})
    .then(w=>w.length?w[0].focus():clients.openWindow('./')));
});
