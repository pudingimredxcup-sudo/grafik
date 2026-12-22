"use strict";
/* ===== g33: çizim tabanı =====
   of05/06/08/09/16'daki temel çizim adımlarının sade hali; of17 ve sonrası bunların üstüne kurulur (o yüzden burada yüklenir).
   - Ekranda değişen bir şey yoksa yeniden çizilmez (telefon ısınmaz, pil gitmez); dokunurken tam hız.
   - Seviye etiketleri birbirinin, mumların ve baloncukların altında kalmaz.
   - Ekran dışındaki POC/VAH/VAL/VWAP fiyat eksenini kapatmaz: üst/alt kenarda tek satır, yakından uzağa.
   - Tek fiyat etiketi (alış/satış fiyatı çizgilerde zaten var); yan panel dar, başlıksız. */
let drawT=0,drawSig="",drawAnim=false,CURR=null;
function frameSig(){return S.trVer+"|"+S.colVer+"|"+S.bb+"|"+S.ba+"|"+S.half+"|"+S.center+"|"+S.viewT+"|"+winSec()+"|"+cvEl.clientWidth+"|"+cvEl.clientHeight+"|"+S.mode}
frame=function(ts){
  requestAnimationFrame(frame);
  const el=ts-drawT,busy=RP.on||ptrs.size>0;
  if(!busy&&el<30)return;                                             // en çok ~30 kare/sn
  if(!busy&&!drawAnim&&el<250&&frameSig()===drawSig)return;           // değişiklik yoksa saniyede 4
  const dt=drawT?Math.min(200,el):16;drawT=ts;lastF=ts;
  fpsE+=((1000/Math.max(1,dt))-fpsE)*0.05;
  const c0=S.center,h0=S.half;
  try{if(RP.on)replayTick(dt);draw(dt)}catch(e){console.error(e)}
  drawAnim=S.tick!=null&&(Math.abs(S.center-c0)>S.tick*0.02||Math.abs(S.half-h0)>0.02);
  drawSig=frameSig();
};

/* ---- etiketler: ortak yer listesi (R.lb), en son çizim (R.labs) ---- */
function lbPut(R,x0,w,Y){const B=R.lb||(R.lb=[]);let yc=Math.max(14,Y);
  for(let k=0;k<10;k++){const h=B.find(b=>x0<b[0]+b[1]&&x0+w>b[0]&&Math.abs(yc-b[2])<15);if(!h)break;yc=h[2]+15}
  B.push([x0,w,yc]);return yc}
function lbAdd(R,s,x0,w,Y,col,al){(R.labs||(R.labs=[])).push([s,x0,w,Y,col,al])}
function lbDraw(R){if(!R.labs)return;ctx.save();ctx.font="bold 10px system-ui";ctx.textAlign="left";
  for(const [s,x0,w,Y,col,al] of R.labs){ctx.globalAlpha=al;ctx.fillStyle="rgba(4,5,8,.86)";ctx.fillRect(x0,Y-12,w,14);ctx.fillStyle=col;ctx.fillText(s,x0+4,Y-1.5)}ctx.restore()}
chip=function(x0,y0,text,border){
  ctx.font="bold 10px system-ui";const w=ctx.measureText(text).width+8;
  if(CURR)y0=lbPut(CURR,x0,w,Math.max(24,y0+4))-4;
  ctx.fillStyle="rgba(8,12,24,.94)";ctx.strokeStyle=border;ctx.lineWidth=1.3;
  ctx.beginPath();if(ctx.roundRect)ctx.roundRect(x0,y0-8,w,16,4);else ctx.rect(x0,y0-8,w,16);ctx.fill();ctx.stroke();
  ctx.fillStyle="#fff";ctx.textAlign="left";ctx.fillText(text,x0+4,y0+3.5);
};

/* ---- ölçü ve ölçek ---- */
drawPrep=function(R){
  let {dt}=R;CURR=R;
  const st=$("stage"),dpr=Math.min(2.5,window.devicePixelRatio||1);
  const W=st.clientWidth,H=st.clientHeight;
  if(cvEl.width!==Math.round(W*dpr)||cvEl.height!==Math.round(H*dpr)){cvEl.width=Math.round(W*dpr);cvEl.height=Math.round(H*dpr)}
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.fillStyle=rgba(BG);ctx.fillRect(0,0,W,H);
  if(!S.cols.length||S.tick==null){
    ctx.fillStyle="#8b95a5";ctx.font="13px system-ui";ctx.textAlign="center";
    ctx.fillText(S.mode?"Veri yükleniyor…":"Bağlı değil",W/2,H/2);return false;
  }
  const portrait=W<620,fpMode=$("view").value==="fp";
  const DW=Math.round(portrait?Math.max(58,W*0.155):Math.min(130,W*0.13)),AX=50,PW=W-DW-AX;
  const TA=16,[VH,CH]=vcH(H,portrait),HH=H-VH-CH-TA;
  $("zoom").style.bottom=(VH+CH+TA+26)+"px";$("zoom").style.left=(PW/2)+"px";
  // sağa-sola kaydırma: S.viewT doluysa ekranın sağ kenarı o andır (geçmişe bakış), boşsa canlı
  const rnow=NOW(),pan=S.viewT!=null&&S.viewT<rnow,now=pan?S.viewT:rnow,win=winSec()*1000;
  const span=Math.min(win,Math.max(15000,rnow-S.firstT)),t0=now-span;S.msPx=span/PW;
  const x=t=>PW-(now-t)/span*PW,tick=S.tick,dec=decimals(tick),lastPx=S.last!=null?S.last:(S.bb+S.ba)/2;
  // otomatik ölçek
  const c0=Math.max(0,lowerBound(S.cols,t0)-1),c1=pan?Math.min(S.cols.length,lowerBound(S.cols,now)+1):S.cols.length;
  let pmin=Infinity,pmax=-Infinity;
  for(let c=c0;c<c1;c++){const k=S.cols[c];
    if(k.hist){if(k.t<t0)continue;if(k.lo<pmin)pmin=k.lo;if(k.hi>pmax)pmax=k.hi}
    else{if(k.bb<pmin)pmin=k.bb;if(k.ba>pmax)pmax=k.ba}}
  const ti0=lowerBound(S.trades,t0);
  for(let i=ti0;i<S.trades.length;i++){if(pan&&S.trades[i].t>now)break;const p=S.trades[i].px;if(p<pmin)pmin=p;if(p>pmax)pmax=p}
  if(S.center==null){S.center=lastPx;S.target=lastPx}
  const ease=1-Math.pow(0.85,dt/16.7);
  if(S.autoZoom){
    const want=Math.max(22,((pmax-pmin)/2)/tick*1.3+8);
    S.half+=(Math.min(HMAX,want)-S.half)*ease*0.6;S.target=(pmax+pmin)/2;
  }else if(S.autoCenter){if(Math.abs(lastPx-S.target)>S.half*tick*0.35)S.target=lastPx}
  if(S.autoCenter||S.autoZoom)S.center+=(S.target-S.center)*ease;
  const center=S.center,half=S.half,rowH=HH/(2*half);S.rowH=rowH;
  const y=p=>HH/2-(p-center)/tick*rowH,vTop=center+half*tick,vBot=center-half*tick;
  Object.assign(R,{rnow,pan,st,dpr,W,H,portrait,fpMode,DW,AX,PW,TA,VH,CH,HH,now,win,span,t0,x,tick,dec,lastPx,c0,c1,pmin,pmax,ti0,ease,center,half,rowH,y,vTop,vBot});return true;
};
// geçmişe bakarken saat, "Canlıya dön" düğmesinde yazar; grafikteki kutu çizilmez (ısı haritası açıkken eski hali)
const _dp1g33=drawPart1;
drawPart1=function(R){const p=R.pan;if(!($("heat")&&$("heat").checked))R.pan=false;try{_dp1g33(R)}finally{R.pan=p}};
const _dp7g33=drawPart7;
drawPart7=function(R){lbDraw(R);_dp7g33(R)};

/* ---- baloncuklar: kalabalık olmasın diye yalnızca ekrandaki en büyükler (mumda 24, çizgide 140) ---- */
drawPart5=function(R){
  const {dpr,fpMode,PW,HH,now,win,span,t0,x,dec,c0,c1,rowH,y}=R,mum=!!(self.ocOn&&ocOn());
  const slot=SLOTS.find(s=>s>=span/(PW/10))||300000,vslot=(+$("vbar").value*1000)||VSLOTS.find(s=>s>=span/(PW/4))||14400000;
  if((GR.ver!==S.trVer&&now-GR.at>80)||slot!==GR.slot||vslot!==GR.vslot){regroup(slot,vslot,now-win-60000);GR.at=now}
  if(!fpMode){
    const minb=+$("minb").value||0,bs=+$("bsize").value,style=$("bstyle").value,lim=mum?12:140;
    const rMax=Math.max(12,Math.min(30,PW/11))*bs,ref=GR.ref||1,labels=[],vis=GR.list.filter(g=>g.t>=t0-slot&&g.t<=now&&g.v>=minb);
    const cut=vis.length>lim?vis.map(g=>g.v).sort((a,b)=>b-a)[lim-1]:0;
    ctx.globalAlpha=mum?.8:1;
    for(const g of vis){
      if(g.v<cut)continue;const X=x(g.t),Y=y(g.px);if(Y<-30||Y>HH+30)continue;
      const r=Math.round(Math.min(rMax,Math.max(2,4.5*bs*Math.sqrt(g.v/ref)))*(mum?1.5:2))/2,s=sprite(r,Math.round(g.b/g.v*10),style,dpr);
      ctx.drawImage(s.c,X-s.off,Y-s.off,s.size,s.size);
      if(r>=12)labels.push([X,Y,g.v]);
    }
    ctx.globalAlpha=1;ctx.font="bold 10px system-ui";ctx.textAlign="center";ctx.fillStyle="#fff";ctx.shadowColor="rgba(0,0,0,.95)";ctx.shadowBlur=3;
    for(const [X,Y,v] of labels)ctx.fillText(fmt(v),X,Y+3.5);
    ctx.shadowBlur=0;
  }
  if(!fpMode&&rowH>=1.2&&S.bb!=null&&!mum)drawBA(c0,c1,x,y,PW,dec,rowH);Object.assign(R,{slot,vslot});
};

/* ---- fiyat ekseni ---- */
drawPart8=function(R){
  const {fpMode,AX,PW,HH,dec,lastPx,y,vTop,vBot,lstep,showVA,showVW}=R,tg=[];
  ctx.fillStyle="#0a0f1a";ctx.fillRect(PW,0,AX,HH);
  if(showVA&&S.va)tg.push(["VAH",S.va.vah,VA_C,"#120a2a"],["VAL",S.va.val,VA_C,"#120a2a"],["POC",S.va.poc,POC_C,"#fff"]);
  if(showVW&&S.vwNow)tg.push(["VWAP",S.vwNow.m,VW_C,"#000"]);
  const all=tg.filter(g=>isFinite(g[1])).map(([name,p,bg,fg])=>{const Y=y(p);return {name,p,bg,fg,Y,off:Y<0?-1:Y>HH?1:0}}),tags=all.filter(t=>!t.off);
  tags.push({name:null,p:lastPx,bg:S.lastBuy?"#14a355":"#dc3048",fg:"#fff",Y:y(lastPx)});
  tags.sort((a,b)=>a.Y-b.Y);
  for(const t of tags)t.Yc=Math.min(HH-9,Math.max(9,t.Y));
  for(let i=1;i<tags.length;i++)if(tags[i].Yc<tags[i-1].Yc+19)tags[i].Yc=tags[i-1].Yc+19;
  for(let i=tags.length-1;i>=0;i--){const lim=i===tags.length-1?HH-9:tags[i+1].Yc-19;if(tags[i].Yc>lim)tags[i].Yc=lim}
  ctx.fillStyle="#9aa6b5";ctx.font="11px system-ui";ctx.textAlign="left";
  for(let p=Math.ceil(vBot/lstep)*lstep;p<=vTop;p+=lstep){const Y=y(p);if(Y>8&&Y<HH-4&&tags.every(t=>Math.abs(Y-t.Yc)>14))ctx.fillText(p.toFixed(dec),PW+5,Y+4)}
  for(const t of tags){
    ctx.fillStyle=t.bg;ctx.beginPath();if(ctx.roundRect)ctx.roundRect(PW+1,t.Yc-9,AX-3,18,3);else ctx.rect(PW+1,t.Yc-9,AX-3,18);ctx.fill();
    ctx.fillStyle=t.fg;ctx.font="bold 11px system-ui";ctx.textAlign="left";ctx.fillText(t.p.toFixed(dec),PW+5,t.Yc+4);
    if(t.name){ctx.font="bold 10px system-ui";const w=ctx.measureText(t.name).width+8;
      ctx.fillStyle="rgba(4,5,8,.82)";ctx.fillRect(PW-w-2,t.Yc-7,w,14);ctx.fillStyle=t.bg;ctx.textAlign="right";ctx.fillText(t.name,PW-6,t.Yc+4)}
  }
  // ekran dışındaki seviyeler
  for(const s of [-1,1]){const L=all.filter(t=>t.off===s).sort((a,b)=>Math.abs(a.p-lastPx)-Math.abs(b.p-lastPx));if(!L.length)continue;
    const Yb=s<0?0:HH-(fpMode?48:16),it=[];let w=18;ctx.font="bold 10px system-ui";ctx.textAlign="left";
    for(const t of L){const q=t.name+" "+t.p.toFixed(dec),z=ctx.measureText(q).width+10;if(w+z>PW-4)break;it.push([q,z,t.bg]);w+=z}
    ctx.fillStyle="rgba(4,5,8,.86)";ctx.fillRect(PW-w,Yb,w,16);let X=PW-w+5;
    ctx.fillStyle="#9aa6b5";ctx.fillText(s<0?"▲":"▼",X,Yb+12);X+=13;for(const [q,z,c] of it){ctx.fillStyle=c;ctx.fillText(q,X,Yb+12);X+=z}}
  Object.assign(R,{tg,tags});
};

/* ---- önceki gün seviyeleri (etiketler ortak listeden) ---- */
drawLevels=function(R){
  const {PW,HH,y,vTop,vBot,dec}=R,pn=performance.now(),nodesOn=$("nodes").checked,nPd=+$("prevD").value||0;
  if($("absz")&&$("absz").checked)drawZones(R);
  if(nodesOn&&(pn-LVL.at>4000||LVL.key!==SYMB+"|"+S.tick)){LVL.at=pn;LVL.key=SYMB+"|"+S.tick;try{calcNodes()}catch(e){LVL.hvn=[];LVL.lvn=[]}}
  if(!(nPd&&S.mode==="live"&&!RP.on&&S.tick))return;
  if(S.ready)loadPrev();
  if(LVL.pdKey!==pdKey())return;
  const L=[],add=(p,col,w,dash,lab,al)=>{if(p>=vBot&&p<=vTop)L.push({p,col,w,dash,lab,al,Y:Math.round(y(p))+.5})};
  LVL.pd.slice(0,nPd).forEach((d,i)=>{const al=i?.55:.9;
    add(d.vah,VA_C,1.2,[4,4],d.name+" VAH",al);add(d.val,VA_C,1.2,[4,4],d.name+" VAL",al);add(d.poc,POC_C,1.6,[9,5],d.name+" POC",al)});
  ctx.save();ctx.font="bold 10px system-ui";L.sort((a,b)=>a.Y-b.Y);
  for(const o of L){ctx.globalAlpha=o.al;ctx.setLineDash(o.dash);ctx.strokeStyle=o.col;ctx.lineWidth=o.w;ctx.beginPath();ctx.moveTo(0,o.Y);ctx.lineTo(PW,o.Y);ctx.stroke();
    const s=o.lab+" "+o.p.toFixed(dec),w=ctx.measureText(s).width+8,Yc=lbPut(R,4,w,o.Y);if(Yc<HH-2)lbAdd(R,s,4,w,Yc,o.col,Math.max(.8,o.al))}
  ctx.restore();
};

/* ---- yan panel: fiyat başına seans deltası ---- */
drawSide=function(R){
  const {PW,AX,DW,HH,W,rowH,y,vTop,vBot,tick}=R,dx=PW+AX;
  ctx.fillStyle="#0b111c";ctx.fillRect(dx,0,DW,HH);
  const mid=Math.round(dx+DW/2),hw=DW/2-3,g=Math.max(1,Math.ceil(3/rowH)),rows=[];let mx=0;
  for(let k=Math.floor(Math.floor(vBot/tick)/g)*g-g,kE=Math.ceil(vTop/tick)+g;k<=kE;k+=g){
    let d=0,any=false;for(let j=0;j<g;j++){const e=S.prof.get(k+j);if(e){d+=e.b-e.s;any=true}}
    if(any&&d!==0){rows.push([k,d]);const a=Math.abs(d);if(a>mx)mx=a}}
  ctx.fillStyle="rgba(255,255,255,.14)";ctx.fillRect(mid,0,1,HH);
  const gh=g*rowH,txt=gh>=11,mn=rows.map(r=>Math.abs(r[1])).sort((a,b)=>b-a)[5]||0;ctx.font="10px system-ui";
  for(const [k,d] of rows){
    const yy=y((k+g-1)*tick)-rowH/2,h=Math.max(1,gh-(gh>3?1:0)),w=Math.max(1,Math.abs(d)/mx*hw);
    if(yy>HH||yy+h<0)continue;
    ctx.fillStyle=d>0?"rgba(38,214,106,.85)":"rgba(255,66,88,.85)";ctx.fillRect(d>0?mid+1:mid-w,yy,w,h);
    if(txt&&Math.abs(d)>=Math.max(mn,mx*0.12)){ctx.fillStyle="#e6ebf2";ctx.textAlign=d>0?"right":"left";ctx.fillText((d>0?"+":"-")+fmt(d),d>0?mid-3:mid+4,yy+h/2+3.5)}
  }
  const s=rows.length?"delta":"veri yok";ctx.textAlign="right";const w=ctx.measureText(s).width+6;
  ctx.fillStyle="rgba(4,5,8,.86)";ctx.fillRect(W-w-2,HH-15,w+2,15);ctx.fillStyle="#8b95a5";ctx.fillText(s,W-4,HH-4);
};
