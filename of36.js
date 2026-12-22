"use strict";
/* ===== g37: altında tam seans delta ve CVD =====
   Altın kaydediciye yazılmıyor; bu yüzden CVD yalnızca sayfa açıkken sayılıyordu. Binance 1 dk mumlarında alıcı hacmi de var:
   delta = 2 × alıcı hacmi − toplam hacim. CVD, delta şeridi ve hacim çubukları oturum başından bu mumlarla dolar, sonra canlı işlemlerle sürer.
   Hyperliquid mumlarında bu ayrım yok: sayfa kapalıyken geçen süre bilinemez. O durumda CVD boşluktan sonra 0'dan başlar
   ve "⚠ saat'den" yazısı gerçekten sayılan ilk anı gösterir (önceden boşluktan önceki saati yazıyordu). */
const AU={tb:new Map(),B:0,hs:0,he:0,S:null},AU_HOLE=15*60000;
bnHist=function(g){
  const now=Date.now(),from=histFrom(now),reqs=[],tb=new Map(),B=AU.B=Math.floor(now/60000)*60000;AU.tb=tb;
  for(let s=Math.floor(from/60000)*60000;s<now;s+=1500*60000)
    reqs.push(fetch(BN_REST+"klines?symbol=XAUUSDT&interval=1m&startTime="+s+"&limit=1500").then(r=>r.json()).then(a=>Array.isArray(a)?a:[]).catch(()=>[]));
  Promise.all(reqs).then(L=>{if(g!==LG||histCandles!=null)return;const a=[];for(const p of L)for(const k of p)if(+k[0]<B)a.push(k);if(!a.length)return;
    for(const k of a)if(k[9]!=null&&isFinite(+k[9]))tb.set(+k[0],+k[9]);
    histCandles=a.map(k=>({t:k[0],T:k[6],o:k[1],h:k[2],l:k[3],c:k[4],v:k[5]}));tryReady()});
};
// içinde bulunulan dakikanın başından itibaren kaçan işlemler: önce REST'ten, sonra bekletilen canlılar
const _bnOpen37=bnOpen;
bnOpen=function(){
  _bnOpen37();if(S.ready||S.mode!=="live")return;
  const gen=BN.gen,B=AU.B||Math.floor(Date.now()/60000)*60000,buf=BN.fill=[];
  const got=new Map();   // numaraya göre: REST ve canlı akış çakışsa da her işlem bir kez
  (async()=>{
    try{let q="startTime="+B;
      for(let i=0;i<5;i++){
        const a=await Promise.race([fetch(BN_REST+"aggTrades?symbol=XAUUSDT&"+q+"&limit=1000").then(r=>r.json()),new Promise(r=>setTimeout(()=>r(null),6000))]);
        if(gen!==BN.gen||!Array.isArray(a)||!a.length)break;for(const x of a)if(x.T>=B)got.set(x.a,x);
        if(a.length<1000)break;q="fromId="+(a[a.length-1].a+1)}
    }catch(e){}
    if(gen!==BN.gen||BN.fill!==buf)return;BN.fill=null;
    for(const x of buf)if(x.T>=B)got.set(x.a,x);
    for(const x of [...got.values()].sort((p,q)=>p.a-q.a)){BN.aid=x.a;BN.nTr=(BN.nTr||0)+1;bnTrade(x)}
  })();
};
// mumun alış/satış hacmi CVD'ye ve 5 sn'lik delta kutularına (dakikaya eşit yayılır) eklenir
function auSplit(c,b){
  const s=Math.max(0,c.v-b),M=S.d5||(S.d5=new Map()),k0=Math.floor(c.t/DS_B),n=Math.max(1,Math.round(60000/DS_B));
  cvSess(c.t);S.cvd+=b-s;S.cvB+=b;S.cvS+=s;S.trVer++;
  if(b||s)for(let i=0;i<n;i++){const e=M.get(k0+i);if(e){e[0]+=b/n;e[1]+=s/n}else M.set(k0+i,[b/n,s/n])}
  while(M.size>25000)M.delete(M.keys().next().value);
}
// alış/satışı bilinmeyen uzun boşluk: CVD boşluğun sonundan yeniden başlar
function auHole(c){
  if(AU.S!==S||c.t-AU.he>4*60000){AU.S=S;AU.hs=c.t}
  AU.he=c.T;
  if(S.cvC==null||cloud&&cloud.length||c.t<S.cvC||c.T-AU.hs<AU_HOLE)return;
  if(S.cvB||S.cvS){for(const q of S.trades)if(q.ss===S.cvC)q.sc=null;for(const k of S.cols)if(k.cs===S.cvC)k.cv=null}
  S.cvBase=S.cvd;S.cvB=S.cvS=0;S.cvF=c.T+1;
}
const _addHist37=addHist;
addHist=function(c,profOnly){
  if(SYMB!=="XAUUSD"||!S.tick||!(c.v>=0))return _addHist37(c,profOnly);
  const b=srcFor()==="bn"?AU.tb.get(c.t):undefined,has=b!=null&&b<=c.v*1.0001,use=!profOnly||c.t>=sessStart(NOW()),n=S.cols.length;
  if(has){if(use)auSplit(c,Math.min(b,c.v));S.skipT=Math.max(S.skipT||0,c.T)}else auHole(c);
  _addHist37(c,profOnly);
  const k=S.cols[S.cols.length-1];
  if(has&&S.cols.length>n&&k.hist){k.bf=c.v>0?Math.min(b,c.v)/c.v:.5;k.cv=S.cvd-S.cvBase;k.cs=S.cvC}
};
// boşluğu dolduran mumların CVD noktaları da çizgide
const _vcPts37=vcPts;
vcPts=function(R){
  const P=_vcPts37(R),T=S.trades,tS=T.length?T[0].t:Infinity;if(SYMB!=="XAUUSD")return P;let add=0;
  for(let i=lowerBound(S.cols,Math.max(R.t0,tS));i<S.cols.length;i++){const k=S.cols[i];if(k.t>R.now)break;if(k.hist&&k.cv!=null){P.push([k.t,k.cv,k.cs]);add++}}
  if(add)P.sort((a,b)=>a[0]-b[0]);return P;
};
// telefonda saklanan oturum tam dakikalara kırpılır: uçlardaki yarım dakikalar mumdan gelir, eksik ya da çift sayılmaz
const _loadSaved37=loadSaved;
loadSaved=function(coin){
  return _loadSaved37(coin).then(r=>{
    if(!r||!/^BINANCE/.test(coin))return r;
    const a=Math.ceil(r.ev[0][1]/60000)*60000,b=Math.floor(r.ev[r.ev.length-1][1]/60000)*60000,ev=r.ev.filter(e=>e[1]>=a&&e[1]<b);
    return ev.length?{...r,ev}:null});
};
/* ---- üst şeritte tek dokunuşla sembol: fiyatın üstünde US100 / ALTIN yazar, fiyata dokununca diğerine geçer ---- */
(function(){
  const P=$("uP"),px=$("uPx"),b=document.createElement("small");b.id="uSy";P.insertBefore(b,P.firstChild);
  P.setAttribute("role","button");P.tabIndex=0;
  const lab=()=>{const g=SYMB==="XAUUSD";b.textContent=(g?"ALTIN":"US100")+" ⇄";P.setAttribute("aria-label",(g?"Altın":"US100")+" açık. "+(g?"US100":"Altın")+" için dokun");P.title=P.getAttribute("aria-label")};
  const _setSym37=setSym;
  setSym=function(s,init){_setSym37(s,init);lab()};
  let at=0;
  const go=()=>{if(performance.now()-at<700)return;at=performance.now();px.textContent="—";setSym(SYMB==="XAUUSD"?"US100":"XAUUSD",false)};
  P.addEventListener("click",go);P.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();go()}});
  lab();
})();
