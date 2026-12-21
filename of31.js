"use strict";
/* ===== g32: CVD ve delta seans başından toplam =====
   Üst şerit, yan panel ve alttaki CVD paneli artık aynı sayıyı gösterir: seçilen oturumun başından
   (Ayarlar > Profil başlangıcı, varsayılan NY 18:00) bu ana kadar alışlar − satışlar.
   Ekran yakınlaştırıp uzaklaştırınca ya da kaydırınca değişmez; yalnızca yeni işlem gelince değişir.
   Yeni oturum başlayınca 0'dan başlar (alt panelde kesik dikey çizgi). Kayıt oturumun başını
   kapsamıyorsa "HH:MM'den beri" uyarısı çıkar. Son 1 dk delta kaldırıldı (sürekli değişiyordu);
   yerine oturumun alış / satış yüzdesi yazar. */
// her işlemden önce: oturum değiştiyse CVD tabanı yenilenir (oturum = sessStart, VWAP/POC ile aynı kural)
function cvSess(t){
  if(S.cvC!=null&&!(t>=S.cvN))return;
  const s=sessStart(t);
  if(S.cvC==null||s>S.cvC){
    S.cvC=s;S.cvBase=S.cvd;S.cvB=0;S.cvS=0;S.cvF=t;S.cvN=isFinite(s)?s+86400000:Infinity;
    (S.cvL||(S.cvL=[])).push([s,S.cvd,t]);if(S.cvL.length>10)S.cvL.shift();
  }else S.cvN=Math.max(S.cvN+3600000,s+86400000);
}
const _onTrade32=onTrade;
onTrade=function(t,px,sz,buy){
  cvSess(t);_onTrade32(t,px,sz,buy);
  if(buy)S.cvB+=sz;else S.cvS+=sz;
  const q=S.trades[S.trades.length-1];if(q&&q.t===t){q.sc=S.cvd-S.cvBase;q.ss=S.cvC}
};
// sütunlara o anki seans CVD'si yazılır: alt panel 4 saatten eski kısımları da çizebilsin
const _capture32=capture;
capture=function(t){
  _capture32(t);
  const k=S.cols[S.cols.length-1];
  if(k&&!k.hist&&k.cv===undefined&&S.cvC!=null){k.cv=S.cvd-S.cvBase;k.cs=S.cvC}
};
// yeni oturum başladı ama henüz işlem gelmediyse 0
function cvNew(){if(S.cvC==null)return false;const n=NOW();return n>=S.cvN&&sessStart(n)>S.cvC}
function sessCvd(){return S.cvC==null?0:cvNew()?0:S.cvd-S.cvBase}
function sessBuyPct(){if(S.cvC==null||cvNew())return null;const t=S.cvB+S.cvS;return t>0?S.cvB/t*100:null}
// oturum başı kayıtta yoksa uyarı (5 dk'dan geç başlıyorsa)
function cvSince(){if(S.cvC==null||!isFinite(S.cvC)||cvNew())return "";return S.cvF-S.cvC>300000?hhmmss(S.cvF).slice(0,5):""}
function cvTxt(v){return (v>=0?"+":"-")+fmt(v)}
// ham CVD değeri (işlemdeki c) → o işlemin oturumuna göre
function cvAt(t,c){const L=S.cvL||[];for(let i=L.length-1;i>=0;i--)if(L[i][0]<=t)return c-L[i][1];return null}

/* ---- üst şerit: of11 stats() bu parçayı kullanır ---- */
function cvHead(){
  const cv=sessCvd(),bp=sessBuyPct(),since=cvSince();
  return `<span title="Oturum başından beri alışlar − satışlar">CVD seans <b class="${cv>=0?"pos":"neg"}">${cvTxt(cv)}</b>`+
    (bp!=null?` <small>%${bp.toFixed(0)} alış</small>`:"")+(since?` <small>⚠ ${since}'den beri</small>`:"")+`</span>`;
}

/* ---- yan panel üstü: seans CVD + alış/satış yüzdesi (son 1 dk delta yerine) ---- */
const _drawSide32=drawSide;
drawSide=function(R){
  _drawSide32(R);
  const {PW,AX,DW,W}=R,dx=PW+AX,cv=sessCvd(),bp=sessBuyPct();
  ctx.fillStyle="#060a14";ctx.fillRect(dx,0,DW,31);ctx.fillStyle="#1d2636";ctx.fillRect(dx,31,DW,1);
  ctx.textAlign="left";ctx.font="9px system-ui";ctx.fillStyle="#8a95a6";
  ctx.fillText("CVD",dx+4,12);ctx.fillText("Alış %",dx+4,26);
  ctx.font="bold 11px system-ui";ctx.textAlign="right";
  ctx.fillStyle=cv>=0?"#26d66a":"#ff4258";ctx.fillText(cvTxt(cv),W-4,12);
  ctx.fillStyle=bp==null?"#7d8898":bp>=50?"#26d66a":"#ff4258";
  ctx.fillText(bp==null?"-":bp.toFixed(0),W-4,26);
};

/* ---- alt CVD paneli: seans başından toplam, görünüme göre değil ---- */
drawPart11=function(R){
  const {x,PW,CH,now,t0,vy,VH}=R,cy0=vy+VH,T=S.trades,ti1=R.pan?Math.min(T.length,lowerBound(T,now+1)):T.length;
  Object.assign(R,{cy0,ti1});
  const pts=[],tS=T.length?T[0].t:Infinity;
  // 4 saatten eski kısım sütunlardan (işlemler telefonda 4 saat tutulur)
  for(let i=lowerBound(S.cols,t0);i<S.cols.length;i++){const k=S.cols[i];if(k.t>=tS||k.t>now)break;if(k.cv!=null)pts.push([k.t,k.cv,k.cs])}
  for(let i=Math.max(lowerBound(T,Math.max(t0,tS)),0);i<ti1;i++){const q=T[i];if(q.sc!=null)pts.push([q.t,q.sc,q.ss])}
  if(!R.pan&&S.cvC!=null)pts.push([now,sessCvd(),cvNew()?Infinity:S.cvC]);
  ctx.fillStyle="#dfe6f0";ctx.font="bold 10px system-ui";ctx.textAlign="left";
  const since=cvSince();
  if(pts.length<2){ctx.fillText("CVD seans · veri bekleniyor",4,cy0+12);return}
  // ölçek: görünen aralığa göre (kısa pencerede de hareket görünsün); 0 yakınsa veya seans değişiyorsa 0 da dahil
  let mn=Infinity,mx=-Infinity;for(const p of pts){if(p[1]<mn)mn=p[1];if(p[1]>mx)mx=p[1]}
  const big=Math.max(Math.abs(mn),Math.abs(mx));
  if((mn<=0&&mx>=0)||mx-mn>0.35*big||pts.some((p,i)=>i&&p[2]!==pts[i-1][2])){mn=Math.min(mn,0);mx=Math.max(mx,0)}
  {const r=Math.max(mx-mn,0.02*big,1e-9),pad=r*0.08;mn-=pad;mx+=pad}
  const rg=mx-mn,cy=v=>cy0+5+(mx-v)/rg*(CH-10),zy=cy(0),zIn=zy>=cy0&&zy<=cy0+CH;
  const line=new Path2D(),area=new Path2D(),cuts=[];
  let lx=-1e9,ps=null,lastX=0;
  const close=()=>{if(ps!==null){area.lineTo(lastX,zy);area.closePath()}};
  for(let i=0;i<pts.length;i++){
    const [t,v,s]=pts[i],X=Math.max(0,Math.min(PW,x(t))),Y=cy(v),br=ps===null||s!==ps||(i&&t-pts[i-1][0]>600000);
    if(br){
      close();if(ps!==null&&s!==ps&&isFinite(s))cuts.push(Math.max(0,Math.min(PW,x(s))));
      line.moveTo(X,Y);area.moveTo(X,zy);area.lineTo(X,Y);ps=s;lx=X;lastX=X;continue}
    if(X-lx<1&&i<pts.length-1)continue;
    line.lineTo(X,Y);area.lineTo(X,Y);lx=X;lastX=X}
  close();
  const zc=Math.max(cy0,Math.min(cy0+CH,zy));
  ctx.save();ctx.beginPath();ctx.rect(0,cy0,PW,zc-cy0);ctx.clip();ctx.fillStyle="rgba(38,214,106,.28)";ctx.fill(area);ctx.restore();
  ctx.save();ctx.beginPath();ctx.rect(0,zc,PW,cy0+CH-zc);ctx.clip();ctx.fillStyle="rgba(255,66,88,.28)";ctx.fill(area);ctx.restore();
  if(zIn)ctx.fillStyle="rgba(255,255,255,.12)",ctx.fillRect(0,Math.round(zy),PW,1);
  ctx.save();ctx.setLineDash([3,3]);ctx.strokeStyle="rgba(255,255,255,.35)";ctx.lineWidth=1;
  for(const X of cuts){ctx.beginPath();ctx.moveTo(Math.round(X)+.5,cy0);ctx.lineTo(Math.round(X)+.5,cy0+CH);ctx.stroke()}
  ctx.restore();
  ctx.strokeStyle="#ffd646";ctx.lineWidth=1.5;ctx.stroke(line);
  const last=pts[pts.length-1][1];
  ctx.fillStyle="#dfe6f0";ctx.font="bold 10px system-ui";ctx.textAlign="left";
  ctx.fillText("CVD seans"+(since?" · ⚠ "+since+"'den beri":""),4,cy0+12);
  for(const X of cuts){ctx.fillStyle="#8a95a6";ctx.font="9px system-ui";ctx.fillText("yeni seans",X+3,cy0+CH-4)}
  ctx.font="bold 10px system-ui";ctx.fillStyle=last>=0?"#26d66a":"#ff4258";
  ctx.fillText(cvTxt(last),PW+4,Math.min(cy0+CH-3,Math.max(cy0+11,cy(last)+4)));
  // CVD uyumsuzluğu noktaları (g17) aynı ölçekte
  try{
    if(!self.dvVis)return;const vis=dvVis(R);if(!vis.length)return;
    ctx.save();ctx.beginPath();ctx.rect(0,cy0,PW,CH);ctx.clip();
    for(const d of vis){const a=cvAt(d.t1,d.c1),b=cvAt(d.t2,d.c2);if(a==null||b==null)continue;
      const col=d.dir<0?"#ff5c70":"#3cf08a",X1=x(d.t1),Y1=cy(a),X2=x(d.t2),Y2=cy(b);
      ctx.setLineDash([6,4]);ctx.lineWidth=1.8;ctx.strokeStyle=col;ctx.beginPath();ctx.moveTo(X1,Y1);ctx.lineTo(X2,Y2);ctx.stroke();ctx.setLineDash([]);
      for(const [X,Y] of [[X1,Y1],[X2,Y2]]){ctx.beginPath();ctx.arc(X,Y,2.5,0,6.2832);ctx.fillStyle=col;ctx.fill()}}
    ctx.restore();
  }catch(e){}
};
