"use strict";
/* ===== g35: sakin VAH/VAL ve 2. POC =====
   Seviyeler hep seçilen oturumun başından sayılır (Profil başlangıcı; varsayılan NY 18:00 = Üsküp 00:00).
   Değer alanı "Sakin": VAL = oturum hacminin %15'inin altında kaldığı fiyat, VAH = %85'inin. İkisi arasında yine hacmin %70'i var
   ama sınırlar hacim geldikçe yavaş yavaş kayar. "Klasik": POC'den dışa doğru %70'e kadar genişler; POC yer değiştirince VAH/VAL da atlar.
   3 günlük kayıtta 40 puandan büyük VAH/VAL atlaması: Klasik 9, Sakin 1.
   2. POC: hacmi POC bölgesinin en az %70'i olan, ayrı duran ikinci bölge. Yüzdesi 100'e varınca POC oraya geçer, eskisi 2. POC olarak kalır. */
(function(){
  const l=document.createElement("label");
  l.innerHTML='VAH / VAL hesabı <select id="vaM"><option value="q" selected>Sakin (%15–%85)</option><option value="c">Klasik (POC\'den %70)</option></select>';
  $("showVA").closest("label").after(l);const el=$("vaM");
  try{const v=localStorage.getItem("of_vaM");if(v==="c"||v==="q")el.value=v}catch(e){}
  // çizgiler geçmişiyle birlikte baştan kurulur (POC yöntemi değişince olduğu gibi)
  el.addEventListener("change",()=>{try{localStorage.setItem("of_vaM",el.value)}catch(e){}$("pocW").dispatchEvent(new Event("change"))});
})();
const _zoneVA35=zoneVA;
zoneVA=function(v,kMin,t,h){
  const a=_zoneVA35(v,kMin,t,h);if(!a||$("vaM").value!=="q")return a;
  const n=v.length,p=Math.round(a.poc/t)-kMin;let lo=0,hi=n-1,s=v[0];
  while(lo<n-1&&s<a.tot*.15)s+=v[++lo];
  s=v[n-1];while(hi>0&&s<a.tot*.15)s+=v[--hi];
  a.val=(kMin+Math.min(lo,p))*t;a.vah=(kMin+Math.max(hi,p))*t;return a;
};
// 2. POC: {p: fiyat, r: POC bölgesine oranı} ya da null
const P2={S:null,ver:-1,at:0,v:null};
function poc2(){
  const a=S.va,t=S.tick,pn=performance.now();if(!a||!a.ph||!t)return null;
  if(P2.S===S&&(P2.ver===S.trVer||pn-P2.at<1000))return P2.v;
  P2.S=S;P2.ver=S.trVer;P2.at=pn;P2.v=null;
  let k0=Infinity,k1=-Infinity;for(const M of [S.prof,S.profH])for(const k of M.keys()){if(k<k0)k0=k;if(k>k1)k1=k}
  const n=k1-k0+1;if(!(n>1&&n<=20000))return null;
  const P=new Float64Array(n+1),v=new Float64Array(n);for(const [k,e] of S.prof)v[k-k0]+=e.b+e.s;for(const [k,s] of S.profH)v[k-k0]+=s;
  for(let i=0;i<n;i++)P[i+1]=P[i]+v[i];
  const h=Math.round(a.ph/t),g=Math.max(2*h+1,Math.round(40*(SYMB==="XAUUSD"?.1:1)/t)),W=i=>P[Math.min(n,i+h+1)]-P[Math.max(0,i-h)],c=Math.round(a.poc/t)-k0,top=W(c);
  let bi=-1,b=0;
  for(let i=0;i<n;i++){if(Math.abs(i-c)<g)continue;const s=W(i);if(s<=b||s<top*.7)continue;
    // gerçek bir tepe mi (POC'nin yamacı değil): arada belirgin bir çukur olmalı
    let m=Infinity;for(let j=Math.min(i,c);j<=Math.max(i,c);j++)m=Math.min(m,W(j));
    if(m<=s*.8){b=s;bi=i}}
  return P2.v=bi<0?null:{p:(k0+bi)*t,r:Math.min(1,b/top)};
}
const _ndDraw35=ndDraw;
ndDraw=function(R){
  const q=$("showVA").checked?poc2():null;if(!q)return _ndDraw35(R);
  // aynı yerdeki HVN çizgisi ayrıca çizilmez
  const L=ND.hvn,z=Math.max(S.va.ph,ndD());ND.hvn=L.filter(o=>Math.abs(o.p-q.p)>z);try{_ndDraw35(R)}finally{ND.hvn=L}
  if(q.p<R.vBot||q.p>R.vTop)return;
  const Y=Math.round(R.y(q.p))+.5,s="2. POC "+q.p.toFixed(R.dec)+" · %"+Math.floor(q.r*100);
  ctx.save();ctx.globalAlpha=.75;ctx.strokeStyle=POC_C;ctx.lineWidth=1.4;ctx.setLineDash([2,4]);ctx.beginPath();ctx.moveTo(0,Y);ctx.lineTo(R.PW,Y);ctx.stroke();
  ctx.font="bold 10px system-ui";const w=ctx.measureText(s).width+8,Yc=lbPut(R,4,w,Y);if(Yc<R.HH-2)lbAdd(R,s,4,w,Yc,POC_C,.95);
  ctx.restore();
};
