// Grafik uygulaması: önce ağ, ağ yoksa son kaydedilen sürüm (canlı veri hiç önbelleğe alınmaz)
const C="grafik-v1";
self.addEventListener("install",e=>self.skipWaiting());
self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));
self.addEventListener("fetch",e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=="GET"||u.origin!==location.origin)return;
  // dosyalar her seferinde sunucuya sorulur (değişmediyse 304, veri harcamaz): güncelleme 10 dk beklemeden gelir
  const q=r.mode==="navigate"?r:new Request(r.url,{cache:"no-cache",credentials:"same-origin"});
  e.respondWith(fetch(q).then(res=>{if(res.ok){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp))}return res})
    .catch(()=>caches.match(r,{ignoreSearch:true})));
});
