"use strict";
/* ===== g13: koyu tema + sade görünüm =====
   Koyu tema (her zaman): arka plan siyaha yakın; eksen, yan panel ve alt panel dolguları da koyulaştırılır
   (o dosyalardaki sabit renkler burada tek bir eşleme tablosuyla değiştirilir).
   Sade görünüm (Ayarlar > Görünüm, varsayılan açık): ekranda yalnızca son 3 kırılım, son 3 büyük işlem,
   son 3 duvar/absorption işareti; absorption etiketleri yalnızca etkin son 3 bölgede; ortak fiyat en güçlü 3;
   stacked etiketleri etkin son 5. Alarmlar, olay listesi ve tepki/giriş bölgeleri değişmez. */

// ---- koyu tema ----
(function(){
  const dark={pro:[4,5,8],klasik:[3,4,6],gri:[4,5,6]};
  for(const k in dark)if(PALETTES[k])PALETTES[k].bg=dark[k];
  BG=(PALETTES[($("pal")||{}).value]||PALETTES.pro).bg;
  const st=document.createElement("style");
  st.textContent=":root{--bg:#040508;--line:#14181f}button,select,input,.lnk{background:#0c0f14;border-color:#232a36}"+
    "#zoom button{background:rgba(12,15,20,.85)}#toast,#evlog,#rbar{background:rgba(6,8,12,.95)}";
  document.head.appendChild(st);
  const tc=document.querySelector('meta[name="theme-color"]');if(tc)tc.content="#040508";
  // eksen #0a0f1a, yan panel #0b111c, alt panel #080d17, yan panel başlığı #060a14
  const MAP={"#0a0f1a":"#060709","#0b111c":"#07080b","#080d17":"#050608","#060a14":"#040506"};
  const d=Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype,"fillStyle");
  if(d&&d.set&&typeof ctx!=="undefined")Object.defineProperty(ctx,"fillStyle",{configurable:true,
    get(){return d.get.call(this)},set(v){d.set.call(this,(typeof v==="string"&&MAP[v])||v)}});
})();

// ---- sade görünüm ayarı ----
(function(){
  const at=$("ocTFl")||($("pal")&&$("pal").closest("label"));
  if(at&&!$("sade")){const l=document.createElement("label");l.innerHTML='<input id="sade" type="checkbox" checked> Sade görünüm';at.after(l)}
  const el=$("sade");if(!el)return;
  try{const o=JSON.parse(localStorage.getItem("of_ui6")||"{}");if("sade" in o)el.checked=!!o.sade}catch(e){}
  el.addEventListener("change",()=>{try{localStorage.setItem("of_ui6",JSON.stringify({sade:el.checked}))}catch(e){}});
})();
function sdOn(){const el=$("sade");return !!el&&el.checked}

// olay işaretleri: türüne göre ekrandaki en yeni 3 tanesi
const SD_LIM={bo:3,big:3,o:3};
const _drawPart6SD=drawPart6;
drawPart6=function(R){
  if(!sdOn())return _drawPart6SD(R);
  const E=S.events,{t0,now}=R,cnt={bo:0,big:0,o:0},keep=[];
  for(let i=E.length-1;i>=0;i--){const e=E[i];if(e.t<t0||e.t>now)continue;
    const k=e.type==="bo"?"bo":e.type==="big"?"big":(e.type==="abs"||e.type==="wall"||e.type==="pull")?"o":null;
    if(!k){keep.push(e);continue}
    if(cnt[k]<SD_LIM[k]){cnt[k]++;keep.push(e)}}
  keep.reverse();S.events=keep;
  try{_drawPart6SD(R)}finally{S.events=E}
};
// absorption etiketleri: yalnızca etkin son 3 bölge
if(typeof zoneTop==="function"){const _zoneTopSD=zoneTop;
  zoneTop=function(R){if(!sdOn()||!S.zn)return _zoneTopSD(R);
    const Z=S.zn;S.zn=Z.filter(z=>z.g&&z.br==null).slice(-3);try{_zoneTopSD(R)}finally{S.zn=Z}}}
// ortak fiyat: en güçlü 3 (en az 3 bölge ya da iki taraf birden); stacked etiketleri: etkin son 5
if(typeof SI!=="undefined"){
  const clF=()=>SI.cl.filter(c=>c.n>=3||(c.b&&c.s)).slice(0,3);
  const _siUnderSD=siUnder;
  siUnder=function(R){if(!sdOn())return _siUnderSD(R);const C=SI.cl;SI.cl=clF();try{_siUnderSD(R)}finally{SI.cl=C}};
  const _siTopSD=siTop;
  siTop=function(R){if(!sdOn())return _siTopSD(R);const C=SI.cl,Z=SI.z,act=Z.filter(z=>z.br==null).slice(-5);
    SI.cl=clF();if(act.length)SI.z=act;try{_siTopSD(R)}finally{SI.cl=C;SI.z=Z}};
}
// g14: son fiyat çizgisi (grafiğin tamamı boyunca) + çizim hatası ekranda görünsün
{
  const _dp8=drawPart8;
  drawPart8=function(R){
    try{const p=R.lastPx,Y=isFinite(p)?Math.round(R.y(p))+0.5:NaN;
      if(Y>0&&Y<R.HH){ctx.save();ctx.setLineDash([4,3]);ctx.lineWidth=1.2;
        ctx.strokeStyle=S.lastBuy?"rgba(38,214,106,.85)":"rgba(255,66,88,.85)";
        ctx.beginPath();ctx.moveTo(0,Y);ctx.lineTo(R.PW,Y);ctx.stroke();ctx.restore()}}catch(e){}
    return _dp8(R)};
  const _draw=draw;let errEl=null,errT=null;
  draw=function(dt){try{return _draw(dt)}catch(e){
    if(!errEl){errEl=document.createElement("div");errEl.style.cssText="position:fixed;left:8px;right:8px;bottom:8px;z-index:99;background:#3a0d14;color:#ffd7dc;border:1px solid #e23a50;border-radius:6px;padding:6px 8px;font:12px system-ui;pointer-events:none";document.body.appendChild(errEl)}
    errEl.textContent="Çizim hatası: "+((e&&e.message)||e)+" — ↻ ile yenile, ekran görüntüsü at";errEl.style.display="block";
    clearTimeout(errT);errT=setTimeout(()=>{errEl.style.display="none"},8000);throw e}};
}
