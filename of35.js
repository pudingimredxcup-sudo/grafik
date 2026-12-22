"use strict";
/* ===== g36: hacim ve CVD tek panelde =====
   Altta iki ayrı panel yerine tek panel: soluk alış/satış çubukları tabanda, seans CVD'si üstünde sarı çizgi.
   İki ölçek birbirinden bağımsızdır; sağda yalnızca CVD'nin güncel değeri yazar. Kazanılan yer fiyata gider.
   Eski iki panelli görünüm: Ayarlar > Görünüm > Hacim ve CVD > Ayrı paneller.
   Ayrıca kaydedici verisi küçük parçalarla iner, inmeyen parça bir kez daha istenir (yavaş bağlantıda CVD eksik kalıyordu). */
(function(){
  const at=$("side").closest("label"),l=document.createElement("label");
  l.innerHTML='Hacim ve CVD <select id="vcM"><option value="1" selected>Tek panel</option><option value="2">Ayrı paneller</option></select>';
  at.before(l);const el=$("vcM");
  try{const v=localStorage.getItem("of_vcM");if(v==="1"||v==="2")el.value=v}catch(e){}
  el.addEventListener("change",()=>{try{localStorage.setItem("of_vcM",el.value)}catch(e){}drawSig=""});
})();
function vcOn(){return $("vcM").value==="1"}
// [hacim yüksekliği, CVD yüksekliği]: drawPrep (of16b) kullanır
function vcH(H,portrait){return vcOn()?[Math.round(H*(portrait?.15:.2)),0]:[Math.round(H*(portrait?.12:.16)),Math.round(H*(portrait?.09:.12))]}
// görünen aralıktaki seans CVD noktaları [t, değer, oturum]; 4 saatten eskisi sütunlardan
function vcPts(R){
  const {now,t0}=R,T=S.trades,e=R.pan?Math.min(T.length,lowerBound(T,now+1)):T.length,tS=T.length?T[0].t:Infinity,P=[];
  for(let i=lowerBound(S.cols,t0);i<S.cols.length;i++){const k=S.cols[i];if(k.t>=tS||k.t>now)break;if(k.cv!=null)P.push([k.t,k.cv,k.cs])}
  for(let i=lowerBound(T,Math.max(t0,tS));i<e;i++){const q=T[i];if(q.sc!=null)P.push([q.t,q.sc,q.ss])}
  if(!R.pan&&S.cvC!=null)P.push([now,sessCvd(),cvNew()?Infinity:S.cvC]);
  return P;
}
function vcDraw(R){
  const {W,PW,VH,TA,HH,now,t0,x,vslot,c0,c1}=R,y0=HH,yb=y0+VH-2,bh=Math.round((VH-18)*.4),cl=X=>Math.max(0,Math.min(PW,X));
  ctx.fillStyle="#07090e";ctx.fillRect(0,y0,W,VH+TA);ctx.fillStyle="#1d2636";ctx.fillRect(0,y0,W,1);
  // hacim: seyrek büyük çubuk ölçeği ezmesin diye tavan, en büyük %10'un biraz üstünde
  const B=[];let vb=0,vs=0;
  for(let k=Math.floor(t0/vslot);k<=Math.floor(now/vslot);k++){const e=GR.vb.get(k);if(e){vb+=e.b;vs+=e.s;B.push([x(k*vslot),x((k+1)*vslot),e.b,e.s,0])}}
  for(let c=c0;c<c1;c++){const k=S.cols[c];if(!k.hist||k.t<t0)continue;const st=k.st||60000,q=k.v*(vslot/st);
    if(k.bf!=null){vb+=k.v*k.bf;vs+=k.v*(1-k.bf);B.push([x(k.t-st),x(k.t),q*k.bf,q*(1-k.bf),0])}else B.push([x(k.t-st),x(k.t),0,0,q])}
  if(B.length){
    const v=B.map(b=>b[2]+b[3]+b[4]).sort((p,q)=>p-q),mx=v[v.length-1],top=Math.min(mx,Math.max(v[Math.floor(v.length*.9)]*1.5,mx*.25))||1;
    for(const [xa,xe,b,s,h] of B){const X0=cl(xa),X1=cl(xe);if(X1<=0||X0>=PW)continue;
      const w=Math.max(1.2,X1-X0-1),f=Math.min(1,top/((b+s+h)||1))*bh/top;
      if(h){ctx.fillStyle="rgba(150,162,185,.32)";ctx.fillRect(X0,yb-h*f,w,h*f);continue}
      ctx.fillStyle="rgba(38,214,106,.5)";ctx.fillRect(X0,yb-b*f,w,b*f);ctx.fillStyle="rgba(255,66,88,.5)";ctx.fillRect(X0,yb-(b+s)*f,w,s*f)}
  }
  // CVD
  const P=vcPts(R),since=cvSince();let val=null,vy=0;
  if(P.length>1){
    let mn=Infinity,mx=-Infinity;for(const p of P){if(p[1]<mn)mn=p[1];if(p[1]>mx)mx=p[1]}
    const big=Math.max(Math.abs(mn),Math.abs(mx)),multi=P.some((p,i)=>i&&p[2]!==P[i-1][2]);
    if(multi){mn=Math.min(mn,0);mx=Math.max(mx,0)}
    const rg=Math.max(mx-mn,.02*big,1e-9),mid=(mx+mn)/2,ya=y0+22,yz=yb-bh*.8,cy=v=>(ya+yz)/2-(v-mid)/rg*(yz-ya);
    const L=new Path2D(),cuts=[];let ps=null,lx=-1e9;
    for(let i=0;i<P.length;i++){const [t,v,s]=P[i],X=cl(x(t));
      if(ps===null||s!==ps||t-P[i-1][0]>600000){if(ps!==null&&s!==ps&&isFinite(s))cuts.push(cl(x(s)));L.moveTo(X,cy(v));ps=s;lx=X;continue}
      if(X-lx<1&&i<P.length-1)continue;L.lineTo(X,cy(v));lx=X}
    if(mn<=0&&mx>=0){ctx.fillStyle="rgba(255,255,255,.16)";ctx.fillRect(0,Math.round(cy(0)),PW,1)}
    ctx.save();ctx.setLineDash([3,3]);ctx.lineWidth=1;ctx.strokeStyle="rgba(255,255,255,.3)";
    for(const X of cuts){ctx.beginPath();ctx.moveTo(Math.round(X)+.5,y0+18);ctx.lineTo(Math.round(X)+.5,yb);ctx.stroke()}
    ctx.restore();
    ctx.save();ctx.beginPath();ctx.rect(0,y0+1,PW,VH-1);ctx.clip();ctx.lineJoin="round";
    ctx.strokeStyle="rgba(4,5,8,.75)";ctx.lineWidth=4;ctx.stroke(L);ctx.strokeStyle="#ffd646";ctx.lineWidth=1.7;ctx.stroke(L);
    // CVD uyumsuzluğu (g17) aynı ölçekte
    try{for(const d of self.dvVis?dvVis(R):[]){const a=cvAt(d.t1,d.c1),b=cvAt(d.t2,d.c2);if(a==null||b==null)continue;
      ctx.strokeStyle=ctx.fillStyle=d.dir<0?"#ff5c70":"#3cf08a";ctx.lineWidth=1.6;ctx.setLineDash([6,4]);ctx.beginPath();ctx.moveTo(x(d.t1),cy(a));ctx.lineTo(x(d.t2),cy(b));ctx.stroke();ctx.setLineDash([]);
      for(const [t,c] of [[d.t1,a],[d.t2,b]]){ctx.beginPath();ctx.arc(x(t),cy(c),2.5,0,6.2832);ctx.fill()}}}catch(e){}
    ctx.restore();
    val=P[P.length-1][1];vy=cy(val);
  }
  // tek satır başlık
  const tot=vb+vs,a="CVD seans"+(since?" ⚠ "+since+"'den":"")+(val==null?" · veri bekleniyor":""),b=tot?"Hacim "+fmt(tot)+" · %"+(vb/tot*100).toFixed(0)+" alış":"Hacim";
  ctx.textAlign="left";ctx.font="10.5px system-ui";const wa=ctx.measureText(a).width;
  ctx.fillStyle="#ffd646";ctx.fillRect(6,y0+9,10,2);
  ctx.fillStyle="#9aa6b5";ctx.fillText(a,20,y0+13.5);
  if(20+wa+16+10+ctx.measureText(b).width<PW){const X=20+wa+14;
    ctx.fillStyle="rgba(38,214,106,.7)";ctx.fillRect(X,y0+6,3,8);ctx.fillStyle="rgba(255,66,88,.7)";ctx.fillRect(X+4,y0+9,3,5);ctx.fillStyle="#9aa6b5";ctx.fillText(b,X+11,y0+13.5)}
  if(val!=null){ctx.font="bold 11.5px system-ui";ctx.fillStyle=val>=0?"#26d66a":"#ff4258";ctx.fillText(cvTxt(val),PW+5,Math.max(y0+13,Math.min(yb,vy+4)))}
}
const _dp10_36=drawPart10,_dp11_36=drawPart11;
drawPart10=function(R){if(vcOn())vcDraw(R);else _dp10_36(R)};
drawPart11=function(R){if(!vcOn())_dp11_36(R)};

/* ---- kaydedici: küçük parçalar, inmeyen parça bir kez daha istenir; yine olmazsa arkada denenip gelince yenilenir ---- */
const RC36={pre:null,n:0,tm:null,miss:0};
function rcGet(u,coin,s,e,st,det){
  const one=ms=>{const ac=new AbortController(),tm=setTimeout(()=>ac.abort(),ms);
    return fetch(u+"/ev?coin="+encodeURIComponent(coin)+"&from="+s+"&to="+e+"&detail="+det+(st?"&step="+st:""),{signal:ac.signal}).then(r=>r.ok?r.json():null)
      .then(d=>d&&Array.isArray(d.ev)?(st?d.ev:dedupEv(d.ev)).filter(x=>Array.isArray(x)&&x[1]>=s&&x[1]<e):null).catch(()=>null).finally(()=>clearTimeout(tm))};
  return one(15000).then(r=>r||one(15000));
}
loadCloud=function(coin){
  const u=recUrl();if(!u)return Promise.resolve(null);
  const now=Date.now(),H=3600000,A=t=>Math.floor(t/120000)*120000,pr=RC36.pre;RC36.pre=null;
  if(pr&&pr.coin===coin&&now-pr.at<30000)return Promise.resolve(pr.ev);
  const f=A(histFrom(now)),b4=Math.max(f,A(now-4*H)),b24=Math.max(f,A(now-24*H)),segs=[],cut=(a,b,w,st)=>{for(let e=b;e>a;){const s=Math.max(a,e-w);segs.push([s,e,st]);e=s}};
  const n0=Math.max(b4,A(now-30*60000));segs.push([n0,now+60000,0]);
  cut(b4,n0,70*60000,0);cut(b24,b4,10*H,60000);cut(f,b24,24*H,120000);
  return Promise.all(segs.map(([s,e,st])=>rcGet(u,coin,s,e,st,now-DETAIL_MS))).then(L=>{
    if(!L[0])return null;
    const ev=[];for(const p of L)if(p)for(const x of p)ev.push(x);
    RC36.miss=L.filter(p=>!p).length;RC36.ms=Date.now()-now;
    return ev.length?ev.sort((a,b)=>a[1]-b[1]):null});
};
// kayıt hiç inmediyse: 20 sn sonra arkada yeniden (en çok 3 kez); grafik ancak veri elde olunca bir kez yenilenir
function rcRetry(coin,st){
  if(RC36.n>=3)return;RC36.n++;clearTimeout(RC36.tm);
  RC36.tm=setTimeout(()=>{if(S!==st||S.mode!=="live")return;
    loadCloud(coin).then(ev=>{if(S!==st||S.mode!=="live")return;if(!ev||S.viewT!=null){rcRetry(coin,st);return}
      RC36.pre={coin,ev,at:Date.now()};openLive(true)})},20000);
}
const _tryReady36=tryReady;
tryReady=function(){
  const was=S.ready;_tryReady36();
  if(was||!S.ready||S.mode!=="live")return;
  if(S.cl){RC36.n=0;S.histInfo+=(RC36.ms?" ("+(RC36.ms/1000).toFixed(1)+" sn'de indi)":"")+(RC36.miss?" · ⚠ kaydın "+RC36.miss+" parçası inmedi":"");return}
  if(recUrl()&&srcFor()!=="bn")rcRetry(REC.coin,S);
};
