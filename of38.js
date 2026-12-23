"use strict";
/* ===== g39: altında CFD fiyatı, günün bölgeleri, daha az etiket =====
   Uygulamanın altın fiyatı Binance (yedekte Hyperliquid) vadeli fiyatıdır; CFD birkaç dolar aşağıdadır. Fark altin.json'dan gelir;
   Ayarlar > Veri > "CFD şu an" kutusuna CFD fiyatı yazılırsa fark ondan hesaplanır ve 24 saat kullanılır.
   Günün bölgeleri de altin.json'dadır (CFD fiyatıyla), yalnızca yazılı günde çizilir; gün NY 18:00'de değişir.
   Etiketler: aynı yerde art arda gelen duvar sonuçları tek etikette toplanır, küçükler yalnızca simge olur.
   HVN/LVN adları solda, diğer seviye adlarıyla aynı sütunda. */
const G39={j:null,at:0,c:{s:"255,82,104",k:"255,180,60",a:"38,214,106"}};
function g39Gold(){return SYMB==="XAUUSD"}
function g39Day(){const p=new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(NOW()+6*3600000));return +p.replace(/\D/g,"")}
function g39Load(){
  if(!g39Gold()||performance.now()-G39.at<600000&&G39.at)return;G39.at=performance.now();
  fetch("altin.json?t="+Math.floor(Date.now()/60000)).then(r=>r.ok?r.json():null).then(j=>{if(j&&j.fark){G39.j=j;g39Note()}}).catch(()=>{G39.at=performance.now()-540000});
}
function g39Own(){try{const o=JSON.parse(localStorage.getItem("of_cfd_"+srcFor())||"null");return o&&Date.now()-o.t<86400000&&isFinite(o.d)?o.d:null}catch(e){return null}}
function g39Off(){const o=g39Own();if(o!=null)return o;const f=G39.j&&G39.j.fark[srcFor()];return typeof f==="number"?f:null}
function g39Last(){return S.last!=null?S.last:S.bb!=null?(S.bb+S.ba)/2:null}
// ---- ayar: CFD fiyatını yaz, fark hesaplansın ----
(function(){
  const l=document.createElement("label");
  l.innerHTML='CFD şu an <input id="cfdNow" type="number" step="0.1" min="0" inputmode="decimal" style="width:84px"> <small id="cfdN"></small>';
  $("xgrp").append(l);
  $("cfdNow").addEventListener("change",()=>{
    const v=+$("cfdNow").value,p=g39Last(),k="of_cfd_"+srcFor();
    try{if(!$("cfdNow").value)localStorage.removeItem(k);
      else if(p==null||Math.abs(p-v)>40){$("cfdN").textContent="Fiyat uygulamadakinden çok uzak, kaydedilmedi";return}
      else localStorage.setItem(k,JSON.stringify({d:+(p-v).toFixed(2),t:Date.now()}))}catch(e){}
    $("cfdNow").value="";g39Note()});
})();
function g39Note(){const d=g39Off();$("cfdN").textContent=d==null?"fark bilinmiyor":"fark "+d.toFixed(1)+" $"+(g39Own()!=null?" (senin girdiğin)":"")}
// ---- üst şerit: altında "VWAP'a" yerine CFD fiyatı ----
const _uTop39=uTop;
uTop=function(){
  _uTop39();g39Load();
  const V=$("uVw").children,d=g39Gold()?g39Off():null,p=g39Last();
  uSet(V[0],d!=null?"CFD ≈":"VWAP'a");
  if(d!=null){uSet(V[1],p==null?"—":(p-d).toFixed(1));V[1].className=""}
  $("top").style.gap=d!=null&&innerWidth<400?"6px":"";
};
// ---- günün bölgeleri ----
function g39Zones(){const j=G39.j,d=g39Off();if(!g39Gold()||!j||d==null||RP.on||j.gun!==g39Day())return [];
  return j.b.map(([lo,hi,n,c])=>({lo:lo+d,hi:hi+d,c:G39.c[c]||G39.c.k,lab:n+" · CFD "+lo+"–"+hi}))}
const _drawLevels39=drawLevels;
drawLevels=function(R){
  const {PW,HH,y,vTop,vBot}=R,Z=g39Zones();R.z39=Z;
  if(Z.length){
    ctx.save();ctx.font="bold 10px system-ui";
    for(const z of Z){if(z.lo>vTop||z.hi<vBot)continue;
      const Y0=Math.max(0,y(z.hi)),Y1=Math.min(HH,y(z.lo));
      ctx.fillStyle="rgba("+z.c+",.13)";ctx.fillRect(0,Y0,PW,Y1-Y0);
      ctx.strokeStyle="rgba("+z.c+",.55)";ctx.lineWidth=1;ctx.beginPath();
      for(const p of [z.hi,z.lo])if(p<=vTop&&p>=vBot){const Y=Math.round(y(p))+.5;ctx.moveTo(0,Y);ctx.lineTo(PW,Y)}ctx.stroke();
      // ad, bandın görünen kısmına ve kenar satırlarının dışına sığıyorsa yazılır
      const a=Math.max(Y0+12,46),b=Math.min(Y1,HH-38);if(b<a-4)continue;
      const w=ctx.measureText(z.lab).width+8,Yc=lbPut(R,4,w,(a+Math.max(a,b))/2);z.ok=true;lbAdd(R,z.lab,4,w,Yc,"rgb("+z.c+")",1)}
    ctx.restore();
  }
  _drawLevels39(R);
};
// fiyatın üstündeki / altındaki en yakın bölge ekranda adıyla görünmüyorsa: kenarda adı ve uzaklığı
const _drawPart8_39=drawPart8;
drawPart8=function(R){
  _drawPart8_39(R);const Z=R.z39,p=R.lastPx;if(!Z||!Z.length||R.pan)return;
  const {PW,HH,vTop,vBot,fpMode}=R;ctx.save();ctx.font="bold 10px system-ui";ctx.textAlign="left";
  const up=Z.filter(z=>z.lo>p).sort((a,b)=>a.lo-b.lo)[0],dn=Z.filter(z=>z.hi<p).sort((a,b)=>b.hi-a.hi)[0];
  for(const [z,s] of [[up,-1],[dn,1]]){if(!z||z.ok)continue;
    const off=q=>s<0?q>vTop:q<vBot,n=((R.tg||[]).some(t=>off(t[1]))?1:0)+((R.lq||[]).some(w=>off((w.lo+w.hi)/2))?1:0);
    const t=(s<0?"▲ ":"▼ ")+z.lab+" · "+(s<0?z.lo-p:p-z.hi).toFixed(1)+" $",w=ctx.measureText(t).width+10,Y=s<0?17*n:HH-(fpMode?48:16)-17*n;
    ctx.fillStyle="rgba(4,5,8,.86)";ctx.fillRect(PW-w,Y,w,16);ctx.fillStyle="rgb("+z.c+")";ctx.fillText(t,PW-w+5,Y+12)}
  ctx.restore();
};
// ---- duvar sonuçları: aynı yerde art arda gelenler tek etiket, küçükler yalnızca simge ----
const _draw29_39=draw29;
draw29=function(R,list){
  const big=[],small=[],rest=[];
  for(const e of list){
    if(e.type!=="wc"){rest.push(e);continue}if(e.t<R.t0||e.t>R.now)continue;
    const g=e.sub==="cx"||e.sub==="ct"?"i":e.sub,q=[...big,...small].find(q=>q.g===g&&Math.abs(R.y(q.e.px)-R.y(e.px))<16&&Math.abs(R.x(q.e.t)-R.x(e.t))<70);
    if(q){q.n++;q.quiet=q.quiet&&e.quiet;q.e=e;continue}
    (e.quiet?small:big).push({g,e,n:1,quiet:!!e.quiet});
  }
  const W=[...big,...small].map(q=>({...q.e,quiet:q.quiet,short:q.quiet?"":q.e.short+(q.n>1?" ×"+q.n:"")})).sort((a,b)=>(b.quiet?1:0)-(a.quiet?1:0)||a.t-b.t);
  const c0=chip;chip=function(x,y,t,c){if(!/ $/.test(t))c0(x,y,t,c)};
  // sessizler başta: "son 3 yazılı" kuralı yazılı olanlara kalır
  try{_draw29_39(R,[...W.filter(e=>e.quiet),...[...rest,...W.filter(e=>!e.quiet)].sort((a,b)=>a.t-b.t)])}finally{chip=c0}
};
// ---- HVN / LVN: ad solda, çizgi oluştuğu andan başlar (başında nokta) ----
ndDraw=function(R){
  if(!$("nodes").checked||!S.tick||ND.key!==ndKey())return;
  const {PW,HH,y,vTop,vBot,dec,x,now}=R,L=[],tn=NOW(),fm=$("ndForm")?$("ndForm").value:"near",lp=S.last;
  const add=(o,H)=>{if(o.p<vBot||o.p>vTop||(o.born!=null&&o.born>now))return;
    if(!o.c){if(fm==="off"||tn-(o.fs==null?-Infinity:o.fs)<120000)return;if(fm==="near"&&lp!=null&&Math.abs(o.p-lp)>150*g29())return}
    const X0=o.born==null?0:Math.max(0,Math.min(PW,x(o.born)));if(X0>=PW-2)return;
    L.push({o,X0,H,c:o.c,Y:Math.round(y(o.p))+.5,col:H?"#ffa630":"#3fd0ff",lab:(H?"HVN":"LVN")+(o.c?"":" oluşuyor")+" "+o.p.toFixed(dec)})};
  for(const o of ND.hvn)add(o,true);for(const o of ND.lvn)add(o,false);
  if(!L.length)return;
  L.sort((a,b)=>a.Y-b.Y);ctx.save();ctx.font="bold 10px system-ui";
  for(const l of L){const o=l.o,w=ctx.measureText(l.lab).width+8;
    if(l.H&&l.c&&o.hi>o.lo){const ya=y(o.hi+S.tick/2),yb=y(o.lo-S.tick/2);ctx.globalAlpha=.08;ctx.fillStyle=l.col;ctx.fillRect(l.X0,Math.min(ya,yb),PW-l.X0,Math.abs(yb-ya))}
    ctx.strokeStyle=l.col;
    if(l.X0>w+8){ctx.globalAlpha=.25;ctx.lineWidth=1;ctx.setLineDash([1,4]);ctx.beginPath();ctx.moveTo(w+4,l.Y);ctx.lineTo(l.X0,l.Y);ctx.stroke()}
    ctx.globalAlpha=l.c?.9:.5;ctx.lineWidth=l.c?1.3:1;ctx.setLineDash(l.H?(l.c?[]:[3,3]):(l.c?[6,4]:[2,4]));
    ctx.beginPath();ctx.moveTo(l.X0,l.Y);ctx.lineTo(PW,l.Y);ctx.stroke();
    if(l.X0>0){ctx.setLineDash([]);ctx.fillStyle=l.col;ctx.beginPath();ctx.arc(l.X0,l.Y,2.5,0,Math.PI*2);ctx.fill()}
    const Yc=lbPut(R,4,w,l.Y);if(Yc<HH-2)lbAdd(R,l.lab,4,w,Yc,l.col,l.c?.95:.65)}
  ctx.restore();
};
g39Note();uTop();
