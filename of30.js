"use strict";
/* ===== g31: HVN/LVN — yakın node'lar birleşir, seviyeler oluştukça görünür =====
   BİRLEŞTİRME (Ayarlar > Seviyeler > "Yakın node birleştir", varsayılan 20 puan / altın 2 $):
     birbirine bu mesafeden yakın HVN'ler tek HVN olur (fiyat = hacim ağırlıklı orta, birleşen aralık soluk bant);
     yakın LVN'lerden en derini kalır; bir HVN kümesinin içindeki LVN ve POC'a bu mesafeden yakın HVN çizilmez.
   SÜREKLİ OLUŞUM: profil her 4 sn'de taranır. Tepe ±8 puanda en yüksekse aday sayılır.
     gücü (en büyük tepeye oranı) ≥ %15  → "HVN oluşuyor": ince kesikli, soluk (en az 2 dk sürmüş olmalı;
                                           Ayarlar > "Oluşan node'lar": fiyata 150 puan yakınsa / hepsi / gizle)
     gücü ≥ %30                         → HVN: düz çizgi (onaylandıktan sonra %20'nin altına inene kadar HVN kalır)
     LVN aynı mantıkla (çukur/komşu tepe ≤ 0.70 oluşuyor, ≤ 0.55 LVN).
   Her seviye oluştuğu andan itibaren çizilir (başında nokta). Açılışta zaten var olan seviyelerin başlangıcı,
   günün profili 10 dk'lık adımlarla yeniden kurularak bulunur (seviyenin ilk göründüğü an; kısa aralık modunda
   o fiyattaki hacmin yarısının biriktiği an). Son 15 dk'da onaylanan seviyenin etiketi "YENİ".
   Yeni onaylanan HVN/LVN sessizce 🔔 listesine yazılır (ses yok). HVN testi ve diğer özellikler yalnızca
   onaylı (düz çizgili) seviyeleri kullanır. En çok 6 HVN + 2 oluşan, 4 LVN + 1 oluşan gösterilir. */
(function(){
  const r=$("nodesW")&&$("nodesW").closest("label");
  if(r&&!$("ndMerge")){const l=document.createElement("label");
    l.innerHTML='Yakın node birleştir <select id="ndMerge"><option value="0">Kapalı</option><option value="10">10 puan (altın 1 $)</option><option value="20" selected>20 puan (altın 2 $)</option><option value="30">30 puan (altın 3 $)</option></select>';
    r.after(l);
    const f=document.createElement("label");
    f.innerHTML='Oluşan node\'lar <select id="ndForm"><option value="near" selected>Fiyata yakınsa göster</option><option value="all">Hepsini göster</option><option value="off">Gizle</option></select>';
    l.after(f)}
  const fe=$("ndForm");
  if(fe){try{const v=localStorage.getItem("of_ndForm");if(v&&fe.querySelector('option[value="'+v+'"]'))fe.value=v}catch(e){}
    fe.addEventListener("change",()=>{try{localStorage.setItem("of_ndForm",fe.value)}catch(e){}})}
  const el=$("ndMerge");if(!el)return;
  try{const v=localStorage.getItem("of_ndMerge");if(v!=null&&el.querySelector('option[value="'+v+'"]'))el.value=v}catch(e){}
  el.addEventListener("change",()=>{try{localStorage.setItem("of_ndMerge",el.value)}catch(e){}LVL.at=0;ND.key=""});
})();
self.ND31=true;
EVC.nd="#ffa630";
const ND={key:"",hvn:[],lvn:[]};
function ndD(){const el=$("ndMerge");return (el?+el.value:20)*g29()}
function ndKey(){return SYMB+"|"+S.tick+"|"+S.ps+"|"+nodesWin()+"|"+ndD()+"|"+(RP.on?1:0)}

// profil: seçilen HVN/LVN aralığına göre (g16 ile aynı kural)
function ndProfile(){
  const W=nodesWin(),t=S.tick;
  if(!W)return {P:S.prof,H:S.profH,from:S.ps};
  const T=S.trades,now=T.length?T[T.length-1].t:Date.now(),from=now-W,P=new Map(),H=new Map();
  let i=lowerBound(T,from);const first=i<T.length?T[i].t:now;
  for(;i<T.length;i++){const q=T[i],k=Math.round(q.px/t);let e=P.get(k);if(!e){e={b:0,s:0};P.set(k,e)}if(q.buy)e.b+=q.sz;else e.s+=q.sz}
  if(first-from>3*60000)for(const c of S.cols){if(!c.hist||!(c.v>0)||c.t<from||c.t>first)continue;
    const k0=Math.round(c.lo/t),k1=Math.round(c.hi/t),n=Math.max(1,k1-k0+1),per=c.v/n;
    for(let k=k0;k<=k1;k++)H.set(k,(H.get(k)||0)+per)}
  if(!P.size&&!H.size)return {P:S.prof,H:S.profH,from:S.ps};
  return {P,H,from};
}
// tepe ve çukur adayları (güçleriyle)
function ndFind(P,H){
  const t=S.tick;let kMin=Infinity,kMax=-Infinity;
  for(const k of P.keys()){if(k<kMin)kMin=k;if(k>kMax)kMax=k}
  for(const k of H.keys()){if(k<kMin)kMin=k;if(k>kMax)kMax=k}
  const n=kMax-kMin+1;if(!(n>=30)||n>40000)return null;
  const b=Math.max(1,Math.round(n/140)),nb=Math.ceil(n/b),raw=new Float64Array(nb),v=new Float64Array(nb),W=[1,2,3,2,1],f=new Float64Array(n);
  for(const [k,e] of P)f[k-kMin]+=e.b+e.s;
  for(const [k,s] of H)f[k-kMin]+=s;
  if(self.capSpikes)capSpikes(f);
  for(let i=0;i<n;i++)raw[Math.floor(i/b)]+=f[i];
  for(let i=0;i<nb;i++){let s=0,w=0;for(let j=-2;j<=2;j++){const q=i+j;if(q<0||q>=nb)continue;s+=raw[q]*W[j+2];w+=W[j+2]}v[i]=s/w}
  let mx=0;for(let i=0;i<nb;i++)if(v[i]>mx)mx=v[i];if(!(mx>0))return null;
  const r=Math.max(2,Math.round(8*g29()/(b*t))),pk=[];
  for(let i=1;i<nb-1;i++){if(v[i]<mx*0.12)continue;let ok=true;
    for(let j=Math.max(0,i-r);j<=Math.min(nb-1,i+r);j++)if(v[j]>v[i]||(v[j]===v[i]&&j<i)){ok=false;break}
    if(ok)pk.push(i)}
  const px=i=>Math.round(kMin+i*b+(b-1)/2)*t;
  const hv=pk.map(i=>({p:px(i),w:v[i],s:v[i]/mx}));
  const lv=[];
  for(let a=0;a<pk.length-1;a++){const i0=pk[a],i1=pk[a+1];let mi=i0+1;for(let i=i0+1;i<i1;i++)if(v[i]<v[mi])mi=i;
    const ref=Math.min(v[i0],v[i1]);if(!(ref>0))continue;const q=v[mi]/ref;
    if(ref>=mx*0.15&&q<=0.70)lv.push({p:px(mi),q,s:(ref>=mx*0.2&&q<=0.55)?1:0.5})}
  return {hv,lv};
}
// yakın HVN'ler: tek seviye (hacim ağırlıklı), aralık en çok 2 kat mesafe
function ndMergeH(L,D){
  const A=L.slice().sort((a,c)=>a.p-c.p),out=[];let c=null;
  for(const o of A){
    if(c&&D>0&&o.p-c.hi<=D&&o.p-c.lo<=2*D){c.hi=o.p;c.sw+=o.w;c.spw+=o.p*o.w;if(o.s>c.s)c.s=o.s}
    else{c={lo:o.p,hi:o.p,sw:o.w,spw:o.p*o.w,s:o.s};out.push(c)}
  }
  for(const c of out)c.p=Math.round(c.spw/c.sw/S.tick)*S.tick;
  return out;
}
// yakın LVN'ler: en derin olan kalır
function ndMergeL(L,D){
  const A=L.slice().sort((a,c)=>a.p-c.p),out=[];
  for(const o of A){const c=out[out.length-1];
    if(c&&D>0&&o.p-c.p<=D){if(o.q<c.q){c.p=o.p;c.q=o.q}if(o.s>c.s)c.s=o.s}else out.push({p:o.p,q:o.q,s:o.s,lo:o.p,hi:o.p})}
  for(const c of out){c.lo=c.p;c.hi=c.p}
  return out;
}
// açılışta var olan seviyelerin başlangıcı: o fiyattaki hacmin yarısının biriktiği an
function ndBorn(list,from){
  if(!list.length)return;const g=g29(),B=list.map(o=>({o,a:o.lo-3*g,b:o.hi+3*g,ev:[],tot:0}));
  for(const c of S.cols){if(!c.hist||!(c.v>0)||c.t<from)continue;const rg=Math.max(S.tick,c.hi-c.lo);
    for(const z of B){const ov=Math.min(c.hi,z.b)-Math.max(c.lo,z.a);if(ov<0)continue;const v=c.v*Math.max(S.tick,ov)/rg;z.ev.push([c.t,v]);z.tot+=v}}
  const T=S.trades;for(let i=isFinite(from)?lowerBound(T,from):0;i<T.length;i++){const q=T[i];
    for(const z of B)if(q.px>=z.a&&q.px<=z.b){z.ev.push([q.t,q.sz]);z.tot+=q.sz}}
  for(const z of B){z.ev.sort((a,c)=>a[0]-c[0]);let acc=0,bt=null;
    for(const e of z.ev){acc+=e[1];if(acc>=z.tot*0.5){bt=e[0];break}}
    z.o.born=bt!=null?bt:(isFinite(from)?from:null)}
}
// daha doğru: günün profili 10 dk'lık adımlarla yeniden kurulur; seviyenin ilk göründüğü (oluşuyor) ve onaylandığı an bulunur
function ndBornReplay(H,L,from){
  if(!(H.length+L.length)||!isFinite(from))return false;
  const t=S.tick,T=S.trades,i0=lowerBound(T,from),first=i0<T.length?T[i0].t:Infinity,ev=[];
  for(const c of S.cols){if(!c.hist||!(c.v>0)||c.t<from||c.t>first)continue;ev.push(c)}
  ev.sort((a,b)=>a.t-b.t);
  const end=T.length?T[T.length-1].t:NOW();if(!(end>from))return false;
  const P=new Map(),Hm=new Map(),D=ndD(),tol=Math.max(D,4*g29()),step=Math.max(600000,(end-from)/200);
  let ci=0,ti=i0;
  for(let cp=from+step;cp<end+step;cp+=step){
    for(;ci<ev.length&&ev[ci].t<=cp;ci++){const c=ev[ci],k0=Math.round(c.lo/t),k1=Math.round(c.hi/t),n=Math.max(1,k1-k0+1),per=c.v/n;
      for(let k=k0;k<=k1;k++)Hm.set(k,(Hm.get(k)||0)+per)}
    for(;ti<T.length&&T[ti].t<=cp;ti++){const q=T[ti],k=Math.round(q.px/t);let e=P.get(k);if(!e){e={b:0,s:0};P.set(k,e)}if(q.buy)e.b+=q.sz;else e.s+=q.sz}
    const F=ndFind(P,Hm);if(!F)continue;const at=Math.min(cp,end);
    const hc=ndMergeH(F.hv.filter(o=>o.s>=0.15),D),lc=ndMergeL(F.lv,D);
    const mark=(list,cands,cth)=>{for(const o of list){if(o.born!=null&&o.ct)continue;
      for(const q of cands)if(Math.abs(q.p-o.p)<=tol){if(o.born==null)o.born=at;if(!o.ct&&o.c&&q.s>=cth)o.ct=at;break}}};
    mark(H,hc,0.3);mark(L,lc,1);
  }
  return true;
}
function ndLog(o,kind,now){
  const s=SILENT;SILENT=true;
  try{pushEvent({t:now,px:o.p,type:"nd",text:(kind==="H"?"Yeni HVN oluştu ":"Yeni LVN oluştu ")+pxS(o.p)})}finally{SILENT=s}
  if($("evlog").classList.contains("open"))renderLog();
}
// kayıt: seviyeler kimliklerini korur (fiyat biraz kaysa da başlangıç zamanı aynı kalır)
function ndTrack(reg,list,kind,now,init){
  const tol=Math.max(ndD(),4*g29()),used=new Set(),out=[];
  for(const q of list.slice().sort((a,c)=>c.s-a.s)){
    let best=null,bd=Infinity;for(const o of reg){if(used.has(o))continue;const d=Math.abs(o.p-q.p);if(d<=tol&&d<bd){bd=d;best=o}}
    if(best){used.add(best);Object.assign(best,{p:q.p,s:q.s,lo:q.lo,hi:q.hi,seen:now});
      const c=best.c?q.s>=(kind==="H"?0.2:0.5):q.s>=(kind==="H"?0.3:1);
      if(c&&!best.c){best.ct=now;ndLog(best,kind,now)}best.c=c;out.push(best)}
    else{const o={p:q.p,s:q.s,lo:q.lo,hi:q.hi,seen:now,born:init?null:now,fs:init?-Infinity:now,c:q.s>=(kind==="H"?0.3:1),ct:0};
      if(o.c){o.ct=init?0:now;if(!init)ndLog(o,kind,now)}used.add(o);out.push(o)}
  }
  for(const o of reg)if(!used.has(o)&&now-o.seen<15000)out.push(o);   // birkaç saniye kaybolan seviye hemen silinmez
  return out;
}
calcNodes=function(){
  LVL.hvn=[];LVL.lvn=[];const t=S.tick;if(!t)return;
  const pr=ndProfile(),F=ndFind(pr.P,pr.H);if(!F)return;
  const D=ndD(),a=S.va;
  let H=ndMergeH(F.hv.filter(o=>o.s>=0.15),D);
  if(a&&a.poc!=null){const z=Math.max((a.ph||0)+t/2,D,t/2);H=H.filter(o=>Math.abs(o.p-a.poc)>z)}
  let L=ndMergeL(F.lv,D).filter(o=>!H.some(h=>h.hi>h.lo&&o.p>=h.lo&&o.p<=h.hi));
  if(a&&a.poc!=null)L=L.filter(o=>Math.abs(o.p-a.poc)>Math.max(D/2,t));
  const top=(A,k,c,nf)=>{const s=A.slice().sort((x,y)=>y.s-x.s);return s.filter(o=>o.s>=c).slice(0,k).concat(s.filter(o=>o.s<c).slice(0,nf))};
  H=top(H,6,0.3,2);L=top(L,4,1,1);
  if(SILENT){   // geçmiş yüklenirken: yalnızca onaylı seviye listesi (HVN testi için)
    LVL.hvn=H.filter(o=>o.s>=0.3).map(o=>o.p);LVL.lvn=L.filter(o=>o.s>=1).map(o=>o.p);return}
  const key=ndKey(),init=ND.key!==key,now=NOW();
  if(init){ND.key=key;ND.hvn=[];ND.lvn=[]}
  ND.hvn=ndTrack(ND.hvn,H,"H",now,init);ND.lvn=ndTrack(ND.lvn,L,"L",now,init);
  if(init){if(nodesWin()||!ndBornReplay(ND.hvn,ND.lvn,pr.from))ndBorn(ND.hvn.concat(ND.lvn),pr.from);
    const miss=ND.hvn.concat(ND.lvn).filter(o=>o.born==null);if(miss.length)ndBorn(miss,pr.from)}
  LVL.hvn=ND.hvn.filter(o=>o.c).map(o=>o.p);LVL.lvn=ND.lvn.filter(o=>o.c).map(o=>o.p);
};
// çizim: her seviye oluştuğu andan sağ kenara
const _drawLevels31=drawLevels;
drawLevels=function(R){_drawLevels31(R);try{ndDraw(R)}catch(e){}};
function ndDraw(R){
  if(!$("nodes").checked||!S.tick||ND.key!==ndKey())return;
  const {PW,HH,y,vTop,vBot,dec,x}=R,now=R.now,L=[],tn=NOW();
  const fm=$("ndForm")?$("ndForm").value:"near",lp=S.last;
  const add=(o,kind)=>{if(o.p<vBot||o.p>vTop)return;if(o.born!=null&&o.born>now)return;
    // oluşan (henüz onaylanmamış) node: en az 2 dk görünmüş olmalı; varsayılan olarak yalnızca fiyata 150 puan yakınsa
    if(!o.c){if(fm==="off"||tn-(o.fs==null?-Infinity:o.fs)<120000)return;if(fm==="near"&&lp!=null&&Math.abs(o.p-lp)>150*g29())return}
    const X0=o.born==null?0:Math.max(0,Math.min(PW,x(o.born)));if(X0>=PW-2)return;
    const H=kind==="H",col=H?"#ffa630":"#3fd0ff",nw=o.c&&o.ct&&tn-o.ct<15*60000;
    L.push({o,X0,Y:Math.round(y(o.p))+.5,col,c:o.c,H,lab:(nw?"YENİ ":"")+(H?"HVN":"LVN")+(o.c?"":" oluşuyor")+" "+o.p.toFixed(dec)})};
  for(const o of ND.hvn)add(o,"H");for(const o of ND.lvn)add(o,"L");
  if(!L.length)return;
  ctx.save();
  for(const l of L){const o=l.o;
    if(l.H&&l.c&&o.hi>o.lo){const ya=y(o.hi+S.tick/2),yb=y(o.lo-S.tick/2);ctx.globalAlpha=.08;ctx.fillStyle=l.col;ctx.fillRect(l.X0,Math.min(ya,yb),PW-l.X0,Math.abs(yb-ya))}
    ctx.globalAlpha=l.c?.9:.5;ctx.strokeStyle=l.col;ctx.lineWidth=l.c?1.3:1;
    ctx.setLineDash(l.H?(l.c?[]:[3,3]):(l.c?[6,4]:[2,4]));
    ctx.beginPath();ctx.moveTo(l.X0,l.Y);ctx.lineTo(PW,l.Y);ctx.stroke();
    if(l.X0>0){ctx.setLineDash([]);ctx.globalAlpha=l.c?.95:.6;ctx.fillStyle=l.col;ctx.beginPath();ctx.arc(l.X0,l.Y,2.5,0,Math.PI*2);ctx.fill()}}
  ctx.setLineDash([]);L.sort((a,b)=>a.Y-b.Y);
  ctx.font="bold 10px system-ui";ctx.textAlign="left";let last=-99;
  for(const l of L){const Yc=Math.max(l.Y,last+13);if(Yc>HH-2)break;last=Yc;
    const w=ctx.measureText(l.lab).width+8,lx=Math.min(Math.max(4,l.X0+4),PW-w-2);
    ctx.globalAlpha=l.c?.9:.65;ctx.fillStyle="rgba(6,10,20,.82)";ctx.fillRect(lx,Yc-12,w,13);ctx.fillStyle=l.col;ctx.fillText(l.lab,lx+4,Yc-2)}
  ctx.restore();
}
