"use strict";
/* ===== g9: Olası tepki / Giriş bölgesi =====
   Bir absorption bölgesi önemli bir seviyeye (önceki gün POC/VAH/VAL, seans POC/VAH/VAL, HVN/LVN, VWAP;
   sonraki aşamalarda naked POC, seans tepe/dipleri, delta uyumsuzluğu) denk gelirse puanlanır.
   Puan eşiği geçerse "Olası tepki". Fiyat bölgeden tepki yönünde uzaklaşır ve delta da o yöne dönerse
   "Giriş bölgesi": geri dönüşte giriş, stop bölgenin 3 tik ötesi (bölge kırılma kuralıyla aynı yer).
   Canlı veride her bölgenin sonucu telefonda saklanır; uyarıda gösterilen isabet bu ölçümdür, tahmin değildir. */
const CONF={extra:[],flash:null,st:null};
const CONF_C={re:"255,214,10",up:"57,255,136",dn:"255,59,92"};

// Ayarlar: Seviyeler grubuna bölge anahtarı + eşik, Alarmlar grubuna iki uyarı
(function(){
  const az=$("absz")&&$("absz").closest("label");
  if(az&&!$("conf")){
    const a=document.createElement("label");a.innerHTML='<input id="conf" type="checkbox" checked> Tepki / giriş bölgeleri';
    const b=document.createElement("label");b.innerHTML='Tepki eşiği <select id="confMin"><option value="3" selected>3 puan</option><option value="4">4 puan</option><option value="5">5 puan</option></select>';
    const c=document.createElement("span");c.id="confSt";c.style.color="var(--mut)";
    az.after(a);a.after(b);b.after(c)}
  const ab=$("aAbs")&&$("aAbs").closest("label");
  if(ab&&!$("aRe")){
    const a=document.createElement("label");a.innerHTML='<input id="aRe" type="checkbox" checked> Olası tepki';
    const b=document.createElement("label");b.innerHTML='<input id="aEn" type="checkbox" checked> Giriş bölgesi';
    ab.after(a);a.after(b)}
  const ids=["conf","confMin","aRe","aEn"];
  try{const o=JSON.parse(localStorage.getItem("of_ui3")||"{}");
    for(const id of ids){const el=$(id);if(!el||!(id in o))continue;
      if(el.type==="checkbox")el.checked=!!o[id];else if(el.querySelector('option[value="'+o[id]+'"]'))el.value=o[id]}}catch(e){}
  const save=()=>{const o={};for(const id of ids){const el=$(id);if(el)o[id]=el.type==="checkbox"?el.checked:el.value}
    try{localStorage.setItem("of_ui3",JSON.stringify(o))}catch(e){}};
  for(const id of ids){const el=$(id);if(el)el.addEventListener("change",save)}
})();

/* ---- yardımcılar ---- */
function confDp(){const t=S.tick||1;return Math.max(0,Math.min(6,-Math.floor(Math.log10(t)+1e-9)))}
function confP(p){return (+p).toFixed(confDp())}
function confRng(z){return z.lo===z.hi?confP(z.lo):confP(z.lo)+"–"+confP(z.hi)}
function confAgo(ms){const s=Math.max(0,Math.round(ms/1000));return s<3600?Math.floor(s/60)+":"+String(s%60).padStart(2,"0"):Math.floor(s/3600)+" sa "+Math.floor(s%3600/60)+" dk"}
function confOn(){return !!($("conf")&&$("conf").checked)}

/* ---- sonuç kaydı (yalnızca canlı veride oluşan bölgeler; yeniden yüklemede tekrar sayılmaz) ---- */
function confLoad(){if(CONF.st)return CONF.st;try{CONF.st=JSON.parse(localStorage.getItem("of_conf")||"{}")}catch(e){CONF.st={}}return CONF.st}
function confRec(z,ty,r){
  if(z.cf.silent||S.mode!=="live"||RP.on)return;
  const st=confLoad(),a=st[SYMB]||(st[SYMB]=[]),k=z.t0+"_"+z.dir+"_"+ty;
  if(a.some(o=>o.k===k))return;
  a.push({k,ty,r,t:Date.now()});if(a.length>400)a.splice(0,a.length-400);
  try{localStorage.setItem("of_conf",JSON.stringify(st))}catch(e){}
  confStText();
}
function confStat(ty){const a=(confLoad()[SYMB]||[]).filter(o=>o.ty===ty&&o.r!=="x");return {w:a.filter(o=>o.r==="w").length,n:a.length}}
function confStText(){const el=$("confSt");if(!el)return;const r=confStat("re"),e=confStat("en");
  el.textContent="İsabet: tepki "+r.w+"/"+r.n+" · giriş "+e.w+"/"+e.n}
confStText();

/* ---- seviyeler ve puanları ---- */
function confLevels(){
  const L=[],add=(p,n,w,d)=>{if(isFinite(p))L.push({p:+p,n,w,d})};   // d: yalnızca bu yöndeki bölgeye puan (yoksa iki yöne)
  if(S.mode==="live"&&LVL.pdKey===pdKey())LVL.pd.slice(0,2).forEach((d,i)=>{
    add(d.poc,d.name+" POC",i?2:3);add(d.vah,d.name+" VAH",i?1:2);add(d.val,d.name+" VAL",i?1:2)});
  if(S.va){add(S.va.poc,"Seans POC",2);add(S.va.vah,"Seans VAH",1);add(S.va.val,"Seans VAL",1)}
  const pn=performance.now();if(pn-LVL.at>4000){LVL.at=pn;LVL.key=SYMB+"|"+S.tick;try{calcNodes()}catch(e){}}
  for(const p of LVL.hvn)add(p,"HVN",2);for(const p of LVL.lvn)add(p,"LVN",1);
  if(S.vw&&S.vw.v>0)add(S.vw.pv/S.vw.v,"VWAP",1);
  for(const f of CONF.extra){try{for(const o of f()||[])add(o.p,o.n,o.w,o.d)}catch(e){}}
  return L;
}
// absorption bölgesi bir seviyeye denk geliyor mu: puan = absorption (1, hacim büyük işlem eşiğinin 8 katıysa 2) + seviye puanları (en çok 5)
function confEval(z,t){
  if(!confOn()||!S.tick||z.cf)return;
  if(SILENT&&t<Date.now()-3*3600000)return;   // geçmiş yüklemesinde yalnızca son 3 saat
  const tk=S.tick,mid=(z.lo+z.hi)/2,tol=Math.max(3*tk,mid*0.00012),why=[];let ls=0;
  for(const o of confLevels())if((!o.d||o.d===z.dir)&&o.p>=z.lo-tol&&o.p<=z.hi+tol&&!why.includes(o.n)){why.push(o.n);ls+=o.w}
  if(ls<2)return;
  const v=confVol(z),big=bigThr(),sc=1+(isFinite(big)&&v>=big*8?1:0)+Math.min(5,ls);
  if(sc<(+$("confMin").value||3))return;
  // aynı yönde etkin bölge varsa yenisi açılmaz. Ters yönde yakın zamanda açılmış bölge varsa güçlü olan kazanır:
  // yeni emilim en az 1,5 kat hacimliyse eskisi iptal, değilse iki taraflı emilim = sıkışma, uyarı yok.
  const cx=[];
  for(const o of S.zn){if(o===z||!o.cf||o.cf.done||!(z.lo<=o.hi+tol&&z.hi>=o.lo-tol))continue;
    if(o.dir===z.dir)return;
    if(t-o.cf.t>=5*60000)continue;
    if(v<confVol(o)*1.5)return;
    cx.push(o)}
  for(const o of cx){const en=o.cf.st==="en";o.cf.cx=true;if(en)o.cf.er="x";confEnd(o,t);if(en)confRec(o,"en","x")}
  z.cf={st:"re",sc,why,t,d:0,silent:SILENT,done:false};
  if(!SILENT)CONF.flash={t:performance.now(),col:CONF_C.re};
  if($("aRe").checked)pushEvent({t,px:z.dir>0?z.lo:z.hi,type:"re",dir:z.dir,
    text:"◆ Olası tepki "+(z.dir>0?"▲ ":"▼ ")+confRng(z)+" · "+why.join(" + ")+" · puan "+sc,short:"TEPKİ"});
}
const _absZoneC=absZone;
absZone=function(t,px,dir,ts){
  _absZoneC(t,px,dir,ts);const Z=S.zn;if(!Z)return;
  for(let i=Z.length-1;i>=0;i--){const z=Z[i];if(z.dir===dir&&z.t1===t&&px>=z.lo&&px<=z.hi){try{confEval(z,t)}catch(e){}break}}
};

// bölgede (±1 tik) absorption süresince işlem gören toplam hacim
function confVol(z){const tk=S.tick;let v=0;
  for(let i=lowerBound(S.trades,z.t0),n=S.trades.length;i<n;i++){const q=S.trades[i];if(q.t>z.t1)break;
    if(q.px>=z.lo-tk*1.5&&q.px<=z.hi+tk*1.5)v+=q.sz}return v}
/* ---- her işlemde: onay, geri dönüş (giriş) ve sonuç takibi ---- */
function confEnd(z,t){const c=z.cf;c.done=true;c.end=t;if(!c.rr){c.rr="x";confRec(z,"re","x")}}
function confTick(t,px,sz,buy){
  const tk=S.tick;
  for(const z of S.zn){const c=z.cf;if(!c||c.done)continue;
    // onay deltası son absorption'dan sonra sayılır (emilen işlemler onayı bozmasın)
    if(c.t1!==z.t1){c.t1=z.t1;c.d=0}
    if(t>z.t1)c.d+=buy?sz:-sz;
    const s=z.dir,edge=s>0?z.hi:z.lo,far=s>0?z.lo:z.hi,mid=(z.lo+z.hi)/2,
      T=Math.max(8*tk,mid*0.0004),C=Math.max(5*tk,mid*0.00015),mv=(px-edge)*s,brk=Math.round((far-px)*s/tk)>2;
    // tepki sonucu: kırılmadan önce T kadar gitti mi
    if(!c.rr){if(mv>=T-1e-9){c.rr="w";c.rT=t;confRec(z,"re","w")}else if(brk){c.rr="l";confRec(z,"re","l")}}
    if(c.st==="re"){
      if(brk||t-c.t>30*60000){confEnd(z,t);continue}
      if(mv>=C-1e-9&&c.d*s>0){
        c.st="en";c.ct=t;c.stop=far-s*3*tk;
        if(!c.silent)CONF.flash={t:performance.now(),col:s>0?CONF_C.up:CONF_C.dn};
        if($("aEn").checked)pushEvent({t,px:edge,type:"en",dir:s,
          text:(s>0?"▲":"▼")+" GİRİŞ BÖLGESİ "+confRng(z)+" · stop "+confP(c.stop)+" · "+c.why.join(" + "),short:"GİRİŞ"});
      }
    }else if(!c.fill){
      if(brk||t-c.ct>45*60000){c.er="x";confEnd(z,t);confRec(z,"en","x")}
      else if((px-edge)*s<=1e-9){c.fill=t;
        if($("aEn").checked)pushEvent({t,px:edge,type:"rt",dir:s,
          text:"Fiyat giriş bölgesinde "+(s>0?"▲ ":"▼ ")+confRng(z)+" · stop "+confP(c.stop),short:"GİRİŞTE"})}
    }else{
      if(brk){c.er="l";confEnd(z,t);confRec(z,"en","l")}
      else if(mv>=T-1e-9){c.er="w";c.eT=t;confEnd(z,t);confRec(z,"en","w")}
      else if(t-c.fill>90*60000){c.er="x";confEnd(z,t);confRec(z,"en","x")}
    }
  }
}
const _detAbsC=detectAbsorption;
detectAbsorption=function(t,px,sz,buy){_detAbsC(t,px,sz,buy);if(S.zn&&S.tick)try{confTick(t,px,sz,buy)}catch(e){}};

/* ---- çizim: dolgu baloncukların altında, çerçeve + etiket + üst bant en üstte ---- */
function confUnder(R){
  if(!confOn()||!S.zn)return;
  const {PW,x,y,rowH,vTop,vBot,now,tick}=R;
  for(const z of S.zn){const c=z.cf;z.cg=null;if(!c)continue;
    if(z.t0>now||z.lo-tick*4>vTop||z.hi+tick*4<vBot)continue;
    const xa=x(z.t0),xe=c.done?x(Math.min(c.end,now)):PW;if(xa>PW||xe<0)continue;
    let yt=y(z.hi)-rowH/2-2,h=y(z.lo)+rowH/2+2-yt;if(h<10){yt-=(10-h)/2;h=10}
    const col=c.st==="en"?(z.dir>0?CONF_C.up:CONF_C.dn):CONF_C.re;
    ctx.fillStyle="rgba("+col+","+(c.done?.05:c.st==="en"?.22:.16)+")";ctx.fillRect(xa,yt,Math.max(4,xe-xa),h);
    z.cg=[xa,Math.max(xa+4,xe),yt,h,col];
  }
}
function confPill(s,x0,y0,bg,fg,f){ctx.font=f;const w=ctx.measureText(s).width+10;
  ctx.fillStyle=bg;ctx.beginPath();ctx.roundRect?ctx.roundRect(x0,y0,w,17,4):ctx.rect(x0,y0,w,17);ctx.fill();
  ctx.fillStyle=fg;ctx.fillText(s,x0+5,y0+12.5);return w}
function confFit(s,mw){if(ctx.measureText(s).width<=mw)return s;while(s.length>4&&ctx.measureText(s+"…").width>mw)s=s.slice(0,-1);return s+"…"}
function confTop(R){
  if(!confOn()||!S.zn)return;
  const {PW,HH,now,vTop,vBot}=R,pn=performance.now(),used=[];
  ctx.save();ctx.textAlign="left";let ban=null;
  for(let k=S.zn.length-1;k>=0;k--){const z=S.zn[k],c=z.cf;if(!c)continue;
    if(!c.done){if(c.st==="en"){if(!ban||ban.cf.st!=="en"||c.ct>ban.cf.ct)ban=z}
      else if(now-c.t<10*60000&&(!ban||(ban.cf.st!=="en"&&c.t>ban.cf.t)))ban=z}
    if(!z.cg)continue;const [xa,xe,yt,h,col]=z.cg,en=c.st==="en",act=!c.done,s=z.dir,ar=s>0?"▲":"▼";
    ctx.lineWidth=act?(en?2.6:2):1.2;ctx.setLineDash(act&&!en?[7,4]:[]);
    if(act&&en){ctx.shadowColor="rgb("+col+")";ctx.shadowBlur=9+7*Math.sin(pn/230)}
    ctx.strokeStyle="rgba("+col+","+(act?1:.5)+")";
    ctx.strokeRect(Math.round(xa)+.5,Math.round(yt)+.5,Math.max(1,Math.round(xe-xa)-1),Math.max(1,Math.round(h)-1));
    ctx.shadowBlur=0;ctx.setLineDash([]);
    if(!act&&(c.cx||now-c.end>20*60000))continue;   // iptal edilenlerin ve 20 dk önce bitenlerin etiketi yok
    let lab;
    if(act)lab=en?(c.fill?ar+" GİRİŞTE · stop "+confP(c.stop):ar+" GİRİŞ BÖLGESİ · stop "+confP(c.stop)):"◆ OLASI TEPKİ "+ar+" · "+c.why.join("+");
    else if(c.cx)lab="– iptal (ters emilim)";
    else if(c.er)lab=c.er==="w"?"✓ GİRİŞ hedefe gitti":c.er==="l"?"✗ GİRİŞ stop oldu":"– giriş olmadı";
    else lab=c.rr==="w"?"✓ TEPKİ geldi":c.rr==="l"?"✗ TEPKİ gelmedi":"– süre doldu";
    ctx.font="bold 11px system-ui";const w=ctx.measureText(lab).width+10,lx=Math.min(Math.max(2,xa),PW-w-2);
    let ly=yt>20?yt-19:yt+h+2;
    const hit=q=>used.some(r=>lx<r[0]+r[2]&&lx+w>r[0]&&q<r[1]+18&&q+18>r[1]);
    if(hit(ly)){ly=yt+h+2;if(hit(ly))continue}used.push([lx,ly,w]);
    if(act)confPill(lab,lx,ly,"rgb("+col+")","#05080f","bold 11px system-ui");
    else confPill(lab,lx,ly,"rgba(6,10,20,.88)",c.er==="w"||(!c.er&&c.rr==="w")?"#39ff88":c.er==="l"||(!c.er&&c.rr==="l")?"#ff5c70":"#8a95a6","bold 11px system-ui");
  }
  // yeni uyarıda grafik çerçevesi 2 sn yanıp söner
  const F=CONF.flash;
  if(F&&pn-F.t<2200){const a=(1-(pn-F.t)/2200)*(.55+.45*Math.abs(Math.sin(pn/120)));
    ctx.lineWidth=6;ctx.strokeStyle="rgba("+F.col+","+a.toFixed(3)+")";ctx.strokeRect(3,3,PW-6,HH-6)}
  // üst bant: etkin giriş bölgesi, yoksa son 10 dakikadaki olası tepki (bölge ekran dışında olsa da görünür)
  if(ban){const z=ban,c=z.cf,en=c.st==="en",s=z.dir,col="rgb("+(en?(s>0?CONF_C.up:CONF_C.dn):CONF_C.re)+")",
      off=z.lo>vTop?"  ↑ ekranın üstünde":z.hi<vBot?"  ↓ ekranın altında":"",st=confStat(en?"en":"re");
    const l1=(s>0?"▲ ":"▼ ")+(en?(c.fill?"GİRİŞTE ":"GİRİŞ BÖLGESİ "):"OLASI TEPKİ ")+confRng(z)+off;
    const l2=(en?"stop "+confP(c.stop)+" · ":"")+c.why.join(" + ")+" · puan "+c.sc;
    const l3=confAgo(now-(en?c.ct:c.t))+" önce · "+(st.n?"isabet %"+Math.round(st.w/st.n*100)+" ("+st.n+" sonuç)":"isabet: henüz veri yok");
    const bw=Math.min(PW-12,380),bx=6,by=6;
    ctx.fillStyle="rgba(5,8,15,.93)";ctx.beginPath();ctx.roundRect?ctx.roundRect(bx,by,bw,56,6):ctx.rect(bx,by,bw,56);ctx.fill();
    ctx.lineWidth=2;ctx.strokeStyle=col;if(en&&!c.fill){ctx.shadowColor=col;ctx.shadowBlur=8+6*Math.sin(pn/230)}ctx.stroke();ctx.shadowBlur=0;
    ctx.fillStyle=col;ctx.font="bold 14px system-ui";ctx.fillText(confFit(l1,bw-16),bx+8,by+18);
    ctx.fillStyle="#dfe5ee";ctx.font="11px system-ui";ctx.fillText(confFit(l2,bw-16),bx+8,by+34);
    ctx.fillStyle="#8f9aab";ctx.font="10.5px system-ui";ctx.fillText(confFit(l3,bw-16),bx+8,by+49);
  }
  ctx.restore();
}
const _drawLevelsC=drawLevels;
drawLevels=function(R){_drawLevelsC(R);try{confUnder(R)}catch(e){}};
// olay işaretleri listesinde bu üç tür çizilmez (bölgenin kendisi zaten belirgin)
const _drawPart6C=drawPart6;
drawPart6=function(R){const E=S.events;S.events=E.filter(e=>e.type!=="re"&&e.type!=="en"&&e.type!=="rt");
  try{_drawPart6C(R)}finally{S.events=E}try{confTop(R)}catch(e){}};

/* ---- renk, ses, titreşim ---- */
EVC.re="#ffd60a";
const _evColorC=evColor;
evColor=function(e){if(e.type==="en"||e.type==="rt")return e.dir>0?"#39ff88":"#ff3b5c";return _evColorC(e)};
SFX.re=function(){const t=AC.currentTime;bell(1047,t,1.2);bell(1319,t+0.22,1.2)};
SFX.en=function(){const t=AC.currentTime;for(const k of [0,0.6])[1319,1568,2093].forEach((f,i)=>bell(f,t+k+i*0.12,1.3))};
SFX.rt=function(){const t=AC.currentTime;bell(1760,t,1.1);bell(1760,t+0.17,1.1)};
VIB.re=[90,60,90];VIB.en=[220,90,220,90,450];VIB.rt=[70,50,70];
