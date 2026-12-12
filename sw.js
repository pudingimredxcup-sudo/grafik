// Grafik uygulaması: önce ağ, ağ yoksa son kaydedilen sürüm (canlı veri hiç önbelleğe alınmaz)
const C="grafik-v1";
self.addEventListener("install",e=>self.skipWaiting());
self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));
self.addEventListener("fetch",e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=="GET"||u.origin!==location.origin)return;
  // sayfa dahil her dosya her seferinde sunucuya sorulur (değişmediyse 304, veri harcamaz): güncelleme 10 dk beklemeden gelir.
  // Sayfanın kendisi de tazelenir; sekme geri yüklenince eski sayfa yeni dosyalarla karışıp boş ekran vermesin.
  // Yönlendirmeli adresler (ör. /grafik → /grafik/) tarayıcıya bırakılır (redirect:"manual").
  const nav=r.mode==="navigate",q=new Request(r.url,{cache:"no-cache",credentials:"same-origin",redirect:nav?"manual":"follow"});
  e.respondWith(fetch(q).then(res=>{if(res.ok){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp))}return res})
    .catch(()=>caches.match(r,{ignoreSearch:true})));
});
