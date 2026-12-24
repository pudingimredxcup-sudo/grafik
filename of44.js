"use strict";
/* ===== g49: bütün fiyatlar CFD'ye göre =====
   Uygulamanın verisi Hyperliquid (US100, altın yedeği) ve Binance'tir (altın); CFD'den birkaç puan farklıdır ve fark sabit değildir.
   Fiyatlar uygulamaya girerken fark kadar kaydırılır: eksen, mum, HVN/LVN/POC, VWAP, duvar, olay ve demo hesap hep CFD fiyatıdır.
   Telefona kaydedilen oturum ham kalır. Fark bir oturum yüklenirken seçilir; sonra belirgin değişirse sayfa verisi yeniden kurulur.
   Farkın kaynağı: Hyperliquid'in yayınladığı referans fiyat (US100'de nakit endeks, altında spot). fark = bizim fiyat − referans + kalibrasyon.
   Dış piyasa kapalıyken referans iç fiyattır: ölçüm yapılmaz, son açık saatin farkı kullanılır.
   Ayarlar > Veri > "CFD şu an": yazılan fiyat ölçümü kalibre eder (7 gün). */
const CF={D:0,lg:-1,sym:"",or:0,hm:0,at:0,G:{hl:[],bn:[]},fh:null,ws:null,wc:"",wt:0,off:0,offAt:0,rl:0,rep0:false,t0:0,
  DEF:{US100:{hl:-21},XAUUSD:{hl:1.5,bn:5.4}},CAL:{US100:0,XAUUSD:0},
  SHUT:["2026-12-25","2027-01-01","2027-03-26"],HALF:["2026-12-24","2027-01-18","2027-02-15","2027-05-31","2027-06-18","2027-07-05","2027-09-06","2027-11-25","2027-11-26"]};
const CF_NY=new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23",weekday:"short"});
// dış piyasa açık mı: Paz 18:00 – Cum 17:00 NY, her gün 17–18 ara, tatiller; açılıştan sonraki 3 dk ölçüm yapılmaz
function cfOpen(t){
  const o={};for(const x of CF_NY.formatToParts(new Date(t)))o[x.type]=x.value;const h=+o.hour+o.minute/60,w=o.weekday,d=o.year+"-"+o.month+"-"+o.day;
  const nx=new Date(Date.UTC(+o.year,o.month-1,+o.day+1)).toISOString().slice(0,10);
  if(w==="Sat"||w==="Sun"&&h<18.05||w==="Fri"&&h>=17||h>=17&&h<18.05)return false;
  if(CF.SHUT.includes(d)&&h<18||CF.SHUT.includes(nx)&&h>=17)return false;
  return !(CF.HALF.includes(d)&&h>=13&&h<18.05);
}
function cfOn(){return $("cfS").value==="cfd"}
// o an uygulanan kaydırma
function cfD(){return S.mode==="demo"||S.mode==="replay"&&CF.rep0?0:CF.D}
function cfMed(a){const b=a.slice().sort((x,y)=>x-y);return b[b.length>>1]}
function cfGet(k){try{return JSON.parse(localStorage.getItem(k)||"null")}catch(e){return null}}
function cfPut(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
// ölçülen fark (kalibrasyonsuz): canlı > kayıtlı > son açık saat; yoksa null
function cfAuto(src,raw){
  const now=Date.now(),L=CF.G[src],q=(cfGet("of_cfg_"+SYMB)||{})[src],op=cfOpen(now);
  if(L.length>=3&&now-L[L.length-1][0]<(op?600000:6*86400000))return {g:cfMed(L.map(x=>x[1])),k:"canlı ölçüm"};
  if(q&&now-q.t<(op?1200000:6*86400000))return {g:q.g,k:op?"canlı ölçüm":"son açık piyasa"};
  if(op&&CF.or&&now-CF.at<30000){const p=src==="hl"?CF.hm:raw;if(p>0)return {g:p-CF.or,k:"canlı ölçüm"}}
  if(src==="hl"&&CF.fh!=null)return {g:CF.fh,k:"son açık piyasa"};
  return null;
}
function cfEst(src,raw){
  const m=cfGet("of_cfm_"+SYMB+"_"+src),now=Date.now(),a=cfAuto(src,raw);
  if(m&&m.a!=null&&a&&now-m.t<7*86400000)return {d:a.g+(m.d-m.a),k:"senin girdiğin + ölçüm"};
  if(m&&now-m.t<86400000)return {d:m.d,k:"senin girdiğin"};
  if(a&&!(a.k==="son açık piyasa"&&now<Date.UTC(2026,11,27,23)))return {d:a.g+CF.CAL[SYMB],k:a.k};   // 28 Aralık açılışına kadar CFD ile ölçülen fark
  return {d:CF.DEF[SYMB][src],k:"24 Aralık ölçümü"};
}
/* ---- referans fiyat: küçük ayrı bağlantı ---- */
function cfWs(){
  const c=cfOn()&&S.mode==="live"&&!document.hidden?SYM[SYMB].hl:"";
  if(CF.wc===c&&(!c||CF.ws&&CF.ws.readyState<2))return;
  if(CF.wc===c&&Date.now()-CF.wt<8000)return;
  if(CF.ws){CF.ws.onmessage=null;try{CF.ws.close()}catch(e){}CF.ws=null}
  if(CF.wc!==c){CF.or=CF.hm=0}CF.wc=c;CF.wt=Date.now();if(!c)return;
  let w;try{w=CF.ws=new WebSocket(WS_URL)}catch(e){return}
  w.onopen=()=>w.send(JSON.stringify({method:"subscribe",subscription:{type:"activeAssetCtx",coin:c}}));
  w.onmessage=ev=>{let m;try{m=JSON.parse(ev.data)}catch(e){return}const x=m.channel==="activeAssetCtx"&&m.data&&m.data.coin===c&&m.data.ctx;if(!x||CF.wc!==c)return;
    const o=+x.oraclePx,p=+x.midPx||+x.markPx;if(!(o>0&&p>0))return;CF.or=o;CF.hm=p;CF.at=Date.now();cfSample();if(!S.ready)tryReady()};
}
function cfSample(){
  const now=Date.now();if(!cfOpen(now)||CF.sym!==SYMB)return;
  const add=(src,g)=>{const L=CF.G[src];if(L.length&&now-L[L.length-1][0]<20000||Math.abs(g)>CF.or*.006)return;L.push([now,g]);if(L.length>30)L.shift();
    if(L.length>=3){const q=cfGet("of_cfg_"+SYMB)||{};q[src]={g:+cfMed(L.map(x=>x[1])).toFixed(3),t:now};cfPut("of_cfg_"+SYMB,q)}};
  add("hl",CF.hm-CF.or);
  if(srcFor()==="bn"&&S.ready&&S.mode==="live"&&S.bb!=null)add("bn",(S.bb+S.ba)/2+CF.D-CF.or);
}
// son 4 günün saatlik primi: piyasanın en son açık olduğu saatlerdeki fark (kapalı günlerde ilk açılış için)
function cfHist(){
  const sy=SYMB;
  fetch(INFO_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({type:"fundingHistory",coin:SYM[sy].hl,startTime:Date.now()-4*86400000})}).then(r=>r.json()).then(a=>{
    if(!Array.isArray(a)||SYMB!==sy)return;const L=a.filter(x=>cfOpen(+x.time-60000)&&isFinite(+x.premium)).slice(-3).map(x=>+x.premium);
    if(L.length)CF.fp=cfMed(L);CF.fd=true;if(!S.ready)tryReady()}).catch(()=>{CF.fd=true});
}
function cfStart(){
  if(CF.sym!==SYMB){CF.sym=SYMB;CF.G={hl:[],bn:[]};CF.fh=null;CF.fp=null}
  CF.fh=null;CF.lg=-1;CF.t0=Date.now();CF.fd=!cfOn();if(cfOn()){cfWs();cfHist()}
  setTimeout(()=>{if(!S.ready)tryReady()},3100);
}
// yükleme başlarken farkı seç (referans gelene kadar en çok 3 sn beklenir)
function cfPick(){
  if(CF.lg===LG)return true;
  const fq=liveQ.find(q=>q[0]==="fine"&&q[1].channel==="l2Book");if(!fq)return false;
  const L=fq[1].data.levels,raw=(+L[0][0].px + +L[1][0].px)/2;
  if(cfOn()&&!(Date.now()-CF.at<15000&&CF.fd)&&Date.now()-CF.t0<3000)return false;
  if(CF.fp!=null&&CF.fh==null)CF.fh=CF.fp*raw;
  let d=0;if(cfOn()){const p=cfEst(srcFor(),raw),b=L[0].map(l=>({px:+l.px})),a=L[1].map(l=>({px:+l.px})),t=Math.min(minGap(b),minGap(a));CF.k=p.k;d=isFinite(t)?Math.round(p.d/t)*t:p.d}
  CF.D=+d.toFixed(4);CF.lg=LG;CF.off=0;cfAcc();if(cfOn())cfPut("of_cfl_"+SYMB,CF.D);cfNote();return true;
}
const _tryReady49=tryReady;
tryReady=function(){if(S.ready||S.mode!=="live"||histCandles==null||restored===undefined||cloud===undefined)return _tryReady49();if(cfPick())_tryReady49()};
const _openLive49=openLive;
openLive=function(r){_openLive49(r);if(r)cfStart()};
/* ---- fiyatların girdiği yerler ---- */
const cfN=p=>+(+p-cfD()).toFixed(4),cfFl=(a,d)=>a.map((v,i)=>i%2?v:+(v-d).toFixed(4));
const _handleMsg49=handleMsg;
handleMsg=function(kind,m,t){
  if(!CF.D||S.mode!=="live"||!m.data)return _handleMsg49(kind,m,t);
  if(m.channel==="l2Book"&&m.data.levels)m={...m,data:{...m.data,levels:m.data.levels.map(L=>L.map(l=>({...l,px:cfN(l.px)})))}};
  else if(m.channel==="bbo"&&Array.isArray(m.data.bbo))m={...m,data:{...m.data,bbo:m.data.bbo.map(q=>q&&{...q,px:cfN(q.px)})}};
  else if(m.channel==="trades"&&Array.isArray(m.data))m={...m,data:m.data.map(q=>({...q,px:cfN(q.px)}))};
  return _handleMsg49(kind,m,t);
};
const _addHist49=addHist;
addHist=function(c,p){return _addHist49(CF.D&&S.mode==="live"?{...c,o:cfN(c.o),h:cfN(c.h),l:cfN(c.l),c:cfN(c.c)}:c,p)};
const _applyEv49=applyEv;
applyEv=function(e){const d=cfD();if(!d)return _applyEv49(e);
  _applyEv49(e[0]==="T"?[e[0],e[1],+(e[2]-d).toFixed(4),e[3],e[4]]:[e[0],e[1],cfFl(e[2],d),cfFl(e[3],d)])};
const _recPush49=recPush;   // kayıt ham kalır: sonraki açılışta o günün farkıyla yüklenir
recPush=function(e){const d=cfD();if(!d||S.mode!=="live")return _recPush49(e);
  _recPush49(e[0]==="T"?[e[0],e[1],+(e[2]+d).toFixed(4),e[3],e[4]]:[e[0],e[1],cfFl(e[2],-d),cfFl(e[3],-d)])};
const _startReplay49=startReplay;
startReplay=function(r){CF.rep0=!!(r&&/^DEMO/i.test(r.coin||""));_startReplay49(r)};
const _kl49=kl;
kl=function(a,b,c){const d=CF.D;return _kl49(a,b,c).then(L=>d?L.map(k=>({...k,h:+(k.h-d).toFixed(4),l:+(k.l-d).toFixed(4)})):L)};
const _pdKey49=pdKey;
pdKey=function(){return _pdKey49()+"|"+CF.D};
{let v=null;Object.defineProperty(IV,"o",{get:()=>v==null?null:v-CF.D,set:x=>{v=x}})}
{let v=0;Object.defineProperty(L4,"off",{get:()=>srcFor()==="hl"?-CF.D:v,set:x=>{v=x}})}
const _lqLayers49=lqLayers;
lqLayers=function(t){
  if(!CF.D)return _lqLayers49(t);const f=a=>a.map(q=>({px:cfN(q.px),sz:q.sz})),L=_lqLayers49(t);
  return L.map(o=>o.b===(S.fine||{}).b||o.b===(S.coarse||{}).b?o:{st:o.st,b:f(o.b),a:f(o.a)});
};
const _loadCh49=loadChartDrawings;   // grafik sayfasındaki çizimler Hyperliquid fiyatıyladır
loadChartDrawings=function(){_loadCh49();if(cfOn()&&S.mode==="live")CH.off+=srcFor()==="hl"?CF.D:cfEst("hl",CF.hm).d};
setInterval(()=>{try{loadChartDrawings()}catch(e){}},3000);
/* ---- zaten CFD ya da eski farkla çevrilen seviyeler ---- */
const _g39Off49=g39Off,_g39Zones49=g39Zones,_gmLv49=gmLv;
g39Off=function(){return cfOn()?null:_g39Off49()};
g39Zones=function(){
  if(!cfOn())return _g39Zones49();const j=G39.j;if(!g39Gold()||!j||RP.on||j.gun!==g39Day())return [];
  return j.b.map(([lo,hi,n,c])=>({lo,hi,c:G39.c[c]||G39.c.k,lab:n+" · "+lo+"–"+hi}))};
gmLv=function(){const L=_gmLv49();if(!cfOn())return L;
  const f=SYMB==="XAUUSD"?((G39.j&&G39.j.fark&&G39.j.fark[srcFor()==="bn"?"bn":"hl"])||0):10;return L.map(o=>({...o,p:o.p-f}))};
const _n45Get49=n45Get,_n45Put49=n45Put;   // saklanan HVN/LVN: kaydedildiği farktan bugünküne
n45Put=function(t){const a=N45.pt;_n45Put49(t);if(N45.pt!==a)cfPut("of_n45d_"+SYMB,CF.D)};
n45Get=function(){const q=_n45Get49(),d=(+cfGet("of_n45d_"+SYMB)||0)-CF.D;if(q&&d)for(const L of [q.h,q.l])for(const o of L)for(const k of ["p","lo","hi"])if(o[k]!=null)o[k]=+(o[k]+d).toFixed(3);return q};
/* ---- demo hesap: açık pozisyonlar bir kez CFD fiyatına çevrilir ---- */
function cfAcc(){
  const k="of_cfa_"+SYMB,was=+cfGet(k)||0,w=cfOn()?1:0;if(was===w||!ACC.st)return;const d=w?-CF.D:(+cfGet("of_cfl_"+SYMB)||0);
  const mv=o=>{for(const n of ["e","sl","tp","lp","sl0","tp0"])if(typeof o[n]==="number")o[n]=+(o[n]+d).toFixed(4)};
  const P=ACC.st.pos.filter(p=>p.sym===SYMB);
  if(P.length&&d){try{const J=jrLoad();for(const p of P){mv(p);if(J.tk[p.id])mv(J.tk[p.id])}cfPut("of_acct",ACC.st);jrSave();ACC.sig=""}catch(e){console.error(e)}}
  cfPut(k,w);
}
/* ---- ayar ---- */
(function(){
  const o=$("cfdNow");if(o)o.closest("label").remove();
  const d=document.createElement("div");d.style.cssText="display:contents";
  d.innerHTML='<label>Fiyatlar <select id="cfS"><option value="cfd" selected>CFD</option><option value="ham">Ham (Hyperliquid / Binance)</option></select></label><label>CFD şu an <input id="cfdNow" type="number" step="0.1" min="0" inputmode="decimal" style="width:96px"></label><small id="cfdN" style="color:var(--mut)"></small>';
  $("l4F").parentElement.before(d);
  try{if(localStorage.getItem("of_cfs")==="ham")$("cfS").value="ham"}catch(e){}
  const re=()=>{if(S.mode==="live")openLive(true);cfNote()};
  $("cfS").addEventListener("change",()=>{try{localStorage.setItem("of_cfs",$("cfS").value)}catch(e){}re();cfLab()});
  $("cfdNow").addEventListener("change",()=>{
    const s=$("cfdNow").value,v=+s,k="of_cfm_"+SYMB+"_"+srcFor();$("cfdNow").value="";
    if(!s){try{localStorage.removeItem(k)}catch(e){}return re()}
    if(!S.ready||S.bb==null||S.mode!=="live"){$("cfdN").textContent="Önce canlı fiyat gelsin";return}
    const raw=(S.bb+S.ba)/2+CF.D;if(Math.abs(raw-v)>raw*.006){$("cfdN").textContent="Fiyat uygulamadakinden çok uzak, kaydedilmedi";return}
    const a=cfAuto(srcFor(),raw);cfPut(k,{d:+(raw-v).toFixed(2),t:Date.now(),a:a?a.g:null});re()});
})();
function cfNote(){
  const e=$("cfdN");if(!e)return;if(!cfOn()){e.textContent="Ham fiyat gösteriliyor";return}
  const f=v=>(v>0?"+":v<0?"−":"")+Math.abs(v).toFixed(1),src=srcFor()==="bn"?"Binance":"Hyperliquid",a=cfAuto(srcFor(),0);
  e.textContent=src+" − CFD: "+f(CF.D)+" · "+(CF.k||"bekleniyor")+(a?" ("+f(a.g)+")":"")+". Uymuyorsa CFD fiyatını yaz.";
}
g39Note=cfNote;
function cfLab(){const b=$("uSy");if(b)b.textContent=(SYMB==="XAUUSD"?"ALTIN":"US100")+(cfOn()?" CFD":"")+" ⇄"}
const _setSym49=setSym;setSym=function(s,i){_setSym49(s,i);cfLab()};cfLab();
// fark belirgin değiştiyse (US100 5 puan, altın 1 $) ve 5 ölçüm boyunca sürdüyse veri yeni farkla yeniden kurulur; en çok 15 dk'da bir
setInterval(()=>{try{
  cfWs();if($("set").classList.contains("open"))cfNote();
  if(!cfOn()||S.mode!=="live"||!S.ready||CF.lg!==LG||S.viewT!=null||!cfOpen(Date.now()))return;
  if(Date.now()-CF.offAt<30000)return;CF.offAt=Date.now();
  const e=cfEst(srcFor(),(S.bb+S.ba)/2+CF.D);CF.off=/ölçüm$/.test(e.k)&&Math.abs(e.d-CF.D)>=(SYMB==="XAUUSD"?1:5)?CF.off+1:0;
  if(CF.off>=5&&Date.now()-CF.t0>15*60000)openLive(true);
}catch(e){console.error("CF",e)}},2000);
setInterval(()=>{const w=CF.ws;if(w&&w.readyState===1)try{w.send('{"method":"ping"}')}catch(e){}},30000);
if(S.mode==="live"){if(S.ready)openLive(true);else cfStart()}
