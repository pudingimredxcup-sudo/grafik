"use strict";
/* ===== g12: Mum görünümü =====
   Ayarlar > Görünüm > "Fiyat": Çizgi (bid/ask) ya da Mum. Mumlar işlemlerden kurulur (son ~4 sa tam OHLC);
   işlem olmayan dilimlerde kayıt sütunları kullanılır (geçmiş 1 dk mumları ya da defter ortası).
   Mum süresi otomatik (yakınlaştırmaya göre, mum en az ~7 px) ya da sabit. Oluşan son mum sağ kenara kadar büyür. */
const OC={S:null,key:"",at:0,tf:0,list:[]};
const OC_TFS=[5,10,15,30,60,120,300,900,1800,3600,7200,14400].map(s=>s*1000);

(function(){
  const mk=h=>{const l=document.createElement("label");l.innerHTML=h;return l};
  const at=$("pal")&&$("pal").closest("label");
  if(at&&!$("pxSt")){
    const a=mk('Fiyat <select id="pxSt"><option value="line" selected>Çizgi (bid/ask)</option><option value="candle">Mum</option></select>');
    const b=mk('Mum süresi <select id="ocTF"><option value="0" selected>Otomatik</option><option value="15">15 sn</option><option value="60">1 dk</option><option value="300">5 dk</option><option value="900">15 dk</option></select>');
    b.id="ocTFl";at.after(a);a.after(b)}
  const ids=["pxSt","ocTF"];
  try{const o=JSON.parse(localStorage.getItem("of_ui5")||"{}");
    for(const id of ids){const el=$(id);if(el&&(id in o)&&el.querySelector('option[value="'+o[id]+'"]'))el.value=o[id]}}catch(e){}
  const vis=()=>{const l=$("ocTFl");if(l)l.style.display=ocOn()?"":"none"};
  const save=()=>{const o={};for(const id of ids){const el=$(id);if(el)o[id]=el.value}
    try{localStorage.setItem("of_ui5",JSON.stringify(o))}catch(e){}};
  for(const id of ids){const el=$(id);if(el)el.addEventListener("change",()=>{save();vis();OC.key=""})}
  vis();
})();

function ocOn(){const el=$("pxSt");return !!el&&el.value==="candle"}
function ocTF(span,PW){const v=+(($("ocTF")||{}).value)||0;if(v)return v*1000;
  const need=span*7/Math.max(1,PW);for(const t of OC_TFS)if(t>=need)return t;return OC_TFS[OC_TFS.length-1]}

// tFrom'dan bugüne mumlar: işlem olan dilimde işlemler, olmayanda sütunlar
function ocBuild(TF,tFrom){
  const cm=new Map(),tm=new Map(),T=S.trades||[];let pc=null;
  for(const k of S.cols){
    let o,h,l,c;
    if(k.hist){c=k.px;if(c==null)continue;o=pc!=null?pc:c;h=k.hi!=null?Math.max(k.hi,o,c):Math.max(o,c);l=k.lo!=null?Math.min(k.lo,o,c):Math.min(o,c)}
    else{if(k.bb==null||k.ba==null)continue;c=(k.bb+k.ba)/2;o=pc!=null?pc:c;h=Math.max(o,c);l=Math.min(o,c)}
    pc=c;const t=k.hist?k.t-1:k.t;if(t<tFrom)continue;
    const b=Math.floor(t/TF),e=cm.get(b);
    if(!e)cm.set(b,{b,o,h,l,c});else{if(h>e.h)e.h=h;if(l<e.l)e.l=l;e.c=c}
  }
  for(let i=lowerBound(T,tFrom);i<T.length;i++){const q=T[i],b=Math.floor(q.t/TF),e=tm.get(b);
    if(!e)tm.set(b,{b,o:q.px,h:q.px,l:q.px,c:q.px});else{if(q.px>e.h)e.h=q.px;if(q.px<e.l)e.l=q.px;e.c=q.px}}
  const out=[];for(const [b,e] of cm)if(!tm.has(b))out.push(e);for(const e of tm.values())out.push(e);
  return out.sort((p,q)=>p.b-q.b);
}

function ocDraw(R){
  const {PW,HH,x,y,span,t0,now,fpMode}=R;if(fpMode||!ocOn()||!S.cols.length)return;
  const TF=ocTF(span,PW),tFrom=Math.floor(t0/TF)*TF-TF,key=TF+"|"+S.trVer+"|"+S.colVer+"|"+tFrom,pn=performance.now();
  if(OC.S!==S||OC.tf!==TF||(OC.key!==key&&pn-OC.at>150)){OC.S=S;OC.tf=TF;OC.key=key;OC.at=pn;OC.list=ocBuild(TF,tFrom)}
  const L=OC.list;if(!L.length)return;
  const cw=x(TF)-x(0),gap=Math.max(0.5,cw*0.15);
  ctx.save();ctx.beginPath();ctx.rect(0,0,PW,HH);ctx.clip();ctx.setLineDash([]);
  for(const c of L){
    const X0=x(c.b*TF),X1=x(Math.min(c.b*TF+TF,now));if(X1<0||X0>PW)continue;
    let bx0=X0+gap,bx1=Math.min(X0+cw-gap,PW-1);if(bx1-bx0<2){bx0=Math.min(bx0,PW-3);bx1=bx0+2}
    const X=Math.round((bx0+bx1)/2)+.5,yh=y(c.h),yl=y(c.l);if(yl<-5||yh>HH+5)continue;
    const yo=y(c.o),yc=y(c.c),col=c.c>c.o?"38,214,106":c.c<c.o?"255,66,88":"205,212,226";
    ctx.strokeStyle="rgba(0,0,0,.75)";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(X,yh-.5);ctx.lineTo(X,yl+.5);ctx.stroke();
    ctx.strokeStyle="rgb("+col+")";ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(X,yh);ctx.lineTo(X,yl);ctx.stroke();
    const top=Math.round(Math.min(yo,yc)),bh=Math.max(2,Math.round(Math.abs(yc-yo))),L0=Math.round(bx0),w=Math.max(2,Math.round(bx1)-L0);
    ctx.fillStyle="rgba("+col+",.92)";ctx.fillRect(L0,top,w,bh);
    ctx.strokeStyle="rgba(0,0,0,.7)";ctx.lineWidth=1;ctx.strokeRect(L0+.5,top+.5,w-1,bh-1);
  }
  ctx.restore();
}
// mumlar baloncukların üstünde, bid/ask çizgisinin olduğu katmanda
const _drawPart5OC=drawPart5;
drawPart5=function(R){_drawPart5OC(R);try{ocDraw(R)}catch(e){}};
