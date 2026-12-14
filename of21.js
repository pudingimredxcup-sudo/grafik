"use strict";
/* ===== g16: HVN/LVN aralığı (Ayarlar > Seviyeler) =====
   Gün: günlük oturum profili (eski davranış). Son 4 sa / 2 sa / 1 sa / 30 dk: yalnızca o aralıktaki
   işlemlerden kurulan profil; işlem verisi aralığın başını kapsamıyorsa eksik kısım 1 dk geçmiş mumlarından eklenir.
   Kısa aralık = daha sık yenilenen ama daha zayıf seviyeler. */
(function(){
  const r=$("nodes")&&$("nodes").closest("label");
  if(r&&!$("nodesW")){const l=document.createElement("label");
    l.innerHTML='HVN/LVN aralığı <select id="nodesW"><option value="0">Gün (profil)</option><option value="240">Son 4 saat</option><option value="120">Son 2 saat</option><option value="60">Son 1 saat</option><option value="30">Son 30 dk</option></select>';
    r.after(l)}
  const el=$("nodesW");if(!el)return;
  try{const v=localStorage.getItem("of_nodesW");if(v&&el.querySelector('option[value="'+v+'"]'))el.value=v}catch(e){}
  el.addEventListener("change",()=>{try{localStorage.setItem("of_nodesW",el.value)}catch(e){}LVL.at=0});
})();
function nodesWin(){const el=$("nodesW");return el?(+el.value||0)*60000:0}
const _calcNodesW=calcNodes;
calcNodes=function(){
  const W=nodesWin(),t=S.tick;
  if(!W||!t)return _calcNodesW();
  const T=S.trades,now=T.length?T[T.length-1].t:Date.now(),from=now-W,P=new Map(),H=new Map();
  let i=lowerBound(T,from);const first=i<T.length?T[i].t:now;
  for(;i<T.length;i++){const q=T[i],k=Math.round(q.px/t);let e=P.get(k);if(!e){e={b:0,s:0};P.set(k,e)}if(q.buy)e.b+=q.sz;else e.s+=q.sz}
  if(first-from>3*60000)for(const c of S.cols){if(!c.hist||!(c.v>0)||c.t<from||c.t>first)continue;
    const k0=Math.round(c.lo/t),k1=Math.round(c.hi/t),n=Math.max(1,k1-k0+1),per=c.v/n;
    for(let k=k0;k<=k1;k++)H.set(k,(H.get(k)||0)+per)}
  if(!P.size&&!H.size)return _calcNodesW();
  const p0=S.prof,h0=S.profH;S.prof=P;S.profH=H;
  try{_calcNodesW()}finally{S.prof=p0;S.profH=h0}
};
