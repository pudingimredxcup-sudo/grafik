"use strict";
/* ===== g10: Stacked imbalance =====
   Her kapanan çubukta (varsayılan 1 dk) çapraz dengesizlik aranır:
   alıcı baskın = o fiyattaki alış ≥ oran × bir alt satırdaki satış; satıcı baskın = o fiyattaki satış ≥ oran × bir üst satırdaki alış.
   Karşı taraf 0 ise satırın hacmi çubuğun ortalama satır hacminin 0,6 katını geçmeli (1'e 0 gibi ince satırlar sayılmaz).
   Aynı yönde en az N ardışık satır = stacked imbalance bölgesi. Alıcı bölgesi destek, satıcı bölgesi direnç gibi sağa uzar;
   fiyat bölgenin dışına (1 tik) geçince kırılır. Etkin bölgeler tepki/giriş puanına "Stacked" seviyesi olarak katılır. */
const SI={z:[],last:-1,key:"",S:null,cnt:{b:0,s:0},cl:[],dirty:false,stTxt:""};
const SI_C={up:"38,214,106",dn:"255,66,88"};

// Ayarlar: Seviyeler grubuna anahtar + oran + satır + çubuk, Alarmlar grubuna uyarı
(function(){
  const mk=h=>{const l=document.createElement("label");l.innerHTML=h;return l};
  const at=$("confSt")||($("absz")&&$("absz").closest("label"));
  if(at&&!$("si")){
    const a=mk('<input id="si" type="checkbox" checked> Stacked imbalance');
    const b=mk('Oran <select id="siR"><option value="2">2x</option><option value="2.5">2.5x</option><option value="3" selected>3x</option><option value="4">4x</option></select>');
    const c=mk('En az <select id="siN"><option value="2">2 satır</option><option value="3" selected>3 satır</option><option value="4">4 satır</option></select>');
    const d=mk('Çubuk <select id="siTF"><option value="30">30 sn</option><option value="60" selected>1 dk</option><option value="300">5 dk</option></select>');
    const e=mk('<input id="siCl" type="checkbox" checked> Ortak fiyat');
    const f=document.createElement("span");f.id="siSt";f.style.color="var(--mut)";
    at.after(a);a.after(b);b.after(c);c.after(d);d.after(e);e.after(f)}
  const ab=($("aEn")&&$("aEn").closest("label"))||($("aAbs")&&$("aAbs").closest("label"));
  if(ab&&!$("aSI"))ab.after(mk('<input id="aSI" type="checkbox" checked> Stacked imbalance'));
  const ids=["si","siR","siN","siTF","aSI","siCl"];
  try{const o=JSON.parse(localStorage.getItem("of_ui4")||"{}");
    for(const id of ids){const el=$(id);if(!el||!(id in o))continue;
      if(el.type==="checkbox")el.checked=!!o[id];else if(el.querySelector('option[value="'+o[id]+'"]'))el.value=o[id]}}catch(e){}
  const save=()=>{const o={};for(const id of ids){const el=$(id);if(el)o[id]=el.type==="checkbox"?el.checked:el.value}
    try{localStorage.setItem("of_ui4",JSON.stringify(o))}catch(e){}};
  for(const id of ids){const el=$(id);if(el)el.addEventListener("change",()=>{save();SI.key="";HM.dirty=true})}
})();

function siCfg(){return {on:!!($("si")&&$("si").checked),R:+($("siR")&&$("siR").value)||3,N:+($("siN")&&$("siN").value)||3,
  TF:(+($("siTF")&&$("siTF").value)||60)*1000}}
function siP(p){return self.confP?confP(p):String(p)}
function siRng(z){return z.lo===z.hi?siP(z.lo):siP(z.lo)+"–"+siP(z.hi)}
function siRat(z){return z.r>=10?"10x+":z.r.toFixed(1)+"x"}

// bir çubuğun satırlarında ardışık dengesizlikleri bul
function siDetect(m,tot,t0,t1,c){
  const tk=S.tick,n=m.size;if(!n)return;const minV=tot/n*0.6;
  const rB=k=>{const e=m.get(k);if(!e||!(e.b>0))return 0;const o=m.get(k-1),os=o?o.s:0;
    return os>0?(e.b>=c.R*os?e.b/os:0):(e.b>=minV?10:0)};
  const rS=k=>{const e=m.get(k);if(!e||!(e.s>0))return 0;const o=m.get(k+1),ob=o?o.b:0;
    return ob>0?(e.s>=c.R*ob?e.s/ob:0):(e.s>=minV?10:0)};
  const ks=[...m.keys()].sort((a,b)=>a-b);
  for(const [dir,f] of [[1,rB],[-1,rS]]){
    let run=[];
    const flush=()=>{if(run.length>=c.N){const r=run.reduce((a,q)=>a+Math.min(10,q[1]),0)/run.length;
      let v=0;for(const q of run){const e=m.get(q[0]);v+=dir>0?e.b:e.s}
      siAdd({dir,lo:run[0][0]*tk,hi:run[run.length-1][0]*tk,t0,t1,r,n:run.length,v,br:null})}run=[]};
    for(let i=0;i<ks.length;i++){const k=ks[i],r=f(k);
      if(r>0&&(!run.length||run[run.length-1][0]===k-1))run.push([k,r]);
      else{flush();if(r>0)run.push([k,r])}}
    flush();
  }
}
function siAdd(z){
  const Z=SI.z;Z.push(z);SI.cnt[z.dir>0?"b":"s"]++;SI.dirty=true;
  if(Z.length>300){const i=Z.findIndex(o=>o.br!=null);Z.splice(i>=0?i:0,1)}
  const c=siCfg();
  if($("aSI")&&$("aSI").checked&&S.mode==="live"&&!RP.on&&z.t1>Date.now()-2*c.TF&&!throttled("si"+z.dir,z.t1,30000))
    pushEvent({t:z.t1,px:z.dir>0?z.lo:z.hi,type:"si",dir:z.dir,
      text:(z.dir>0?"▲ Alıcı":"▼ Satıcı")+" stacked imbalance "+siRat(z)+" ×"+z.n+" · "+siRng(z),short:"SI"});
}
// bölge dışına 1 tik geçen ilk işlem bölgeyi kırar
function siBreak(q){const tk=S.tick;
  for(const z of SI.z){if(z.br!=null||q.t<z.t1)continue;
    if(z.dir>0?Math.round((z.lo-q.px)/tk)>=1:Math.round((q.px-z.hi)/tk)>=1)z.br=q.t}}
function siRun(){
  const T=S.trades;if(!S.tick||!T||!T.length)return;
  const c=siCfg();if(!c.on)return;
  const key=SYMB+"|"+S.tick+"|"+c.R+"|"+c.N+"|"+c.TF;
  if(SI.S!==S||SI.key!==key){SI.S=S;SI.key=key;SI.z=[];SI.cnt={b:0,s:0};SI.cl=[];SI.dirty=true;SI.last=Math.floor(T[0].t/c.TF)-1}
  const cur=Math.floor(T[T.length-1].t/c.TF);let guard=0;
  for(let b=SI.last+1;b<cur&&guard<20000;b++,guard++){       // yalnızca kapanmış çubuklar
    SI.last=b;const t0=b*c.TF,t1=t0+c.TF;let i=lowerBound(T,t0);if(i>=T.length||T[i].t>=t1)continue;
    const m=new Map();let tot=0;
    for(;i<T.length&&T[i].t<t1;i++){const q=T[i],k=Math.round(q.px/S.tick);let e=m.get(k);if(!e){e={b:0,s:0};m.set(k,e)}
      if(q.buy)e.b+=q.sz;else e.s+=q.sz;tot+=q.sz;siBreak(q)}
    siDetect(m,tot,t0,t1,c);
  }
  // açık çubuktaki işlemler de kırılımı hemen işaretlesin
  for(let i=lowerBound(T,cur*c.TF);i<T.length;i++)siBreak(T[i]);
  if(SI.dirty){SI.dirty=false;siCluster()}
  siStText();
}
setInterval(()=>{try{siRun()}catch(e){}},300);

/* ---- ortak fiyat: farklı çubuklardaki stack bölgelerinin (kırılmış olanlar dahil, son 4 saat) üst üste bindiği fiyat.
   En az 2 bölgenin kesiştiği satırlar kümelenir, her kümede en çok bölgenin kesiştiği satır (eşitse ortadaki) alınır.
   Alıcı ve satıcı bölgesi aynı fiyattaysa orası el değiştiren (flip) seviyedir. En güçlü 6 tanesi gösterilir. ---- */
function siCluster(){
  const tk=S.tick,T=S.trades,t9=T.length?T[T.length-1].t-4*3600000:0,cov=new Map();
  for(const z of SI.z){if(z.t1<t9)continue;
    for(let k=Math.round(z.lo/tk),k1=Math.round(z.hi/tk);k<=k1;k++){let e=cov.get(k);if(!e){e={n:0,b:0,s:0,t:0};cov.set(k,e)}
      e.n++;if(z.dir>0)e.b++;else e.s++;if(z.t1>e.t)e.t=z.t1}}
  const ks=[...cov.keys()].filter(k=>cov.get(k).n>=2).sort((a,b)=>a-b),out=[];
  for(let i=0;i<ks.length;){let j=i;while(j+1<ks.length&&ks[j+1]===ks[j]+1)j++;
    const run=ks.slice(i,j+1),top=Math.max(...run.map(k=>cov.get(k).n)),eq=run.filter(k=>cov.get(k).n===top),
      best=eq[Math.floor((eq.length-1)/2)],e=cov.get(best);
    out.push({p:best*tk,n:e.n,b:e.b,s:e.s,t:e.t});i=j+1}
  out.sort((a,b)=>b.n-a.n||b.t-a.t);SI.cl=out.slice(0,6);
}
function siClOn(){return !!($("siCl")&&$("siCl").checked)}
function siStText(){const el=$("siSt");if(!el)return;let ab=0,as=0;for(const z of SI.z)if(z.br==null){if(z.dir>0)ab++;else as++}
  const s="Yüklü veride ▲ alıcı "+SI.cnt.b+" · ▼ satıcı "+SI.cnt.s+" (etkin ▲"+ab+" ▼"+as+")";
  if(s!==SI.stTxt){SI.stTxt=s;el.textContent=s}}

/* ---- çizim: taralı kutu (çubuk) + sağa uzantı; etiket "▲ 3.4x ×4" ---- */
function siPat(col){const k="p"+col;if(SI[k])return SI[k];
  const c=document.createElement("canvas");c.width=c.height=8;const g=c.getContext("2d");
  g.strokeStyle="rgba("+col+",.6)";g.lineWidth=1.4;g.beginPath();
  g.moveTo(-2,10);g.lineTo(10,-2);g.moveTo(-2,2);g.lineTo(2,-2);g.moveTo(6,10);g.lineTo(10,6);g.stroke();
  return SI[k]=ctx.createPattern(c,"repeat")}
function siUnder(R){
  if(!siCfg().on||!SI.z.length||SI.S!==S)return;
  const {PW,x,y,rowH,vTop,vBot,now}=R,tk=S.tick;
  for(const z of SI.z){z.g=null;
    if(z.t0>now||z.lo-tk*2>vTop||z.hi+tk*2<vBot)continue;
    const xa=x(z.t0),xb=x(z.t1),xe=z.br!=null?x(Math.min(z.br,now)):PW;if(xa>PW||Math.max(xb,xe)<0)continue;
    const yt=y(z.hi)-rowH/2,h=Math.max(4,y(z.lo)+rowH/2-yt),col=z.dir>0?SI_C.up:SI_C.dn,act=z.br==null;
    ctx.fillStyle="rgba("+col+","+(act?.10:.07)+")";ctx.fillRect(xa,yt,Math.max(2,xb-xa),h);
    if(act){ctx.fillStyle=siPat(col);ctx.fillRect(xa,yt,Math.max(2,xb-xa),h)}
    else{ctx.strokeStyle="rgba("+col+",.4)";ctx.lineWidth=1;ctx.strokeRect(Math.round(xa)+.5,Math.round(yt)+.5,Math.max(2,Math.round(xb-xa)-1),Math.max(2,Math.round(h)-1))}
    if(xe>xb){ctx.fillStyle="rgba("+col+","+(act?.07:.03)+")";ctx.fillRect(xb,yt,xe-xb,h);
      if(act){ctx.strokeStyle="rgba("+col+",.45)";ctx.lineWidth=1;ctx.setLineDash([3,4]);ctx.beginPath();
        ctx.moveTo(xb,Math.round(yt)+.5);ctx.lineTo(xe,Math.round(yt)+.5);ctx.moveTo(xb,Math.round(yt+h)-.5);ctx.lineTo(xe,Math.round(yt+h)-.5);
        ctx.stroke();ctx.setLineDash([])}}
    z.g=[xa,xb,yt,h,col];
  }
  // ortak fiyat çizgileri (mor kesikli, kesişen bölge sayısı arttıkça kalınlaşır)
  for(const c of SI.cl){c.g=null;if(!siClOn()||c.p>vTop+tk||c.p<vBot-tk)continue;
    const yy=Math.round(y(c.p))+.5;
    ctx.strokeStyle="rgba(199,125,255,.9)";ctx.lineWidth=c.n>=3?2.2:1.5;ctx.setLineDash([6,3]);
    ctx.beginPath();ctx.moveTo(0,yy);ctx.lineTo(PW,yy);ctx.stroke();ctx.setLineDash([]);c.g=yy}
}
function siTop(R){
  if(!siCfg().on||!SI.z.length||SI.S!==S)return;
  const {PW}=R,used=[];let k=0;
  ctx.save();ctx.font="bold 10.5px system-ui";ctx.textAlign="left";
  // önce ortak fiyat etiketleri (öncelikli): sağ kenarda "ORTAK 26401 · ▲1 ▼2"
  if(siClOn())for(const c of SI.cl){if(c.g==null)continue;
    const parts=[["ORTAK "+siP(c.p)+" ·","#d7b4ff"]];if(c.b)parts.push([" ▲"+c.b,"rgb("+SI_C.up+")"]);if(c.s)parts.push([" ▼"+c.s,"rgb("+SI_C.dn+")"]);
    let w=10;for(const p of parts)w+=ctx.measureText(p[0]).width;
    const hh=15,lx=PW-w-4,ly=Math.round(c.g-hh/2);
    if(ly<66&&lx<392)continue;
    if(used.some(r=>lx<r[0]+r[2]&&lx+w>r[0]&&ly<r[1]+hh&&ly+hh>r[1]))continue;used.push([lx,ly,w]);
    ctx.fillStyle="rgba(10,6,20,.9)";ctx.beginPath();ctx.roundRect?ctx.roundRect(lx,ly,w,hh,3):ctx.rect(lx,ly,w,hh);ctx.fill();
    ctx.strokeStyle="rgba(199,125,255,.95)";ctx.lineWidth=1;ctx.stroke();
    let tx=lx+5;for(const p of parts){ctx.fillStyle=p[1];ctx.fillText(p[0],tx,ly+11);tx+=ctx.measureText(p[0]).width}
  }
  // sonra etkin bölge etiketleri "▲ 3.4x ×4"; yer yoksa bölgenin üstüne/altına kayar
  for(let i=SI.z.length-1;i>=0&&k<14;i--){const z=SI.z[i];if(!z.g||z.br!=null)continue;
    const [xa,xb,yt,h,col]=z.g,lab=(z.dir>0?"▲ ":"▼ ")+siRat(z)+" ×"+z.n,w=ctx.measureText(lab).width+10,hh=15;
    let lx=xb+3;if(lx+w>PW-2)lx=xa-w-3;if(lx<2)lx=2;
    const hit=q=>used.some(r=>lx<r[0]+r[2]&&lx+w>r[0]&&q<r[1]+hh&&q+hh>r[1]);
    let ly=Math.round(yt+h/2-hh/2);
    if(hit(ly))ly=Math.round(yt-hh-1);if(hit(ly))ly=Math.round(yt+h+1);if(hit(ly))continue;
    if(ly<66&&lx<392)continue;                                        // üst banttan uzak dur
    used.push([lx,ly,w]);
    ctx.fillStyle="rgba(6,10,20,.85)";ctx.beginPath();ctx.roundRect?ctx.roundRect(lx,ly,w,hh,3):ctx.rect(lx,ly,w,hh);ctx.fill();
    ctx.strokeStyle="rgba("+col+",.9)";ctx.lineWidth=1;ctx.stroke();
    ctx.fillStyle="rgb("+col+")";ctx.fillText(lab,lx+5,ly+11);k++;
  }
  ctx.restore();
}
const _drawLevelsSI=drawLevels;
drawLevels=function(R){try{siUnder(R)}catch(e){}_drawLevelsSI(R)};
const _drawPart6SI=drawPart6;
drawPart6=function(R){const E=S.events;S.events=E.filter(e=>e.type!=="si");
  try{_drawPart6SI(R)}finally{S.events=E}try{siTop(R)}catch(e){}};

// etkin bölgeler tepki/giriş puanına seviye olarak katılır
if(typeof CONF!=="undefined")CONF.extra.push(()=>{if(!siCfg().on||SI.S!==S)return [];const o=[];
  for(const z of SI.z)if(z.br==null){const n="Stacked "+(z.dir>0?"▲":"▼");o.push({p:z.lo,n,w:2,d:z.dir},{p:z.hi,n,w:2,d:z.dir})}
  if(siClOn())for(const c of SI.cl)o.push({p:c.p,n:"Ortak fiyat",w:2});   // yönsüz: iki taraf da burada iş yaptı
  return o});

/* ---- renk, ses, titreşim ---- */
const _evColorSI=evColor;
evColor=function(e){if(e.type==="si")return e.dir>0?"#26d66a":"#ff4258";return _evColorSI(e)};
SFX.si=function(){const t=AC.currentTime;for(let i=0;i<3;i++)bell(1568,t+i*0.1,0.75)};
VIB.si=[40,40,40,40,40];
