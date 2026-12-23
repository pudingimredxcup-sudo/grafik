"use strict";
/* ===== g41: altında CFD fiyatı, günün bölgeleri, daha az etiket =====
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
// ---- g40: sade görünüm (Ayarlar > Görünüm). Yakın seviyelerden yalnızca en önemlisi çizilir ----
// Sıra: günün bölgeleri, oturum POC/VAH/VAL/VWAP ve dünkü değer alanı hep görünür; sonra 2. POC, HVN, LVN, oluşan HVN/LVN.
// Bir seviye bölge içindeyse ya da çizilmiş bir seviyeye 26 pikselden yakınsa çizilmez (yakınlaştırınca ortaya çıkar); en çok 3 ek seviye.
// Değer alanı dolgusu, VWAP sapma çizgileri ve HVN bantları sade görünümde çizilmez. Kapatınca hepsi geri gelir.
const SD40={on:new Set()};
function sd40(){return typeof sdOn==="function"&&sdOn()&&$("view").value!=="fp"}
const _drawPart2_40=drawPart2;
drawPart2=function(R){
  if(!sd40())return _drawPart2_40(R);
  const b=$("showBand"),c=b.checked,fr=CanvasRenderingContext2D.prototype.fillRect;b.checked=false;
  ctx.fillRect=function(){if(/^rgba\((185, 162, 255|255, 62, 219), 0\.(09|1)/.test(ctx.fillStyle))return;return fr.apply(ctx,arguments)};
  try{_drawPart2_40(R)}finally{b.checked=c;delete ctx.fillRect}
};
// ---- g41: önceki günün değer alanı (mavi): VAH–VAL arası hafif dolgu, VAH/VAL düz, POC kesik çizgi. Ayar: "Önceki gün POC/VAH/VAL" ----
// Bir önceki seansın adı "Dün"; arada kapalı gün varsa (pazartesi) günün kısaltması yazılır.
const PD_C="#6ea8ff";
function pdL(){const n=+$("prevD").value||0;if(!n||S.mode!=="live"||RP.on||LVL.pdKey!==pdKey())return [];
  const y1=WD.format(new Date(LVL.d0-3600000));return LVL.pd.slice(0,n).map((d,i)=>({...d,n:!i&&d.name===y1?"Dün":d.name}))}
function pd41(R){
  const {PW,HH,y,dec,vTop,vBot}=R,L=[],vis=p=>p>=vBot&&p<=vTop;R.pdV=false;
  ctx.save();
  pdL().forEach((d,i)=>{
    if(!i&&$("view").value!=="fp"&&(vis(d.vah)||vis(d.val))){const a=Math.max(0,y(d.vah)),b=Math.min(HH,y(d.val));ctx.fillStyle="rgba(110,168,255,.08)";ctx.fillRect(0,a,PW,b-a)}
    for(const [k,p,ds,w] of [["VAH",d.vah,[],1.3],["POC",d.poc,[9,5],1.6],["VAL",d.val,[],1.3]])if(vis(p)){if(!i)R.pdV=true;L.push({s:d.n+" "+k+" "+p.toFixed(dec),Y:Math.round(y(p))+.5,ds,w,al:i?.5:.85})}
  });
  ctx.strokeStyle=PD_C;ctx.font="bold 10px system-ui";L.sort((a,b)=>a.Y-b.Y);
  for(const o of L){const w=ctx.measureText(o.s).width+8;ctx.globalAlpha=o.al;ctx.lineWidth=o.w;ctx.setLineDash(o.ds);ctx.beginPath();ctx.moveTo(0,o.Y);ctx.lineTo(PW,o.Y);ctx.stroke();
    const Yc=lbPut(R,4,w,o.Y);if(Yc<HH-2)lbAdd(R,o.s,4,w,Yc,PD_C,1)}
  ctx.restore();
}
function lv40(R){
  const {PW,HH,y,dec,now}=R,bz=(R.z39||[]).map(z=>[y(z.hi)-6,y(z.lo)+6]),ys=[],C=[];
  if($("showVA").checked&&S.va)ys.push(y(S.va.poc),y(S.va.vah),y(S.va.val));if($("showVW").checked&&S.vwNow)ys.push(y(S.vwNow.m));
  for(const d of pdL())ys.push(y(d.poc),y(d.vah),y(d.val));
  const add=(p,lab,col,dash,o)=>C.push({p,lab,col,dash,born:o&&o.born,id:lab+(o?Math.round((o.born||0)/6e4):"")});
  const q2=$("showVA").checked?poc2():null;if(q2)add(q2.p,"2. POC",POC_C,[2,4]);
  if($("nodes").checked&&ND.key===ndKey()){
    const by=(a,b)=>b.s-a.s,old=o=>!(o.born!=null&&o.born>now),tn=NOW();
    for(const o of ND.hvn.filter(o=>o.c&&old(o)).sort(by))add(o.p,"HVN","#ffa630",[],o);
    for(const o of ND.lvn.filter(o=>o.c&&old(o)).sort(by))add(o.p,"LVN","#3fd0ff",[6,4],o);
    if($("ndForm")&&$("ndForm").value!=="off")for(const [L,n,c] of [[ND.hvn,"HVN","#ffa630"],[ND.lvn,"LVN","#3fd0ff"]])
      for(const o of L)if(!o.c&&old(o)&&tn-(o.fs==null?-Infinity:o.fs)>=120000)add(o.p,n+" oluşuyor",c,[2,4],o);
  }
  const on=new Set(),out=[];
  for(const c of C){if(out.length>=3)break;const Y=y(c.p),g=SD40.on.has(c.id)?20:26;
    if(Y<54||Y>HH-54||bz.some(b=>Y>b[0]&&Y<b[1])||ys.some(q=>Math.abs(q-Y)<g))continue;
    ys.push(Y);on.add(c.id);c.Y=Math.round(Y)+.5;out.push(c)}
  SD40.on=on;ctx.save();ctx.font="bold 10px system-ui";
  for(const c of out){const s=c.lab+" "+c.p.toFixed(dec),w=ctx.measureText(s).width+8,X=c.born!=null?Math.max(w+6,Math.min(PW,R.x(c.born))):w+6;
    ctx.strokeStyle=c.col;ctx.lineWidth=1;ctx.globalAlpha=.55;ctx.setLineDash(c.dash);ctx.beginPath();ctx.moveTo(X,c.Y);ctx.lineTo(PW,c.Y);ctx.stroke();
    const Yc=lbPut(R,4,w,c.Y+4);if(Yc<HH-2)lbAdd(R,s,4,w,Yc,c.col,.9)}
  ctx.restore();
}
const _drawLevels39=drawLevels;
drawLevels=function(R){
  const {PW,HH,y,vTop,vBot}=R,Z=g39Zones(),sd=sd40();R.z39=Z;R.pill=[];
  if(Z.length){
    ctx.save();ctx.font="bold 10.5px system-ui";
    for(const z of Z){if(z.lo>vTop||z.hi<vBot)continue;
      const Y0=Math.max(0,y(z.hi)),Y1=Math.min(HH,y(z.lo));
      ctx.fillStyle="rgba("+z.c+",.15)";ctx.fillRect(0,Y0,PW,Y1-Y0);
      ctx.fillStyle="rgba("+z.c+",.9)";ctx.fillRect(0,Y0,3,Y1-Y0);
      // ad, bandın görünen kısmına ve kenar satırlarının dışına sığıyorsa yazılır
      const a=Math.max(Y0+12,46),b=Math.min(Y1,HH-38);if(b<a-4)continue;
      const w=ctx.measureText(z.lab).width+12,Yc=lbPut(R,6,w,(a+Math.max(a,b))/2);z.ok=true;R.pill.push([z,w,Yc])}
    ctx.restore();
  }
  pd41(R);
  // alt modüller çağrılır (dünkü seviyeleri yükler, node'ları hesaplar, yatan emirleri çizer); seviye çizgileri lv40'a bırakılır
  const nd=ndDraw,pd=LVL.pd,la=lbAdd;LVL.pd=[];
  if(!sd){try{_drawLevels39(R)}finally{LVL.pd=pd}return}
  ndDraw=function(){};lbAdd=function(R,s,x,w,Y,c,al){const q=s.replace(/ (alış|satış) · /," · ");if(q!==s){const d=ctx.measureText(s).width-ctx.measureText(q).width;x+=d;w-=d}la(R,q,x,w,Y,c,al)};
  try{_drawLevels39(R)}finally{ndDraw=nd;lbAdd=la;LVL.pd=pd}
  lv40(R);
};
// fiyatın üstündeki / altındaki en yakın bölge ekranda adıyla görünmüyorsa: kenarda adı ve uzaklığı
const _drawPart8_39=drawPart8;
drawPart8=function(R){
  _drawPart8_39(R);
  if(R.pill&&R.pill.length){ctx.save();ctx.font="bold 10.5px system-ui";ctx.textAlign="left";   // bölge adları dolu etiket: diğer seviyelerden ayrılsın
    for(const [z,w,Y] of R.pill){ctx.fillStyle="rgb("+z.c+")";ctx.beginPath();if(ctx.roundRect)ctx.roundRect(6,Y-12,w,16,4);else ctx.rect(6,Y-12,w,16);ctx.fill();ctx.fillStyle="#0a0d14";ctx.fillText(z.lab,12,Y)}
    ctx.restore()}
  const Z=R.z39||[],p=R.lastPx;if(R.pan)return;
  const {PW,HH,vTop,vBot,fpMode}=R;ctx.save();ctx.font="bold 10px system-ui";ctx.textAlign="left";
  const up=Z.filter(z=>z.lo>p).sort((a,b)=>a.lo-b.lo)[0],dn=Z.filter(z=>z.hi<p).sort((a,b)=>b.hi-a.hi)[0];
  // dünkü alanın hiçbir çizgisi ekranda değilse: fiyata en yakın olanı, bulunduğu kenarda tek satır
  const d=R.pdV?null:pdL()[0],q=d&&[["VAH",d.vah],["POC",d.poc],["VAL",d.val]].sort((a,b)=>Math.abs(a[1]-p)-Math.abs(b[1]-p))[0];
  const pr=q&&(q[1]>vTop||q[1]<vBot)?{s:q[1]>vTop?-1:1,t:d.n+" "+q[0]+" "+q[1].toFixed(R.dec)+" · "+Math.abs(q[1]-p).toFixed(R.dec)}:null;
  for(const [z0,s] of [[up,-1],[dn,1]]){const z=z0&&!z0.ok?z0:null,E=[];if(!z&&!(pr&&pr.s===s))continue;
    const off=q=>s<0?q>vTop:q<vBot,n=(R.lq||[]).some(w=>off((w.lo+w.hi)/2))?2:(R.tg||[]).some(t=>off(t[1]))?1:0;   // yatan emir satırı hep 2. sırada
    if(z)E.push([z.lab+" · "+(s<0?z.lo-p:p-z.hi).toFixed(1)+" $","rgb("+z.c+")"]);if(pr&&pr.s===s)E.push([pr.t,PD_C]);
    E.forEach(([a,c],i)=>{const t=(s<0?"▲ ":"▼ ")+a,w=ctx.measureText(t).width+10,Y=s<0?17*(n+i):HH-(fpMode?48:16)-17*(n+i);
      ctx.fillStyle="rgba(4,5,8,.86)";ctx.fillRect(PW-w,Y,w,16);ctx.fillStyle=c;ctx.fillText(t,PW-w+5,Y+12)})}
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
  const q=$("showVA").checked?poc2():null,z=q?Math.max(S.va.ph,ndD()):0;   // 2. POC'un yerindeki HVN ayrıca çizilmez
  for(const o of ND.hvn)if(!q||Math.abs(o.p-q.p)>z)add(o,true);for(const o of ND.lvn)add(o,false);
  if(q&&q.p>=vBot&&q.p<=vTop)L.push({o:q,X0:0,H:false,c:true,Y:Math.round(y(q.p))+.5,col:POC_C,lab:"2. POC "+q.p.toFixed(dec)+" · %"+Math.floor(q.r*100)});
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
