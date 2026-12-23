"use strict";
/* ===== g42: IV bandı (günün beklenen aralığı) =====
   Gün açılışı (NY 18:00) ± açılış × IV/100 / √252. IV: Nasdaq için VXN, altın için GVZ; bir önceki günün kapanışı, iv.json'dan.
   iv.json'u .github/workflows/iv.yml hafta içi FRED'den yeniler. Band fiyatın uygulamadaki ölçeğindedir (CFD değil).
   Bu bir olasılık: son 500 günde band içinde kapanış Nasdaq %78, altın %72; hiç değmeden geçen gün %60 ve %47. */
const IV={j:null,at:0,key:"",o:null,oAt:0,C:"#f2f5fb"};
(function(){
  const l=document.createElement("label");l.className="ck";
  l.innerHTML='<input id="ivB" type="checkbox" checked><span>IV bandı (beklenen aralık)<br><small id="ivN"></small></span>';
  const p=$("prevD").closest("label");p.after(l);
  try{$("ivB").checked=localStorage.getItem("of_iv")!=="0"}catch(e){}
  $("ivB").addEventListener("change",()=>{try{localStorage.setItem("of_iv",$("ivB").checked?"1":"0")}catch(e){}});
})();
function ivLoad(){
  const n=performance.now();if(IV.at&&n-IV.at<(IV.j?3600000:60000))return;IV.at=n;
  const q="iv.json?t="+Math.floor(Date.now()/600000),g=u=>fetch(u).then(r=>r.ok?r.json():Promise.reject());
  g("https://raw.githubusercontent.com/pudingimredxcup-sudo/grafik/main/"+q).catch(()=>g(q)).then(j=>{if(j&&j.ndx&&j.au)IV.j=j}).catch(()=>{});
}
// gün açılışı: oturumun ilk mumunun açılış fiyatı
function ivOpen(){
  const key=pdKey(),n=performance.now();if(IV.key!==key){IV.key=key;IV.o=null;IV.oAt=0}
  if(IV.o!=null||IV.oAt&&n-IV.oAt<20000)return;IV.oAt=n;
  const a=LVL.d0,b=a+15*60000;
  (srcFor()==="bn"?fetch(BN_REST+"klines?symbol=XAUUSDT&interval=1m&startTime="+a+"&endTime="+b+"&limit=15").then(r=>r.json()).then(k=>+k[0][1])
    :fetch(INFO_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({type:"candleSnapshot",req:{coin:$("coin").value.trim(),interval:"1m",startTime:a,endTime:b}})}).then(r=>r.json()).then(k=>+k[0].o))
    .then(o=>{if(IV.key===key&&o>0)IV.o=o}).catch(()=>{});
}
function ivBand(){
  if(!$("ivB").checked||S.mode!=="live"||RP.on||!S.tick)return null;
  ivLoad();ivOpen();
  const wd=new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",weekday:"short"}).format(new Date(LVL.d0));
  const e=IV.j&&IV.j[SYMB==="XAUUSD"?"au":"ndx"];if(!e||!(e.v>0)||IV.o==null||wd==="Fri"||wd==="Sat")return null;
  const age=(LVL.d0-Date.parse(e.d+"T21:00:00Z"))/86400000;if(age>12)return null;   // çok eskiyse çizilmez
  const u=IV.o*e.v/100/Math.sqrt(252);
  const t=(SYMB==="XAUUSD"?"GVZ ":"VXN ")+e.v.toFixed(2)+" ("+e.d.slice(8)+"."+e.d.slice(5,7)+") · "+(IV.o-u).toFixed(decimals(S.tick))+"–"+(IV.o+u).toFixed(decimals(S.tick));
  if($("ivN").textContent!==t)$("ivN").textContent=t;
  return {hi:IV.o+u,lo:IV.o-u,old:age>5};
}
const _drawLevels42=drawLevels;
drawLevels=function(R){
  _drawLevels42(R);
  const b=R.iv=ivBand();if(!b)return;
  const {PW,HH,y,vTop,vBot,dec}=R;R.ivV=false;ctx.save();ctx.font="bold 10px system-ui";ctx.strokeStyle=IV.C;ctx.lineWidth=2;ctx.globalAlpha=.85;
  for(const [n,p] of [["IV üst",b.hi],["IV alt",b.lo]]){if(p<vBot||p>vTop)continue;R.ivV=true;
    const Y=Math.round(y(p)),s=n+" "+p.toFixed(dec)+(b.old?" · eski veri":""),w=ctx.measureText(s).width+8;
    ctx.beginPath();ctx.moveTo(0,Y);ctx.lineTo(PW,Y);ctx.stroke();
    const Yc=lbPut(R,4,w,Y);if(Yc<HH-2)lbAdd(R,s,4,w,Yc,IV.C,1)}
  ctx.restore();
};
// iki sınır da ekranda değilse: yakın olanı, kendi kenarındaki ilk boş satırda
const _drawPart8_42=drawPart8;
drawPart8=function(R){
  const b=R.iv,{PW,HH,vTop,dec,fpMode}=R;
  if(!b||R.ivV||R.pan)return _drawPart8_42(R);
  const used=[],fr=CanvasRenderingContext2D.prototype.fillRect;
  ctx.fillRect=function(x,Y,w,h){if(h>=13&&h<=18&&w<PW&&Math.abs(x+w-PW)<2)used.push(Y);return fr.apply(ctx,arguments)};
  try{_drawPart8_42(R)}finally{delete ctx.fillRect}
  const p=R.lastPx;if(p==null)return;
  const up=Math.abs(b.hi-p)<=Math.abs(p-b.lo),q=up?b.hi:b.lo,top=q>vTop;
  let i=0,Y;do{Y=top?17*i:HH-(fpMode?48:16)-17*i;i++}while(i<7&&used.some(u=>Math.abs(u-Y)<15));
  const t=(top?"▲ ":"▼ ")+(up?"IV üst ":"IV alt ")+q.toFixed(dec)+" · "+Math.abs(q-p).toFixed(dec)+" ("+(up?"alt ":"üst ")+(up?b.lo:b.hi).toFixed(dec)+")"+(b.old?" eski":"");
  ctx.save();ctx.font="bold 10px system-ui";ctx.textAlign="left";const w=ctx.measureText(t).width+10;
  ctx.fillStyle="rgba(4,5,8,.86)";ctx.fillRect(PW-w,Y,w,16);ctx.fillStyle=IV.C;ctx.fillText(t,PW-w+5,Y+12);ctx.restore();
};
