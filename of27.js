"use strict";
/* ===== g23: Seans seviyeleri — Asya / Londra yüksek-düşük, NY açılış, IB =====
   Pencereler NY saatiyle (yaz saati dahil): Asya 18:00–03:00, Londra 03:00–09:30, IB 09:30–10:30, NY açılış 09:30.
   Her seans için en son başlamış pencere gösterilir; süren seans soluk çizgi ve "(sürüyor)" etiketiyle görünür.
   Seans bittikten sonra yükseği/düşüğü aşılırsa seviye "alındı" sayılır: çizgi soluklaşır, ✓ eklenir ve ilk aşılışta alarm çalar.
   Veri: 5 dk mumlar (aralık ve alınma), canlı işlemler (anlık güncelleme), NY açılış için ilk işlem ya da 1 dk mumun açılışı. */
const SS={key:"",busy:false,at:0,lv:null,chk:0,info:""};
const SS_C={as:"#c084fc",ld:"#2dd4bf",ib:"#a3e635",op:"#e2e8f0"};
const SS_WD=["Paz","Pzt","Sal","Çar","Per","Cum","Cmt"];

// Ayarlar: Seviyeler → Naked POC altına, Alarmlar → Naked POC dokunuşu altına
(function(){
  const np=($("npoc")&&$("npoc").closest("label"))||($("prevD")&&$("prevD").closest("label"));
  if(np&&!$("sess")){const l=document.createElement("label");
    l.innerHTML='Seans seviyeleri <select id="sess"><option value="0">Kapalı</option><option value="1">Asya + Londra</option><option value="2" selected>Hepsi (+ NY açılış, IB)</option></select> <small id="ssInfo" style="color:var(--mut)"></small>';
    np.after(l)}
  const an=($("aNP")&&$("aNP").closest("label"))||($("aEn")&&$("aEn").closest("label"));
  if(an&&!$("aSS")){const l=document.createElement("label");l.innerHTML='<input id="aSS" type="checkbox" checked> Seans yükseği/düşüğü alındı';an.after(l)}
  const ids=["sess","aSS"];
  try{const o=JSON.parse(localStorage.getItem("of_ui11")||"{}");
    for(const id of ids){const el=$(id);if(!el||!(id in o))continue;
      if(el.type==="checkbox")el.checked=!!o[id];else if(el.querySelector('option[value="'+o[id]+'"]'))el.value=o[id]}}catch(e){}
  const save=()=>{const o={};for(const id of ids){const el=$(id);if(el)o[id]=el.type==="checkbox"?el.checked:el.value}
    try{localStorage.setItem("of_ui11",JSON.stringify(o))}catch(e){}};
  for(const id of ids){const el=$(id);if(el)el.addEventListener("change",save)}
})();
function ssMode(){const e=$("sess");return e?+e.value:0}
function ssLive(){return S.mode==="live"&&!(typeof RP!=="undefined"&&RP&&RP.on)}
function ssAt(y,m,d,h,mi){const u=Date.UTC(y,m,d,h,mi);return u-tzOff(NYZ,u)}
function ssEtDay(t){const d=new Date(t+tzOff(NYZ,t));return Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate())}
// en son başlamış pencereler (hafta sonu günleri atlanır; Pazartesi Asya'sı Pazar 18:00'de başlar)
function ssWins(now){
  const off=tzOff(NYZ,now),et=new Date(now+off),Y=et.getUTCFullYear(),M=et.getUTCMonth(),D=et.getUTCDate(),W={};
  for(let k=0;k<7&&!(W.as&&W.ld&&W.ib);k++){
    const dd=new Date(Date.UTC(Y,M,D-k)),wd=dd.getUTCDay();if(wd===0||wd===6)continue;
    const y=dd.getUTCFullYear(),m=dd.getUTCMonth(),d=dd.getUTCDate();
    const as={s:ssAt(y,m,d-1,18,0),e:ssAt(y,m,d,3,0)},ld={s:ssAt(y,m,d,3,0),e:ssAt(y,m,d,9,30)},ib={s:ssAt(y,m,d,9,30),e:ssAt(y,m,d,10,30)};
    if(!W.as&&as.s<=now)W.as=as;if(!W.ld&&ld.s<=now)W.ld=ld;if(!W.ib&&ib.s<=now)W.ib=ib}
  return W;
}
function ssKey(W){W=W||ssWins(Date.now());
  return SYMB+"|"+srcFor()+"|"+$("coin").value.trim()+"|"+S.tick+"|"+(W.as?W.as.s:0)+"|"+(W.ld?W.ld.s:0)+"|"+(W.ib?W.ib.s:0)}
// 1 dk mumun açılış fiyatı (kl açılışı vermediği için ayrı istek)
function ssOpenPx(t){
  if(srcFor()==="bn")return fetch(BN_REST+"klines?symbol=XAUUSDT&interval=1m&startTime="+t+"&endTime="+(t+59999)+"&limit=1")
    .then(r=>r.json()).then(a=>Array.isArray(a)&&a[0]?+a[0][1]:null).catch(()=>null);
  return fetch(INFO_URL,{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({type:"candleSnapshot",req:{coin:$("coin").value.trim(),interval:"1m",startTime:t,endTime:t+60000}})})
    .then(r=>r.json()).then(a=>{if(!Array.isArray(a)||!a.length)return null;const c=a.find(x=>+x.t===t)||a[0];return +c.o||null}).catch(()=>null);
}
function ssLoad(){
  const now=Date.now(),W=ssWins(now),key=ssKey(W);
  if(SS.busy&&now-SS.at<60000)return;
  const ended=SS.lv&&SS.lv.some(o=>o.dev&&o.e<=now);
  if(SS.key===key&&SS.lv&&now-SS.at<5*60000&&!ended)return;
  const ws=["as","ld","ib"].filter(k=>W[k]);if(!ws.length)return;
  SS.busy=true;SS.at=now;const t0=now,st=Math.min(...ws.map(k=>W[k].s));
  // NY açılış: yüklü işlemler 09:30'u kapsıyorsa ilk işlem, yoksa 1 dk mumun açılışı
  let opP=null;const T=S.trades;
  if(W.ib&&T.length&&T[0].t<=W.ib.s){const i=lowerBound(T,W.ib.s);if(i<T.length&&T[i].t<W.ib.s+60000)opP=T[i].px}
  Promise.all([kl("5m",st,now+60000),W.ib&&opP==null?ssOpenPx(W.ib.s):opP]).then(([C,op])=>{
    if(key!==ssKey())return;
    const lv=[],today=ssEtDay(now);
    const tag=w=>{const d=ssEtDay(w.e);return d===today?"":" ("+SS_WD[new Date(d).getUTCDay()]+")"};
    const mk=(k,w,nm)=>{if(!w)return;const dev=now<w.e;let H=-Infinity,L=Infinity;
      for(const c of C)if(c.t>=w.s&&c.t<w.e){if(c.h>H)H=c.h;if(c.l<L)L=c.l}
      if(!isFinite(H)||!isFinite(L))return;
      let tH=0,tL=0;if(!dev)for(const c of C)if(c.t>=w.e){if(!tH&&c.h>H)tH=c.t;if(!tL&&c.l<L)tL=c.t}
      const ds=k==="ib"?[8,4]:[2,3],n=nm+tag(w);
      lv.push({k,n:n+" Y",p:H,s:w.s,e:w.e,dev,tk:tH,side:1,c:SS_C[k],ds},{k,n:n+" D",p:L,s:w.s,e:w.e,dev,tk:tL,side:-1,c:SS_C[k],ds})};
    mk("as",W.as,"Asya");mk("ld",W.ld,"Londra");mk("ib",W.ib,"IB");
    if(W.ib&&op>0)lv.push({k:"op",n:"NY açılış"+tag(W.ib),p:op,s:W.ib.s,e:W.ib.s,dev:false,tk:0,side:0,c:SS_C.op,ds:[10,4]});
    SS.lv=lv;SS.key=key;SS.chk=t0;ssInfoUpd();
  }).finally(()=>{SS.busy=false});
}
// canlı işlemler: süren seansın uçlarını büyütür, biten seansın aşılmasını yakalar (her seviye bir kez alarm)
function ssTick(){
  const T=S.trades,lv=SS.lv;if(!T.length||!lv)return;
  let i=lowerBound(T,SS.chk);if(i>=T.length)return;
  const al=$("aSS")&&$("aSS").checked,m=ssMode();let ch=false;
  for(;i<T.length;i++){const q=T[i];
    for(const o of lv){if(o.k==="op")continue;
      if(q.t>=o.s&&q.t<o.e){if(o.side>0?q.px>o.p:q.px<o.p){o.p=q.px;ch=true}}
      else if(q.t>=o.e&&!o.tk&&(o.side>0?q.px>o.p:q.px<o.p)){o.tk=q.t;ch=true;
        if(al&&(m===2||o.k==="as"||o.k==="ld"))pushEvent({t:q.t,px:o.p,type:"ss",dir:o.side,short:o.n,
          text:"◆ "+o.n+(o.k==="ib"?" kırıldı: ":" alındı: ")+confP(o.p)})}}}
  SS.chk=T[T.length-1].t+1;
  const now=Date.now();for(const o of lv)if(o.dev&&now>=o.e){o.dev=false;ch=true}
  if(ch)ssInfoUpd();
}
function ssInfoUpd(){
  const lv=SS.lv||[],d=S.tick?decimals(S.tick):0,g=k=>lv.filter(o=>o.k===k),
    f=(k,nm)=>{const a=g(k);if(a.length<2)return "";const H=a.find(o=>o.side>0),L=a.find(o=>o.side<0);
      return nm+" "+L.p.toFixed(d)+"–"+H.p.toFixed(d)+(H.dev?" (sürüyor)":"")};
  const op=g("op")[0],s=[f("as","Asya"),f("ld","Londra"),f("ib","IB"),op?"NY açılış "+op.p.toFixed(d):""].filter(Boolean).join(" · ");
  if(s!==SS.info){SS.info=s;const e=$("ssInfo");if(e)e.textContent=s}
}
function ssLab(s,xr,Y,col){const w=ctx.measureText(s).width+8;
  ctx.fillStyle="rgba(6,10,20,.85)";ctx.fillRect(xr-w,Y-12,w,13);ctx.fillStyle=col;ctx.fillText(s,xr-4,Y-2)}
function ssDraw(R){
  const m=ssMode();if(!m||!ssLive()||!S.tick)return;
  if(S.ready)ssLoad();
  if(!SS.lv||SS.key!==ssKey())return;
  try{ssTick()}catch(e){}
  const {PW,HH,y,vTop,vBot,dec}=R;
  const L=SS.lv.filter(o=>(m===2||o.k==="as"||o.k==="ld")&&o.p>=vBot&&o.p<=vTop);if(!L.length)return;
  ctx.save();ctx.font="bold 10px system-ui";ctx.textAlign="right";
  for(const o of L){const Y=Math.round(y(o.p))+.5;ctx.globalAlpha=o.tk?.35:o.dev?.6:.9;ctx.strokeStyle=o.c;ctx.lineWidth=o.dev?1:1.4;
    ctx.setLineDash(o.ds);ctx.beginPath();ctx.moveTo(0,Y);ctx.lineTo(PW,Y);ctx.stroke()}
  ctx.setLineDash([]);
  // etiketler sağdaki kenar etiketlerinin solunda, soldaki HVN/önceki gün etiketlerinden uzakta
  L.sort((a,b)=>b.p-a.p);let last=-99;
  for(const o of L){const Yc=Math.max(Math.round(y(o.p)),last+13);if(Yc>HH-2)break;last=Yc;ctx.globalAlpha=o.tk?.55:1;
    ssLab(o.n+(o.dev?" (sürüyor)":"")+(o.tk?" ✓":"")+" "+o.p.toFixed(dec),PW-60,Yc,o.c)}
  ctx.restore();
}
const _drawLevelsSS=drawLevels;
drawLevels=function(R){_drawLevelsSS(R);try{ssDraw(R)}catch(e){}};

// tepki / giriş puanı: biten seansların seviyeleri +1 (süren seans sayılmaz)
CONF.extra.push(()=>{const m=ssMode();if(!m||!ssLive()||!SS.lv||SS.key!==ssKey())return [];
  return SS.lv.filter(o=>!o.dev&&(m===2||o.k==="as"||o.k==="ld")).map(o=>({p:o.p,n:o.n,w:1}))});

EVC.ss=SS_C.ld;
SFX.ss=function(){const t=AC.currentTime;bell(740,t,0.9);bell(988,t+0.15,0.8)};
VIB.ss=[70,40,70];
