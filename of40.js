"use strict";
/* ===== g43: otomatik gamma + IV yarı yol =====
   gamma.json'u .github/workflows/gamma.yml hafta içi günde 6 kez wyckflow.com/gex sayfasından yeniler (NQ ve GC değerleri).
   Uygulama ölçeği: NQ − basis + 10 (Hyperliquid ≈ CFD+10), altında GC − 15 + altin.json farkı; bu yüzden ≈.
   0DTE seviyeleri NY 16:00'da, hepsi 26 saat sonra (hafta sonu 74) kendiliğinden kalkar: eski çizgi kalmasın.
   IV yarı yol = günlük açılış ± yarım IV bandı. Testi: 2011–2026, NY seansı, "değdi ve geri kapattı" tetiğiyle iki dönemde de artıda. */
const GM={j:null,at:0,C:{f:"#ffb300",c:"#ff5b5b",p:"#2ecc71"}};
(function(){
  const l=document.createElement("label");l.className="ck";
  l.innerHTML='<input id="gmB" type="checkbox" checked><span>Gamma (otomatik)<br><small id="gmN"></small></span>';
  $("ivB").closest("label").after(l);
  const b=document.createElement("button");b.id="gmT";b.type="button";b.textContent="TradingView satırını kopyala";l.after(b);
  try{$("gmB").checked=localStorage.getItem("of_gm")!=="0"}catch(e){}
  $("gmB").addEventListener("change",()=>{try{localStorage.setItem("of_gm",$("gmB").checked?"1":"0")}catch(e){}});
  b.addEventListener("click",()=>{const s=GM.j&&GM.j.tv;if(!s){b.textContent="Gamma henüz gelmedi";return}
    const ok=()=>{b.textContent="Kopyalandı ✓";setTimeout(()=>b.textContent="TradingView satırını kopyala",2500)},no=()=>window.prompt("Satırı kopyala:",s);
    try{navigator.clipboard.writeText(s).then(ok,no)}catch(e){no()}});
})();
function gmLoad(){
  const n=performance.now();if(GM.at&&n-GM.at<(GM.j?600000:60000))return;GM.at=n;
  const q="gamma.json?t="+Math.floor(Date.now()/300000),g=u=>fetch(u).then(r=>r.ok?r.json():Promise.reject());
  g("https://raw.githubusercontent.com/pudingimredxcup-sudo/grafik/main/"+q).catch(()=>g(q)).then(j=>{if(j&&j.nq&&j.at)GM.j=j}).catch(()=>{});
}
function gmLv(){
  gmLoad();const j=GM.j;if(!j||!$("gmB").checked||S.mode!=="live"||RP.on)return [];
  const t0=Date.parse(j.at),now=Date.now(),h=(now-t0)/3600000,wd=new Date(t0).getUTCDay(),eski=h>(wd===5?74:26);
  const au=SYMB==="XAUUSD",e=au?j.gc:j.nq,sa=new Date(t0).toLocaleString("tr-TR",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"});
  const s=eski?"Veri eski ("+sa+"), çizilmiyor":"WyckFlow · "+sa;if($("gmN").textContent!==s)$("gmN").textContent=s;
  if(eski||!e)return [];
  const fk=au?-15+((G39.j&&G39.j.fark&&G39.j.fark[srcFor()==="bn"?"bn":"hl"])||0):-(e.basis||0)+10;
  const p=new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",hourCycle:"h23"}),q=d=>{const o={};for(const x of p.formatToParts(d))o[x.type]=x.value;return o},a=q(new Date(t0)),b=q(new Date(now));
  const z0=!au&&a.day===b.day&&a.month===b.month&&+b.hour<16,r=[];
  const add=(n,v,c,w)=>{if(!(v>0))return;const x=v+fk,m=r.find(o=>Math.abs(o.p-x)<(au?2:12));if(m)m.n+=" + "+n;else r.push({n,p:x,c,w})};
  add("Gamma flip",e.flip,GM.C.f,2);if(z0)add("0DTE flip",e.zf,GM.C.f,1.5);
  if(z0){add("0DTE call wall",e.zc,GM.C.c,1);add("0DTE put wall",e.zp,GM.C.p,1)}
  add("Call wall",e.cw,GM.C.c,1);add("Put wall",e.pw,GM.C.p,1);return r;
}
const _drawLevels43=drawLevels;
drawLevels=function(R){
  _drawLevels43(R);const {PW,HH,y,vTop,vBot,dec}=R,L=gmLv(),b=R.iv;
  if(b){const m=(b.hi+b.lo)/2,u=(b.hi-b.lo)/4;L.push({n:"IV yarı yol",p:m+u,c:IV.C,w:1},{n:"IV yarı yol",p:m-u,c:IV.C,w:1})}
  ctx.save();ctx.font="bold 10px system-ui";
  for(const o of L){if(o.p<vBot||o.p>vTop)continue;const Y=Math.round(y(o.p)),s=o.n+" "+o.p.toFixed(dec),w=ctx.measureText(s).width+8;
    ctx.strokeStyle=o.c;ctx.lineWidth=o.w;ctx.globalAlpha=.8;ctx.setLineDash(o.w>1?[]:[6,5]);ctx.beginPath();ctx.moveTo(0,Y+.5);ctx.lineTo(PW,Y+.5);ctx.stroke();
    ctx.globalAlpha=1;const Yc=lbPut(R,4,w,Y);if(Yc<HH-2)lbAdd(R,s,4,w,Yc,o.c,1)}
  ctx.restore();
};
