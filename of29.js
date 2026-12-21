"use strict";
/* ===== g30: Sade mod — telefonda az ses, az görüntü (Ayarlar > Görünüm > "Sade mod", varsayılan açık) =====
   SES/BİLDİRİM: yalnızca karar anları çalar ve ekrana yazılır:
     duvar teması sonucu (büyük duvar) · HVN testi sonucu · giriş ADAYI · demo hesap işlemi.
   Geri kalan her şey (büyük işlem, absorption, kırılım, duvar belirdi/çekildi, tepki/giriş bölgesi, stacked,
   uyumsuzluk, naked POC, HVN testi başladı) sessizce 🔔 listesine yazılır.
   GRAFİK: fiyat, baloncuklar, hacim profili, POC/VAH/VAL/VWAP, HVN/LVN, açık HVN testi bandı, açık duvar teması ve
   bu iki özelliğin sonuç işaretleri kalır. Olası tepki/giriş kutuları ve kartı, ortak fiyat/stacked etiketleri,
   absorption kutuları, uyumsuzluk çizgileri, naked POC çizgileri ve diğer olay işaretleri gizlenir (hesaplanmaya
   devam eder; giriş koşulları değişmez). Giriş kartı yalnızca ADAY olunca görünür. Durum satırı tek satıra iner.
   Her zaman (sade mod kapalıyken de): aynı VAH/VAL kırılımı 10 dk içinde tekrar yazılmaz (fiyat seviyede gidip
   gelince 30 sn'de bir tekrar ediyordu); çizim sırasında gelen olaylar listeden kaybolmaz. */
(function(){
  const el=$("sade");if(!el)return;
  const t=el.nextSibling;if(t&&t.nodeType===3)t.textContent=" Sade mod (az ses, az görüntü)";
  el.addEventListener("change",()=>{try{EC.sig=""}catch(e){}});
  const st=document.createElement("style");
  st.textContent="body.sd30 #status{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:10px;max-width:100%}";
  document.head.appendChild(st);
})();
function sd30(){return typeof sdOn==="function"&&sdOn()}
function sd30Key(e){return e.type==="wc"||e.type==="hv"||e.type==="ec"||e.type==="ac"}

/* ---- olaylar: sade modda yalnızca karar anları ses/bildirim; VAH/VAL tekrarı yok ---- */
let EV_REAL=null;
const _pushEvent30=pushEvent;
pushEvent=function(e){
  if(e&&e.type==="bo"&&(e.short==="VAH"||e.short==="VAL")){
    const m=S.sd30||(S.sd30={}),k=e.short+(e.dir>0?"+":"-");
    if(m[k]!=null&&e.t>=m[k]&&e.t-m[k]<600000)return;m[k]=e.t}
  let tmp=null;if(EV_REAL&&S.events!==EV_REAL){tmp=S.events;S.events=EV_REAL}   // çizim sırasında: gerçek listeye yaz
  try{
    if(!SILENT&&sd30()&&!sd30Key(e)){
      SILENT=true;try{_pushEvent30(e)}finally{SILENT=false}
      if($("evlog").classList.contains("open"))renderLog();
    }else _pushEvent30(e);
  }finally{if(tmp)S.events=tmp}
};

/* ---- grafik ---- */
const _drawPart6_30=drawPart6;
drawPart6=function(R){
  document.body.classList.toggle("sd30",sd30());
  const E=S.events;EV_REAL=E;
  if(sd30())S.events=E.filter(e=>(e.type==="wc"&&!e.quiet)||e.type==="hv");   // yalnızca sesli (büyük) duvar sonuçları ve HVN sonuçları
  try{_drawPart6_30(R)}finally{S.events=E;EV_REAL=null}
};
for(const n of ["confUnder","confTop","siUnder","siTop","npDraw","drawZones","zoneTop"]){
  const f=self[n];if(typeof f!=="function")continue;
  self[n]=function(){if(sd30())return;return f.apply(this,arguments)};
}
if(typeof dvVis==="function"){const _dvVis30=dvVis;dvVis=function(R){return sd30()?[]:_dvVis30(R)}}
if(typeof ecDraw==="function"){const _ecDraw30=ecDraw;
  ecDraw=function(R){if(sd30()&&!(EC.focus&&EC.focus.st==="cand"))return;return _ecDraw30(R)}}
if(typeof ecRender==="function"){const _ecRender30=ecRender;
  ecRender=function(force){
    const el=$("ecCard");
    if(el&&sd30()&&!(EC.focus&&EC.focus.st==="cand")){if(EC.sig!=="sd30"){EC.sig="sd30";el.className="";el.innerHTML=""}return}
    if(EC.sig==="sd30")EC.sig="";
    return _ecRender30(force)}}
