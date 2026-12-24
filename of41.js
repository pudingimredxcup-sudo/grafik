"use strict";
/* ===== g44: Temiz görünüm (Ayarlar > Görünüm > "Görünüm stili", varsayılan Temiz) =====
   Siyah zemin, her pencerede mum, az sayıda büyük baloncuk, bant olarak HVN / LVN / POC, sağda tek sıra etiket.
   POC altın renkli bant, HVN mavi bant, LVN kesik çerçeveli boş bant. Bant, seviyenin oluştuğu andan son muma kadar uzar; sağında fiyatı yazar.
   Yüzde: o bantta geçen hacmin baskın tarafı (alış/satışı bilinen hacim yarıdan azsa yazılmaz).
   Baloncuk: bir mumda, dar bir fiyat aralığında tek yönde geçen toplam hacim; yalnızca ekrandaki en büyük 7'si, üst üste binmeden.
   VAH/VAL/VWAP, dünkü seviyeler, gamma ve IV ince çizgi: başka bir seviyeye 14 pikselden yakınsa çizilmez, en çok 6 tane.
   Yatan emirler, yan panel ve duvar/HVN testi işaretleri yalnızca Detaylı stilde çizilir; hesapları, sesleri ve olay listesi iki stilde de aynıdır.
   Footprint ve ısı haritası her zaman eski çizimi kullanır. */
const TZ={U:"22,180,134",D:"240,51,106",H:"112,146,222",P:"236,170,36",L:"96,200,220",BG:"#0b0b0d",at:0,key:"",v:null,nAt:0,nKey:"",n:new Map()};
(function(){
  const l=document.createElement("label");
  l.innerHTML='Görünüm stili <select id="tzS"><option value="temiz" selected>Temiz</option><option value="detay">Detaylı</option></select>';
  $("pxSt").closest("label").before(l);const el=$("tzS");
  try{if(localStorage.getItem("of_tz")==="detay")el.value="detay"}catch(e){}
  const st=document.createElement("style");
  st.textContent="body.tmz{--bg:#0b0b0d;--pan:#101013;--ctl:#17171b;--line:#1d1d22;--buy:#16b486;--sell:#f0336a}body.tmz #uW button.on{background:#232329!important}body.tmz #zc.on{display:none}";
  document.head.appendChild(st);
  // delta şeridi aynı renkleri kullansın
  const c=$("dS").getContext("2d"),d=Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype,"fillStyle");
  Object.defineProperty(c,"fillStyle",{get(){return d.get.call(c)},set(v){
    if(typeof v==="string"&&tz())v=v.replace("38,214,106",TZ.U).replace("255,66,88",TZ.D).replace("#26d66a","#16b486").replace("#ff4258","#f0336a").replace("#07090e",TZ.BG);
    d.set.call(c,v)}});
  const ap=()=>{const on=el.value==="temiz";document.body.classList.toggle("tmz",on);if(on)BG=[11,11,13];else buildLUT($("pal").value);drawSig=""};
  el.addEventListener("change",()=>{try{localStorage.setItem("of_tz",el.value)}catch(e){}ap()});
  $("pal").addEventListener("change",ap);ap();
  if(el.value==="temiz"&&$("win").value==="180"){$("win").value="3600";$("win").dispatchEvent(new Event("change"));uTop()}   // açılış penceresi: 1 saat
})();
function tz(){return $("tzS").value==="temiz"&&$("view").value!=="fp"&&!$("heat").checked}
const _vcH44=vcH;
vcH=function(H,p){return tz()?[Math.round(H*(p?.13:.17)),0]:_vcH44(H,p)};
const _ocOn44=ocOn;
ocOn=function(){return tz()?$("pxSt").value!=="line":_ocOn44()};
const _ocTF44=ocTF;
ocTF=function(span,PW){return tz()&&!+$("ocTF").value?Math.max(5000,_ocTF44(span*.66,PW)):_ocTF44(span,PW)};

/* ---- mum başına hacim ve baloncuk adayları ---- */
function tzAgg(R,TF){
  let q=1;const need=14/R.rowH;for(const n of [1,2,5,10,20,50,100,200,500])if((q=n)>=need)break;
  const from=Math.floor(R.t0/TF)*TF,key=TF+"|"+q+"|"+from+"|"+S.trVer+"|"+S.colVer,pn=performance.now();
  if(TZ.v&&TZ.v.S===S&&TZ.v.TF===TF&&TZ.v.q===q&&(TZ.key===key||pn-TZ.at<250))return TZ.v;
  const vb=new Map(),bb=new Map(),T=S.trades,add=(b,x,y,h)=>{let e=vb.get(b);if(!e)vb.set(b,e=[0,0,0]);e[0]+=x;e[1]+=y;e[2]+=h};
  for(let i=lowerBound(T,from);i<T.length;i++){const r=T[i],b=Math.floor(r.t/TF);add(b,r.buy?r.sz:0,r.buy?0:r.sz,0);
    const k=b+"_"+Math.floor(Math.round(r.px/S.tick)/q)+(r.buy?"b":"s");let e=bb.get(k);if(!e)bb.set(k,e={v:0,pv:0,tv:0,buy:r.buy});e.v+=r.sz;e.pv+=r.px*r.sz;e.tv+=r.t*r.sz}
  const tr0=T.length?T[0].t:Infinity;
  for(let c=lowerBound(S.cols,from);c<S.cols.length;c++){const k=S.cols[c];
    if(!k.hist){if(k.t<tr0&&(k.vb||k.vs))add(Math.floor(k.t/TF),k.vb||0,k.vs||0,0);continue}
    const st=k.st||60000,n=Math.max(1,Math.round(st/TF)),v=k.v/n,f=k.bf;
    for(let i=0;i<n;i++){const b=Math.floor((k.t-st+(i+.5)*st/n)/TF);if(f!=null)add(b,v*f,v*(1-f),0);else add(b,0,0,v)}}
  const L=[...bb.values()].sort((a,b)=>b.v-a.v).slice(0,400);for(const e of L){e.p=e.pv/e.v;e.t=e.tv/e.v}
  TZ.key=key;TZ.at=pn;return TZ.v={S,TF,q,vb,L};
}
// seviyenin bölgesindeki hacmin satış payı; alış/satışı bilinen kısım yarıdan azsa null
function tzShare(p,poc){
  const hw=(S.va&&S.va.ph)||7.5*g29(),pn=performance.now(),k0=ndKey()+"|"+S.trVer;
  if(TZ.nKey!==k0&&pn-TZ.nAt>1500||TZ.nT!==S){TZ.nKey=k0;TZ.nAt=pn;TZ.nT=S;TZ.n.clear();TZ.pr=ndProfile()}
  const id=(poc?"P":"")+p;if(TZ.n.has(id))return TZ.n.get(id);
  const P=poc?S.prof:TZ.pr.P,H=poc?S.profH:TZ.pr.H;let b=0,s=0,h=0;
  for(let k=Math.round((p-hw)/S.tick),e=Math.round((p+hw)/S.tick);k<=e;k++){const q=P.get(k);if(q){b+=q.b;s+=q.s}h+=H.get(k)||0}
  const v=b+s>0&&b+s>=h?s/(b+s):null;TZ.n.set(id,v);return v;
}

/* ---- seviyeler ---- */
function tzBands(R){
  const {y,HH,now}=R,out=[],hw=(S.va&&S.va.ph)||7.5*g29(),h=Math.max(7,Math.min(15,Math.abs(y(0)-y(2*hw)))),tn=NOW();
  const free=(Y,g)=>Y>10&&Y<HH-10&&out.every(o=>Math.abs(o.Y-Y)>=g);
  const add=(n,p,c,o,g)=>{const Y=y(p);if(!free(Y,g))return false;out.push({n,p,c,Y,h,o,form:!!(o&&!o.c)});return true};
  if($("showVA").checked&&S.va)add("POC",S.va.poc,TZ.P,null,0);
  if($("nodes").checked&&ND.key===ndKey()){
    const by=(a,b)=>b.s-a.s,old=o=>!(o.born!=null&&o.born>now),fm=$("ndForm").value,
      forming=o=>!o.c&&fm!=="off"&&tn-(o.fs==null?-Infinity:o.fs)>=120000;
    for(const [L,n,c,mx,g] of [[ND.hvn,"HVN",TZ.H,4,30],[ND.lvn,"LVN",TZ.L,3,24]]){let k=0;
      for(const o of L.filter(o=>o.c&&old(o)).sort(by)){if(k>=mx)break;if(add(n,o.p,c,o,g))k++}
      for(const o of L.filter(o=>forming(o)&&old(o)).sort(by).slice(0,1))add(n,o.p,c,o,g)}
  }
  return out;
}
function tzLines(R,B){
  const {y,HH}=R,C=[],ys=B.map(b=>b.Y),out=[],G="170,176,190",Z="150,182,240",W="225,228,235";
  for(const z of g39Zones()){const a=y(z.hi),b=y(z.lo);if(b<4||a>HH-4)continue;const Y=(Math.max(0,a)+Math.min(HH,b))/2;out.push({z,a,b,Y,s:z.lab.split(" · ")[0],c:z.c});}
  if($("showVW").checked&&S.vwNow)C.push(["VWAP",S.vwNow.m,W]);
  if($("showVA").checked&&S.va)C.push(["VAH",S.va.vah,G],["VAL",S.va.val,G]);
  for(const d of pdL())C.push([d.n+" VAH",d.vah,Z],[d.n+" POC",d.poc,Z],[d.n+" VAL",d.val,Z]);
  for(const o of gmLv())C.push([o.n,o.p,/flip/i.test(o.n)?"255,179,0":/call/i.test(o.n)?TZ.D:TZ.U]);
  const iv=R.iv=ivBand();if(iv)C.push(["IV üst",iv.hi,W],["IV alt",iv.lo,W]);
  let n=0;for(const [s,p,c] of C){const Y=y(p);if(n>=6||Y<8||Y>HH-8||ys.some(q=>Math.abs(q-Y)<14))continue;ys.push(Y);out.push({s,p,c,Y});n++}
  return out;
}
/* ---- çizim ---- */
function tzText(s,X,Y,col,a){ctx.lineJoin="round";ctx.lineWidth=3.5;ctx.strokeStyle="rgba(11,11,13,.9)";ctx.strokeText(s,X,Y);ctx.fillStyle=col;ctx.fillText(s,X,Y)}
function tzDraw(R){
  const {W,HH,VH,TA,portrait,now,span,t0,tick,dec,lastPx,rowH,y,vTop,vBot,H}=R,AX=dec>1?56:52,GAP=portrait?62:74,PW=W-AX-GAP;
  const x=t=>PW-(now-t)/span*PW;Object.assign(R,{AX,PW,DW:GAP,x});S.msPx=span/PW;
  let lstep=niceStep(Math.max(tick,46/rowH*tick));if(Math.abs(lstep/tick-Math.round(lstep/tick))>1e-6)lstep*=2;R.lstep=lstep;
  // eski çizim adımlarının arka plan işleri: dünkü seviyeler, HVN/LVN hesabı
  const pn=performance.now();
  if($("nodes").checked&&(pn-LVL.at>4000||LVL.key!==SYMB+"|"+S.tick)){LVL.at=pn;LVL.key=SYMB+"|"+S.tick;try{calcNodes()}catch(e){LVL.hvn=[];LVL.lvn=[]}}
  if(+$("prevD").value&&S.mode==="live"&&!RP.on&&S.ready)loadPrev();
  ctx.fillStyle=TZ.BG;ctx.fillRect(0,0,W,H);
  const B=tzBands(R),L=tzLines(R,B),TF=ocTF(span,PW),A=tzAgg(R,TF),font="system-ui";

  ctx.save();ctx.beginPath();ctx.rect(0,0,PW,HH);ctx.clip();
  // hacim profili: solda, soluk tek renk
  if($("prof").checked&&(S.prof.size||S.profH.size)){
    const g=Math.max(1,Math.ceil(2.5/rowH)),pw=PW*.2,P=[];let mx=0;
    for(let k=Math.floor(Math.floor(vBot/tick)/g)*g,e=Math.ceil(vTop/tick);k<=e;k+=g){let v=0;for(let j=0;j<g;j++){const q=S.prof.get(k+j);if(q)v+=q.b+q.s;v+=S.profH.get(k+j)||0}if(v>mx)mx=v;P.push([k,v])}
    ctx.fillStyle="rgba(140,152,178,.17)";const h=Math.max(1,g*rowH-.6);
    if(mx>0)for(const [k,v] of P)if(v>0)ctx.fillRect(0,y((k+g-1)*tick)-rowH/2,v/mx*pw,h);
  }
  // günün bölgeleri ve ince seviyeler
  for(const o of L){
    if(o.z){ctx.fillStyle="rgba("+o.c+",.055)";ctx.fillRect(0,o.a,PW,o.b-o.a);ctx.fillStyle="rgba("+o.c+",.8)";ctx.fillRect(0,o.a,2.5,o.b-o.a);continue}
    ctx.strokeStyle="rgba("+o.c+",.42)";ctx.lineWidth=1;ctx.setLineDash([2,4]);const Y=Math.round(o.Y)+.5;ctx.beginPath();ctx.moveTo(0,Y);ctx.lineTo(PW,Y);ctx.stroke()}
  ctx.setLineDash([]);
  // HVN / LVN / POC bantları
  for(const b of B){
    const X0=b.o&&b.o.born!=null?Math.max(0,Math.min(PW-34,x(b.o.born))):0,Y0=Math.round(b.Y-b.h/2)+.5,w=PW-X0,h=Math.round(b.h),lvn=b.n==="LVN";b.X0=X0;
    ctx.globalAlpha=b.form?.5:1;ctx.lineWidth=1;
    if(lvn){ctx.fillStyle="rgba("+b.c+",.07)";ctx.fillRect(X0,Y0,w,h);ctx.strokeStyle="rgba("+b.c+",.6)";ctx.setLineDash([4,4])}
    else{ctx.fillStyle="rgba("+b.c+","+(b.n==="POC"?.4:.36)+")";ctx.fillRect(X0,Y0,w,h);ctx.strokeStyle="rgba("+b.c+",.75)"}
    ctx.beginPath();ctx.moveTo(X0,Y0);ctx.lineTo(PW,Y0);ctx.moveTo(X0,Y0+h);ctx.lineTo(PW,Y0+h);if(X0>0){ctx.moveTo(X0+.5,Y0);ctx.lineTo(X0+.5,Y0+h)}ctx.stroke();ctx.setLineDash([]);
    if(b.n==="POC"){ctx.fillStyle="rgba("+b.c+",.95)";ctx.fillRect(X0,Math.round(b.Y)-.5,w,1.5)}
  }
  ctx.globalAlpha=1;
  if($("showCh").checked)drawChartDrawings(x,y,t0,now,PW,HH);
  // güncel fiyat: noktalı çizgi
  const pc=S.lastBuy?TZ.U:TZ.D;ctx.strokeStyle="rgba("+pc+",.8)";ctx.lineWidth=1;ctx.setLineDash([1.5,3]);ctx.beginPath();ctx.moveTo(0,Math.round(y(lastPx))+.5);ctx.lineTo(PW,Math.round(y(lastPx))+.5);ctx.stroke();ctx.setLineDash([]);
  // mumlar (ya da fiyat çizgisi)
  const tFrom=Math.floor(t0/TF)*TF-TF,key=TF+"|"+S.trVer+"|"+S.colVer+"|"+tFrom;
  if(OC.S!==S||OC.tf!==TF||(OC.key!==key&&pn-OC.at>150)){OC.S=S;OC.tf=TF;OC.key=key;OC.at=pn;OC.list=ocBuild(TF,tFrom)}
  const cw=x(TF)-x(0),bw=Math.max(1.5,Math.min(14,cw*.7)),cx=b=>x(b*TF+TF/2),dir=new Map(),CL=OC.list;
  for(const c of CL)dir.set(c.b,c.c>=c.o);
  if(ocOn())for(const c of CL){
    let X=cx(c.b);if(X<-cw||X>PW+cw)continue;X=Math.min(X,PW-bw/2-.5);
    const col="rgb("+(c.c>=c.o?TZ.U:TZ.D)+")",a=y(Math.max(c.o,c.c)),b=y(Math.min(c.o,c.c));
    ctx.fillStyle=col;ctx.fillRect(X-.6,y(c.h),1.2,Math.max(1,y(c.l)-y(c.h)));ctx.fillRect(X-bw/2,a,bw,Math.max(1.5,b-a))}
  else{ctx.strokeStyle="#dfe3ea";ctx.lineWidth=1.6;ctx.lineJoin="round";ctx.beginPath();let s=false;
    for(const c of CL){const X=Math.min(PW,cx(c.b));if(s)ctx.lineTo(X,y(c.c));else{ctx.moveTo(X,y(c.c));s=true}}ctx.stroke()}
  // baloncuklar
  const mn=+$("minb").value||0,bs=+$("bsize").value,V=A.L.filter(e=>e.v>=mn&&e.t>=t0&&e.t<=now&&e.p<vTop&&e.p>vBot),D=[];
  if(V.length>2){
    const ref=V[Math.min(2,V.length-1)].v,cut=ref*.35;
    for(const e of V){if(D.length>=7||e.v<cut)break;
      const r=bs*(6+11*Math.min(1.1,Math.sqrt(e.v/ref))),X=Math.max(r+2,Math.min(PW-r-1,x(e.t))),Y=Math.max(r+2,Math.min(HH-r-2,y(e.p)));
      if(D.some(d=>Math.hypot(d.X-X,d.Y-Y)<d.r+r+2))continue;D.push({X,Y,r,e})}
  }
  const bub=()=>{ctx.textAlign="center";
    for(const {X,Y,r,e} of D){const c=e.buy?TZ.U:TZ.D;
      ctx.beginPath();ctx.arc(X,Y,r,0,6.2832);ctx.fillStyle="rgba(11,11,13,.42)";ctx.fill();ctx.fillStyle="rgba("+c+",.26)";ctx.fill();
      ctx.lineWidth=1.8;ctx.strokeStyle="rgb("+c+")";ctx.stroke();
      const s=e.v>=10&&e.v<1000?String(Math.round(e.v)):fmt(e.v),f=Math.max(9,Math.min(12,r*.68));ctx.font="bold "+f+"px "+font;ctx.fillStyle="#fff";ctx.fillText(s,X,Y+f*.35,2*r-4)}
  };
  R.tzB=D;
  // bant adları: bandın hemen üstünde (baloncuğa denk gelirse altında), solda; baloncuklar en üstte
  ctx.textAlign="left";ctx.font="bold 11px "+font;
  for(const b of B){const q=tzShare(b.p,b.n==="POC"),s=b.n+(b.form?" oluşuyor":""),X=Math.max(6,Math.min(b.X0+5,PW-96)),hit=q=>D.some(d=>d.X-d.r<X+(b.n==="LVN"?30:92)&&d.X+d.r>X&&d.Y-d.r<q+2&&d.Y+d.r>q-10),up=b.Y-b.h/2-4,dn=b.Y+b.h/2+12,Yt=up<12||hit(up)&&!hit(dn)&&dn<HH-3?dn:up;
    ctx.globalAlpha=b.form?.7:1;tzText(s,X,Yt,"rgb("+b.c+")");
    if(q!=null&&b.n!=="LVN"&&Math.abs(q-.5)>=.02){const X2=X+ctx.measureText(s).width+5;tzText("%"+Math.round(Math.max(q,1-q)*100)+(q>.5?" satış":" alış"),X2,Yt,"rgb("+(q>.5?TZ.D:TZ.U)+")")}}
  ctx.globalAlpha=1;bub();ctx.restore();

  // etiket sütunu: önce bantlar, sonra bölgeler ve ince seviyeler (yer yoksa yazılmaz)
  const used=[];ctx.textAlign="left";
  for(const b of B){used.push(b.Y);ctx.fillStyle="rgb("+b.c+")";ctx.fillRect(PW+5,b.Y-6,2,12);ctx.font="bold 11px "+font;ctx.fillText(b.p.toFixed(dec),PW+11,b.Y+4,GAP-13)}
  ctx.font="10px "+font;
  for(const o of L){const Y=Math.max(7,Math.min(HH-6,o.Y));if(used.some(u=>Math.abs(u-Y)<12))continue;used.push(Y);
    ctx.fillStyle="rgba("+o.c+",.55)";ctx.fillRect(PW+5,Y-5,1.5,10);ctx.fillStyle="rgba("+o.c+",.95)";ctx.fillText(o.s.replace(/0DTE /g,"0D "),PW+10,Y+3.5,GAP-12)}
  // fiyat ekseni
  const Yp=Math.max(16,Math.min(HH-16,y(lastPx))),X=PW+GAP;
  ctx.font="11px "+font;ctx.fillStyle="#9a9ca4";
  for(let p=Math.ceil(vBot/lstep)*lstep;p<=vTop;p+=lstep){const Y=y(p);if(Y>9&&Y<HH-5&&Math.abs(Y-Yp)>22)ctx.fillText(p.toFixed(dec),X+4,Y+4,AX-6)}
  ctx.fillStyle="rgb("+pc+")";ctx.beginPath();ctx.moveTo(X-5,Yp);ctx.lineTo(X,Yp-15);ctx.lineTo(W,Yp-15);ctx.lineTo(W,Yp+15);ctx.lineTo(X,Yp+15);ctx.closePath();ctx.fill();
  ctx.fillStyle="#fff";ctx.font="bold 11.5px "+font;ctx.fillText(lastPx.toFixed(dec),X+3,R.pan?Yp+4:Yp-1.5,AX-5);
  if(!R.pan){const s=Math.max(0,Math.ceil((TF-now%TF)/1000)),z=v=>String(v).padStart(2,"0");ctx.font="10.5px "+font;ctx.fillText(s>=3600?Math.floor(s/3600)+":"+z(Math.floor(s%3600/60))+":"+z(s%60):z(Math.floor(s/60))+":"+z(s%60),X+3,Yp+11)}
  tzVol(R,TF,A,dir,bw,cw);
  // arka planda çalışması gereken hesaplar (alarm ve giriş adayı)
  try{dvTick()}catch(e){}try{ecTick()}catch(e){}
  try{if(EC.focus&&EC.focus.st==="cand")ecDraw(R)}catch(e){}
  if(RP.on&&!RP.drag){$("rseek").value=Math.round((RP.clock-RP.t0)/Math.max(1,RP.t1-RP.t0)*1000);$("rtime").textContent=hhmmss(RP.clock)}
}
// alt panel: mum rengiyle hacim, üstünde ince seans CVD çizgisi, altında saat
function tzVol(R,TF,A,dir,bw,cw){
  const {W,HH,VH,PW,H,x,t0,now,span}=R,yb=HH+VH-1,vh=VH-20,E=[];
  ctx.fillStyle="#26262c";ctx.fillRect(0,HH,W,1);
  for(const [b,e] of A.vb){const X=x(b*TF+TF/2);if(X<-cw||X>PW+cw)continue;E.push([b,Math.min(X,PW-bw/2-.5),e[0]+e[1]+e[2]])}
  const s=E.map(e=>e[2]).sort((a,b)=>a-b),mx=s[s.length-1]||0,top=Math.min(mx,Math.max((s[Math.floor(s.length*.95)]||0)*1.4,mx*.3))||1;
  ctx.save();ctx.beginPath();ctx.rect(0,HH+1,PW,VH);ctx.clip();
  for(const [b,X,v] of E){const h=Math.max(1,Math.min(1,v/top)*vh),d=dir.get(b);ctx.fillStyle="rgba("+(d===false?TZ.D:TZ.U)+",.75)";ctx.fillRect(X-bw/2,yb-h,bw,h)}
  let val=null,vy=0;
  if(vcOn()){const P=vcPts(R);
    if(P.length>1){let mn=Infinity,mxv=-Infinity;for(const p of P){if(p[1]<mn)mn=p[1];if(p[1]>mxv)mxv=p[1]}
      const rg=Math.max(mxv-mn,.02*Math.max(Math.abs(mn),Math.abs(mxv)),1e-9),ya=HH+20,yz=yb-6,cy=v=>yz-(v-mn)/rg*(yz-ya);
      ctx.beginPath();let ps=null,lx=-9;for(let i=0;i<P.length;i++){const [t,v,k]=P[i],X=x(t);if(ps===null||k!==ps||t-P[i-1][0]>600000){ctx.moveTo(X,cy(v));ps=k;lx=X;continue}if(X-lx<1&&i<P.length-1)continue;ctx.lineTo(X,cy(v));lx=X}
      ctx.lineJoin="round";ctx.strokeStyle="rgba(11,11,13,.7)";ctx.lineWidth=3.5;ctx.stroke();ctx.strokeStyle="#f2c14e";ctx.lineWidth=1.4;ctx.stroke();val=P[P.length-1][1];vy=cy(val)}}
  ctx.restore();
  ctx.font="10.5px system-ui";ctx.textAlign="left";ctx.fillStyle="#8d8f98";ctx.fillText("Hacim",6,HH+14);
  const wv=ctx.measureText("Hacim").width+16;if(vcOn()){const c=cvSince();ctx.fillStyle="#f2c14e";ctx.fillText("CVD"+(c?" ("+c+"'den beri)":""),wv,HH+14)}
  if(val!=null){ctx.font="bold 11px system-ui";ctx.fillStyle="rgb("+(val>=0?TZ.U:TZ.D)+")";ctx.fillText(cvTxt(val),PW+6,Math.max(HH+14,Math.min(yb-2,vy+4)))}
  // saat
  const st=[5,10,15,30,60,120,300,600,900,1800,3600,7200,10800,21600,43200].map(s=>s*1000).find(s=>s/span*PW>=62)||86400000,tzo=-new Date().getTimezoneOffset()*60000;
  ctx.font="10.5px system-ui";ctx.textAlign="center";ctx.fillStyle="#8d8f98";
  for(let t=Math.ceil((t0+tzo)/st)*st-tzo;t<=now;t+=st){const X=x(t);if(X<18||X>PW+20)continue;const d=new Date(t);
    ctx.fillText(st>=86400000?d.getDate()+"."+String(d.getMonth()+1).padStart(2,"0"):hhmmss(t).slice(0,st<60000?8:5),X,H-4)}
}
const _draw44=draw;
draw=function(dt){
  if(!tz())return _draw44(dt);
  CURR=null;const R={dt};if(drawPrep(R))tzDraw(R);
  try{dsDraw(CURR)}catch(e){console.error(e)}
};
