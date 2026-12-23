"use strict";
/* ===== g38: yatan büyük emirler (geniş defter) =====
   Borsa her istekte yön başına 20 kademe verir: 1 puanlık defter yalnızca ±20 puanı gösterir. Aynı defter 2, 5 ve 10 puanlık
   kademelerle de alınır ve iç içe birleştirilir: US100'de yaklaşık ±200 puan, altında ±20 $ (Binance'te gelen defterin tamamı).
   Bir kademe, çevresindeki kademelerin ortancasını eşik kadar aşıyorsa "büyük emir"dir. Uzaktaki 2/5/10 puanlık kademede tek tek
   emirler ayrılamaz: orada çevresinden fazlası yazılır, başına ≈ konur. Fiyat yaklaşınca kesin fiyatı ve boyu görünür.
   Çizgi emrin ilk görüldüğü andan başlar (yeni emirde ekranın en az yarısı kadar); emir kalkınca silinir. Ekran dışındakiler üst/alt kenarda ▲▼ ile yazılır.
   Eşik: Ayarlar > Alarmlar > "Duvar ≥" doluysa o, boşsa yakın kademelerin tipik boyunun 5 katı. */
const LQ={L:{},S:null,W:[],at:0,mf:0,ws:[],gen:0,thr:0},LQ_C={b:"38,214,106",a:"255,82,104"};
(function(){
  const at=$("nodes").closest("label"),l=document.createElement("label");
  l.innerHTML='Yatan büyük emirler <select id="lqN"><option value="0">Kapalı</option><option value="2">Her yönde 2</option><option value="3" selected>Her yönde 3</option><option value="5">Her yönde 5</option></select>';
  at.after(l);const el=$("lqN");
  try{const v=localStorage.getItem("of_lqN");if(v!=null&&el.querySelector('option[value="'+v+'"]'))el.value=v}catch(e){}
  el.addEventListener("change",()=>{try{localStorage.setItem("of_lqN",el.value)}catch(e){}drawSig=""});
})();
/* ---- 2 ve 5 kademelik defterler (Hyperliquid): fiyat akışından ayrı bağlantı, koparsa yalnızca bu yenilenir ---- */
function lqClose(){LQ.gen++;for(const w of LQ.ws){w.onclose=w.onmessage=w.onopen=null;try{w.close()}catch(e){}}LQ.ws=[];LQ.L={}}
function lqOpen(){
  lqClose();if(S.mode!=="live"||srcFor()==="bn")return;
  const gen=LQ.gen,coin=$("coin").value.trim();
  const mk=(m,n)=>{let w;try{w=new WebSocket(WS_URL)}catch(e){return}LQ.ws.push(w);
    w.onopen=()=>w.send(JSON.stringify({method:"subscribe",subscription:{type:"l2Book",coin,nSigFigs:5,mantissa:m}}));
    w.onmessage=ev=>{if(gen!==LQ.gen)return;let d;try{d=JSON.parse(ev.data)}catch(e){return}
      if(d.channel!=="l2Book"||!d.data||!d.data.levels)return;const f=a=>a.map(q=>({px:+q.px,sz:+q.sz})),L=d.data.levels;
      if(L[0].length&&L[1].length)LQ.L[m]={b:f(L[0]),a:f(L[1]),t:Date.now()}};
    w.onclose=()=>{if(gen!==LQ.gen)return;LQ.ws=LQ.ws.filter(q=>q!==w);setTimeout(()=>{if(gen===LQ.gen&&!userStop)mk(m,n+1)},Math.min(30000,2500*(n+1)))}};
  mk(2,0);mk(5,0);
}
setInterval(()=>{for(const w of LQ.ws)if(w.readyState===1)try{w.send('{"method":"ping"}')}catch(e){}},30000);
const _openLive38=openLive,_closeAll38=closeAll;
closeAll=function(){lqClose();_closeAll38()};
openLive=function(r){_openLive38(r);try{lqOpen()}catch(e){console.error(e)}};
/* ---- defteri birleştir: yakından uzağa, her fiyat aralığı onu gören en ince kademeden ---- */
function lqMed(a){if(!a.length)return 0;const b=a.slice().sort((p,q)=>p-q);return b[b.length>>1]}
function lqLayers(t){
  const tk=S.tick,o=[];
  if(S.mode==="live"&&!RP.on&&SYMB==="XAUUSD"&&srcFor()==="bn"&&BN.ok&&BN.book&&S.ready){
    const G=BN.G,inv=1/G,mk=(M,f)=>{const m=new Map();for(const [p,q] of M){const k=f(p*inv);m.set(k,(m.get(k)||0)+q)}return [...m].map(([k,s])=>({px:+(k*G).toFixed(4),sz:s}))};
    return [{st:G,b:mk(BN.book.b,v=>Math.floor(v+1e-6)).sort((x,y)=>y.px-x.px),a:mk(BN.book.a,v=>Math.ceil(v-1e-6)).sort((x,y)=>x.px-y.px)}];
  }
  if(S.fine)o.push({st:tk,b:S.fine.b,a:S.fine.a});
  for(const m of [2,5]){const L=LQ.L[m];if(L&&Math.abs(t-L.t)<15000)o.push({st:m*tk,b:L.b,a:L.a})}
  if(S.coarse&&S.cstep>tk*1.5)o.push({st:S.cstep,b:S.coarse.b,a:S.coarse.a});
  return o;
}
function lqSide(Ls,side){
  const tk=S.tick,d=side==="b"?1:-1,out=[];let E=null;            // E: şimdiye kadar görülen en uzak fiyat
  for(const {st,b,a} of Ls){
    const L=side==="b"?b:a,fine=st<tk*1.5,add=[];
    for(let i=0;i<L.length;i++){
      const px=L[i].px,near=fine?px:px+d*(st-tk);                   // kademe px'ten fiyata doğru st kadar yer kaplar
      if(E!=null&&d*(px-E)>-tk/2)continue;                          // tamamı daha ince kademede görüldü
      let sz=L[i].sz,nr=near;
      if(E!=null&&d*(near-E)>-tk/2){for(const q of out)if(q.st<st&&d*(q.far-px)>=-tk/2&&d*(near-q.far)>=-tk/2)sz-=q.sz;nr=E-d*tk;if(!(sz>0))continue}
      const nb=[];for(let j=Math.max(0,i-(fine?5:3));j<=Math.min(L.length-1,i+(fine?5:3));j++)if(j!==i)nb.push(L[j].sz);
      add.push({side,far:px,near:nr,st,sz,ex:sz-lqMed(nb)});
    }
    for(const q of add)out.push(q);
    if(L.length){const f=L[L.length-1].px;if(E==null||d*(f-E)<0)E=f}
  }
  return out;
}
function lqTrack(t){
  if(LQ.S!==S){LQ.S=S;LQ.W=[];LQ.at=0;LQ.mf=0}
  const gap=t-LQ.at;if(!S.tick||!S.fine||gap>=0&&gap<900)return;LQ.at=t;
  const Ls=lqLayers(t);if(!Ls.length)return;
  const m=lqMed([...Ls[0].b.slice(0,20),...Ls[0].a.slice(0,20)].map(q=>q.sz));LQ.mf=LQ.mf?LQ.mf+(m-LQ.mf)*.05:m;
  const u=+$("wallThr").value||0,thr=LQ.thr=u>0?u:LQ.mf*5;if(!(thr>0))return;
  const tk=S.tick,hold=Math.max(4000,Math.min(200000,gap*2.2));
  for(const side of ["b","a"]){
    const c=lqSide(Ls,side).filter(q=>(q.st<tk*1.5?q.sz:q.ex)>=thr*.5&&q.ex>=thr*.35).sort((p,q)=>q.ex-p.ex),W=LQ.W.filter(w=>w.side===side);
    for(const q of c){
      const lo=Math.min(q.far,q.near),hi=Math.max(q.far,q.near),ap=q.st>tk*1.5,sz=ap?q.ex:q.sz;
      let w=null;for(const v of W)if(v.last!==t&&v.lo<=hi+tk/2&&v.hi>=lo-tk/2&&(!w||v.sz>w.sz))w=v;
      if(!w){if((ap?q.ex:q.sz)<thr)continue;w={side,lo,hi,st:q.st,t0:t};LQ.W.push(w)}
      else if(hi-lo<w.hi-w.lo-tk/2||w.lo>hi||w.hi<lo||!ap){w.lo=lo;w.hi=hi;w.st=q.st}
      w.sz=sz;w.ap=ap;w.last=t;
    }
  }
  const bb=S.bb,ba=S.ba;
  LQ.W=LQ.W.filter(w=>t-w.last<=hold&&!(w.side==="b"?bb<w.lo-tk/2:ba>w.hi+tk/2));
}
const _onFine38=onFine;
onFine=function(b,a,t){_onFine38(b,a,t);try{lqTrack(t)}catch(e){console.error(e)}};
function lqTop(){
  const n=+$("lqN").value;if(!n||LQ.S!==S)return [];const o=[];
  for(const side of ["b","a"])o.push(...LQ.W.filter(w=>w.side===side&&(LQ.at-w.t0>=8000||w.sz>=LQ.thr*3&&LQ.at-w.t0>=2000)).sort((p,q)=>q.sz-p.sz).slice(0,n));
  return o;
}
function lqTxt(w){const v=w.sz;return (w.ap?"≈":"")+(v>=1e4?fmt(v):v>=20?Math.round(v):v>=1?v.toFixed(1):fmt(v))}
function lqPx(w,dec){return w.hi-w.lo<S.tick/2?w.lo.toFixed(dec):w.lo.toFixed(dec)+"–"+w.hi.toFixed(dec).slice(dec?-3-dec:-2)}
/* ---- çizim: çizgi/bant grafiğin altında, etiket ortak yer listesinden ---- */
const _drawLevels38=drawLevels;
drawLevels=function(R){
  _drawLevels38(R);if(R.pan||RP.on&&!S.fine)return;
  const {PW,HH,x,y,tick,dec,vTop,vBot}=R,T=lqTop();R.lq=T;if(!T.length)return;
  const mx=Math.max(...T.map(w=>w.sz));ctx.save();ctx.font="bold 10px system-ui";
  for(const w of T){
    const mid=(w.lo+w.hi)/2;if(mid>vTop||mid<vBot)continue;
    const c=LQ_C[w.side],X0=Math.max(0,Math.min(PW*.55,x(w.t0))),h=Math.max(2+3.5*Math.sqrt(w.sz/mx),w.hi>w.lo?Math.abs(y(w.lo)-y(w.hi)):0),Y=y(mid);
    const g=ctx.createLinearGradient(X0,0,PW,0);g.addColorStop(0,"rgba("+c+",.3)");g.addColorStop(1,"rgba("+c+",.85)");
    ctx.fillStyle=g;ctx.fillRect(X0,Y-h/2,PW-X0,h);
    const s=lqTxt(w)+(w.side==="b"?" alış":" satış")+" · "+lqPx(w,dec),lw=ctx.measureText(s).width+8,lx=Math.max(4,PW-lw-Math.min(66,PW*.16)),Yc=lbPut(R,lx,lw,Y+4);
    if(Yc<HH-2)lbAdd(R,s,lx,lw,Yc,"rgb("+c+")",1);
  }
  ctx.restore();
};
// ekran dışındakiler: üstte ve altta, seviye satırının yanında ikinci satır (yakından uzağa)
const _drawPart8_38=drawPart8;
drawPart8=function(R){
  _drawPart8_38(R);const T=R.lq;if(!T||!T.length)return;
  const {PW,HH,dec,vTop,vBot,fpMode}=R;ctx.save();ctx.font="bold 10px system-ui";ctx.textAlign="left";
  for(const s of [-1,1]){
    const L=T.filter(w=>{const m=(w.lo+w.hi)/2;return s<0?m>vTop:m<vBot}).sort((p,q)=>s<0?p.lo-q.lo:q.hi-p.hi);if(!L.length)continue;
    const Yb=s<0?17:HH-(fpMode?65:33),it=[];let w=18;
    for(const q of L){const v=lqTxt(q)+(q.side==="b"?" alış ":" satış ")+lqPx(q,dec),z=ctx.measureText(v).width+10;if(w+z>PW-4)break;it.push([v,z,"rgb("+LQ_C[q.side]+")"]);w+=z}
    if(!it.length)continue;
    ctx.fillStyle="rgba(4,5,8,.86)";ctx.fillRect(PW-w,Yb,w,16);let X=PW-w+5;
    ctx.fillStyle="#9aa6b5";ctx.fillText(s<0?"▲":"▼",X,Yb+12);X+=13;for(const [v,z,c] of it){ctx.fillStyle=c;ctx.fillText(v,X,Yb+12);X+=z}
  }
  ctx.restore();
};
