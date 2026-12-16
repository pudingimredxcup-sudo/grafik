"use strict";
/* ================= altın kaynağı: Binance XAUUSDT (yedek: Hyperliquid xyz:GOLD) =================
   Binance defteri 0.01 adımlıdır; harita için "satır" boyuna (vars. 0.10) toplanır.
   Yerel defter: REST anlık görüntü + 100 ms fark akışı (Binance'in önerdiği eşitleme yöntemi). */
const BN={book:null,buf:[],lastU:null,prevU:null,synced:false,ok:false,fallback:false,failT:null,emitT:null,resyncAt:0,G:0.1,dp:1,gen:0};
const BN_REST="https://fapi.binance.com/fapi/v1/",BN_WS="wss://fstream.binance.com/public/stream?streams=xauusdt@depth@100ms",BN_WS_TRADE="wss://fstream.binance.com/market/stream?streams=xauusdt@aggTrade";
function srcFor(){if(SYMB!=="XAUUSD")return "hl";const v=$("xsrc").value;return v==="hl"?"hl":v==="bn"?"bn":BN.fallback?"hl":"bn"}
function srcLabel(){return srcFor()==="bn"?"Binance XAUUSDT (satır "+bnRow()+") · işlem "+(Date.now()-(BN.wsT||0)<5000?"canlı":BN.nTr?"REST":"bekleniyor")+" "+(BN.nTr||0):$("coin").value.trim()+" (Hyperliquid)"}
function bnRow(){const g=+$("xrow").value||0.1;BN.G=g;BN.dp=decimals(g);return g}
const bnPx=k=>+(k*BN.G).toFixed(BN.dp);
// Binance tek istekte en çok 1500 mum verir: 24 sa üstü geçmiş parça parça istenir
function bnHist(g){
  const now=Date.now(),from=histFrom(now),reqs=[];
  for(let s=Math.floor(from/60000)*60000;s<now;s+=1500*60000)
    reqs.push(fetch(BN_REST+"klines?symbol=XAUUSDT&interval=1m&startTime="+s+"&limit=1500").then(r=>r.json()).then(a=>Array.isArray(a)?a:[]).catch(()=>[]));
  Promise.all(reqs).then(L=>{if(g!==LG||histCandles!=null)return;const a=[];for(const p of L)for(const k of p)a.push(k);if(!a.length)return;
    histCandles=a.map(k=>({t:k[0],T:k[6],o:k[1],h:k[2],l:k[3],c:k[4],v:k[5]}));tryReady()});
}
function bnPush(m){const t=Date.now();if(!S.ready){liveQ.push(["fine",m,t]);tryReady();return}handleMsg("fine",m,t)}
function bnOpen(){
  const gen=++BN.gen;bnRow();
  BN.book={b:new Map(),a:new Map()};BN.buf=[];BN.lastU=null;BN.synced=false;BN.ok=false;if(!S.ready)BN.aid=null;BN.fill=null;BN.nTr=0;BN.wsT=0;
  let w;try{w=new WebSocket(BN_WS)}catch(e){return bnFail()}
  wsF=w;bnTradeWs(gen);
  w.onopen=()=>bnSnap(gen);
  w.onmessage=ev=>{if(gen!==BN.gen)return;lastRx=Date.now();let m;try{m=JSON.parse(ev.data)}catch(e){return}const d=m&&m.data;if(!d)return;
    if(d.e==="aggTrade")bnTrade(d);else if(d.e==="depthUpdate")bnDiff(d,gen)};
  w.onerror=()=>{if(BN.ok)setStatus("Binance bağlantı hatası, yeniden deneniyor...","err")};
  w.onclose=()=>{if(userStop||gen!==BN.gen)return;if(!BN.ok)return bnFail();
    setStatus("Binance bağlantısı koptu, yeniden bağlanıyor...","err");clearTimeout(retryT);retryT=setTimeout(()=>openLive(false),2500)};
  clearInterval(BN.emitT);BN.emitT=setInterval(()=>{if(gen!==BN.gen||wsF!==w){clearInterval(BN.emitT);return}bnEmit()},SAMPLE);
  clearTimeout(BN.failT);BN.failT=setTimeout(()=>{if(gen===BN.gen&&wsF===w&&!BN.ok&&!userStop)bnFail()},10000);
}
function bnTradeWs(gen){let t;try{t=new WebSocket(BN_WS_TRADE)}catch(e){}if(t){wsC=t;t.onmessage=ev=>{if(gen!==BN.gen)return;let m;try{m=JSON.parse(ev.data)}catch(e){return}const d=m&&m.data;if(d&&d.e==="aggTrade"){BN.wsT=Date.now();bnTr(d)}};t.onclose=()=>{if(userStop||gen!==BN.gen||wsC!==t)return;setTimeout(()=>{if(!userStop&&gen===BN.gen)bnTradeWs(gen)},2000)}}if(BN.pollOn!==gen){BN.pollOn=gen;bnPoll(gen)}} // kopma sırasında kaçan işlemler: numara atladıysa aradakiler REST'ten alınır, bu sırada gelen canlılar bekletilir
async function bnFill(gen){
  const buf=BN.fill,add=(x,q)=>{if(x.a<=BN.aid)return;BN.aid=x.a;BN.nTr=(BN.nTr||0)+1;const s=SILENT;if(q)SILENT=true;try{bnTrade(x)}finally{SILENT=s}};
  try{for(let i=0;i<8&&gen===BN.gen&&BN.aid+1<buf[0].a;i++){
    const a=await fetch(BN_REST+"aggTrades?symbol=XAUUSDT&fromId="+(BN.aid+1)+"&limit=1000").then(r=>r.json());
    if(gen!==BN.gen||!Array.isArray(a)||!a.length)break;for(const x of a)if(x.a<buf[0].a)add(x,true)}}catch(e){}
  if(gen!==BN.gen||BN.fill!==buf)return;BN.fill=null;for(const x of buf)add(x)}
function bnTr(d){if(BN.fill){BN.fill.push(d);return}if(BN.aid!=null&&d.a<=BN.aid)return;
  if(BN.aid!=null&&d.a>BN.aid+1&&S.ready){BN.fill=[d];bnFill(BN.gen);return}BN.aid=d.a;BN.nTr=(BN.nTr||0)+1;bnTrade(d)} function bnPoll(gen){if(gen!==BN.gen||userStop)return;const go=Date.now()-(BN.wsT||0)>5000,nx=()=>setTimeout(()=>bnPoll(gen),go?1500:3000);if(!go)return nx();fetch(BN_REST+"aggTrades?symbol=XAUUSDT&"+(BN.aid==null?"limit=1":"fromId="+(BN.aid+1)+"&limit=1000")).then(r=>r.json()).then(a=>{if(gen!==BN.gen||!Array.isArray(a))return;if(BN.aid==null){if(a.length)BN.aid=a[a.length-1].a}else for(const x of a)bnTr({a:x.a,m:x.m,p:x.p,q:x.q,T:x.T})}).catch(()=>{}).finally(nx)} function bnSnap(gen){
  fetch(BN_REST+"depth?symbol=XAUUSDT&limit=1000").then(r=>r.json()).then(s=>{
    if(gen!==BN.gen||!s||!Array.isArray(s.bids))return;
    const B=BN.book;B.b.clear();B.a.clear();
    for(const [p,q] of s.bids)if(+q>0)B.b.set(+p,+q);
    for(const [p,q] of s.asks)if(+q>0)B.a.set(+p,+q);
    BN.lastU=s.lastUpdateId;BN.synced=false;
    const buf=BN.buf;BN.buf=[];for(const d of buf)bnDiff(d,gen);
    BN.ok=true;BN.fails=0;BN.everOk=true;
  }).catch(()=>{if(gen===BN.gen&&!BN.ok)bnFail()});
}
function bnDiff(d,gen){
  if(BN.lastU==null){BN.buf.push(d);if(BN.buf.length>3000)BN.buf.shift();return}
  if(d.u<BN.lastU)return;
  if(!BN.synced){if(d.U>BN.lastU+1&&d.pu>BN.lastU)return bnResync(d,gen);BN.synced=true}
  else if(d.pu!==BN.prevU)return bnResync(d,gen);
  BN.prevU=d.u;
  const B=BN.book;
  for(const [p,q] of d.b){const v=+q;if(v>0)B.b.set(+p,v);else B.b.delete(+p)}
  for(const [p,q] of d.a){const v=+q;if(v>0)B.a.set(+p,v);else B.a.delete(+p)}
}
function bnResync(d,gen){
  BN.lastU=null;BN.synced=false;BN.buf=[d];
  const now=Date.now();if(now-BN.resyncAt<3000)return setTimeout(()=>{if(gen===BN.gen&&BN.lastU==null)bnSnap(gen)},3000);
  BN.resyncAt=now;bnSnap(gen);
}
// defteri satır boyuna topla: alışlar aşağı, satışlar yukarı yuvarlanır (en iyi alış/satış hiç aynı satıra düşmez)
function bnEmit(){
  if(!BN.ok||BN.lastU==null)return;
  const B=BN.book;if(!B.b.size||!B.a.size)return;
  let bb=-Infinity,ba=Infinity;for(const p of B.b.keys())if(p>bb)bb=p;for(const p of B.a.keys())if(p<ba)ba=p;
  if(!(bb<ba))return;
  const inv=1/BN.G,N=60,kb0=Math.floor(bb*inv+1e-6),ka0=Math.ceil(ba*inv-1e-6),bs=new Map(),as=new Map();
  for(const [p,q] of B.b){const k=Math.floor(p*inv+1e-6);if(kb0-k<N)bs.set(k,(bs.get(k)||0)+q);else if(kb0-k>N*20)B.b.delete(p)}
  for(const [p,q] of B.a){const k=Math.ceil(p*inv-1e-6);if(k-ka0<N)as.set(k,(as.get(k)||0)+q);else if(k-ka0>N*20)B.a.delete(p)}
  const b=[...bs].sort((x,y)=>y[0]-x[0]).map(([k,s])=>({px:String(bnPx(k)),sz:s.toFixed(3)}));
  const a=[...as].sort((x,y)=>x[0]-y[0]).map(([k,s])=>({px:String(bnPx(k)),sz:s.toFixed(3)}));
  bnPush({channel:"l2Book",data:{levels:[b,a]}});
}
function bnTrade(d){
  const buy=!d.m,p=+d.p,inv=1/BN.G,k=buy?Math.ceil(p*inv-1e-6):Math.floor(p*inv+1e-6);
  bnPush({channel:"trades",data:[{time:d.T,px:String(bnPx(k)),sz:d.q,side:buy?"B":"A"}]});
}
function bnFail(){
  BN.gen++;
  if(userStop||S.mode!=="live")return;if(document.hidden){BN.retryVis=true;return}BN.fails=(BN.fails||0)+1;if($("xsrc").value==="bn"||BN.everOk||BN.fails<3){setStatus("Binance'e bağlanılamadı, yeniden deneniyor ("+BN.fails+")...","err");clearTimeout(retryT);retryT=setTimeout(()=>{if(!userStop&&S.mode==="live")openLive(false)},Math.min(15000,1500*BN.fails));return}BN.fails=0;
  BN.fallback=true;
  setStatus("Binance verisi gelmedi, Hyperliquid xyz:GOLD'a geçiliyor...","err");
  setTimeout(()=>{if(!userStop)openLive(true)},800);
}
