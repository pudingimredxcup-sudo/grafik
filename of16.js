"use strict";
/* ===== g8: sade grafik (ısı haritası isteğe bağlı), yan panel Delta + CVD, HVN/LVN ve önceki gün POC/VAH/VAL =====
   Tüm seviyeler yalnızca ekrandaki fiyat aralığındaysa çizilir; ekran dışındakiler kenara sabitlenmez. */
const LVL={at:0,key:"",hvn:[],lvn:[],pd:[],pdKey:"",pdBusy:false,pdAt:0,pdFail:"",kAt:0,d0:0,sd:0,sdV:-1};
const NYZ="America/New_York",WD=new Intl.DateTimeFormat("tr-TR",{weekday:"short",timeZone:NYZ});
// Seviyeler grubuna "Absorption bölgeleri" ayarı (HVN/LVN satırının altına)
(function(){const r=$("nodes")&&$("nodes").closest("label");if(r&&!$("absz")){const l=document.createElement("label");
  l.innerHTML='<input id="absz" type="checkbox" checked> Absorption bölgeleri';r.after(l)}})();
// yeni ayarlar telefonda saklanır
(function(){
  const ids=["heat","side","nodes","prevD","absz"];
  try{const o=JSON.parse(localStorage.getItem("of_ui2")||"{}");
    for(const id of ids){const el=$(id);if(!el||!(id in o))continue;
      if(el.type==="checkbox")el.checked=!!o[id];else if(el.querySelector('option[value="'+o[id]+'"]'))el.value=o[id]}}catch(e){}
  const save=()=>{const o={};for(const id of ids){const el=$(id);if(el)o[id]=el.type==="checkbox"?el.checked:el.value}
    try{localStorage.setItem("of_ui2",JSON.stringify(o))}catch(e){}};
  for(const id of ids){const el=$(id);if(el)el.addEventListener("change",()=>{save();HM.dirty=true;LVL.at=0})}
})();
// değer alanı: en yüksek hacimli satırdan başlayıp toplam hacmin %70'ine kadar genişler (computeVA ile aynı kural)
function vaOf(v,kMin,t){
  const n=v.length;let tot=0,pi=0;for(let i=0;i<n;i++){tot+=v[i];if(v[i]>v[pi])pi=i}
  if(!(tot>0))return null;let lo=pi,hi=pi,acc=v[pi];
  while(acc<tot*0.7&&(lo>0||hi<n-1)){const up=hi<n-1?v[hi+1]:-1,dn=lo>0?v[lo-1]:-1;if(up>=dn){hi++;acc+=v[hi]}else{lo--;acc+=v[lo]}}
  return {poc:(kMin+pi)*t,vah:(kMin+hi)*t,val:(kMin+lo)*t,tot};
}
/* ---- HVN / LVN: oturum hacim profilindeki tepeler ve aralarındaki çukurlar ---- */
function calcNodes(){
  LVL.hvn=[];LVL.lvn=[];const t=S.tick;if(!t)return;
  let kMin=Infinity,kMax=-Infinity;
  for(const k of S.prof.keys()){if(k<kMin)kMin=k;if(k>kMax)kMax=k}
  for(const k of S.profH.keys()){if(k<kMin)kMin=k;if(k>kMax)kMax=k}
  const n=kMax-kMin+1;if(!(n>=30)||n>40000)return;
  const b=Math.max(1,Math.round(n/140)),nb=Math.ceil(n/b),raw=new Float64Array(nb),v=new Float64Array(nb),W=[1,2,3,2,1];
  const f=new Float64Array(n);
  for(const [k,e] of S.prof)f[k-kMin]+=e.b+e.s;
  for(const [k,s] of S.profH)f[k-kMin]+=s;
  if(self.capSpikes)capSpikes(f);
  for(let i=0;i<n;i++)raw[Math.floor(i/b)]+=f[i];
  for(let i=0;i<nb;i++){let s=0,w=0;for(let j=-2;j<=2;j++){const q=i+j;if(q<0||q>=nb)continue;s+=raw[q]*W[j+2];w+=W[j+2]}v[i]=s/w}
  let mx=0;for(let i=0;i<nb;i++)if(v[i]>mx)mx=v[i];if(!(mx>0))return;
  const r=Math.max(3,Math.round(nb/28)),pk=[];
  for(let i=1;i<nb-1;i++){if(v[i]<mx*0.12)continue;let ok=true;
    for(let j=Math.max(0,i-r);j<=Math.min(nb-1,i+r);j++)if(v[j]>v[i]||(v[j]===v[i]&&j<i)){ok=false;break}
    if(ok)pk.push(i)}
  const px=i=>Math.round(kMin+i*b+(b-1)/2)*t,poc=S.va?S.va.poc:null;
  LVL.hvn=pk.filter(i=>v[i]>=mx*0.3).sort((a,c)=>v[c]-v[a]).map(px).filter(p=>poc==null||Math.abs(p-poc)>b*t*1.5).slice(0,4);
  const lv=[];
  for(let a=0;a<pk.length-1;a++){const i0=pk[a],i1=pk[a+1];let mi=i0+1;for(let i=i0+1;i<i1;i++)if(v[i]<v[mi])mi=i;
    const ref=Math.min(v[i0],v[i1]);if(ref>=mx*0.2&&v[mi]<=ref*0.55)lv.push([mi,v[mi]/ref])}
  LVL.lvn=lv.sort((a,c)=>a[1]-c[1]).slice(0,4).map(q=>px(q[0]));
}
/* ---- önceki günler (NY 18:00 → 18:00): 1 dk mumlarla profil; 1 dk geçmiş yetmezse 5 dk ---- */
function kl(iv,from,to){
  const ms=iv==="1m"?60000:300000;if(!(to>from))return Promise.resolve([]);
  if(srcFor()==="bn"){const reqs=[];
    for(let s=Math.floor(from/ms)*ms;s<to;s+=1500*ms)reqs.push(fetch(BN_REST+"klines?symbol=XAUUSDT&interval="+iv+"&startTime="+s+"&endTime="+(Math.min(to,s+1500*ms)-1)+"&limit=1500")
      .then(r=>r.json()).then(a=>Array.isArray(a)?a:[]).catch(()=>[]));
    return Promise.all(reqs).then(L=>{const o=[];for(const p of L)for(const k of p)o.push({t:+k[0],h:+k[2],l:+k[3],v:+k[5]});return o})}
  return fetch(INFO_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({type:"candleSnapshot",req:{coin:$("coin").value.trim(),interval:iv,startTime:from,endTime:to}})})
    .then(r=>r.json()).then(a=>Array.isArray(a)?a.map(c=>({t:+c.t,h:+c.h,l:+c.l,v:+c.v})):[]).catch(()=>[]);
}
function pdKey(){const n=Date.now();if(n-LVL.kAt>10000){LVL.kAt=n;LVL.d0=lastAt(NYZ,18,0,n)}
  return SYMB+"|"+srcFor()+"|"+$("coin").value.trim()+"|"+S.tick+"|"+LVL.d0}
function loadPrev(){
  const key=pdKey(),now=Date.now();
  if(LVL.pdKey===key||(LVL.pdBusy&&now-LVL.pdAt<30000)||(LVL.pdFail===key&&now-LVL.pdAt<60000))return;
  LVL.pdBusy=true;LVL.pdAt=now;const t=S.tick,d0=LVL.d0,E=[d0];
  for(let i=0;i<6;i++)E.push(lastAt(NYZ,18,0,E[E.length-1]-1));
  Promise.all([kl("1m",Math.max(E[6],now-4990*60000),d0),kl("5m",E[6],d0)]).then(([m1,m5])=>{
    LVL.pdBusy=false;const out=[];
    for(let i=0;i<6;i++){const s=E[i+1],e=E[i];
      let cs=m1.filter(c=>c.t>=s&&c.t<e),f1=Infinity;for(const c of cs)if(c.t<f1)f1=c.t;
      if(!(f1<=s+120000))cs=m5.filter(c=>c.t>=s&&c.t<e);
      let lo=Infinity,hi=-Infinity;for(const c of cs)if(c.v>0){if(c.l<lo)lo=c.l;if(c.h>hi)hi=c.h}
      if(!(hi>=lo))continue;
      const bt=t*Math.max(1,Math.ceil((hi-lo)/t/1500)),kMin=Math.floor(lo/bt+1e-6),v=new Float64Array(Math.floor(hi/bt+1e-6)-kMin+1);
      for(const c of cs){if(!(c.v>0))continue;const a=Math.floor(c.l/bt+1e-6)-kMin,b=Math.floor(c.h/bt+1e-6)-kMin,per=c.v/(b-a+1);for(let k=a;k<=b;k++)v[k]+=per}
      const va=vaOf(v,kMin,bt);if(va)out.push({poc:va.poc,vah:va.vah,val:va.val,tot:va.tot,name:WD.format(new Date(e-3600000))});
    }
    // hafta sonu gibi hacmi çok düşük günler atlanır
    const mx=out.reduce((a,o)=>Math.max(a,o.tot),0);
    if(!out.length){LVL.pdFail=key;return}
    LVL.pd=out.filter(o=>o.tot>=mx*0.3).slice(0,2);LVL.pdKey=key;
  }).catch(()=>{LVL.pdBusy=false;LVL.pdFail=key});
}
/* ---- seviyelerin çizimi (grafik alanı içinde, kırpılmış) ---- */
function drawLevels(R){
  const {PW,HH,y,vTop,vBot,dec}=R,pn=performance.now(),nodesOn=$("nodes").checked,nPd=+$("prevD").value||0;
  if($("absz")&&$("absz").checked)drawZones(R);
  if(nodesOn&&(pn-LVL.at>4000||LVL.key!==SYMB+"|"+S.tick)){LVL.at=pn;LVL.key=SYMB+"|"+S.tick;try{calcNodes()}catch(e){LVL.hvn=[];LVL.lvn=[]}}
  const L=[],add=(p,col,w,dash,lab,al)=>{if(p>=vBot&&p<=vTop)L.push({p,col,w,dash,lab,al})};
  if(nPd&&S.mode==="live"&&!RP.on&&S.tick){
    if(S.ready)loadPrev();
    if(LVL.pdKey===pdKey())LVL.pd.slice(0,nPd).forEach((d,i)=>{const al=i?.55:.9;
      add(d.vah,VA_C,1.2,[4,4],d.name+" VAH",al);add(d.val,VA_C,1.2,[4,4],d.name+" VAL",al);add(d.poc,POC_C,1.6,[9,5],d.name+" POC",al)});
  }
  if(nodesOn&&!self.ND31){for(const p of LVL.hvn)add(p,"#ffa630",1.3,[],"HVN",.9);for(const p of LVL.lvn)add(p,"#3fd0ff",1.2,[6,4],"LVN",.9)}
  if(!L.length)return;
  ctx.save();
  for(const o of L){o.Y=Math.round(y(o.p))+.5;ctx.globalAlpha=o.al;ctx.setLineDash(o.dash);ctx.strokeStyle=o.col;ctx.lineWidth=o.w;
    ctx.beginPath();ctx.moveTo(0,o.Y);ctx.lineTo(PW,o.Y);ctx.stroke()}
  ctx.setLineDash([]);L.sort((a,b)=>a.Y-b.Y);
  // etiketler solda, çizginin hemen üstünde; üst üste binmesin diye aşağı kaydırılır
  ctx.font="bold 10px system-ui";ctx.textAlign="left";let last=-99;
  for(const o of L){const Yc=Math.max(o.Y,last+13);if(Yc>HH-2)break;last=Yc;
    const s=o.lab+" "+o.p.toFixed(dec),w=ctx.measureText(s).width+8;
    ctx.globalAlpha=Math.max(.8,o.al);ctx.fillStyle="rgba(6,10,20,.82)";ctx.fillRect(4,Yc-12,w,13);ctx.fillStyle=o.col;ctx.fillText(s,8,Yc-2)}
  ctx.restore();
}
/* ---- yan panel: fiyat başına delta (oturum) + üstte oturum CVD'si ve son 1 dk delta ---- */
function drawSide(R){
  const {PW,AX,DW,HH,W,rowH,y,vTop,vBot,tick,now}=R,dx=PW+AX;
  ctx.fillStyle="#0b111c";ctx.fillRect(dx,0,DW,HH);
  if(LVL.sdV!==S.trVer){let s=0;for(const e of S.prof.values())s+=e.b-e.s;LVL.sd=s;LVL.sdV=S.trVer}
  const mid=Math.round(dx+DW/2),hw=DW/2-3,g=Math.max(1,Math.ceil(3/rowH)),rows=[];let mx=0;
  for(let k=Math.floor(Math.floor(vBot/tick)/g)*g-g,kE=Math.ceil(vTop/tick)+g;k<=kE;k+=g){
    let d=0,any=false;for(let j=0;j<g;j++){const e=S.prof.get(k+j);if(e){d+=e.b-e.s;any=true}}
    if(any&&d!==0){rows.push([k,d]);const a=Math.abs(d);if(a>mx)mx=a}}
  ctx.fillStyle="rgba(255,255,255,.14)";ctx.fillRect(mid,0,1,HH);
  const gh=g*rowH,txt=gh>=11;ctx.font="10px system-ui";
  for(const [k,d] of rows){
    const yy=y((k+g-1)*tick)-rowH/2,h=Math.max(1,gh-(gh>3?1:0)),w=Math.max(1,Math.abs(d)/mx*hw);
    if(yy>HH||yy+h<0)continue;
    ctx.fillStyle=d>0?"rgba(38,214,106,.85)":"rgba(255,66,88,.85)";ctx.fillRect(d>0?mid+1:mid-w,yy,w,h);
    if(txt&&Math.abs(d)>=mx*0.12){ctx.fillStyle="#e6ebf2";ctx.textAlign=d>0?"right":"left";ctx.fillText((d>0?"+":"-")+fmt(d),d>0?mid-3:mid+4,yy+h/2+3.5)}
  }
  // son 1 dk delta (geçmişe bakarken görünen ana göre)
  const i1=R.pan?lowerBound(S.trades,now+1):S.trades.length;let d1=0;
  for(let i=Math.min(i1,lowerBound(S.trades,now-60000));i<i1;i++){const q=S.trades[i];d1+=q.buy?q.sz:-q.sz}
  ctx.fillStyle="#060a14";ctx.fillRect(dx,0,DW,31);ctx.fillStyle="#1d2636";ctx.fillRect(dx,31,DW,1);
  ctx.textAlign="left";ctx.font="9px system-ui";ctx.fillStyle="#8a95a6";ctx.fillText("CVD",dx+4,12);ctx.fillText("Δ 1dk",dx+4,26);
  ctx.font="bold 11px system-ui";ctx.textAlign="right";
  ctx.fillStyle=LVL.sd>=0?"#26d66a":"#ff4258";ctx.fillText((LVL.sd>=0?"+":"-")+fmt(LVL.sd),W-4,12);
  ctx.fillStyle=d1>=0?"#26d66a":"#ff4258";ctx.fillText((d1>=0?"+":"-")+fmt(d1),W-4,26);
  ctx.fillStyle="#7d8898";ctx.font="10px system-ui";ctx.fillText(rows.length?"delta":"delta · veri yok",W-4,HH-4);
}
/* ---- absorption bölgeleri: aynı fiyatta yoğun agresif işlem var ama fiyat geçemiyor ----
   Tespit kuralı eskisiyle aynı (8 sn, fiyat tutunuyor, büyük işlem eşiğinin 3 katı ya da iceberg);
   artık her zaman çalışır (bölgeler için), uyarı yalnızca Ayarlar → Absorption/Iceberg açıksa verilir. */
detectAbsorption=function(t,px,sz,buy){
  if(!S.tick)return;
  const key=(buy?"a":"b")+Math.round(px/S.tick);
  let w=S.abs.get(key);if(!w){w={list:[],sum:0};S.abs.set(key,w)}
  w.list.push({t,sz});w.sum+=sz;
  while(w.list.length&&w.list[0].t<t-8000){w.sum-=w.list[0].sz;w.list.shift()}
  if(S.abs.size>400)for(const [k,v] of S.abs)if(!v.list.length||v.list[v.list.length-1].t<t-8000)S.abs.delete(k);
  const big=bigThr();if(!isFinite(big))return;
  const held=buy?S.ba===px:S.bb===px;
  if(!held||t-w.list[0].t<1500)return;
  let disp=0;const lv=S.fine&&(buy?S.fine.a:S.fine.b).find(l=>l.px===px);if(lv)disp=lv.sz;
  const dm=Math.max(S.disp.get(key)||0,disp);S.disp.set(key,dm);
  const ice=dm>0&&w.sum>=dm*2.2&&w.sum>=big;
  if(!(w.sum>=big*3||ice))return;
  absZone(t,px,buy?-1:1,w.list[0].t);
  if($("aAbs").checked&&!throttled("abs"+key,t,20000))
    pushEvent({t,px,type:"abs",dir:buy?-1:1,
      text:(ice?"Iceberg ":"Absorption ")+(buy?"(satıcılar tuttu) ":"(alıcılar tuttu) ")+fmt(w.sum)+" @ "+px,short:ice?"ICE":"ABS"});
};
// dir 1: alıcılar satışı emdi (destek), -1: satıcılar alımı emdi (direnç); yakın tespitler tek bölgede birleşir
function absZone(t,px,dir,ts){
  const Z=S.zn||(S.zn=[]),tk=S.tick;
  for(let i=Z.length-1;i>=0;i--){const z=Z[i];
    if(z.dir!==dir||z.br!=null||t-z.t1>90000)continue;
    if(px>=z.lo-2*tk&&px<=z.hi+2*tk&&Math.max(z.hi,px)-Math.min(z.lo,px)<=8*tk){
      z.t1=Math.max(z.t1,t);z.lo=Math.min(z.lo,px);z.hi=Math.max(z.hi,px);z.dirty=true;return}}
  Z.push({t0:ts,t1:t,lo:px,hi:px,dir,br:null,chk:t,dirty:true,v:0,bp:0,sAt:0});
  if(Z.length>80)Z.splice(0,Z.length-80);
}
// kutu: absorption süresi; soluk uzantı: bölge kırılana kadar (destekte 2 tik altı, dirençte 2 tik üstü işlem)
// etiket: bölgede ±1 tik içinde işlem gören toplam hacim | alış yüzdesi (iki tarafın da işlemleri sayılsın diye). Dolgu baloncukların altında, çerçeve ve etiket üstünde.
function drawZones(R){
  const Z=S.zn;if(!Z||!Z.length)return;
  const {PW,x,y,rowH,vTop,vBot,now,tick}=R,pn=performance.now(),m=2*tick;
  if(pn-(LVL.zAt||0)>300){LVL.zAt=pn;const n=S.trades.length;
    for(const z of Z){if(z.br!=null)continue;
      for(let i=lowerBound(S.trades,Math.max(z.chk,z.t1));i<n;i++){const q=S.trades[i];if(z.dir>0?q.px<z.lo-m:q.px>z.hi+m){z.br=q.t;break}}
      if(z.br==null&&n)z.chk=S.trades[n-1].t}}
  for(const z of Z){z.g=null;
    if(z.t0>now||z.lo-tick>vTop||z.hi+tick<vBot)continue;
    const xa=x(z.t0),xb=Math.max(xa+4,x(Math.min(z.t1,now))),xe=z.br!=null?x(Math.min(z.br,now)):PW;
    if(xa>PW||Math.max(xb,xe)<0)continue;
    if(z.dirty&&pn-z.sAt>1000){z.sAt=pn;z.dirty=false;let v=0,b=0;
      for(let i=lowerBound(S.trades,z.t0),n=S.trades.length;i<n;i++){const q=S.trades[i];if(q.t>z.t1)break;
        if(q.px>=z.lo-tick*1.5&&q.px<=z.hi+tick*1.5){v+=q.sz;if(q.buy)b+=q.sz}}
      z.v=v;z.bp=v?b/v*100:0}
    const yt=y(z.hi)-rowH/2,h=Math.max(3,y(z.lo)+rowH/2-yt),col=z.dir>0?"38,214,106":"255,66,88";
    if(xe>xb){ctx.fillStyle="rgba("+col+",.08)";ctx.fillRect(xb,yt,xe-xb,h)}
    ctx.fillStyle="rgba("+col+",.22)";ctx.fillRect(xa,yt,xb-xa,h);
    z.g=[xa,xb,yt,h,col];
  }
}
function zoneTop(R){
  const Z=S.zn;if(!Z||!Z.length)return;const {PW}=R,used=[];
  ctx.save();ctx.font="bold 10px system-ui";ctx.textAlign="left";ctx.lineWidth=1.2;
  for(let k=Z.length-1;k>=0;k--){const z=Z[k];if(!z.g)continue;const [xa,xb,yt,h,col]=z.g;
    ctx.strokeStyle="rgba("+col+",.95)";ctx.strokeRect(Math.round(xa)+.5,Math.round(yt)+.5,Math.max(1,Math.round(xb-xa)-1),Math.max(1,Math.round(h)-1));
    if(!(z.v>0))continue;
    const s=fmt(z.v)+" | "+z.bp.toFixed(0)+"%",w=ctx.measureText(s).width+6,lx=Math.min(Math.max(2,xa),PW-w-2),
      hit=q=>used.some(r=>lx<r[0]+r[2]&&lx+w>r[0]&&q<r[1]+13&&q+13>r[1]);
    // önce kutunun üstü, doluysa altı; ikisi de doluysa etiket çizilmez
    let ly=yt>16?yt-14:yt+h+1;if(hit(ly)){ly=yt+h+1;if(hit(ly))continue}used.push([lx,ly,w]);
    ctx.fillStyle="rgba(6,10,20,.85)";ctx.fillRect(lx,ly,w,13);ctx.fillStyle="rgb("+col+")";ctx.fillText(s,lx+3,ly+10)}
  ctx.restore();
}
// çerçeve ve etiketler baloncuk ve olay işaretlerinden sonra (hâlâ grafik alanı kırpması içinde) çizilir
const _drawPart6=drawPart6;
drawPart6=function(R){_drawPart6(R);if($("absz")&&$("absz").checked)zoneTop(R)};
