"use strict";
/* ===== g19: Naked POC =====
   Önceki günlerin (NY 18:00 → 18:00) POC'larından, o gün kapandıktan sonra fiyatın bir daha hiç işlem görmediği
   (dokunulmamış) olanlar. Profil, önceki gün seviyeleriyle aynı yöntemle hesaplanır (1 dk mum, yetmezse 5 dk).
   Dokunma kontrolü: gün kapanışından bu yana mumlar, sonra canlı işlemler. Fiyat dokununca seviye listeden çıkar.
   Ekrandaki naked POC'lar çizgiyle, ekran dışındaki en yakın üst/alt naked POC sağ kenarda okla gösterilir.
   Tepki/giriş puanına (CONF) seviye olarak eklenir. */
const NP={key:"",busy:false,at:0,fail:"",list:[],chk:0,lp:null};
const NP_C="#e879f9";

// Ayarlar: Seviyeler → "Önceki gün" satırının altına, Alarmlar → "Giriş bölgesi" altına
(function(){
  const pd=$("prevD")&&$("prevD").closest("label");
  if(pd&&!$("npoc")){const l=document.createElement("label");
    l.innerHTML='Naked POC <select id="npoc"><option value="0">Kapalı</option><option value="3">3 gün</option><option value="5" selected>5 gün</option></select>';pd.after(l)}
  const en=$("aEn")&&$("aEn").closest("label");
  if(en&&!$("aNP")){const l=document.createElement("label");l.innerHTML='<input id="aNP" type="checkbox" checked> Naked POC dokunuşu';en.after(l)}
  const ids=["npoc","aNP"];
  try{const o=JSON.parse(localStorage.getItem("of_ui8")||"{}");
    for(const id of ids){const el=$(id);if(!el||!(id in o))continue;
      if(el.type==="checkbox")el.checked=!!o[id];else if(el.querySelector('option[value="'+o[id]+'"]'))el.value=o[id]}}catch(e){}
  const save=()=>{const o={};for(const id of ids){const el=$(id);if(el)o[id]=el.type==="checkbox"?el.checked:el.value}
    try{localStorage.setItem("of_ui8",JSON.stringify(o))}catch(e){}};
  for(const id of ids){const el=$(id);if(el)el.addEventListener("change",save)}
})();
function npN(){const el=$("npoc");return el?+el.value||0:0}
function npLive(){return S.mode==="live"&&!(typeof RP!=="undefined"&&RP&&RP.on)}

/* ---- yükleme: son 6 günün profili + kapanıştan bu yana dokunuldu mu (10 dk'da bir yenilenir) ---- */
function npLoad(){
  const key=pdKey(),now=Date.now();
  if(NP.busy&&now-NP.at<30000)return;
  if(NP.key===key&&now-NP.at<10*60000)return;
  if(NP.fail===key&&now-NP.at<60000)return;
  NP.busy=true;NP.at=now;const t=S.tick,E=[LVL.d0];
  for(let i=0;i<6;i++)E.push(lastAt(NYZ,18,0,E[E.length-1]-1));
  Promise.all([kl("1m",Math.max(E[6],now-4990*60000),now),kl("5m",E[6],now)]).then(([m1,m5])=>{
    NP.busy=false;if(key!==pdKey()||t!==S.tick)return;
    let m1s=Infinity;for(const c of m1)if(c.t<m1s)m1s=c.t;
    // dokunma kontrolü: 1 dk mum olan yerde 1 dk, daha eskisinde 5 dk
    const C=m5.filter(c=>c.t+300000<=m1s).concat(m1).filter(c=>c.v>0&&c.h>=c.l).sort((a,b)=>a.t-b.t);
    const days=[];
    for(let i=0;i<6;i++){const s=E[i+1],e=E[i];
      let cs=m1.filter(c=>c.t>=s&&c.t<e),f1=Infinity;for(const c of cs)if(c.t<f1)f1=c.t;
      if(!(f1<=s+120000))cs=m5.filter(c=>c.t>=s&&c.t<e);
      let lo=Infinity,hi=-Infinity;for(const c of cs)if(c.v>0){if(c.l<lo)lo=c.l;if(c.h>hi)hi=c.h}
      if(!(hi>=lo))continue;
      const bt=t*Math.max(1,Math.ceil((hi-lo)/t/1500)),kMin=Math.floor(lo/bt+1e-6),v=new Float64Array(Math.floor(hi/bt+1e-6)-kMin+1);
      for(const c of cs){if(!(c.v>0))continue;const a=Math.floor(c.l/bt+1e-6)-kMin,b=Math.floor(c.h/bt+1e-6)-kMin,per=c.v/(b-a+1);for(let k=a;k<=b;k++)v[k]+=per}
      const va=vaOf(v,kMin,bt);
      if(va)days.push({poc:+va.poc.toFixed(decimals(t)),bt,tot:va.tot,e,ago:i+1,name:WD.format(new Date(e-3600000))});
    }
    const mx=days.reduce((a,o)=>Math.max(a,o.tot),0),out=[];let tEnd=0;
    for(const c of C)tEnd=Math.max(tEnd,c.t+(c.t>=m1s?60000:300000));
    for(const d of days){if(d.tot<mx*0.3)continue;   // hafta sonu gibi hacmi çok düşük günler atlanır
      let hit=false;for(const c of C){if(c.t<d.e)continue;if(c.l<=d.poc+1e-9&&c.h>=d.poc-1e-9){hit=true;break}}
      if(!hit)out.push(d)}
    NP.list=out;NP.key=key;NP.chk=Math.min(tEnd||now,now);NP.lp=null;
  }).catch(()=>{NP.busy=false;NP.fail=key});
}
/* ---- canlı dokunma kontrolü: son kontrolden bu yana işlem aralığı POC'u kapsıyor mu ---- */
function npCheck(){
  const T=S.trades;if(!T.length||!NP.list.length)return;
  const i0=lowerBound(T,NP.chk);if(i0>=T.length)return;
  let lo=Infinity,hi=-Infinity;for(let i=i0;i<T.length;i++){const p=T[i].px;if(p<lo)lo=p;if(p>hi)hi=p}
  if(NP.lp!=null){lo=Math.min(lo,NP.lp);hi=Math.max(hi,NP.lp)}
  const q=T[T.length-1];NP.chk=q.t+1;NP.lp=q.px;
  const n=npN();
  for(const d of NP.list)if(lo<=d.poc+1e-9&&hi>=d.poc-1e-9){d.hit=q.t;
    if(d.ago<=n&&$("aNP")&&$("aNP").checked)pushEvent({t:q.t,px:d.poc,type:"np",dir:0,short:"nPOC",
      text:"◎ Naked POC'a dokunuldu: "+d.name+" "+confP(d.poc)+" ("+d.ago+" gün önceki)"})}
  NP.list=NP.list.filter(d=>!d.hit);
}

/* ---- çizim: ekrandakiler kesikli mor çizgi + sağda etiket; ekran dışındaki en yakın üst/alt sağ kenarda ---- */
function npLab(s,xr,Y){const w=ctx.measureText(s).width+8;
  ctx.fillStyle="rgba(6,10,20,.85)";ctx.fillRect(xr-w,Y-12,w,13);ctx.fillStyle=NP_C;ctx.fillText(s,xr-4,Y-2)}
function npDraw(R){
  const n=npN();if(!n||!npLive()||!S.tick)return;
  if(S.ready)npLoad();
  if(NP.key!==pdKey())return;
  try{npCheck()}catch(e){}
  const {PW,HH,y,vTop,vBot,dec,now}=R,L=NP.list.filter(d=>d.ago<=n);if(!L.length)return;
  const ins=[],up=[],dn=[];
  for(const d of L){if(d.poc>vTop)up.push(d);else if(d.poc<vBot)dn.push(d);else ins.push(d)}
  ctx.save();ctx.font="bold 10px system-ui";ctx.textAlign="right";
  ctx.strokeStyle=NP_C;ctx.lineWidth=1.5;ctx.setLineDash([3,4]);
  for(const d of ins){const Y=Math.round(y(d.poc))+.5;ctx.beginPath();ctx.moveTo(0,Y);ctx.lineTo(PW,Y);ctx.stroke()}
  ctx.setLineDash([]);
  ins.sort((a,b)=>b.poc-a.poc);let last=-99;
  for(const d of ins){const Yc=Math.max(Math.round(y(d.poc)),last+13);if(Yc>HH-2)break;last=Yc;
    npLab("nPOC "+d.name+" "+d.poc.toFixed(dec),PW-4,Yc)}
  // üstte "olası tepki" bandı varsa ok etiketi onun altına iner
  const ban=typeof confOn==="function"&&confOn()&&S.zn&&S.zn.some(z=>z.cf&&!z.cf.done&&(z.cf.st==="en"||now-z.cf.t<10*60000));
  const nu=up.sort((a,b)=>a.poc-b.poc)[0],nd=dn.sort((a,b)=>b.poc-a.poc)[0];
  ctx.globalAlpha=.9;
  // sağ kenardaki VAH/VAL/POC/VWAP kenar etiketleriyle çakışmasın diye 60 px içeride
  if(nu)npLab("↑ nPOC "+nu.name+" "+nu.poc.toFixed(dec),PW-60,ban?78:18);
  if(nd)npLab("↓ nPOC "+nd.name+" "+nd.poc.toFixed(dec),PW-60,HH-6);
  ctx.restore();
}
const _drawLevelsNP=drawLevels;
drawLevels=function(R){_drawLevelsNP(R);try{npDraw(R)}catch(e){}};

// tepki / giriş puanı: dünkü POC zaten önceki gün seviyesi olarak sayılıyorsa naked olması +1, değilse +2
CONF.extra.push(()=>{const n=npN();if(!n||!npLive()||NP.key!==pdKey())return [];
  return NP.list.filter(d=>d.ago<=n).map(d=>({p:d.poc,n:"nPOC "+d.name,w:(LVL.pd||[]).some(q=>Math.abs(q.poc-d.poc)<=d.bt)?1:2}))});

EVC.np=NP_C;
SFX.np=function(){const t=AC.currentTime;bell(880,t,0.9);bell(1175,t+0.18,0.9)};
VIB.np=[60,40,60];
