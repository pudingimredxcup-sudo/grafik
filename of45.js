"use strict";
/* ===== g50: Temiz görünüme iki işaret geri geldi =====
   1) Yatan büyük emir (hesap of37'de): her yönde yalnızca ekrandaki en büyük, en az 60 sn'dir yerinde duran emir; sağ kenarda kısa çubuk.
      "80 · 16 emir": o fiyatta 80 boyu 16 ayrı emir tutuyor (yalnızca Hyperliquid, tek fiyatlık kademe). ≈ uzaktaki geniş kademe.
      Kapatmak: Ayarlar > Seviyeler > Yatan büyük emirler > Kapalı. L4 duvarları çalışıyorsa onun çubukları çizilir.
   2) Duvar teması sonucu (hesap of28'de): son 45 dakikadaki en çok 2 büyük sonuç; küçükler yalnızca Olaylar listesinde.
      Kapatmak: Ayarlar > Seviyeler > Olay işaretleri. */
const B50={n:new Map(),t:0};
const _handleMsg50=handleMsg;
handleMsg=function(kind,m,t){
  if(kind==="fine"&&m.channel==="l2Book"&&m.data&&m.data.levels&&srcFor()==="hl"){B50.n.clear();B50.t=Date.now();
    for(const L of m.data.levels)for(const l of L)if(l.n>0)B50.n.set((+l.px).toFixed(3),l.n)}
  return _handleMsg50(kind,m,t);
};
function b50Walls(vBot,vTop){
  if(!+$("lqN").value||LQ.S!==S||L4.W.length&&l4On())return [];
  const o=[];for(const side of ["b","a"]){let w=null;
    for(const q of LQ.W){const p=(q.lo+q.hi)/2;if(q.side===side&&p>vBot&&p<vTop&&LQ.at-q.t0>=60000&&q.sz>=LQ.thr*.8&&(!w||q.sz>w.sz))w=q}
    if(w)o.push(w)}
  return o;
}
const _tzDraw50=tzDraw;
tzDraw=function(R){
  _tzDraw50(R);if(R.pan)return;
  const {PW,HH,x,y,vTop,vBot,t0,now}=R,used=(R.tzB||[]).map(d=>[d.X-d.r,d.X+d.r,d.Y-d.r,d.Y+d.r]);
  const put=(s,X,Y,col,L)=>{const w=ctx.measureText(s).width,Xl=X-w,q=L.find(q=>q>12&&q<HH-3&&!used.some(u=>u[0]<X+2&&u[1]>Xl-2&&u[2]<q+3&&u[3]>q-11));
    if(q==null)return false;used.push([Xl,X,q-10,q+2]);tzText(s,Xl,q,col);return true};
  ctx.save();ctx.beginPath();ctx.rect(0,0,PW,HH);ctx.clip();ctx.textAlign="left";ctx.font="bold 10.5px system-ui";
  const W=RP.on?[]:b50Walls(vBot,vTop),mx=Math.max(1e-9,...W.map(w=>w.sz));
  for(const w of W){const c=w.side==="b"?TZ.U:TZ.D,Y=y((w.lo+w.hi)/2),len=PW*(.07+.13*w.sz/mx),n=!w.ap&&Date.now()-B50.t<10000?B50.n.get((w.lo+cfD()).toFixed(3)):0;
    ctx.fillStyle="rgba("+c+",.9)";ctx.fillRect(PW-len,Y-2,len,4);
    put(lqTxt(w)+(n?" · "+n+" emir":w.side==="b"?" alış emri":" satış emri"),PW-4,Y,"rgb("+c+")",[Y-6,Y+14,Y-19,Y+27])}
  if($("showEv").checked){
    const E=[];for(let i=S.events.length-1;i>=0&&E.length<2;i--){const e=S.events[i];if(e.t<now-2700000)break;
      if(e.type==="wc"&&!e.quiet&&e.t<=now&&e.t>=t0&&e.px<vTop&&e.px>vBot)E.push(e)}
    for(const e of E){const X=Math.max(6,Math.min(PW-6,x(e.t))),Y=y(e.px),c=evColor(e);
      ctx.fillStyle=TZ.BG;ctx.beginPath();ctx.arc(X,Y,4.5,0,6.2832);ctx.fill();ctx.strokeStyle=c;ctx.lineWidth=2;ctx.stroke();
      const s="Duvar: "+e.short.toLocaleLowerCase("tr"),w=ctx.measureText(s).width;put(s,Math.min(PW-4,Math.max(w+4,X+w/2)),Y,c,[Y-9,Y+17,Y-22,Y+30])}
  }
  ctx.restore();
};
