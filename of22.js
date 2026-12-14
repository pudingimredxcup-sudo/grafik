"use strict";
/* ===== g17: Delta uyumsuzluğu (CVD divergence) =====
   Seçilen çubukta (30 sn / 1 dk / 5 dk) fiyatın salınım tepe ve dipleri bulunur (solda 3, sağda 2 çubuk).
   Ardışık iki tepede fiyat daha yüksek ama CVD daha düşükse ▼ satıcı uyumsuzluğu; ardışık iki dipte fiyat daha düşük
   ama CVD daha yüksekse ▲ alıcı uyumsuzluğu. CVD farkı ortalama çubuk hacminin en az %25'i olmalı; tepeler arası 4–40 çubuk.
   Tepe/dip, sağındaki 2 çubuk kapanınca kesinleşir; uyarı o anda gelir. Son 2 saattekiler tepki/giriş puanına +2 katılır. */
const DV={S:null,key:"",at:0,ver:-1,list:[],seen:new Set(),init:false,cnt:{b:0,s:0}};
(function(){
  const mk=h=>{const l=document.createElement("label");l.innerHTML=h;return l};
  const at=$("siSt")||($("siCl")&&$("siCl").closest("label"))||($("nodes")&&$("nodes").closest("label"));
  if(at&&!$("dv")){
    const a=mk('<input id="dv" type="checkbox" checked> Delta uyumsuzluğu');
    const b=mk('Uyumsuzluk çubuğu <select id="dvTF"><option value="30">30 sn</option><option value="60" selected>1 dk</option><option value="300">5 dk</option></select>');
    const c=document.createElement("span");c.id="dvSt";c.style.color="var(--mut)";
    at.after(a);a.after(b);b.after(c)}
  const ab=($("aSI")&&$("aSI").closest("label"))||($("aAbs")&&$("aAbs").closest("label"));
  if(ab&&!$("aDV"))ab.after(mk('<input id="aDV" type="checkbox" checked> Delta uyumsuzluğu'));
  const ids=["dv","dvTF","aDV"];
  try{const o=JSON.parse(localStorage.getItem("of_ui7")||"{}");
    for(const id of ids){const el=$(id);if(!el||!(id in o))continue;
      if(el.type==="checkbox")el.checked=!!o[id];else if(el.querySelector('option[value="'+o[id]+'"]'))el.value=o[id]}}catch(e){}
  const save=()=>{const o={};for(const id of ids){const el=$(id);if(el)o[id]=el.type==="checkbox"?el.checked:el.value}
    try{localStorage.setItem("of_ui7",JSON.stringify(o))}catch(e){}};
  for(const id of ids){const el=$(id);if(el)el.addEventListener("change",()=>{save();DV.key="";DV.init=false})}
})();
function dvOn(){const el=$("dv");return !!el&&el.checked}
function dvTF(){return (+($("dvTF")&&$("dvTF").value)||60)*1000}

function dvCalc(){
  const T=S.trades,TF=dvTF(),t=S.tick;if(!T.length||!t)return;
  // çubuklar: tepe/dip fiyatı ve o anki CVD
  const B=[];let cur=null;
  for(const q of T){const k=Math.floor(q.t/TF);
    if(!cur||cur.k!==k){cur={k,hi:q.px,lo:q.px,cHi:q.c,cLo:q.c,tHi:q.t,tLo:q.t,v:0};B.push(cur)}
    if(q.px>cur.hi){cur.hi=q.px;cur.cHi=q.c;cur.tHi=q.t}
    if(q.px<cur.lo){cur.lo=q.px;cur.cLo=q.c;cur.tLo=q.t}
    cur.v+=q.sz}
  const n=B.length,L=3,RR=2,lastT=T[T.length-1].t;if(n<L+RR+5)return;
  let sv=0;for(const b of B)sv+=b.v;const thr=Math.max(1e-9,0.25*sv/n);
  const out=[];let pH=-1,pL=-1;
  for(let i=L;i<n-RR;i++){
    if((B[i+RR].k+1)*TF>lastT)break;   // sağdaki çubuklar henüz kapanmadı
    let isH=true,isL=true;
    for(let j=i-L;j<=i+RR;j++){if(j===i)continue;
      if(j<i?B[j].hi>=B[i].hi:B[j].hi>B[i].hi)isH=false;
      if(j<i?B[j].lo<=B[i].lo:B[j].lo<B[i].lo)isL=false}
    const tc=(B[i+RR].k+1)*TF;
    if(isH){if(pH>=0&&i-pH>=4&&i-pH<=40){const a=B[pH],b=B[i];
        if(b.hi>=a.hi+t-1e-9&&b.cHi<=a.cHi-thr)out.push({dir:-1,t1:a.tHi,p1:a.hi,c1:a.cHi,t2:b.tHi,p2:b.hi,c2:b.cHi,tc,key:"s"+b.k})}
      pH=i}
    if(isL){if(pL>=0&&i-pL>=4&&i-pL<=40){const a=B[pL],b=B[i];
        if(b.lo<=a.lo-t+1e-9&&b.cLo>=a.cLo+thr)out.push({dir:1,t1:a.tLo,p1:a.lo,c1:a.cLo,t2:b.tLo,p2:b.lo,c2:b.cLo,tc,key:"b"+b.k})}
      pL=i}
  }
  DV.list=out;DV.cnt={b:out.filter(d=>d.dir>0).length,s:out.filter(d=>d.dir<0).length};
  const dec=decimals(t);
  for(const d of out){if(DV.seen.has(d.key))continue;DV.seen.add(d.key);
    if(!DV.init||!$("aDV")||!$("aDV").checked)continue;
    pushEvent({t:d.tc,px:d.p2,type:"dv",dir:d.dir,short:"Div",
      text:d.dir<0?"▼ Satıcı uyumsuzluğu: fiyat yeni tepe "+d.p2.toFixed(dec)+", CVD daha düşük"
                  :"▲ Alıcı uyumsuzluğu: fiyat yeni dip "+d.p2.toFixed(dec)+", CVD daha yüksek"})}
  DV.init=true;
  const st=$("dvSt");if(st)st.textContent="Yüklü veride ▼ satıcı "+DV.cnt.s+" · ▲ alıcı "+DV.cnt.b;
}
function dvTick(){
  if(!dvOn()||!S||!S.ready)return;
  if(DV.S!==S){DV.S=S;DV.seen=new Set();DV.init=false;DV.list=[];DV.key=""}
  const key=dvTF()+"|"+S.tick,pn=performance.now();
  if(key===DV.key&&(pn-DV.at<1500||DV.ver===S.trVer))return;
  DV.key=key;DV.at=pn;DV.ver=S.trVer;
  try{dvCalc()}catch(e){}
}

// çizim: fiyat üzerinde iki tepeyi/dibi birleştiren kesik çizgi + "Div" etiketi; CVD panelinde aynı iki nokta
function dvVis(R){
  if(!dvOn()||DV.S!==S)return [];
  const v=DV.list.filter(d=>d.t2>=R.t0&&d.t1<=R.now);
  return v.slice(-((self.sdOn&&sdOn())?3:6));
}
const _drawPart6DV=drawPart6;
drawPart6=function(R){
  dvTick();
  const E=S.events;S.events=E.filter(e=>e.type!=="dv");
  try{_drawPart6DV(R)}finally{S.events=E}
  try{
    const vis=dvVis(R);if(!vis.length)return;const {x,y,PW,HH}=R;
    ctx.save();ctx.beginPath();ctx.rect(0,0,PW,HH);ctx.clip();
    for(const d of vis){
      const col=d.dir<0?"#ff5c70":"#3cf08a",X1=x(d.t1),Y1=y(d.p1),X2=x(d.t2),Y2=y(d.p2),o=d.dir<0?-9:9;
      ctx.setLineDash([6,4]);ctx.lineWidth=3.5;ctx.strokeStyle="rgba(0,0,0,.75)";
      ctx.beginPath();ctx.moveTo(X1,Y1+o);ctx.lineTo(X2,Y2+o);ctx.stroke();
      ctx.lineWidth=1.8;ctx.strokeStyle=col;ctx.stroke();ctx.setLineDash([]);
      for(const [X,Y] of [[X1,Y1+o],[X2,Y2+o]]){ctx.beginPath();ctx.arc(X,Y,3,0,6.2832);ctx.fillStyle=col;ctx.fill()}
      chip(X2+6,Y2+o*2,(d.dir<0?"▼":"▲")+" Div",col)}
    ctx.restore();
  }catch(e){}
};
const _drawPart11DV=drawPart11;
drawPart11=function(R){
  _drawPart11DV(R);
  try{
    const vis=dvVis(R);if(!vis.length)return;
    const T=S.trades,ti0=R.ti0,ti1=R.ti1;if(!(ti1-ti0>1))return;
    const base=ti0>0?T[ti0-1].c:0;let mn=0,mx=0;
    for(let i=ti0;i<ti1;i++){const v=T[i].c-base;if(v<mn)mn=v;if(v>mx)mx=v}
    const rg=(mx-mn)||1,cy0=R.cy0,CH=R.CH,cy=v=>cy0+5+(mx-v)/rg*(CH-10),{x,PW}=R;
    ctx.save();ctx.beginPath();ctx.rect(0,cy0,PW,CH);ctx.clip();
    for(const d of vis){const col=d.dir<0?"#ff5c70":"#3cf08a",X1=x(d.t1),Y1=cy(d.c1-base),X2=x(d.t2),Y2=cy(d.c2-base);
      ctx.setLineDash([6,4]);ctx.lineWidth=1.8;ctx.strokeStyle=col;ctx.beginPath();ctx.moveTo(X1,Y1);ctx.lineTo(X2,Y2);ctx.stroke();ctx.setLineDash([]);
      for(const [X,Y] of [[X1,Y1],[X2,Y2]]){ctx.beginPath();ctx.arc(X,Y,2.5,0,6.2832);ctx.fillStyle=col;ctx.fill()}}
    ctx.restore();
  }catch(e){}
};

// renk, ses, titreşim
const _evColorDV=evColor;
evColor=function(e){if(e.type==="dv")return e.dir>0?"#3cf08a":"#ff5c70";return _evColorDV(e)};
SFX.dv=function(){const t=AC.currentTime;bell(880,t,1);bell(660,t+0.18,1);bell(880,t+0.36,1.1)};
VIB.dv=[60,40,60,40,160];

// tepki/giriş puanı: son 2 saatin uyumsuzluk tepe/dipleri, beklenen dönüş yönünde seviye sayılır
if(typeof CONF!=="undefined")CONF.extra.push(()=>{
  if(!dvOn()||DV.S!==S||!S.trades.length)return [];
  const lim=S.trades[S.trades.length-1].t-2*3600000;
  return DV.list.filter(d=>d.t2>=lim).map(d=>({p:d.p2,n:"Delta uyumsuzluğu "+(d.dir<0?"▼":"▲"),w:2,d:d.dir}));
});
