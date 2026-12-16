"use strict";
/* ===== g27: Bölge POC (Ayarlar > Seviyeler > POC yöntemi) =====
   Tek fiyat: en çok hacmin geçtiği tek satır (eski davranış). Tek büyük bir işlem bu satırı öne çıkarabilir.
   Bölge: seçilen genişlikte kayan pencerede toplam hacmi en yüksek olan yerin ortası. Değer alanı (%70) o bölgeden
   başlayıp aynı kuralla genişler. Seans, önceki gün ve naked POC aynı yöntemi kullanır; HVN/LVN'de tek satırlık bloklar sınırlanır (capSpikes).
   Genişlik US100 için puan; altında onda biri (15 → 1.5 $). */
(function(){
  const r=$("showVA")&&$("showVA").closest("label");
  if(r&&!$("pocW")){const l=document.createElement("label");
    l.innerHTML='POC yöntemi <select id="pocW"><option value="0">Tek fiyat (eski)</option><option value="10">Bölge 10 puan (altın 1 $)</option><option value="15" selected>Bölge 15 puan (altın 1.5 $)</option><option value="25">Bölge 25 puan (altın 2.5 $)</option></select>';
    r.after(l)}
  const el=$("pocW");if(!el)return;
  try{const v=localStorage.getItem("of_pocW");if(v!=null&&el.querySelector('option[value="'+v+'"]'))el.value=v}catch(e){}
  el.addEventListener("change",()=>{try{localStorage.setItem("of_pocW",el.value)}catch(e){}
    // önceki gün ve naked POC yeniden hesaplanır; seans çizgileri geçmişiyle birlikte baştan kurulur
    LVL.pdKey="";LVL.pdFail="";LVL.at=0;NP.key="";NP.fail="";
    if(S.mode==="live")openLive(true);else if(S.mode==="demo")startDemo()});
})();
function pocW(){const el=$("pocW");return (el?+el.value||0:0)*(SYMB==="XAUUSD"?0.1:1)}
// pencerenin merkezden her yana satır sayısı (t: satır boyu)
function pocHalf(t){const w=pocW();return w>0&&t>0?Math.floor(w/2/t+1e-6):0}
const _vaOf1=vaOf,_computeVA1=computeVA;
function zoneVA(v,kMin,t,h){
  const n=v.length,P=new Float64Array(n+1);for(let i=0;i<n;i++)P[i+1]=P[i]+v[i];
  const tot=P[n];if(!(tot>0))return null;
  let pi=0,best=-1;
  for(let i=0;i<n;i++){const s=P[Math.min(n,i+h+1)]-P[Math.max(0,i-h)];if(s>best*(1+1e-12)){best=s;pi=i}}
  let lo=Math.max(0,pi-h),hi=Math.min(n-1,pi+h),acc=best;
  while(acc<tot*0.7&&(lo>0||hi<n-1)){const up=hi<n-1?v[hi+1]:-1,dn=lo>0?v[lo-1]:-1;if(up>=dn){hi++;acc+=v[hi]}else{lo--;acc+=v[lo]}}
  return {poc:(kMin+pi)*t,vah:(kMin+hi)*t,val:(kMin+lo)*t,tot,ph:h*t};
}
vaOf=function(v,kMin,t){const h=pocHalf(t);return h?zoneVA(v,kMin,t,h):_vaOf1(v,kMin,t)};
computeVA=function(){
  const t=S.tick,h=pocHalf(t);if(!h)return _computeVA1();
  if(!S.prof.size&&!S.profH.size)return null;
  let kMin=Infinity,kMax=-Infinity;
  for(const k of S.prof.keys()){if(k<kMin)kMin=k;if(k>kMax)kMax=k}
  for(const k of S.profH.keys()){if(k<kMin)kMin=k;if(k>kMax)kMax=k}
  const n=kMax-kMin+1;if(n>20000)return null;
  const v=new Float64Array(n);
  for(const [k,e] of S.prof)v[k-kMin]+=e.b+e.s;
  for(const [k,s] of S.profH)v[k-kMin]+=s;
  return zoneVA(v,kMin,t,h);
};
// HVN/LVN hesabında bir satır, ±10 satırlık çevresinin ortalamasının en çok 5 katı sayılır: tek büyük blok sahte tepe/çukur yapmaz
function capSpikes(f){
  if(!(pocW()>0))return;const n=f.length,P=new Float64Array(n+1);for(let i=0;i<n;i++)P[i+1]=P[i]+f[i];
  for(let i=0;i<n;i++){const a=Math.max(0,i-10),b=Math.min(n,i+11),v=P[i+1]-P[i],m=(P[b]-P[a]-v)/(b-a-1);if(m>0&&v>m*5)f[i]=m*5}
}
// POC bölgesinin içindeki tepe ayrıca HVN olarak çizilmez
const _calcNodesP=calcNodes;
calcNodes=function(){_calcNodesP();const a=S.va;if(a&&a.ph)LVL.hvn=LVL.hvn.filter(p=>Math.abs(p-a.poc)>a.ph+S.tick/2)};
// bölge, POC çizgisinin arkasında soluk bant olarak görünür
const _drawPart2P=drawPart2;
drawPart2=function(R){
  _drawPart2P(R);
  if(!$("showVA").checked)return;
  const e=R.tick/2;R.fillBand(k=>k.va&&k.va.ph?k.va.poc+k.va.ph+e:null,k=>k.va&&k.va.ph?k.va.poc-k.va.ph-e:null,"rgba(255,62,219,.10)");
};
// journal bağlamına POC yöntemi de yazılır (0 = tek fiyat)
if(typeof jrCx==="function"){const _jrCxP=jrCx;jrCx=function(te){const o=_jrCxP(te);if(o)o.pw=+pocW().toFixed(2);return o}}
