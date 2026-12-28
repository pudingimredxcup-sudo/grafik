"use strict";
/* ===== g57: Temiz görünümde küçük delta paneli =====
   Grafiğin hemen altında, mumlarla aynı hizada: yeşil yukarı = o mumda alış fazla, kırmızı aşağı = satış fazla. Sağdaki sayı son mumun deltası.
   Hacim paneliyle aynı veriden gelir (Binance'te geçmiş dakikalar dahil); alış/satış ayrımı bilinmeyen mum boş kalır.
   Noktalar açıkken üstteki delta şeridi gizlenir (aynı bilgi iki kez durmasın), kapatınca geri gelir. */
const DP57=36;
const _vcH57=vcH;
vcH=function(H,p){const r=_vcH57(H,p);return tz()?[r[0]+DP57,r[1]]:r};
function dpDraw(R,TF,A,bw,cw){
  const {W,HH,PW,x}=R,yc=HH+DP57/2+4,hh=DP57/2-6,E=[];let last=null;
  ctx.fillStyle="#26262c";ctx.fillRect(0,HH,W,1);
  for(const [b,e] of A.vb){if(!(e[0]+e[1]>0))continue;const X=x(b*TF+TF/2);if(X<-cw||X>PW+cw)continue;const d=e[0]-e[1];E.push([Math.min(X,PW-bw/2-.5),d]);if(!last||b>last[0])last=[b,d]}
  const s=E.map(e=>Math.abs(e[1])).sort((a,b)=>a-b),mx=s[s.length-1]||0,top=Math.min(mx,Math.max((s[Math.floor(s.length*.95)]||0)*1.3,mx*.12))||1;
  ctx.save();ctx.beginPath();ctx.rect(0,HH+1,PW,DP57-1);ctx.clip();
  ctx.fillStyle="rgba(140,144,156,.35)";ctx.fillRect(0,yc-.5,PW,1);
  for(const [X,d] of E){const h=Math.max(1,Math.min(1,Math.abs(d)/top)*hh);ctx.fillStyle="rgba("+(d>=0?TZ.U:TZ.D)+",.9)";ctx.fillRect(X-bw/2,d>=0?yc-h:yc,bw,h)}
  ctx.restore();
  ctx.textAlign="left";ctx.font="10.5px system-ui";tzText("Delta "+dsLab(TF/1000),6,HH+13,"#8d8f98");
  if(last){ctx.font="bold 11px system-ui";ctx.fillStyle="rgb("+(last[1]>=0?TZ.U:TZ.D)+")";ctx.fillText(dsNum(last[1]),PW+6,yc+4)}
}
const _tzVol57=tzVol;
tzVol=function(R,TF,A,dir,bw,cw){
  try{dpDraw(R,TF,A,bw,cw)}catch(e){console.error("DP",e)}
  _tzVol57({...R,HH:R.HH+DP57,VH:R.VH-DP57},TF,A,dir,bw,cw);
};
setInterval(()=>{const s=z56On()?"none":"",e=$("dS");if(e.style.display!==s){e.style.display=s;drawSig=""}},500);
