"use strict";
/* ===== g20: Olası giriş noktaları ve giriş koşulları =====
   Fiyatın altındaki en yakın destek ve üstündeki en yakın direnç izlenir. Destek/direnç = önemli seviyelerin kümesi
   (önceki gün POC/VAH/VAL, seans POC/VAH/VAL, HVN/LVN, VWAP, naked POC; kümenin ağırlığı en az 2).
   Fiyat seviyeye gelince 7 order flow koşulu tek tek kontrol edilir:
     1 seviyeye dokundu · 2 emilim (absorption/iceberg) · 3 delta döndü (son 20 sn) · 4 stacked imbalance
     5 delta uyumsuzluğu · 6 emir defteri ağırlığı · 7 seviyeden döndü
   Eşik kadar koşul + en az bir order flow onayı (2/4/5) + bir tetik (3/7) + R:R ≥ 1.2 → "GİRİŞ ADAYI".
   Plan: giriş = o anki ask/bid, stop = tepki dibinin/tepesinin 2 tik ötesi, TP1/TP2 = karşı yöndeki sıradaki seviyeler.
   Kontrol listesidir, kendiliğinden işlem açmaz. Sonuç (önce TP1 mi SL mi) canlı veride ölçülüp telefonda saklanır. */
const EC={at:0,sides:null,focus:null,other:null,fired:new Map(),act:[],st:null,sig:"",open:false,pin:0,pinT:0,last:null,hold:0};
const EC_COL={far:"#8a95a6",watch:"#9fb0c8",ready:"#ffd60a",up:"#39ff88",dn:"#ff3b5c"};
const EC_SH=["Dokundu","Emilim","Delta","Stacked","Uyumsuzluk","Defter","Dönüş"],EC_RK={cand:3,ready:2,watch:1,far:0};

/* ---- ayarlar: Seviyeler → tepki ayarlarının altına; Alarmlar → "Giriş bölgesi" altına ---- */
function ecSave(){const o={open:EC.open};for(const id of ["ec","ecMin","aEC"]){const el=$(id);if(el)o[id]=el.type==="checkbox"?el.checked:el.value}
  try{localStorage.setItem("of_ui9",JSON.stringify(o))}catch(e){}}
(function(){
  let an=$("confSt");if(!an){const g=$("showVA")&&$("showVA").closest(".grp");an=g?g.lastElementChild:null}
  if(an&&!$("ec")){
    const a=document.createElement("label");a.innerHTML='<input id="ec" type="checkbox" checked> Giriş noktaları / koşulları';
    const b=document.createElement("label");b.innerHTML='Aday eşiği <select id="ecMin"><option value="4" selected>4 koşul</option><option value="5">5 koşul</option><option value="6">6 koşul</option></select>';
    const c=document.createElement("span");c.id="ecSt";c.style.color="var(--mut)";
    an.after(a);a.after(b);b.after(c)}
  const en=$("aEn")&&$("aEn").closest("label");
  if(en&&!$("aEC")){const l=document.createElement("label");l.innerHTML='<input id="aEC" type="checkbox" checked> Giriş adayı';en.after(l)}
  let o={};try{o=JSON.parse(localStorage.getItem("of_ui9")||"{}")}catch(e){}
  for(const id of ["ec","ecMin","aEC"]){const el=$(id);if(!el)continue;
    if(id in o){if(el.type==="checkbox")el.checked=!!o[id];else if(el.querySelector('option[value="'+o[id]+'"]'))el.value=o[id]}
    el.addEventListener("change",()=>{ecSave();EC.sig="";EC.at=0})}
  if("open" in o)EC.open=!!o.open;
})();

/* ---- kart (grafiğin sol altında, yakınlaştırma düğmelerinin üstünde) ---- */
(function(){
  const st=document.createElement("style");
  st.textContent=`#ecCard{position:absolute;left:8px;bottom:104px;z-index:22;width:min(270px,calc(100% - 150px));display:none;background:rgba(5,8,15,.93);border:1.5px solid #3a4456;border-radius:10px;padding:6px 9px 7px;font-size:12px;line-height:1.5;color:#dfe5ee;font-variant-numeric:tabular-nums}
#ecCard.show{display:block}
#ecCard .eh{display:flex;align-items:center;gap:6px;font-weight:700;cursor:pointer}
#ecCard .et{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#ecCard .eb{border-radius:9px;padding:0 7px;font-size:11px;color:#05080f;white-space:nowrap}
#ecCard .en{color:#8f9aab;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#ecCard .ck{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#ecCard .ck.y{color:#e8fff0}#ecCard .ck.y b{color:#39ff88}#ecCard .ck.n{color:#6b7686}
#ecCard .ck i{font-style:normal;color:#8f9aab;margin-left:5px}
#ecCard .ew{color:#ffb547;font-size:11px}
#ecCard .ep{margin-top:3px;padding-top:3px;border-top:1px solid #1d2636}
#ecCard .sl{color:#ff6b7f}#ecCard .tp{color:#39ff88}
#ecCard button{padding:3px 9px;font-size:12px;margin-top:4px}
#ecCard .eo{margin-top:4px;color:#9fb0c8;font-size:11px;cursor:pointer}
#ecCard .ef{color:#6b7686;font-size:10.5px}
#ecCard .e7{display:flex;flex-wrap:wrap;gap:0 7px;font-size:11px}#ecCard .e7 .y{color:#39ff88}#ecCard .e7 .n{color:#5d6878}
.ecHi{outline:3px solid #ffd60a!important;outline-offset:2px}`;
  document.head.appendChild(st);
  const c=document.createElement("div");c.id="ecCard";$("stage").appendChild(c);
  c.addEventListener("pointerdown",e=>{EC.hold=performance.now();e.stopPropagation()});
  c.addEventListener("click",e=>{const b=e.target.closest("[data-ec]");EC.hold=0;if(!b)return;
    const a=b.dataset.ec;
    if(a==="t"){EC.open=!EC.open;ecSave()}
    else if(a==="sw"){EC.pin=EC.other?EC.other.s:0;EC.pinT=Date.now();EC.at=0}
    else if(a==="demo")ecToDemo();
    EC.sig="";try{ecTick(true)}catch(_){}});
})();

/* ---- yardımcılar ---- */
function ecOn(){return !!($("ec")&&$("ec").checked)}
function ecRd(v){const t=S.tick;return +(Math.round(v/t)*t).toFixed(decimals(t))}
function ecFp(v){return (+v).toFixed(decimals(S.tick||1))}
function ecNow(){const T=S.trades;return T.length?T[T.length-1].t:Date.now()}
function ecLiveRec(){return S.mode==="live"&&!(typeof RP!=="undefined"&&RP&&RP.on)}

// seviyeleri kümelere ayır (stacked ve uyumsuzluk seviye değil, koşul olarak sayılır)
function ecClusters(){
  const tk=S.tick,L=[];
  for(const o of confLevels())if(!/^(Stacked|Delta uyum)/.test(o.n))L.push(o);
  L.sort((a,b)=>a.p-b.p);const C=[];
  for(const o of L){const c=C[C.length-1],tol=Math.max(3*tk,o.p*0.00012);
    if(c&&o.p-c.hi<=tol&&o.p-c.lo<=2*tol){c.hi=o.p;c.it.push(o)}else C.push({lo:o.p,hi:o.p,it:[o]})}
  for(const c of C){c.w={};c.n={};c.p={};
    for(const s of [1,-1]){let w=0,pw=0;const n=[];
      for(const o of c.it)if(!o.d||o.d===s){w+=o.w;pw+=o.p*o.w;if(!n.includes(o.n))n.push(o.n)}
      c.w[s]=w;c.n[s]=n;c.p[s]=w?ecRd(pw/w):c.lo}}
  return C;
}

/* ---- bir taraf: s=1 destekte alış, s=-1 dirençte satış ---- */
function ecSide(C,s,mid,tNow,ex){
  const tk=S.tick;let best=null;
  // seviye seçimi: destek fiyatın altında (ya da en çok BRK kadar üstünde: süpürüp geri alma payı), direnç tersi
  for(const c of C){if(c===ex||c.w[s]<2)continue;const p=c.p[s],brk=Math.max(6*tk,p*0.0003);
    if((mid-p)*s>=-brk&&(!best||(p-best.p)*s>0))best={p,c}}
  if(!best)return null;
  const L=best.p,c=best.c,NEAR=Math.max(8*tk,L*0.0004),tol=Math.max(2*tk,L*0.00008),BRK=Math.max(6*tk,L*0.0003),
    C7=Math.max(4*tk,L*0.00015),tz=Math.max(4*tk,L*0.00015),T=S.trades;
  // dokunuş (son 5 dk): fiyat seviyeye DOĞRU taraftan gelmeli (destekte yukarıdan, dirençte aşağıdan).
  // Seviyenin BRK kadar ötesine geçerse taraf değişmiş sayılır, 1,5×NEAR uzaklaşırsa dokunuş sıfırlanır. ext = dokunuştan beri en uç fiyat
  let tT=null,ext=null,cs=false;
  for(let i=lowerBound(T,tNow-5*60000);i<T.length;i++){const px=T[i].px,dd=(px-L)*s;
    if(dd<-BRK){cs=false;tT=null;ext=null}
    else if(dd>tol){cs=true;if(tT!=null&&dd>=NEAR*1.5){tT=null;ext=null}}
    else if(cs){if(tT==null){tT=T[i].t;ext=px}else if((px-ext)*s<0)ext=px}}
  const ok=[],dist=Math.abs(mid-L);
  ok.push(["Fiyat seviyeye geldi",tT!=null,tT!=null?confAgo(tNow-tT)+" önce":"uzaklık "+ecFp(dist)]);
  let z2=null;
  if(S.zn){const e0=ext==null?L:ext,lo=Math.min(L,e0)-tz,hi=Math.max(L,e0)+tz;
    for(const z of S.zn)if(z.dir===s&&z.t1>=tNow-5*60000&&z.hi>=lo&&z.lo<=hi)z2=z}
  ok.push([s>0?"Emilim: alıcılar tuttu":"Emilim: satıcılar tuttu",!!z2,z2&&z2.v>0?fmt(z2.v)+" lot emildi":""]);
  let d20=0,v20=0;for(let i=lowerBound(T,tNow-20000);i<T.length;i++){const q=T[i];d20+=q.buy?q.sz:-q.sz;v20+=q.sz}
  ok.push([s>0?"Delta alıcıya döndü":"Delta satıcıya döndü",v20>0&&d20*s>0&&Math.abs(d20)>=0.15*v20,(d20>=0?"+":"−")+fmt(d20)+" · 20 sn"]);
  let z4=null;
  if(typeof SI!=="undefined"&&SI.S===S)for(const z of SI.z){if(z.dir!==s||z.br!=null||z.t1<tNow-15*60000)continue;
    const m=(z.lo+z.hi)/2;if((m-L)*s>=-tz&&(m-L)*s<=NEAR)z4=z}
  ok.push([s>0?"Alıcı stacked imbalance":"Satıcı stacked imbalance",!!z4,z4?siRat(z4)+" ×"+z4.n:""]);
  let d5=null;
  if(typeof DV!=="undefined"&&DV.S===S)for(const d of DV.list)if(d.dir===s&&d.t2>=tNow-20*60000&&Math.abs(d.p2-L)<=NEAR)d5=d;
  ok.push([s>0?"Boğa delta uyumsuzluğu":"Ayı delta uyumsuzluğu",!!d5,d5?confAgo(tNow-d5.t2)+" önce":""]);
  let bs=0,as=0;if(S.fine){for(const l of S.fine.b)bs+=l.sz;for(const l of S.fine.a)as+=l.sz}
  const imb=bs+as>0?(bs-as)/(bs+as)*100:0;
  ok.push([s>0?"Defter alıcı ağırlıklı":"Defter satıcı ağırlıklı",imb*s>=15,(imb>=0?"+":"")+imb.toFixed(0)+"%"]);
  const rj=tT!=null?(mid-ext)*s:0;
  ok.push(["Seviyeden döndü",tT!=null&&rj>=C7-1e-9&&(mid-L)*s>=-tol,tT!=null?(rj>=0?"+":"−")+ecFp(Math.abs(rj)):""]);
  // plan: giriş şimdiki ask/bid, stop tepki ucunun 2 tik ötesi, hedefler karşı yöndeki önemli seviyeler
  let plan=null;
  if(tT!=null){
    const e=s>0?(S.ba!=null?S.ba:mid):(S.bb!=null?S.bb:mid),
      sl=ecRd((s>0?Math.min(ext,L):Math.max(ext,L))-s*2*tk),risk=(e-sl)*s;
    if(risk>=2*tk-1e-9){
      const tg=[];for(const k of C){const p=k.p[-s];if(k.w[-s]>=2&&(p-e)*s>2*tk)tg.push({p,n:k.n[-s]})}
      tg.sort((a,b)=>(a.p-b.p)*s);
      const tp1=tg[0]?tg[0].p:ecRd(e+s*2*risk);
      plan={e,sl,risk,tp1,n1:tg[0]?tg[0].n.join(" + "):"2R (yakında seviye yok)",tp2:tg[1]?tg[1].p:null,n2:tg[1]?tg[1].n.join(" + "):"",rr:(tp1-e)*s/risk}}}
  const n=ok.filter(o=>o[1]).length,need=+(($("ecMin")||{}).value)||4,
    flow=ok[1][1]||ok[3][1]||ok[4][1],trig=ok[2][1]||ok[6][1];
  let st=tT!=null||dist<=NEAR?"watch":"far",why="";
  if(tT!=null&&n>=need-1)st="ready";
  if(tT!=null&&n>=need){
    if(!flow)why="order flow onayı yok (emilim / stacked / uyumsuzluk)";
    else if(!trig)why="tetik yok: seviyeden dönüş ya da delta dönüşü bekleniyor";
    else if(!plan)why="stop mesafesi çok dar";
    else if(plan.risk>4*NEAR)why="stop çok geniş";
    else if(plan.rr<1.2)why="R:R zayıf ("+plan.rr.toFixed(1)+"): hedef çok yakın";
    else st="cand"}
  return {s,L,c,names:c.n[s],ok,n,need,st,why,plan,tT,dist};
}

/* ---- her 0,4 sn: iki tarafı hesapla, odak seç, aday uyarısı, sonuç takibi, kart ---- */
function ecTick(force){
  const pn=performance.now();if(!force&&pn-EC.at<400)return;EC.at=pn;
  if(!ecOn()||!S.ready||!S.tick||S.bb==null||S.ba==null){EC.sides=null;EC.focus=null;EC.other=null;ecRender(true);return}
  const mid=(S.bb+S.ba)/2,tNow=ecNow(),C=ecClusters();
  let a=ecSide(C,1,mid,tNow),b=ecSide(C,-1,mid,tNow);
  // aynı seviye iki tarafa düştüyse: ilerlemiş olan (dokunulan) taraf, eşitse fiyatın bulunduğu taraf alır; öbürü sıradaki seviyeye geçer
  if(a&&b&&a.c===b.c){let keepA;
    if(EC_RK[a.st]!==EC_RK[b.st])keepA=EC_RK[a.st]>EC_RK[b.st];
    else if((a.tT!=null)!==(b.tT!=null))keepA=a.tT!=null;
    else keepA=mid>=a.L;
    if(keepA)b=ecSide(C,-1,mid,tNow,a.c);else a=ecSide(C,1,mid,tNow,b.c)}
  EC.sides=[a,b].filter(Boolean);
  const rank=EC_RK;let f=null;
  for(const o of EC.sides)if(!f||rank[o.st]>rank[f.st]||(rank[o.st]===rank[f.st]&&(o.n>f.n||(o.n===f.n&&o.dist<f.dist))))f=o;
  // kullanıcı "Diğer" satırına dokunduysa 2 dk o taraf gösterilir (öbür taraf aday olmadıkça)
  if(EC.pin&&Date.now()-EC.pinT<120000){const p=EC.sides.find(o=>o.s===EC.pin);if(p&&!(f&&f.st==="cand"&&p.st!=="cand"))f=p}else EC.pin=0;
  EC.focus=f;EC.other=EC.sides.find(o=>o!==f)||null;
  for(const o of EC.sides)if(o.st==="cand")ecFire(o,tNow);
  try{ecTrack()}catch(e){}
  ecRender(force);
}
function ecFire(o,tNow){
  const k=o.s+"|"+Math.round(o.L/S.tick),l=EC.fired.get(k);
  if(l!=null&&tNow-l<15*60000)return;EC.fired.set(k,tNow);
  const p=o.plan;
  if(!SILENT)CONF.flash={t:performance.now(),col:o.s>0?CONF_C.up:CONF_C.dn};
  if($("aEC")&&$("aEC").checked)pushEvent({t:tNow,px:o.L,type:"ec",dir:o.s,short:"ADAY",
    text:"🎯 GİRİŞ ADAYI "+(o.s>0?"▲ AL ":"▼ SAT ")+confP(o.L)+" · "+o.n+"/7 · SL "+confP(p.sl)+" · TP1 "+confP(p.tp1)+" (R "+p.rr.toFixed(1)+")"});
  if(ecLiveRec()&&!SILENT)EC.act.push({k:k+"_"+tNow,sym:SYMB,s:o.s,e:p.e,sl:p.sl,tp:p.tp1,t:tNow,chk:tNow+1});
}

/* ---- sonuç: sinyal anından sonra önce TP1 mi SL mi (uygulama açıkken ölçülür) ---- */
function ecLoad(){if(EC.st)return EC.st;try{EC.st=JSON.parse(localStorage.getItem("of_ec")||"{}")}catch(e){EC.st={}}return EC.st}
function ecStat(){const a=(ecLoad()[SYMB]||[]).filter(o=>o.r!=="x");return {w:a.filter(o=>o.r==="w").length,n:a.length}}
function ecStText(){const el=$("ecSt");if(!el)return;const s=ecStat();el.textContent="Aday isabeti (önce TP1): "+s.w+"/"+s.n}
function ecRec(a){const st=ecLoad(),L=st[a.sym]||(st[a.sym]=[]);if(L.some(o=>o.k===a.k))return;
  L.push({k:a.k,r:a.r,t:a.t});if(L.length>300)L.splice(0,L.length-300);
  try{localStorage.setItem("of_ec",JSON.stringify(st))}catch(e){}ecStText()}
function ecTrack(){
  const T=S.trades;if(!EC.act.length)return;
  for(const a of EC.act){
    if(a.sym!==SYMB||!ecLiveRec()){a.r="x";continue}
    if(!T.length)continue;
    for(let i=lowerBound(T,a.chk);i<T.length;i++){const q=T[i];
      if((q.px-a.sl)*a.s<=0){a.r="l";break}
      if((q.px-a.tp)*a.s>=0){a.r="w";break}}
    if(!a.r){a.chk=T[T.length-1].t+1;if(T[T.length-1].t-a.t>3*3600000)a.r="x"}}
  for(const a of EC.act)if(a.r){if(a.r!=="x"){ecRec(a);EC.last=a}}
  EC.act=EC.act.filter(a=>!a.r);
}
ecStText();

/* ---- kart içeriği ---- */
function ecRender(force){
  const el=$("ecCard");if(!el)return;
  if(!force&&EC.hold&&performance.now()-EC.hold<800)return;   // dokunurken içerik değişmesin
  const f=EC.focus;
  if(!ecOn()||!S.ready||!EC.sides){if(EC.sig!=="-"){EC.sig="-";el.className="";el.innerHTML=""}return}
  let h,bc="#3a4456",sh="none";
  if(!f)h='<div class="eh" data-ec="t"><span class="et" style="color:#8a95a6">🎯 Yakında önemli seviye yok</span></div>';
  else{
    const s=f.s,cand=f.st==="cand",col=cand?(s>0?EC_COL.up:EC_COL.dn):EC_COL[f.st],
      lab={far:"UZAK",watch:"İZLE",ready:"HAZIRLAN",cand:"ADAY"}[f.st];
    if(cand){bc=col;sh="0 0 14px "+col}else if(f.st==="ready")bc=col;
    h='<div class="eh" data-ec="t"><span class="et" style="color:'+col+'">🎯 '+(s>0?"▲ AL · ":"▼ SAT · ")+confP(f.L)+
      '</span><span class="eb" style="background:'+col+'">'+lab+" "+f.n+"/7</span><span>"+(EC.open?"▾":"▸")+"</span></div>";
    const p=f.plan,showP=p&&(f.st==="ready"||cand);
    if(EC.open){
      h+='<div class="en">'+(s>0?"Destek: ":"Direnç: ")+f.names.join(" + ")+"</div>";
      for(const [n,y,d] of f.ok)h+='<div class="ck '+(y?"y":"n")+'"><b>'+(y?"✓":"✗")+"</b> "+n+(d?"<i>"+d+"</i>":"")+"</div>";
      if(f.why)h+='<div class="ew">⚠ '+f.why+"</div>";
      if(showP){
        h+='<div class="ep">Giriş ~'+confP(p.e)+' · <span class="sl">SL '+confP(p.sl)+" ("+ecFp(p.risk)+")</span><br>"+
          '<span class="tp">TP1 '+confP(p.tp1)+"</span> · R "+p.rr.toFixed(1)+" · "+p.n1+
          (p.tp2!=null?'<br><span class="tp">TP2 '+confP(p.tp2)+"</span> · R "+((p.tp2-p.e)*s/p.risk).toFixed(1)+" · "+p.n2:"")+"</div>"+
          '<button data-ec="demo">Demo hesaba aktar</button>'}
      if(EC.other){const o=EC.other;
        h+='<div class="eo" data-ec="sw">Diğer taraf: '+(o.s>0?"▲ destek ":"▼ direnç ")+confP(o.L)+" · "+o.n+"/7 · "+ecFp(o.dist)+" uzakta ›</div>"}
      const st=ecStat();
      h+='<div class="ef">Adaylar (önce TP1): '+st.w+"/"+st.n+(EC.last?" · son: "+(EC.last.r==="w"?"✓ TP1":"✗ SL"):"")+" · al-sat sinyali değil, kontrol listesi</div>";
    }else{
      // küçük görünüm: koşullar tek satırda, aday/hazırlanda plan satırı ve aktar düğmesi
      h+='<div class="e7">'+f.ok.map((o,i)=>'<span class="'+(o[1]?"y":"n")+'">'+(o[1]?"✓":"✗")+EC_SH[i]+"</span>").join("")+"</div>";
      if(f.why)h+='<div class="ew">⚠ '+f.why+"</div>";
      if(showP)h+='<div class="ep"><span class="sl">SL '+confP(p.sl)+'</span> · <span class="tp">TP1 '+confP(p.tp1)+"</span> · R "+p.rr.toFixed(1)+
        '</div><button data-ec="demo">Demo hesaba aktar</button>'}
  }
  const sig=h+bc+sh;if(sig===EC.sig)return;EC.sig=sig;
  el.innerHTML=h;el.className="show";el.style.borderColor=bc;el.style.boxShadow=sh;
}

/* ---- "Demo hesaba aktar": SL/TP mesafelerini demo panele yazar, paneli açar, doğru düğmeyi vurgular (işlemi sen açarsın) ---- */
function ecToDemo(){
  const f=EC.focus;if(!f||!f.plan)return;const p=f.plan,d=decimals(S.tick);
  const set=(id,v)=>{const el=$(id);if(!el)return;el.value=v;el.dispatchEvent(new Event("input",{bubbles:true}))};
  set("aSL",p.risk.toFixed(d));set("aTP",((p.tp1-p.e)*f.s).toFixed(d));
  if(p.tp2!=null)set("aTP2",((p.tp2-p.e)*f.s).toFixed(d));
  const P=$("acct");if(P&&!P.classList.contains("open")&&$("acctBtn"))$("acctBtn").click();
  const b=$(f.s>0?"aBuy":"aSell");if(b){b.classList.add("ecHi");setTimeout(()=>b.classList.remove("ecHi"),6000)}
}

/* ---- grafikte olası giriş noktası: seviyenin yanında hedef işareti; odak tarafta plan çizgileri (SL/TP) ---- */
function ecDraw(R){
  if(!ecOn()||!EC.sides)return;
  const {PW,x,y,vTop,vBot}=R,sd=typeof sdOn==="function"&&sdOn();
  ctx.save();ctx.textAlign="left";
  const f=EC.focus;
  if(f&&f.plan&&(f.st==="ready"||f.st==="cand")){const p=f.plan,a=f.st==="cand"?.95:.6,xa=Math.max(0,Math.min(PW-60,x(f.tT)));
    ctx.font="bold 10px system-ui";ctx.lineWidth=1.3;ctx.setLineDash([6,4]);
    for(const [v,col,lab] of [[p.sl,"255,107,127","SL"],[p.tp1,"57,255,136","TP1"],[p.tp2,"57,255,136","TP2"]]){
      if(v==null||v>vTop||v<vBot)continue;const Y=Math.round(y(v))+.5;
      ctx.strokeStyle="rgba("+col+","+a+")";ctx.beginPath();ctx.moveTo(xa,Y);ctx.lineTo(PW,Y);ctx.stroke();
      const s=lab+" "+confP(v),w=ctx.measureText(s).width+8;
      ctx.fillStyle="rgba(6,10,20,.85)";ctx.fillRect(xa+2,Y-13,w,13);ctx.fillStyle="rgba("+col+",1)";ctx.fillText(s,xa+6,Y-3)}
    ctx.setLineDash([])}
  for(const o of EC.sides){
    if(o.st==="far"||(sd&&o.st==="watch"&&o!==f)||o.L>vTop||o.L<vBot)continue;
    const col=o.st==="cand"?(o.s>0?EC_COL.up:EC_COL.dn):EC_COL[o.st],Y=Math.round(y(o.L));
    const s="◎ "+(o.s>0?"▲ ":"▼ ")+(o.st==="cand"?"ADAY ":"")+o.n+"/7";
    ctx.font="bold 11px system-ui";const w=ctx.measureText(s).width+10,x0=PW-w-70,y0=o.s>0?Y+3:Y-20;
    if(o.st==="cand"){ctx.shadowColor=col;ctx.shadowBlur=8+6*Math.sin(performance.now()/230)}
    confPill(s,x0,y0,o.st==="cand"?col:"rgba(6,10,20,.88)",o.st==="cand"?"#05080f":col,"bold 11px system-ui");
    ctx.shadowBlur=0;
    if(o.st!=="cand"){ctx.strokeStyle=col;ctx.lineWidth=1;ctx.strokeRect(x0+.5,y0+.5,w-1,16)}
  }
  ctx.restore();
}
const _drawPart6EC=drawPart6;
drawPart6=function(R){_drawPart6EC(R);try{ecTick()}catch(e){}try{ecDraw(R)}catch(e){}};

/* ---- renk, ses, titreşim ---- */
const _evColorEC=evColor;
evColor=function(e){if(e.type==="ec")return e.dir>0?"#39ff88":"#ff3b5c";return _evColorEC(e)};
SFX.ec=function(){const t=AC.currentTime;[784,988,1175,1568].forEach((f,i)=>bell(f,t+i*0.09,1.25));[1175,1568].forEach((f,i)=>bell(f,t+0.55+i*0.09,1.25))};
VIB.ec=[160,70,160,70,320];
