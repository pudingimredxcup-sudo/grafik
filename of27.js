"use strict";
/* ===== g22: Gamma exposure (GEX) — call wall, put wall, gamma flip =====
   Kaynak: CBOE'nin ücretsiz gecikmeli opsiyon zinciri (cdn.cboe.com, ~15 dk gecikmeli; açık pozisyon günde bir güncellenir).
   US100 için NDX ve/veya QQQ, altın için GLD opsiyonları kullanılır.
   Her opsiyonun GEX'i = açık pozisyon × 100 × gamma × S² × %1 (fiyat %1 oynarsa dealer'ın hedge ihtiyacı, $).
   Call'lar artı, put'lar eksi sayılır (yaygın varsayım: dealer call'larda uzun, put'larda kısa).
   Strike'lar grafiğin fiyatına, verinin zaman damgasındaki oranla çevrilir (US100/NDX, US100/QQQ, XAUUSD/GLD).
   Call wall: call GEX'i en büyük seviye. Put wall: put GEX'i en büyük seviye.
   Gamma flip: fiyat oraya gitseydi toplam GEX'in işaret değiştirdiği seviye (Black-Scholes, her opsiyonun kendi IV'si).
   Flip'in üstü pozitif gamma (hareketler sönümlenir), altı negatif gamma (hareketler büyüyebilir). */
const GX={key:"",busy:false,at:0,err:"",errKey:"",errAt:0,res:null,raw:new Map(),chk:0,lp:null,hit:{}};
const GX_C={cw:"#2ee6a6",pw:"#ff5c7a",fl:"#ffb020"};
const GX_URL=s=>["https://cdn.cboe.com/api/global/delayed_quotes/options/"+s+".json",
  "https://cdn-api.cboe.com/api/global/delayed_quotes/options/"+s+".json"];
const GX_YR=365.25*864e5,GX_R=0.04,GX_SQ=2.5066282746310002,GX_TTL=15*60000;

// Ayarlar: Seviyeler → Naked POC altına, Alarmlar → Naked POC dokunuşu altına
(function(){
  const np=($("npoc")&&$("npoc").closest("label"))||($("prevD")&&$("prevD").closest("label"));
  if(np&&!$("gex")){const mk=h=>{const l=document.createElement("label");l.innerHTML=h;return l};
    np.after(mk('Gamma (GEX) <select id="gex"><option value="0">Kapalı</option><option value="1" selected>Açık</option></select> <small id="gexInfo" style="color:var(--mut)"></small>'),
      mk('US100 opsiyonları <select id="gexSrc"><option value="both" selected>NDX + QQQ</option><option value="nd">NDX</option><option value="qq">QQQ</option></select>'),
      mk('GEX vadesi <select id="gexExp"><option value="all" selected>Tüm vadeler</option><option value="30">30 güne kadar</option><option value="near">En yakın vade</option></select>'),
      mk('<input id="gexBars" type="checkbox" checked> GEX çubukları'))}
  const an=($("aNP")&&$("aNP").closest("label"))||($("aEn")&&$("aEn").closest("label"));
  if(an&&!$("aGX")){const l=document.createElement("label");l.innerHTML='<input id="aGX" type="checkbox" checked> Call/put wall, gamma flip';an.after(l)}
  const ids=["gex","gexSrc","gexExp","gexBars","aGX"];
  try{const o=JSON.parse(localStorage.getItem("of_ui10")||"{}");
    for(const id of ids){const el=$(id);if(!el||!(id in o))continue;
      if(el.type==="checkbox")el.checked=!!o[id];else if(el.querySelector('option[value="'+o[id]+'"]'))el.value=o[id]}}catch(e){}
  const save=()=>{const o={};for(const id of ids){const el=$(id);if(el)o[id]=el.type==="checkbox"?el.checked:el.value}
    try{localStorage.setItem("of_ui10",JSON.stringify(o))}catch(e){}};
  for(const id of ids){const el=$(id);if(el)el.addEventListener("change",save)}
})();
function gxInfo(t){const e=$("gexInfo");if(e)e.textContent=t}
function gxOn(){return !!$("gex")&&$("gex").value==="1"}
function gxSyms(){return SYMB==="XAUUSD"?["GLD"]:({nd:["_NDX"],qq:["QQQ"]}[$("gexSrc").value]||["_NDX","QQQ"])}
function gxKey(){return SYMB+"|"+gxSyms().join("+")+"|"+$("gexExp").value}
function gxLive(){return S.mode==="live"&&!(typeof RP!=="undefined"&&RP&&RP.on)}
function gxPx(){return S.last!=null?S.last:(S.bb!=null&&S.ba!=null?(S.bb+S.ba)/2:null)}
function gxNY(y,mo,d,h,mi,s){const u=Date.UTC(y,mo,d,h,mi,s||0);return u-tzOff(NYZ,u)}
function gxB(v){const a=Math.abs(v),s=v<0?"−":"+";return s+(a>=1e9?(a/1e9).toFixed(2)+"B":a>=1e6?Math.round(a/1e6)+"M":Math.round(a/1e3)+"K")}
function gxT(t){const d=new Date(t),hm=d.toLocaleTimeString("tr-TR",{hour:"2-digit",minute:"2-digit"});
  return Date.now()-t>20*3600e3?d.toLocaleDateString("tr-TR",{weekday:"short"})+" "+hm:hm}

/* ---- veri: CBOE zinciri → {spot, ts, opts:[{K, c(+1 call / −1 put), exp, oi, iv, g}]} ---- */
function gxParse(sym,j){
  const d=j&&j.data?j.data:j;if(!d||!Array.isArray(d.options))throw new Error("beklenmeyen veri");
  const spot=+d.current_price||+d.close||+d.prev_day_close;if(!(spot>0))throw new Error("dayanak fiyatı yok");
  let ts=NaN;const m=/(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)(?::(\d\d))?/.exec(String(j.timestamp||d.last_trade_time||""));
  if(m)ts=gxNY(+m[1],+m[2]-1,+m[3],+m[4],+m[5],+(m[6]||0));
  if(!(ts>0)||ts>Date.now()+3600e3)ts=Date.now();
  const opts=[];
  for(const o of d.options){const q=/(\d{6})([CP])(\d{8})$/.exec(o.option||"");if(!q)continue;
    const oi=+o.open_interest;if(!(oi>0))continue;const e=q[1];
    opts.push({K:+q[3]/1000,c:q[2]==="C"?1:-1,exp:gxNY(2000+ +e.slice(0,2),+e.slice(2,4)-1,+e.slice(4,6),16,0),oi,iv:+o.iv||0,g:+o.gamma||0})}
  if(!opts.length)throw new Error("açık pozisyon verisi yok");
  return {sym,spot,ts,opts};
}
async function gxFetch(sym){
  const c=GX.raw.get(sym);if(c&&Date.now()-c.at<GX_TTL)return c.p;
  let last="";
  for(const u of GX_URL(sym)){
    try{const r=await fetch(u,{cache:"no-store"});if(!r.ok){last="HTTP "+r.status;continue}
      const p=gxParse(sym,await r.json());GX.raw.set(sym,{p,at:Date.now()});return p}
    catch(e){last=e&&e.name==="TypeError"?"CBOE erişimi engelli ya da bağlantı yok":(e&&e.message||"hata")}}
  throw new Error(last);
}
// grafiğin (US100 / XAUUSD) verinin zaman damgasındaki fiyatı: canlı işlemlerden, yoksa 1 dk mumdan
async function gxPxAt(t){
  const T=S.trades;
  if(T.length&&T[0].t<=t&&t<=T[T.length-1].t+60000)return T[Math.min(T.length-1,lowerBound(T,t))].px;
  if(Date.now()-t<90000){const p=gxPx();if(p!=null)return p}
  try{const C=await kl("1m",t-180000,t+180000);let b=null;
    for(const k of C)if(k.h>=k.l&&k.h>0&&(!b||Math.abs(k.t+30000-t)<Math.abs(b.t+30000-t)))b=k;
    if(b)return (b.h+b.l)/2}catch(e){}
  return null;
}
function gxG(S0,K,T,iv){const v=iv*Math.sqrt(T),d1=(Math.log(S0/K)+(GX_R+iv*iv/2)*T)/v;return Math.exp(-d1*d1/2)/(GX_SQ*S0*v)}

/* ---- hesap: strike → grafik fiyatı, kova (US100 25 puan, altın 5) bazında call / put GEX, duvarlar, flip ---- */
function gxCalc(src,exp,P){
  const now=Date.now(),bw=SYMB==="XAUUSD"?5:25;
  let near=Infinity;if(exp==="near")for(const s of src)for(const o of s.opts)if(o.exp>now&&o.exp<near)near=o.exp;
  const keep=o=>o.exp>now&&(exp==="all"||(exp==="30"?o.exp-now<=30*864e5:o.exp===near));
  const B=new Map(),FO=[];let tot=0,n=0;
  for(const s of src){const k0=s.ratio;
    for(const o of s.opts){if(!keep(o))continue;
      const T=Math.max((o.exp-now)/GX_YR,1/8760),g=o.iv>0?gxG(s.spot,o.K,T,o.iv):o.g;if(!(g>0))continue;
      const v=o.c*o.oi*100*g*s.spot*s.spot*0.01;if(!isFinite(v))continue;
      const L=o.K*k0,kb=Math.round(L/bw);let b=B.get(kb);if(!b){b={k:kb,c:0,p:0,st:new Map()};B.set(kb,b)}
      const kk=Math.round(L*100);let a=b.st.get(kk);if(!a){a=[0,0];b.st.set(kk,a)}
      if(v>0){b.c+=v;a[0]+=v}else{b.p+=v;a[1]+=v}
      tot+=v;n++;if(o.iv>0)FO.push(o.K,T,o.iv,o.c*o.oi*100,k0)}}
  let cw=null,pw=null;const bars=[];
  for(const b of B.values()){bars.push({L:b.k*bw,c:b.c,p:b.p});
    if(!cw||b.c>cw.v)cw={b,v:b.c};if(!pw||b.p<pw.v)pw={b,v:b.p}}
  bars.sort((a,b)=>a.L-b.L);
  const lvl=(b,i)=>{let best=b.k*bw,bv=0;for(const [kk,a] of b.st){const x=Math.abs(a[i]);if(x>bv){bv=x;best=kk/100}}return best};
  // gamma flip: fiyat ±%12 aralığında 121 noktada toplam GEX, işaret değişimi (fiyata en yakını)
  let flip=null,grid=null;
  if(FO.length&&P>0){const N=121,lo=P*0.88,st=P*0.24/(N-1),G=new Float64Array(N);
    for(let j=0;j<FO.length;j+=5){const K=FO[j],T=FO[j+1],iv=FO[j+2],w=FO[j+3],k0=FO[j+4],sv=iv*Math.sqrt(T),a=(GX_R+iv*iv/2)*T,f=w*0.01/(GX_SQ*sv);
      for(let i=0;i<N;i++){const x=(lo+i*st)/k0,d1=(Math.log(x/K)+a)/sv;if(d1>8||d1<-8)continue;G[i]+=f*Math.exp(-d1*d1/2)*x}}
    for(let i=1;i<N;i++){const a=G[i-1],b=G[i];if(a===0||b===0||(a>0)===(b>0))continue;
      const X=lo+(i-1)*st+st*a/(a-b);if(flip==null||Math.abs(X-P)<Math.abs(flip-P))flip=X}
    grid={lo,st,G:Array.from(G,v=>Math.round(v))}}
  const r2=x=>+x.toFixed(2);
  return {at:now,ts:Math.min(...src.map(s=>s.ts)),bw,n,tot,flip:flip!=null?r2(flip):null,P,grid,
    cw:cw&&cw.v>0?{L:r2(lvl(cw.b,0)),v:cw.v}:null,pw:pw&&pw.v<0?{L:r2(lvl(pw.b,1)),v:pw.v}:null,
    bars:bars.filter(b=>b.c||b.p).map(b=>({L:b.L,c:Math.round(b.c),p:Math.round(b.p)})),
    srcs:src.map(s=>({sym:s.sym.replace("_",""),spot:s.spot,ratio:s.ratio,ts:s.ts,approx:!!s.approx}))};
}
function gxInfoOk(r){gxInfo(r.srcs.map(q=>q.sym).join("+")+" · veri "+gxT(r.ts)+" · "+r.n+" opsiyon"+(r.miss&&r.miss.length?" · alınamayan: "+r.miss.join(", "):""))}
function gxLoad(){
  const key=gxKey(),now=Date.now();
  if(GX.busy&&now-GX.at<90000)return;
  if(GX.key===key&&GX.res&&now-GX.at<GX_TTL)return;
  if(GX.errKey===key&&now-GX.errAt<120000)return;
  if(GX.key!==key){try{const c=JSON.parse(localStorage.getItem("of_gex")||"null");
    if(c&&c.key===key&&now-c.at<GX_TTL){GX.key=key;GX.res=c.res;GX.at=c.at;GX.chk=0;GX.lp=null;gxInfoOk(c.res);return}}catch(e){}}
  GX.busy=true;GX.at=now;const syms=gxSyms(),exp=$("gexExp").value;
  Promise.allSettled(syms.map(gxFetch)).then(async rs=>{
    const ok=[],bad=[];
    rs.forEach((r,i)=>{if(r.status==="fulfilled")ok.push(Object.assign({},r.value));else bad.push([syms[i].replace("_",""),r.reason&&r.reason.message||"hata"])});
    if(!ok.length){const why=[...new Set(bad.map(b=>b[1]))];
      throw new Error(why.length===1?bad.map(b=>b[0]).join("+")+": "+why[0]:bad.map(b=>b[0]+": "+b[1]).join(" · "))}
    const P=gxPx();
    for(const s of ok){const p=await gxPxAt(s.ts);s.approx=p==null;s.ratio=(p!=null?p:P)/s.spot}
    const use=ok.filter(s=>s.ratio>0&&isFinite(s.ratio));if(!use.length)throw new Error("grafik fiyatı yok");
    if(key!==gxKey())return;
    const res=gxCalc(use,exp,gxPx()||P);res.miss=bad.map(b=>b[0]);
    GX.res=res;GX.key=key;GX.at=Date.now();GX.err="";GX.errKey="";GX.chk=0;GX.lp=null;
    try{localStorage.setItem("of_gex",JSON.stringify({key,at:GX.at,res}))}catch(e){}
    gxInfoOk(res);
  }).catch(e=>{GX.err=String(e&&e.message||e);GX.errKey=key;GX.errAt=Date.now();gxInfo("alınamadı: "+GX.err)}).finally(()=>{GX.busy=false});
}

/* ---- canlı dokunuş: son kontrolden bu yana işlem aralığı duvarı / flip'i kapsıyor mu (aynı seviye 20 dk'da bir) ---- */
function gxCheck(r){
  const T=S.trades;if(!T.length)return;
  const i0=lowerBound(T,GX.chk);if(i0>=T.length)return;
  let lo=Infinity,hi=-Infinity;for(let i=i0;i<T.length;i++){const p=T[i].px;if(p<lo)lo=p;if(p>hi)hi=p}
  if(GX.lp!=null){lo=Math.min(lo,GX.lp);hi=Math.max(hi,GX.lp)}
  const q=T[T.length-1],first=GX.chk===0;GX.chk=q.t+1;GX.lp=q.px;if(first)return;   // ilk turda geçmiş işlemlerle alarm verilmez
  const L=[["cw",r.cw,"Call wall","Call W"],["pw",r.pw,"Put wall","Put W"],["fl",r.flip!=null?{L:r.flip}:null,"Gamma flip","γ flip"]];
  for(const [id,o,nm,sh] of L){if(!o||!(lo<=o.L&&hi>=o.L))continue;
    const k=id+Math.round(o.L);if(q.t-(GX.hit[k]||0)<20*60000)continue;GX.hit[k]=q.t;
    if($("aGX")&&$("aGX").checked)pushEvent({t:q.t,px:o.L,type:"gx",dir:0,short:sh,
      text:"🧱 "+nm+" seviyesine dokunuldu: "+confP(o.L)+(o.v!=null?" ("+gxB(o.v)+")":"")+
        (id==="fl"?" · "+(q.px>=o.L?"üstü pozitif gamma":"altı negatif gamma"):"")})}
}

// anlık fiyattaki toplam GEX (flip hesabındaki eğriden); eğri yoksa verinin kendi fiyatındaki toplam
function gxNet(r,P){const g=r.grid;if(!g||P==null)return r.tot;const x=(P-g.lo)/g.st,n=g.G.length-1;if(x<0||x>n)return r.tot;
  const i=Math.min(n-1,Math.floor(x)),f=x-i;return g.G[i]*(1-f)+g.G[i+1]*f}
/* ---- çizim: solda GEX çubukları, duvar/flip çizgileri, ekran dışındakiler için ok, sol üstte özet ---- */
function gxLab(s,x,Y,col,al){const w=ctx.measureText(s).width+8,x0=al==="center"?x-w/2:al==="left"?x:x-w;
  ctx.textAlign="left";ctx.fillStyle="rgba(6,10,20,.88)";ctx.fillRect(x0,Y-12,w,13);ctx.fillStyle=col;ctx.fillText(s,x0+4,Y-2)}
function gxDraw(R){
  if(!gxOn()||!gxLive()||!S.tick)return;
  if(S.ready)gxLoad();
  const r=GX.key===gxKey()?GX.res:null,{PW,HH,y,vTop,vBot,dec}=R;
  ctx.save();ctx.font="bold 10px system-ui";
  if(r){
    try{gxCheck(r)}catch(e){}
    if($("gexBars").checked&&r.bars.length){let mx=0;for(const b of r.bars)mx=Math.max(mx,Math.abs(b.c+b.p));
      const h2=r.bw/2,maxW=PW*0.16;
      for(const b of r.bars){if(b.L+h2<vBot||b.L-h2>vTop)continue;const net=b.c+b.p;if(!mx||Math.abs(net)<mx*0.02)continue;
        const y1=y(b.L+h2),y2=y(b.L-h2),h=Math.max(2,Math.abs(y2-y1)-1);
        ctx.fillStyle=net>0?"rgba(46,230,166,.24)":"rgba(255,92,122,.24)";ctx.fillRect(0,Math.min(y1,y2),Math.max(2,Math.abs(net)/mx*maxW),h)}}
    const Ls=[];
    if(r.cw)Ls.push({L:r.cw.L,col:GX_C.cw,t:"CALL WALL",v:r.cw.v});
    if(r.pw)Ls.push({L:r.pw.L,col:GX_C.pw,t:"PUT WALL",v:r.pw.v});
    if(r.flip!=null)Ls.push({L:r.flip,col:GX_C.fl,t:"γ FLIP",dash:true});
    const ins=Ls.filter(o=>o.L>=vBot&&o.L<=vTop),up=Ls.filter(o=>o.L>vTop).sort((a,b)=>a.L-b.L),dn=Ls.filter(o=>o.L<vBot).sort((a,b)=>b.L-a.L);
    for(const o of ins){const Y=Math.round(y(o.L))+.5;ctx.strokeStyle=o.col;ctx.lineWidth=o.dash?1.5:2;ctx.setLineDash(o.dash?[6,4]:[]);
      ctx.globalAlpha=.85;ctx.beginPath();ctx.moveTo(0,Y);ctx.lineTo(PW,Y);ctx.stroke()}
    ctx.setLineDash([]);ctx.globalAlpha=1;
    ins.sort((a,b)=>b.L-a.L);let last=-99;
    for(const o of ins){const Yc=Math.max(Math.round(y(o.L)),last+13);if(Yc>HH-2)break;last=Yc;
      gxLab(o.t+" "+o.L.toFixed(dec)+(o.v!=null?" · "+gxB(o.v):""),PW*0.6,Yc,o.col,"center")}
    if(up[0])gxLab("↑ "+up[0].t+" "+up[0].L.toFixed(dec),PW*0.5,32,up[0].col,"center");
    if(dn[0])gxLab("↓ "+dn[0].t+" "+dn[0].L.toFixed(dec),PW*0.5,HH-22,dn[0].col,"center");
  }
  let s,col="#9fb0c8";
  if(r){const net=gxNet(r,gxPx()),pos=net>=0;
    s="GEX "+r.srcs.map(q=>q.sym).join("+")+" net "+gxB(net)+" · "+(pos?"pozitif γ":"negatif γ")+" · veri "+gxT(r.ts)+(r.srcs.some(q=>q.approx)?" ~":"");
    col=pos?GX_C.cw:GX_C.pw}
  else if(GX.errKey===gxKey()){s="GEX alınamadı: "+GX.err.slice(0,70);col=GX_C.fl}
  else s="GEX yükleniyor…";
  const mw=PW-12;if(ctx.measureText(s).width+8>mw){while(s.length>8&&ctx.measureText(s+"…").width+8>mw)s=s.slice(0,-1);s+="…"}
  gxLab(s,4,14,col,"left");
  ctx.restore();
}
const _drawLevelsGX=drawLevels;
drawLevels=function(R){_drawLevelsGX(R);try{gxDraw(R)}catch(e){}};

// tepki / giriş puanı: duvarlar +2, flip +1
CONF.extra.push(()=>{if(!gxOn()||!gxLive()||GX.key!==gxKey()||!GX.res)return [];const r=GX.res,o=[];
  if(r.cw)o.push({p:r.cw.L,n:"Call wall",w:2});if(r.pw)o.push({p:r.pw.L,n:"Put wall",w:2});if(r.flip!=null)o.push({p:r.flip,n:"γ flip",w:1});return o});

EVC.gx=GX_C.fl;
SFX.gx=function(){const t=AC.currentTime;bell(660,t,0.9);bell(990,t+0.16,0.9);bell(1320,t+0.32,0.7)};
VIB.gx=[80,50,80,50,80];
