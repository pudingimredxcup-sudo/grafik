// Grafik uygulaması: önce ağ, ağ yoksa son kaydedilen sürüm (canlı veri hiç önbelleğe alınmaz)
const C="grafik-v2";
self.addEventListener("install",e=>self.skipWaiting());
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith("grafik-")&&n!==C).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=="GET"||u.origin!==location.origin)return;
  // sayfa dahil her dosya her seferinde sunucuya sorulur (değişmediyse 304, veri harcamaz): güncelleme 10 dk beklemeden gelir.
  // Sayfanın kendisi de tazelenir; sekme geri yüklenince eski sayfa yeni dosyalarla karışıp boş ekran vermesin.
  // Yönlendirmeli adresler (ör. /grafik → /grafik/) tarayıcıya bırakılır (redirect:"manual").
  const nav=r.mode==="navigate",q=new Request(r.url,{cache:"no-cache",credentials:"same-origin",redirect:nav?"manual":"follow"});
  e.respondWith(fetch(q).then(res=>{if(res.ok){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp))}return res})
    // ağ yoksa önce tam aynı sürüm (?v=...), o da yoksa dosyanın herhangi bir sürümü: yeni sayfa eski modülle karışmasın
    .catch(()=>caches.match(r).then(m=>m||caches.match(r,{ignoreSearch:true})).then(m=>m||Response.error())));
});
