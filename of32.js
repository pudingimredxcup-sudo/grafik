"use strict";
/* ===== g33: sade arayüz =====
   Üst şerit tek satır: fiyat, seans CVD, VWAP'a uzaklık, olaylar, ayarlar. Alt şerit: zaman penceresi, footprint, demo hesap.
   Ayarlar ve olaylar alttan açılan sayfada; az kullanılan ayarlar "Gelişmiş" altında (hiçbir ayar kaldırılmadı).
   Olay listesi: "Önemli" = duvar/HVN sonucu, giriş adayı, demo işlem, kırılım. Art arda gelen büyük işlemler tek satırda toplanır.
   Olay sayısı yalnızca son bakıştan sonra gelen önemli olayları sayar. Bağlantı canlı değilse grafiğin üstünde uyarı çıkar.
   Fiyat "Otomatik": yakın pencerede alış/satış çizgisi, uzak pencerede (30 dk ve üstü) mum. */
const U33={at:performance.now(),n:0,all:false};
// ---- alt sayfalar ----
function uShow(id){
  for(const k of ["set","evs"])$(k).classList.toggle("open",k===id&&!$(k).classList.contains("open"));
  const ev=$("evs").classList.contains("open");
  $("shade").classList.toggle("show",ev||$("set").classList.contains("open"));
  $("evlog").classList.toggle("open",ev);   // diğer modüller listeyi açıkken yeniler
  if(ev){U33.n=0;uBadge();renderLog()}
}
$("gear").onclick=()=>uShow("set");$("bell").onclick=()=>uShow("evs");$("shade").onclick=()=>uShow("");
for(const b of document.querySelectorAll(".sheet .x"))b.onclick=()=>uShow("");
document.addEventListener("keydown",e=>{if(e.key==="Escape")uShow("")});
// ---- fiyat gösterimi: Otomatik (eski varsayılan "çizgi" bir kez Otomatik olur; sonradan elle seçilen değişmez) ----
(function(){
  const el=$("pxSt");if(!el)return;
  const o=document.createElement("option");o.value="auto";o.textContent="Otomatik";el.prepend(o);
  let v="auto";try{const s=JSON.parse(localStorage.getItem("of_ui5")||"{}").pxSt,k=localStorage.getItem("of_ui33");
    if(s&&(k||s==="candle")&&el.querySelector('option[value="'+s+'"]'))v=s;localStorage.setItem("of_ui33","1")}catch(e){}
  el.value=v;
  const vis=()=>{const l=$("ocTFl");if(l)l.style.display=el.value==="line"?"none":""};el.addEventListener("change",vis);vis();
})();
ocOn=function(){const el=$("pxSt");return !!el&&(el.value==="candle"||el.value==="auto"&&S.msPx>3500)};
// ---- ayarlar: sekmeler + Gelişmiş ----
(function(){
  const BASIC=new Set(["sade","pxSt","bsize","side","heat","prof","showVA","showVW","showBand","nodes","prevD","pstart","snd","vol","vib","aWC","aHV","aEC","sndTest","sym","hist","rplayBtn","rsave","rload"]);
  const tabs=[],G=[...document.querySelectorAll("#set .grp")];
  for(const g of G){
    const t=g.dataset.t||(g.querySelector("b")||{}).textContent;g.dataset.t=t;if(!tabs.includes(t))tabs.push(t);
    for(const l of g.querySelectorAll("label"))if(l.querySelector("input[type=checkbox]"))l.classList.add("ck");
    const adv=[];
    for(const el of [...g.children]){if(el.tagName==="B"||["stats","status","recInfo","xgrp"].includes(el.id))continue;
      const c=el.matches("button")?el:el.querySelector("input,select");if(!(c&&BASIC.has(c.id)))adv.push(el)}
    if(adv.length){const d=document.createElement("details"),s=document.createElement("summary");s.textContent="Gelişmiş ("+adv.filter(e=>e.tagName==="LABEL").length+" ayar)";d.append(s,...adv);g.append(d)}
  }
  const pick=t=>{for(const g of G)g.classList.toggle("show",g.dataset.t===t);for(const b of $("uT").children)b.classList.toggle("on",b.textContent===t)};
  for(const t of tabs){const b=document.createElement("button");b.textContent=t;b.onclick=()=>pick(t);$("uT").append(b)}
  pick(tabs[0]);
  if($("acctBtn")){$("acctBtn").textContent="Demo";$("acctBtn").title="Demo hesap";$("bot").append($("acctBtn"))}
})();
// ---- zaman penceresi: hazır değer değilse en yakın düğme gerçek süreyi yazar ----
const uWB=[...$("uW").children];
for(const b of uWB){b.dataset.l=b.textContent;b.onclick=()=>{
  $("win").value=b.dataset.w;$("win").dispatchEvent(new Event("change"));
  // pencere yüklü geçmişten uzunsa geçmiş de uzatılır (Ayarlar > Veri > Geçmiş ile aynı ayar)
  if(+b.dataset.w*1000>HIST_MS&&$("hist")){$("hist").value="24";$("hist").dispatchEvent(new Event("change"))}
  if(S.viewT!=null)liveView();uTop()}}
$("uFp").onclick=()=>{if(SYMB==="XAUUSD")return;const v=$("view");v.value=v.value==="fp"?"map":"fp";v.dispatchEvent(new Event("change"));uTop()};
$("uGo").onclick=()=>openLive(true);
function uSet(el,t){if(el.textContent!==t)el.textContent=t}
function uTop(){
  const dec=decimals(S.tick||1),has=S.bb!=null,lp=S.last!=null?S.last:has?(S.bb+S.ba)/2:null;
  uSet($("uPx"),lp==null?"—":lp.toFixed(dec));
  uSet($("uSp"),has?"sp "+(S.ba-S.bb).toFixed(dec):"");
  const cv=sessCvd(),bp=sessBuyPct(),sc=cvSince(),C=$("uCvd").children,ok=S.cvC!=null;
  uSet(C[0],sc?"CVD ⚠ "+sc+"'den":"CVD seans");
  uSet(C[1],ok?cvTxt(cv):"—");C[1].className=!ok?"":cv>=0?"pos":"neg";uSet(C[2],bp==null?"":"%"+bp.toFixed(0)+" alış");
  const V=$("uVw").children,vw=S.vwNow?S.vwNow.m:null,dv=vw!=null&&lp!=null?lp-vw:null;
  uSet(V[1],dv==null?"—":(dv>=0?"+":"−")+Math.abs(dv).toFixed(SYMB==="XAUUSD"?1:0));V[1].className=dv==null?"":dv>=0?"pos":"neg";
  const w=winSec(),so=$("win").selectedOptions[0],far=b=>Math.abs(Math.log(b.dataset.w/w));let best=uWB[0];
  for(const b of uWB)if(far(b)<far(best))best=b;
  for(const b of uWB){b.classList.toggle("on",b===best);uSet(b,b===best&&far(b)>0.03&&so?so.textContent:b.dataset.l)}
  $("uFp").classList.toggle("on",$("view").value==="fp");
  uSet($("zc"),S.viewT!=null?hhmmss(S.viewT).slice(0,5)+" · Canlıya dön ▸":"Ortala");
  // canlı değilse durum görünür
  const k=$("dot").className,m=$("uMsg"),show=!RP.on&&performance.now()-U33.at>2500&&(k==="err"||S.mode==null||(S.mode==="live"&&!S.ready));
  m.classList.toggle("show",show);if(show){uSet(m.firstElementChild,$("status").textContent);$("uGo").hidden=S.mode!=null}
  document.body.classList.toggle("uBar",show||RP.on);
}
setInterval(()=>{try{uTop()}catch(e){console.error(e)}},250);
// ---- olaylar ----
function uKey(e){return sd30Key(e)&&!e.quiet||e.type==="bo"&&!/aralık/.test(e.text)}   // kısa aralık kırılımları yalnızca "Tümü"nde
function uBadge(){const b=$("uN");b.hidden=!U33.n;uSet(b,U33.n>99?"99+":String(U33.n))}
const _pushEvent33=pushEvent;
pushEvent=function(e){const q=SILENT;_pushEvent33(e);if(!q&&e&&uKey(e)&&!$("evs").classList.contains("open")){U33.n++;uBadge()}};
const _resetView33=resetView;
resetView=function(){_resetView33();U33.n=0;uBadge()};
for(const b of $("uE").children)b.onclick=()=>{U33.all=b.dataset.e==="0";renderLog()};
renderLog=function(){
  for(const b of $("uE").children)b.classList.toggle("on",(b.dataset.e==="0")===U33.all);
  const src=S.events.filter(e=>U33.all||uKey(e)).slice(-160).reverse(),out=[],hm=t=>hhmmss(t).slice(0,5);
  for(const e of src){const p=out[out.length-1];
    if(e.type==="big"&&p&&p.e.type==="big"){p.n++;p.t0=e.t;continue}
    out.push({e,n:1,t0:e.t})}
  $("evlog").innerHTML=out.length?out.slice(0,80).map(({e,n,t0})=>`<div><time>${hm(e.t)}</time><b style="color:${evColor(e)}">${n>1?n+" büyük işlem · sonuncusu: "+e.text:e.text}</b>`+
    (n>1?`<small>${hm(t0)}–${hm(e.t)}</small>`:e.det?`<small>${e.det}</small>`:"")+`</div>`).join("")
    :`<div class="em">${U33.all?"Henüz olay yok.":"Önemli olay yok. Duvar/HVN sonucu, giriş adayı, kırılım ve demo işlemler burada görünür."}</div>`;
};
const _chip33=chip;chip=function(x0,y0,t,c){if(CURR){ctx.font="bold 10px system-ui";x0=Math.max(2,Math.min(x0,CURR.PW-ctx.measureText(t).width-54))}_chip33(x0,y0,t,c)};   // ---- çizim: etiket kutuları sağdaki VAH/VAL/POC/VWAP adlarının üstüne binmez ----
drawSide=_drawSide32;   // seans CVD'si üst şeritte: yan paneldeki tekrar başlığı kaldırıldı
// alt CVD paneli: dolgu 0'dan uzaklaştıkça koyulaşır (düz renk blok yerine), başlık çizginin altında kalmaz
const _drawPart11_33=drawPart11;
drawPart11=function(R){
  const y0=R.vy+R.VH,fill=CanvasRenderingContext2D.prototype.fill;
  ctx.fill=function(p){
    if(p instanceof Path2D){const up=/38, 214/.test(ctx.fillStyle),c=up?"38,214,106":"255,66,88",g=ctx.createLinearGradient(0,y0,0,y0+R.CH);
      g.addColorStop(up?0:1,"rgba("+c+",.32)");g.addColorStop(up?1:0,"rgba("+c+",.03)");ctx.fillStyle=g}
    return fill.apply(ctx,arguments)};
  try{_drawPart11_33(R)}finally{delete ctx.fill}
  const s=cvSince(),h="CVD seans"+(s?" · ⚠ "+s+"'den beri":"");
  ctx.font="bold 10px system-ui";ctx.textAlign="left";ctx.fillStyle="rgb(5,6,8)";ctx.fillRect(0,y0+1,ctx.measureText(h).width+8,15);ctx.fillStyle="#9aa6b5";ctx.fillText(h,4,y0+12);
};
// HVN / LVN çizgileri (kurallar of30'da): etiketler ortak listeden, mumların ve sağdaki seviye adlarının altında kalmaz
ndDraw=function(R){
  if(!$("nodes").checked||!S.tick||ND.key!==ndKey())return;
  const {PW,HH,y,vTop,vBot,dec,x,now}=R,L=[],tn=NOW(),fm=$("ndForm")?$("ndForm").value:"near",lp=S.last;
  const add=(o,H)=>{if(o.p<vBot||o.p>vTop||(o.born!=null&&o.born>now))return;
    if(!o.c){if(fm==="off"||tn-(o.fs==null?-Infinity:o.fs)<120000)return;if(fm==="near"&&lp!=null&&Math.abs(o.p-lp)>150*g29())return}
    const X0=o.born==null?0:Math.max(0,Math.min(PW,x(o.born)));if(X0>=PW-2)return;
    const nw=o.c&&o.ct&&tn-o.ct<15*60000;
    L.push({o,X0,H,c:o.c,Y:Math.round(y(o.p))+.5,col:H?"#ffa630":"#3fd0ff",lab:(nw?"YENİ ":"")+(H?"HVN":"LVN")+(o.c?"":" oluşuyor")+" "+o.p.toFixed(dec)})};
  for(const o of ND.hvn)add(o,true);for(const o of ND.lvn)add(o,false);
  if(!L.length)return;
  L.sort((a,b)=>a.Y-b.Y);ctx.save();ctx.font="bold 10px system-ui";
  for(const l of L){const o=l.o;
    if(l.H&&l.c&&o.hi>o.lo){const ya=y(o.hi+S.tick/2),yb=y(o.lo-S.tick/2);ctx.globalAlpha=.08;ctx.fillStyle=l.col;ctx.fillRect(l.X0,Math.min(ya,yb),PW-l.X0,Math.abs(yb-ya))}
    ctx.globalAlpha=l.c?.9:.5;ctx.strokeStyle=l.col;ctx.lineWidth=l.c?1.3:1;ctx.setLineDash(l.H?(l.c?[]:[3,3]):(l.c?[6,4]:[2,4]));
    ctx.beginPath();ctx.moveTo(l.X0,l.Y);ctx.lineTo(PW,l.Y);ctx.stroke();
    if(l.X0>0){ctx.setLineDash([]);ctx.fillStyle=l.col;ctx.beginPath();ctx.arc(l.X0,l.Y,2.5,0,Math.PI*2);ctx.fill()}
    const w=ctx.measureText(l.lab).width+8,lx=Math.min(Math.max(4,l.X0+4),PW-w-46),Yc=lbPut(R,lx,w,l.Y);if(Yc<HH-2)lbAdd(R,l.lab,lx,w,Yc,l.col,l.c?.95:.65)}
  ctx.restore();
};
uTop();
