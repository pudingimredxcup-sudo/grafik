"use strict";
/* ===== g55: altında geçmiş baloncuklar, kesintisiz mumlar, yedek kaynaktan dönüş =====
   1) Baloncuk: altın kaydediciye yazılmıyor; baloncuklar yalnızca uygulama açıkken gelen işlemlerden çıkıyordu. Artık geçmişin en yoğun
      dakikalarındaki gerçek işlemler Binance'ten arka planda alınır (önce son 1 saat, sonra 4, sonra 24). CVD ve profil bunları ikinci kez saymaz.
      Hyperliquid yedeğinde geçmiş işlem yoktur: orada baloncuk yine sayfa açıldıktan sonra başlar.
   2) Mum: dakikada tek işlem bile olsa mum yalnızca o işlemden kuruluyor, önceki mumdan kopuyordu. Şimdi 1 dk mumu / defter ortası ile birleşir.
   3) Binance'e ulaşılamayıp yedeğe geçildiyse başlıkta "yedek" yazar; bağlantı arka planda denenir, gelince kendiliğinden dönülür.
   4) HVN: günün ilk seviyeleri 30 işlemli dakika yerine açılıştan 30 dk sonra (en az 10 işlemli dakika) çıkar; ince piyasada gecikmez. */
const PB={S:null,G:0,M:new Map(),ver:0,busy:false,wait:0,done:0};
function pbOn(){return SYMB==="XAUUSD"&&srcFor()==="bn"&&S.mode==="live"&&S.ready&&!RP.on}
function pbHasTr(m){const T=S.trades,i=lowerBound(T,m);return i<T.length&&T[i].t<m+60000}
// sıradaki dakika: yakın geçmişten uzağa, yalnızca ekranda baloncuk olabilecek kadar yoğun olanlar
function pbNext(){
  const now=Date.now(),L=[];
  for(const k of S.cols){if(!k.hist||k.bf==null||!(k.v>0)||(k.st||60000)!==60000)continue;const m=Math.floor((k.t-1)/60000)*60000;if(m<now-86400000)continue;L.push([m,Math.max(k.bf,1-k.bf)*k.v])}
  L.sort((a,b)=>b[1]-a[1]);
  for(const [h,c,n] of [[1,.3,60],[4,.3,150],[24,.3,60]]){
    const Q=L.filter(e=>e[0]>=now-h*3600000);if(!Q.length)continue;const min=Q[Math.min(6,Q.length-1)][1]*c;
    for(let i=0;i<Q.length&&i<n&&Q[i][1]>=min;i++)if(!PB.M.has(Q[i][0])&&!pbHasTr(Q[i][0]))return Q[i][0]}
  return null;
}
async function pbGet(m){
  const G=BN.G,inv=1/G,R=new Map();let q="startTime="+m+"&endTime="+(m+59999);
  for(let i=0;i<8;i++){
    const r=await fetch(BN_REST+"aggTrades?symbol=XAUUSDT&"+q+"&limit=1000");
    if(r.status===429||r.status===418||r.status===403){PB.wait=Date.now()+300000;return null}
    const a=await r.json();if(!Array.isArray(a))return null;
    for(const x of a){if(x.T>=m+60000)break;const b=!x.m,p=+x.p,k=b?Math.ceil(p*inv-1e-6):Math.floor(p*inv+1e-6),t=Math.floor(x.T/10000),id=t+"_"+k+(b?"b":"s");
      const e=R.get(id);if(e)e[2]+=+x.q;else R.set(id,[t*10000+5000,bnPx(k),+x.q,b])}
    if(a.length<1000||a[a.length-1].T>=m+60000)break;
    q="fromId="+(a[a.length-1].a+1);await new Promise(r=>setTimeout(r,700))}
  return [...R.values()];
}
async function pbTick(){
  if(PB.busy||document.hidden||!pbOn()||Date.now()<PB.wait)return;
  if(PB.S!==S||PB.G!==BN.G){if(PB.G!==BN.G)PB.M.clear();PB.S=S;PB.G=BN.G;PB.ver++}
  const m=pbNext();if(m==null){PB.wait=Date.now()+5000;return}
  PB.busy=true;const g=BN.G;
  try{const r=await pbGet(m);if(r&&g===BN.G){PB.M.set(m,r);PB.ver++;PB.done++;if(PB.M.size>400)PB.M.delete(Math.min(...PB.M.keys()))}else if(!r)PB.wait=Math.max(PB.wait,Date.now()+15000)}
  catch(e){PB.wait=Date.now()+15000}finally{PB.busy=false}
}
setInterval(pbTick,800);
// geçmiş işlemler yalnızca baloncuk adaylarına eklenir
const _tzAgg55=tzAgg;
tzAgg=function(R,TF){
  const v=_tzAgg55(R,TF);if(!pbOn()||!PB.M.size||v.pb===PB.ver)return v;
  const bb=new Map(),from=Math.floor(R.t0/TF)*TF,q=v.q;
  for(const [m,L] of PB.M){if(m+60000<=from||pbHasTr(m))continue;
    for(const [t,p0,z,buy] of L){if(t<from)continue;const p=cfN(p0),k=Math.floor(t/TF)+"_"+Math.floor(Math.round(p/S.tick)/q)+(buy?"b":"s");
      let e=bb.get(k);if(!e)bb.set(k,e={v:0,pv:0,tv:0,buy});e.v+=z;e.pv+=p*z;e.tv+=t*z}}
  v.L0=v.L0||v.L;const X=[...bb.values()];for(const e of X){e.p=e.pv/e.v;e.t=e.tv/e.v}
  v.L=v.L0.concat(X).sort((a,b)=>b.v-a.v).slice(0,400);v.pb=PB.ver;return v;
};
/* ---- mumlar: 1 dk geçmişi / defter ortası ile işlemler birleşir, ardışık mumlar birbirine bağlanır ---- */
ocBuild=function(TF,tFrom){
  const M=new Map(),T=S.trades||[];let pc=null;
  for(const k of S.cols){
    let o,h,l,c;
    if(k.hist){c=k.px;if(c==null)continue;o=pc!=null?pc:c;h=k.hi!=null?Math.max(k.hi,o,c):Math.max(o,c);l=k.lo!=null?Math.min(k.lo,o,c):Math.min(o,c)}
    else{if(k.bb==null||k.ba==null)continue;c=(k.bb+k.ba)/2;o=pc!=null?pc:c;h=Math.max(o,c);l=Math.min(o,c)}
    pc=c;const t=k.hist?k.t-1:k.t;if(t<tFrom)continue;
    const b=Math.floor(t/TF),e=M.get(b);
    if(!e)M.set(b,{b,o,h,l,c,t});else{if(h>e.h)e.h=h;if(l<e.l)e.l=l;e.c=c;e.t=t}
  }
  for(let i=lowerBound(T,tFrom);i<T.length;i++){const q=T[i],p=q.px,b=Math.floor(q.t/TF),e=M.get(b);
    if(!e){M.set(b,{b,o:p,h:p,l:p,c:p,t:q.t,f:1});continue}
    if(p>e.h)e.h=p;if(p<e.l)e.l=p;if(q.t>=e.t-3000){e.c=p;if(q.t>e.t)e.t=q.t}}
  const L=[...M.values()].sort((p,q)=>p.b-q.b);
  for(let i=1;i<L.length;i++){const a=L[i-1],e=L[i];if(e.b-a.b!==1)continue;e.o=a.c;if(e.o>e.h)e.h=e.o;if(e.o<e.l)e.l=e.o}
  return L;
};
/* ---- yedek kaynak: başlıkta yazar, Binance geri gelince dönülür ---- */
const FB={next:0,gap:60000,on:false};
function fbOn(){return SYMB==="XAUUSD"&&$("xsrc").value==="auto"&&BN.fallback}
const _cfLab55=cfLab;
cfLab=function(){_cfLab55();const b=$("uSy");if(b&&fbOn())b.textContent="ALTIN yedek ⇄"};
function fbTry(){
  let w,ok=false,rest=false;const end=()=>{try{w.onmessage=w.onerror=null;w.close()}catch(e){}};
  try{w=new WebSocket(BN_WS)}catch(e){return}
  const go=()=>{if(!ok||!rest)return;end();if(!fbOn()||document.hidden||S.viewT!=null||RP.on||S.mode!=="live")return;
    BN.fallback=false;BN.fails=0;openLive(true);cfLab()};
  w.onmessage=()=>{if(!ok){ok=true;go()}};w.onerror=end;setTimeout(end,9000);
  fetch(BN_REST+"depth?symbol=XAUUSDT&limit=5").then(r=>r.ok?r.json():null).then(j=>{if(j&&Array.isArray(j.bids)){rest=true;go()}}).catch(()=>{});
}
setInterval(()=>{
  const f=fbOn();if(f!==FB.on){FB.on=f;cfLab();if(f){FB.next=Date.now()+FB.gap;FB.gap=Math.min(900000,FB.gap*2)}}
  if(f&&S.mode==="live"&&!document.hidden&&Date.now()>=FB.next){FB.next=Date.now()+Math.min(300000,FB.gap);fbTry()}
},2000);
/* ---- HVN/LVN açılış kuralı ---- */
n45Replay=function(from,B,since){
  if(!isFinite(from))return;
  const T=S.trades,t=S.tick,first=T.length?T[0].t:Infinity,ev=[],M=new Map(),add=(k,v)=>{const q=Math.floor(k/B);M.set(q,(M.get(q)||0)+v)};
  for(const c of S.cols){if(c.t<from)continue;
    if(c.hist){if(c.v>0&&c.t<=first)ev.push([c.t,c])}else if(c.t<first&&c.vb+c.vs>0&&c.bb!=null)ev.push([c.t,c])}
  ev.sort((a,b)=>a[0]-b[0]);
  const end=NOW();let e=0,i=lowerBound(T,from),n=0;
  for(let m=from+60000;m<end;m+=60000){let ch=false;
    for(;e<ev.length&&ev[e][0]<=m;e++){const c=ev[e][1];ch=true;
      if(c.hist){const k0=Math.round(c.lo/t),k1=Math.round(c.hi/t),per=c.v/Math.max(1,k1-k0+1);for(let k=k0;k<=k1;k++)add(k,per)}else add(Math.round((c.bb+c.ba)/2/t),c.vb+c.vs)}
    for(;i<T.length&&T[i].t<=m;i++){add(Math.round(T[i].px/t),T[i].sz);ch=true}
    if(ch)n++;if(n>=10&&m-from>=1800000&&m>since)n45Step(M,B,m,true)}
};
/* ---- emir yazısı HVN / LVN / POC adının üstüne binmez ---- */
let TX55=null;
const _tzText55=tzText;
tzText=function(s,X,Y,c,a){_tzText55(s,X,Y,c,a);if(TX55&&ctx.textAlign==="left"){const w=ctx.measureText(s).width;for(let d=5;d<w+5;d+=10)TX55.push({X:X+Math.min(d,w-4),Y:Y-4,r:5})}};
const _tzDraw55=tzDraw;
tzDraw=function(R){
  let D=null;TX55=[];const B=TX55;
  Object.defineProperty(R,"tzB",{configurable:true,enumerable:true,get(){TX55=null;return D&&D.concat(B)},set(v){D=v}});
  try{_tzDraw55(R)}finally{TX55=null}
};
