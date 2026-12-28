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
/* ===== g58: donmuş defter mumları bozmasın; Detaylı görünümden tek dokunuşla sade görünüme =====
   Binance defter akışı susarsa defter açılıştaki fiyatta donuyor, bu eski fiyat her muma iğne olarak ekleniyordu.
   Şimdi defter ortası yalnızca defter canlıyken (son 15 sn'de değişmiş ve işlemlerle uyumlu) muma katılır; değilse mum işlemlerden kurulur.
   Neden: defter sırası kopunca istenen REST anlık görüntüsü bir kez reddedilirse (hız sınırı) bir daha istenmiyordu. Artık 5 sn'de bir yeniden istenir;
   baloncuk geçmişi de daha seyrek istenir ki sınır dolmasın. Ayarlar > Veri > Durum'da "defter canlı / REST" yazar. */
ocBuild=function(TF,tFrom){
  const M=new Map(),T=S.trades||[],n=T.length,tol=3*(S.tick||0);let pc=null,lb=null,la=null,ch=-1/0,j=0,pt=0;
  for(const k of S.cols){
    let o,h,l,c;
    if(k.hist){c=k.px;if(c==null)continue;o=pc!=null&&k.t-pt<180000?pc:c;h=k.hi!=null?Math.max(k.hi,o,c):Math.max(o,c);l=k.lo!=null?Math.min(k.lo,o,c):Math.min(o,c)}
    else{if(k.bb==null||k.ba==null)continue;
      if(k.bb!==lb||k.ba!==la){lb=k.bb;la=k.ba;ch=k.t}
      while(j<n&&T[j].t<=k.t)j++;const q=j?T[j-1]:null;
      if(k.t-ch>15000||k.ba-k.bb>8*S.tick)continue;
      if(q&&q.t>k.t-10000&&(q.px>k.ba+tol||q.px<k.bb-tol))continue;
      o=h=l=c=(k.bb+k.ba)/2}
    pc=c;pt=k.t;const t=k.hist?k.t-1:k.t;if(t<tFrom)continue;
    const b=Math.floor(t/TF),e=M.get(b);
    if(!e)M.set(b,{b,o,h,l,c,t});else{if(h>e.h)e.h=h;if(l<e.l)e.l=l;e.c=c;e.t=t}
  }
  for(let i=lowerBound(T,tFrom);i<n;i++){const q=T[i],p=q.px,b=Math.floor(q.t/TF),e=M.get(b);
    if(!e){M.set(b,{b,o:p,h:p,l:p,c:p,t:q.t,f:1});continue}
    if(p>e.h)e.h=p;if(p<e.l)e.l=p;if(q.t>=e.t-3000){e.c=p;if(q.t>e.t)e.t=q.t}}
  const L=[...M.values()].sort((p,q)=>p.b-q.b);
  for(const e of L){if(e.o>e.h)e.h=e.o;if(e.o<e.l)e.l=e.o}
  for(let i=1;i<L.length;i++){const a=L[i-1],e=L[i];if(e.b-a.b!==1)continue;
    e.o=a.c;if(e.o>e.h)e.h=e.o;if(e.o<e.l)e.l=e.o}
  return L;
};
const FR={ch:0,at:0,n:0,df:0,nu:0};
const _pbGet58=pbGet;pbGet=async function(m){const r=await _pbGet58(m);PB.wait=Math.max(PB.wait,Date.now()+2200);return r};
const _bnDiff58=bnDiff;bnDiff=function(d,g){FR.df=Date.now();return _bnDiff58(d,g)};
const _srcLabel58=srcLabel;srcLabel=function(){return _srcLabel58()+(srcFor()==="bn"?" · defter "+(Date.now()-FR.df<5000?"canlı":"REST"):"")};
setInterval(()=>{
  if(SYMB!=="XAUUSD"||srcFor()!=="bn"||S.mode!=="live"||RP.on||!S.ready||!BN.ok||document.hidden||S.bb==null)return;
  const t=Date.now();
  if(BN.lastU==null){PB.wait=Math.max(PB.wait,t+3000);if(!FR.nu)FR.nu=t;if(t-FR.nu>=5000&&t-FR.at>=5000){FR.at=t;FR.n++;bnSnap(BN.gen)}return}FR.nu=0;
  const T=S.trades,q=T[T.length-1],F=S.fine,m=5*S.tick;
  if(q&&t-q.t<10000&&F&&F.a[0]&&F.b[0]&&(q.px>+F.a[0].px+m||q.px<+F.b[0].px-m))FR.ch++;else FR.ch=0;
  if(FR.ch<5||t-FR.at<10000)return;
  FR.ch=0;FR.at=t;FR.n++;BN.lastU=null;BN.synced=false;BN.buf=[];bnSnap(BN.gen);
},1000);
(function(){
  const b=$("nkB"),old=b.onclick;
  b.onclick=()=>{if(tz())return old();
    if($("heat").checked){$("heat").checked=false;$("heat").dispatchEvent(new Event("change"))}
    if($("view").value==="fp"){$("view").value="map";$("view").dispatchEvent(new Event("change"))}
    $("tzS").value="temiz";$("tzS").dispatchEvent(new Event("change"));if(!Z56.on)old();drawSig=""};
  const st=document.createElement("style");st.textContent="body.dty #nkB{display:block!important;left:8px;right:auto;background:#0b0b0d}";document.head.append(st);
  setInterval(()=>{const d=!tz()&&S.mode==="live"&&!RP.on&&$("view").value!=="fp",o=Z56.on&&tz();
    document.body.classList.toggle("dty",d);if(b.classList.contains("on")!==o){b.classList.toggle("on",o);b.setAttribute("aria-pressed",o)}},300);
})();
