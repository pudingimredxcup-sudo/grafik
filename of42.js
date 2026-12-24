"use strict";
/* ===== g45: kalıcı HVN / LVN =====
   Eski sorun (237 altın gününde ölçüldü): seviye en büyük tepeye oranla seçiliyordu; başka yerde hacim artınca, sıralama değişince ya da
   gün aralığı genişleyip kutular kayınca kayboluyordu (altında saatte 2.2 kez, yarısından çoğu 1 saat içinde geri geliyordu). Yeni kural:
   - Sabit fiyat ızgarası (US100 2 puan, altın 0.2 $): kutular gün içinde kaymaz.
   - Yerel belirginlik: tepe, iki yanındaki çukurlardan en az %30 yüksekse HVN. Başka yerdeki hacim bunu değiştirmez.
   - 5 dk süren seviye kesinleşir, fiyatı kilitlenir; ancak belirginliği 60 dk boyunca %5'in altında kalırsa silinir.
   - POC üstüne gelirse gizlenir, POC gidince aynı yerde geri görünür. Sayfa yenilenince günün başından aynı kuralla yeniden kurulur.
   Fiyatın yanındaki "2/3": bugün sonuçlanan 3 temasın 2'sinde fiyat 25 puan (altın 2.5 $) döndü. Rastgele bir fiyatta da oran yaklaşık yarıdır. */
const N45={key:"",h:[],l:[],shown:new Set()};
function n45B(){return Math.max(1,Math.round(2*g29()/S.tick))}
// kutu toplamlarından tepe ve çukurlar
function n45Find(M,B){
  let a=Infinity,z=-Infinity;for(const k of M.keys()){if(k<a)a=k;if(k>z)z=k}
  const q0=a-6,n=z+7-q0;if(!(n>16)||n>20000)return null;
  const f=new Float64Array(n),P=new Float64Array(n+1),c=new Float64Array(n),v=new Float64Array(n),W=[.135,.325,.607,.882,1,.882,.607,.325,.135],t=S.tick,px=i=>+(((q0+i)*B+(B-1)/2)*t).toFixed(3);
  for(const [k,x] of M)f[k-q0]=x;
  for(let i=0;i<n;i++)P[i+1]=P[i]+f[i];
  for(let i=0;i<n;i++){const a=Math.max(0,i-5),b=Math.min(n,i+6),m=(P[b]-P[a]-f[i])/(b-a-1);c[i]=m>0&&f[i]>4*m?4*m:f[i]}
  let tot=0,cn=0;for(let i=0;i<n;i++){let s=0;for(let j=-4;j<=4;j++)if(i+j>=0&&i+j<n)s+=c[i+j]*W[j+4];v[i]=s;if(s>0){tot+=s;cn++}}
  if(!cn)return null;const mean=tot/cn,hv=[],lv=[];
  for(let i=1;i<n-1;i++){
    let ok=v[i]>0;for(let j=Math.max(0,i-5);ok&&j<=Math.min(n-1,i+5);j++)if(v[j]>v[i]||v[j]===v[i]&&j<i)ok=false;if(!ok)continue;
    let m1=v[i],m2=v[i];for(let j=i-1;j>=0&&v[j]<=v[i];j--)if(v[j]<m1)m1=v[j];for(let j=i+1;j<n&&v[j]<=v[i];j++)if(v[j]<m2)m2=v[j];
    hv.push({i,p:px(i),s:v[i]/mean,pr:1-Math.max(m1,m2)/v[i]})}
  const pk=hv.filter(o=>o.pr>=.15&&o.s>=.7);
  for(let a=0;a<pk.length-1;a++){const i0=pk[a].i,i1=pk[a+1].i;let m=i0;for(let i=i0;i<=i1;i++)if(v[i]<v[m])m=i;const q=1-v[m]/Math.min(v[i0],v[i1]);lv.push({p:px(m),s:q,pr:q})}
  return {hv,lv};
}
// seviye defteri: kesinleşen seviye yerinde kalır
function n45Track(L,C,now,on,off,minS,kind,quiet){
  const g=g29(),M=60000;
  for(const o of L){let b=null;for(const c of C)if(Math.abs(c.p-o.p)<=10*g&&(!b||c.pr*c.s>b.pr*b.s))b=c;
    if(b&&b.pr>=off){o.bad=0;o.s=b.s;o.pr=b.pr;b.used=true;if(Math.abs(b.p-o.p)>6*g){o.mv=o.mv||now;if(now-o.mv>=15*M){o.p=o.lo=o.hi=b.p;o.mv=0}}else o.mv=0}else o.bad=o.bad||now;
    if(!o.c&&b&&b.pr>=on&&now-o.born>=5*M){o.c=true;o.ct=quiet?0:now;if(!quiet)ndLog(o,kind,now)}}
  L=L.filter(o=>!(o.bad&&now-o.bad>=(o.c?60:3)*M));
  for(const c of C.sort((a,b)=>b.pr*b.s-a.pr*a.s))if(c.pr>=on&&c.s>=minS&&!c.used&&!L.some(o=>Math.abs(o.p-c.p)<20*g))L.push({p:c.p,lo:c.p,hi:c.p,s:c.s,pr:c.pr,born:now,fs:quiet?-Infinity:now,c:false,ct:0,bad:0,mv:0});
  return L;
}
function n45Step(M,B,now,quiet){const F=n45Find(M,B);if(!F)return;
  N45.h=n45Track(N45.h,F.hv,now,.30,.05,1,"H",quiet);N45.l=n45Track(N45.l,F.lv,now,.45,.25,.45,"L",quiet)}
// açılışta: günün hacmi dakika dakika yeniden kurulur, defter aynı kuralla doldurulur
function n45Replay(from,B,since){
  if(!isFinite(from))return;
  const T=S.trades,t=S.tick,first=T.length?T[0].t:Infinity,ev=[],M=new Map(),add=(k,v)=>{const q=Math.floor(k/B);M.set(q,(M.get(q)||0)+v)};
  for(const c of S.cols){if(c.t<from)continue;
    if(c.hist){if(c.v>0&&c.t<=first)ev.push([c.t,c])}else if(c.t<first&&c.vb+c.vs>0&&c.bb!=null)ev.push([c.t,c])}
  ev.sort((a,b)=>a[0]-b[0]);
  const end=NOW();let e=0,i=lowerBound(T,from),n=0;
  for(let m=from+60000;m<end;m+=60000){let ch=false;
    for(;e<ev.length&&ev[e][0]<=m;e++){const c=ev[e][1];ch=true;
      if(c.hist){const k0=Math.round(c.lo/t),k1=Math.round(c.hi/t),per=c.v/Math.max(1,k1-k0+1);for(let k=k0;k<=k1;k++)add(k,per)}else add(Math.round((c.bb+c.ba)/2/t),c.vb+c.vs)}
    for(;i<T.length&&T[i].t<=m;i++){add(Math.round(T[i].px/t),T[i].sz);ch=true}
    if(ch&&++n>=30&&m>since)n45Step(M,B,m,true)}
}
calcNodes=function(){
  LVL.hvn=[];LVL.lvn=[];if(!S.tick)return;
  const pr=ndProfile(),B=n45B(),M=new Map(),g=g29(),a=S.va,add=(k,v)=>{const q=Math.floor(k/B);M.set(q,(M.get(q)||0)+v)};
  for(const [k,e] of pr.P)add(k,e.b+e.s);for(const [k,v] of pr.H)add(k,v);if(!M.size)return;
  const poc=a&&a.poc!=null?a.poc:null;
  if(SILENT){const F=n45Find(M,B);if(F){LVL.hvn=F.hv.filter(o=>o.pr>=.3&&o.s>=1&&(poc==null||Math.abs(o.p-poc)>12*g)).sort((x,y)=>y.s-x.s).slice(0,8).map(o=>o.p)}return}
  const key=ndKey(),now=NOW();
  if(N45.key!==key||N45.S!==S){N45.key=key;N45.S=S;N45.h=[];N45.l=[];N45.shown.clear();if(!nodesWin()){const q=n45Get();if(q){N45.h=q.h;N45.l=q.l}n45Replay(pr.from,B,q?q.t:0)}}
  n45Step(M,B,now,false);n45Put(now);
  for(const o of N45.h)o.hid=poc!=null&&Math.abs(o.p-poc)<=(o.hid?15:12)*g;
  const top=(L,k)=>{const s=L.slice().sort((x,y)=>y.s*(N45.shown.has(y)?1.4:1)-x.s*(N45.shown.has(x)?1.4:1)),c=s.filter(o=>o.c).slice(0,k);for(const o of c)N45.shown.add(o);return c.concat(s.filter(o=>!o.c).slice(0,1))};
  ND.key=key;ND.hvn=top(N45.h.filter(o=>!o.hid),8);ND.lvn=top(N45.l.filter(o=>poc==null||Math.abs(o.p-poc)>12*g),4);
  LVL.hvn=ND.hvn.filter(o=>o.c).map(o=>o.p);LVL.lvn=ND.lvn.filter(o=>o.c).map(o=>o.p);
};
// bugünkü temas sonuçları (kural of28'deki HVN testi): döndü / sonuçlanan
const _hvFinal45=hvFinal;
hvFinal=function(H,T,res,t){_hvFinal45(H,T,res,t);if(res!=="ac")(S.t45||(S.t45=[])).push([T.p,res==="b"?1:0,t])};
function t45(p){let n=0,k=0;const g=10*g29();for(const [q,r,t] of S.t45||[])if(Math.abs(q-p)<=g&&!(t<S.ps)){n++;k+=r}return n?k+"/"+n:""}
// ekranda seçim: görünen seviye, biraz daha güçlü bir komşu çıktı diye yerini bırakmaz
const _tzBands45=tzBands;let TB45=new Set();
tzBands=function(R){
  const h=ND.hvn,l=ND.lvn,up=L=>L.map(o=>TB45.has(o)?Object.assign(Object.create(o),{s:o.s*1.5,o0:o}):o);
  ND.hvn=up(h);ND.lvn=up(l);let B;try{B=_tzBands45(R)}finally{ND.hvn=h;ND.lvn=l}
  TB45=new Set(B.filter(b=>b.o).map(b=>b.o.o0||b.o));R.b45=B;return B;
};
const _tzDraw45=tzDraw;
tzDraw=function(R){
  _tzDraw45(R);const {PW,HH,vTop,vBot,dec,lastPx}=R;ctx.save();ctx.textAlign="left";ctx.font="9.5px system-ui";
  for(const b of R.b45||[]){if(b.n==="LVN")continue;const s=t45(b.p);if(!s)continue;
    ctx.font="bold 11px system-ui";const w=ctx.measureText(b.p.toFixed(dec)).width;ctx.font="9.5px system-ui";ctx.fillStyle="#b9bcc6";ctx.fillText(s,PW+14+w,b.Y+3.5)}
  // ekran dışında kalan en yakın HVN: üstte / altta tek satır
  if($("nodes").checked&&!R.pan){ctx.textAlign="center";ctx.font="10.5px system-ui";const L=ND.hvn.filter(o=>o.c);
    const u=L.filter(o=>o.p>vTop).sort((a,b)=>a.p-b.p)[0],d=L.filter(o=>o.p<vBot).sort((a,b)=>b.p-a.p)[0];
    if(u)tzText("▲ HVN "+u.p.toFixed(dec),PW/2,14,"rgba("+TZ.H+",.85)");if(d)tzText("▼ HVN "+d.p.toFixed(dec),PW/2,HH-6,"rgba("+TZ.H+",.85)")}
  ctx.restore();
};
LVL.at=0;/* g46: defter telefonda saklanır; sayfa yenilenince aynı gün için aynı seviyeler kalır */function n45K(){return [srcFor(),S.tick,S.ps].join("|")}function n45Put(t){if(S.mode!=="live"||RP.on||nodesWin()||t-(N45.pt||0)<10000)return;N45.pt=t;const f=L=>L.map(o=>({...o,used:0,fs:0}));try{localStorage.setItem("of_n45_"+SYMB,JSON.stringify({k:n45K(),t,h:f(N45.h),l:f(N45.l)}))}catch(e){}}function n45Get(){if(S.mode!=="live"||RP.on)return null;try{const q=JSON.parse(localStorage.getItem("of_n45_"+SYMB)||"null");return q&&q.k===n45K()&&q.t<=Date.now()&&Array.isArray(q.h)&&Array.isArray(q.l)?q:null}catch(e){return null}}
