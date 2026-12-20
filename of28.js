"use strict";
/* ===== g29: Duvar teması sonucu + HVN testi sonucu =====
 A) DUVAR TEMASI — fiyat büyük bir bekleyen emre ("Duvar ≥" eşiği) değince o emre ne olduğu izlenir.
    Her defter görüntüsünde duvarın boyu, arada o fiyatta duvara vuran agresif işlemlerle karşılaştırılır:
    beklenen boy = önceki boy − işlenen. Gerçek boy daha küçükse fark İPTAL, büyükse fark EKLEME sayılır.
    İşlem ve defter mesajları aynı anda gelmeyebilir: her görüntü ±δ içinde en az değişimi veren işlemlerle eşlenir
    (böylece gecikme yüzünden sahte iptal/ekleme sayılmaz). Kimlik: kalan + işlenen + iptal = ilk boy + eklenen.
    Temas biter: fiyat duvarı geçince · duvar kalkınca (geçiş için 3 sn beklenir) · fiyat 3 puan uzaklaşıp 2 sn kalınca · 4 dk.
    Sonuç: İŞLENDİ (agresif işlemlerle yendi) · İPTAL (çekildi) · BOYUT DEĞİŞTİ (büyütüldü/küçültüldü) · DEĞİŞMEDİ.
    Geçişte/kalkışta karar işlenen ile NET iptal (iptal − ekleme) karşılaştırılarak verilir: sürekli değiştirilen
    emirlerin iptal+yeniden ekleme gürültüsü sonucu bozmaz. Görünen boyundan fazlası işlenip duvar kaldıysa: iceberg.
    Aynı duvar için en az 30 sn arayla. Bu açıkken eski "duvar kırıldı" çını tekrar çalmaz (yerine bu mesaj gelir).
    Bildirim+ses: duvar ≥1.5× eşik ya da eşik kadar işlem gördüyse. Küçük temaslar ve DEĞİŞMEDİ sessizce 🔔 listesine/grafiğe yazılır.
 B) HVN TESTİ — seviyeler: oturum POC'u, HVN'ler (Seviyeler > HVN/LVN aralığı) ve yüklüyse önceki gün POC'ları.
    Fiyat seviyeden en az 15 puan uzaktayken geri gelip 5 puan içine girince test başlar (geldiği taraf: destek/direnç).
    Sonuç mesafesi R (varsayılan 25 puan, ayardan 15/25/40):
      TUTTU → DÖNDÜ   : fiyat geldiği tarafa R kadar geri gitti. Bölgede karşı agresif hacim ≥1.3× ise "absorpsiyon".
      TUTTU → KIRILDI : bölgede toplam ≥45 sn kaldı ya da ≥0.4R sekti, sonra öbür tarafa R geçti (breakthrough).
      DİREKT KIRILDI  : tutmadan öbür tarafa R geçti.
      30 dk sonuç yoksa: kabul (yatay, sessiz kayıt).
    Kırılan seviyeye sonradan dönüş "kırılım sonrası tekrar test" diye yazılır. Altında ölçek 0.1 (5→0.5 $ vb.). */
let WC_ARR=null;
(function(){
  const mk=h=>{const l=document.createElement("label");l.innerHTML=h;return l};
  const at=$("aWall")&&$("aWall").closest("label");
  if(at&&!$("aWC")){
    const a=mk('<input id="aWC" type="checkbox" checked> Duvar teması: işlendi / iptal / boyut');
    const b=mk('<input id="aHV" type="checkbox" checked> HVN testi: tuttu / kırıldı');
    const c=mk('HVN sonuç mesafesi <select id="hvR"><option value="15">15</option><option value="25" selected>25</option><option value="40">40</option></select> <small id="hvU">puan</small>');
    const d=mk('<input id="aHVs" type="checkbox" checked> HVN testi başlayınca da haber ver');
    const e=document.createElement("span");e.id="wcSt";e.style.color="var(--mut)";e.style.fontSize="11px";
    at.after(a);a.after(b);b.after(c);c.after(d);d.after(e)}
  const ids=["aWC","aHV","hvR","aHVs"];
  try{const o=JSON.parse(localStorage.getItem("of_ui29")||"{}");
    for(const id of ids){const el=$(id);if(!el||!(id in o))continue;
      if(el.type==="checkbox")el.checked=!!o[id];else if(el.querySelector('option[value="'+o[id]+'"]'))el.value=o[id]}}catch(e){}
  const save=()=>{const o={};for(const id of ids){const el=$(id);if(el)o[id]=el.type==="checkbox"?el.checked:el.value}
    try{localStorage.setItem("of_ui29",JSON.stringify(o))}catch(e){}};
  for(const id of ids){const el=$(id);if(el)el.addEventListener("change",save)}
})();
function wcOn(){const e=$("aWC");return !e||e.checked}
function hvOn(){const e=$("aHV");return !e||e.checked}
function g29(){return SYMB==="XAUUSD"?0.1:1}
function pxS(p){return S.tick?(+p).toFixed(decimals(S.tick)):String(p)}
function durS(ms){const s=Math.max(0,Math.round(ms/1000));return s<60?s+" sn":Math.floor(s/60)+" dk"+(s%60?" "+s%60+" sn":"")}
function pct(x){return Math.round(Math.max(0,x)*100)}
function wc29Stat(){
  const el=$("wcSt");if(!el)return;const a=S.wcS&&S.wcS.stat,h=S.hvS&&S.hvS.stat;
  const u=$("hvU");if(u)u.textContent=SYMB==="XAUUSD"?"(×0.1 $)":"puan";
  el.textContent=a||h?"Sonuçlar — Duvar: işlendi "+(a?a.tr:0)+" · iptal "+(a?a.cx:0)+" · boyut "+(a?a.rs:0)+" · değişmedi "+(a?a.un:0)+
    " | HVN: döndü "+(h?h.b:0)+" · tuttu→kırıldı "+(h?h.hb:0)+" · direkt "+(h?h.db:0):"";
}

/* ================= A) duvar teması ================= */
function wcS(){
  if(!S.wcS)S.wcS={cand:new Map(),act:[],done:new Map(),rt:[],gap:600,lastF:0,lastPx:null,stat:{tr:0,cx:0,rs:0,un:0}};
  return S.wcS}
function wcDl(W){return Math.max(250,Math.min(700,W.gap*0.5))}        // ±δ: işlem/defter eşleme penceresi
function wcD(){return Math.max(3*S.tick,3*g29())}                    // uzaklaşma mesafesi
function wcKey(side,px){return side+Math.round(px/S.tick)}
function wcAt(c,px){return Math.abs(px-c.px)<S.tick/2}
function wcStart(W,c0,ta,src){
  const k=c0.k,d=W.done.get(k);if(d!=null&&ta-d<30000)return null;
  for(const c of W.act)if(c.k===k)return null;
  const base=c0.ps!=null&&src==="book"?{s:c0.ps,ta:c0.pta}:{s:c0.s,ta:c0.ta};
  if(!(Math.max(base.s,c0.s)>=wallThr()))return null;
  const c={k,side:c0.side,px:c0.px,t0:ta,s0:base.s,base,obs:[],tr:[],thru:0,gone:0,away:0,pres:c0.n,first:c0.first,sMax:base.s,sLast:base.s,thr:wallThr()};
  if(src==="book"&&c0.ps!=null){c.obs.push({ta:c0.ta,s:c0.s});c.sLast=c0.s;c.sMax=Math.max(c.sMax,c0.s)}
  // defterden sonra gelmiş (henüz yansımamış olabilecek) işlemler eklenir
  for(const q of W.rt)if(q.ta>base.ta&&wcAt(c,q.px)&&(c.side==="a"?q.buy:!q.buy))c.tr.push({ta:q.ta,sz:q.sz});
  W.act.push(c);return c;
}
// fiyat durumu: geçti mi, uzaklaştı mı
function wcPrice(c,now){
  const tk=S.tick,D=wcD();if(S.bb==null||S.ba==null)return;
  const mid=(S.bb+S.ba)/2;
  if(c.side==="a"){if(S.bb>=c.px-tk/2&&!c.thru)c.thru=now;
    if(mid<=c.px-D){if(!c.away)c.away=now}else c.away=0}
  else{if(S.ba<=c.px+tk/2&&!c.thru)c.thru=now;
    if(mid>=c.px+D){if(!c.away)c.away=now}else c.away=0}
}
/* g29c: otomatik duvar eşiği ısı haritası kapalıyken de hesaplanır (önceden yalnızca ısı haritası çizilirken → kapalıyken eşik yok, duvar uyarısı hiç çıkmıyordu) */function wcAutoThr(ta){const W=wcS(),hm=$("heat"),heatOn=!!(hm&&hm.checked)&&$("view").value!=="fp";if(heatOn&&S.thrInit)return; /* ısı haritası açık: eşiği o güncelliyor */if(SILENT&&NOW()-ta>40*60000)return; /* eski geçmiş: atla (hız) */if(S.thrInit&&W.thrT&&ta-W.thrT<10000&&ta>=W.thrT)return;W.thrT=ta;const n=S.cols.length;if(n<6||S.bb==null||S.ba==null)return;let c0=n;while(c0>0&&S.cols[c0-1].t>=ta-180000)c0--; /* son 3 dk, fiyatın ±30 satırı (ısı haritasıyla aynı yöntem) */if(n-c0<6)return;thresholds(c0,n,Math.round((S.bb+S.ba)/2/S.tick)*S.tick,30,S.tick);}function wcBook(t){
  const W=wcS(),tk=S.tick;if(!tk||!S.fine)return;try{wcAutoThr(t)}catch(e){}
  const ta=t,gap=W.lastF?ta-W.lastF:0;W.lastF=ta;
  if(gap>0&&gap<5000)W.gap+=(Math.min(gap,3000)-W.gap)*0.15;
  if(gap>3000){W.act.length=0;W.cand.clear();return}                   // veri boşluğu (eski geçmişte 15 sn'lik defter): güvenilmez
  const fb=S.fine.b,fa=S.fine.a;if(!fb.length||!fa.length)return;
  // açık temaslar: bu görüntüdeki boy
  for(const c of W.act){
    const bk=c.side==="a"?fa:fb,edge=bk[bk.length-1].px;
    const out=c.side==="a"?c.px>edge+tk/2:c.px<edge-tk/2;            // defter derinliği dışında: bilinmiyor, kaydetme
    if(!out){let s=0;for(const l of bk)if(Math.abs(l.px-c.px)<tk/2){s=l.sz;break}
      c.obs.push({ta,s});c.sLast=s;if(s>c.sMax)c.sMax=s;if(s>c.sMax*0.05)c.pres++;
      if(s<=c.sMax*0.05){if(!c.gone)c.gone=ta}else c.gone=0}
    wcPrice(c,ta);
  }
  // aday duvarlar
  const thr=wallThr();if(!isFinite(thr)){W.cand.clear();return}
  const seen=new Set();
  const upd=(l,side)=>{if(!(l.sz>=thr*0.5))return;const k=wcKey(side,l.px);seen.add(k);let c=W.cand.get(k);
    if(!c){c={k,side,px:l.px,s:l.sz,ta,n:1,first:ta,ps:null,pta:null};W.cand.set(k,c)}else{c.ps=c.s;c.pta=c.ta;c.s=l.sz;c.ta=ta;c.n++}};
  for(const l of fb)upd(l,"b");for(const l of fa)upd(l,"a");
  for(const k of W.cand.keys())if(!seen.has(k))W.cand.delete(k);
  // temas başlangıcı (defterden): duvar en iyi fiyatta
  for(const c of W.cand.values()){
    const top=c.side==="a"?fa[0].px:fb[0].px;
    if(Math.abs(top-c.px)<tk/2)wcStart(W,c,ta,"book");
  }
  wcStep(ta);
}
function wcTrade(t,px,sz,buy){
  const W=wcS(),tk=S.tick;if(!tk)return;
  const ta=WC_ARR!=null?WC_ARR:t;W.lastPx=px;
  W.rt.push({ta,px,sz,buy});
  if(W.rt.length>500||(W.rt.length>50&&ta-W.rt[0].ta>8000)){let i=0;while(i<W.rt.length-20&&ta-W.rt[i].ta>8000)i++;W.rt.splice(0,Math.max(i,W.rt.length-400))}
  for(const c of W.act){
    if(wcAt(c,px)&&(c.side==="a"?buy:!buy))c.tr.push({ta,sz});
    const thru=c.side==="a"?(buy&&px>c.px+tk/2)||(!buy&&px>=c.px-tk/2):(!buy&&px<c.px-tk/2)||(buy&&px<=c.px+tk/2);
    if(thru&&!c.thru)c.thru=ta;
  }
  // temas başlangıcı (işlemden): alış duvara (ya da ötesine) vurdu
  if(W.cand.size&&isFinite(wallThr()))for(const c of W.cand.values()){
    if(c.side==="a"?!(buy&&px>=c.px-tk/2):!(!buy&&px<=c.px+tk/2))continue;
    if(Math.abs(px-c.px)>30*tk)continue;
    const n=wcStart(W,c,ta,"trade");if(n&&!wcAt(n,px))n.thru=ta;
  }
}
// işlem/defter eşlemesi: her görüntüde ±δ içinde en az değişim veren kesim; kalan farklar iptal (−) / ekleme (+)
function wcDecomp(c,dl,fin){
  const tr=c.tr.slice().sort((p,q)=>p.ta-q.ta),cum=[0];for(const q of tr)cum.push(cum[cum.length-1]+q.sz);
  const T=cum[cum.length-1];
  const idx=x=>{let lo=0,hi=tr.length;while(lo<hi){const m=(lo+hi)>>1;if(tr[m].ta<=x)lo=m+1;else hi=m}return lo}; // ≤x işlem sayısı
  let U=c.s0,ci=0,A=0,C=0;
  for(const o of c.obs){
    const i0=Math.max(ci,idx(o.ta-dl)),i1=Math.max(i0,idx(o.ta+dl)),ib=idx(o.ta);
    let best=i0,bv=Infinity;
    for(let i=i0;i<=i1;i++){const v=Math.abs(o.s+cum[i]-U);if(v<bv-1e-9||(Math.abs(v-bv)<=1e-9&&Math.abs(i-ib)<Math.abs(best-ib))){bv=v;best=i}}
    const d=o.s+cum[best]-U;if(d<0)C-=d;else A+=d;U=o.s+cum[best];ci=best;
  }
  const sEnd=fin&&c.thru?0:c.sLast;
  if(fin){const d=sEnd+T-U;if(d<0)C-=d;else A+=d}
  return {T,C,A,sEnd,L:c.s0+A};
}
function wcFinal(W,c,why,now){
  W.act.splice(W.act.indexOf(c),1);W.done.set(c.k,now);
  if(W.done.size>200){for(const [k,v] of W.done)if(now-v>60000)W.done.delete(k)}
  const {T,C,A,sEnd}=wcDecomp(c,wcDl(W),true),s0=c.s0,thru=!!c.thru;
  if(c.pres<=1&&T<0.02*s0)return;                                         // tek defterde görünüp kaybolan emir: yok say
  // net iptal/ekleme: aynı fiyatta sürekli değiştirilen emirlerin (iptal+yeniden ekleme) gürültüsü birbirini götürür
  const Cn=Math.max(0,C-A),gone=thru||why==="gone",sh=T+Cn>0?T/(T+Cn):0;
  let sub,head;
  if(thru){if(T>=Cn){sub="tt";head="İŞLENDİ %"+pct(sh)+" → fiyat geçti"}else{sub="ct";head="İPTAL %"+pct(1-sh)+" → çekildi, fiyat geçti"}}
  else if(gone&&Cn>T){sub="cx";head="İPTAL %"+pct(1-sh)+" — çekildi"}
  else if(gone){sub="th";head="İŞLENDİ %"+pct(sh)+" — tükendi"}
  else if(Cn>T&&Cn>=0.6*s0){sub="cx";head="İPTAL %"+pct(Cn/s0)+" — çekildi"}
  else if(T>=0.25*s0){sub="th";head="İŞLENDİ "+(T>s0*1.05?fmt(T)+" (görünenin "+(T/s0).toFixed(1)+" katı), tuttu":"%"+pct(T/s0)+", tuttu")}
  else if(Math.abs(A-C)>=0.2*s0){sub="rs";const n=(A-C)/s0;head="BOYUT DEĞİŞTİ "+(n>=0?"+":"−")+Math.round(Math.abs(n)*100)+"% ("+(n>=0?"büyütüldü":"küçültüldü")+")"}
  else{sub="un";head="DEĞİŞMEDİ — tuttu"}
  const pT=sub==="th"&&!gone?pct(T/s0):pct(sh),pC=gone?pct(1-sh):pct(Cn/s0);
  const dur=(c.thru||now)-c.t0;
  if(sub==="un"&&T<0.05*s0&&dur<2000)return;                              // anlık dokunuş, bir şey olmadı
  const st=W.stat;if(sub==="tt"||sub==="th")st.tr++;else if(sub==="ct"||sub==="cx")st.cx++;else if(sub==="rs")st.rs++;else st.un++;
  wc29Stat();
  const det=[];
  det.push("ilk "+fmt(s0)+(A>0.05*s0?" +eklenen "+fmt(A):"")+" → işlenen "+fmt(T)+(T>0?" ("+cEq(T)+")":"")+" · iptal "+fmt(C)+" · kalan "+fmt(sEnd));
  if(sub==="th"&&(A-C>=0.3*s0||T>s0*1.05))det.push("yenilendi (iceberg/yeniden yükleme)");
  if(Math.min(A,C)>=0.25*s0)det.push("emir sürekli değiştirildi (iptal "+fmt(C)+" / ekleme "+fmt(A)+")");
  if(sub==="cx"||sub==="ct"){                                                // kaydırıldı mı? (aynı tarafta yakın yeni büyük emir)
    for(const q of W.cand.values()){if(q.side!==c.side||q.k===c.k||q.first<c.t0)continue;
      const dd=(q.px-c.px)*(c.side==="a"?1:-1);if(dd>0&&dd<=5*S.tick+1e-9&&q.s>=0.6*Cn){det.push((c.side==="a"?"yukarı":"aşağı")+" kaydırıldı → "+pxS(q.px)+" ("+fmt(q.s)+")");break}}}
  if(!thru)det.push(why==="away"?"fiyat döndü":why==="gone"?"duvar kalktı, fiyat henüz geçmedi":"uzun temas (4 dk)");
  det.push(durS(dur));
  const lbl=c.side==="a"?"Satış duvarı ":"Alış duvarı ",dir=c.side==="a"?1:-1;
  const short=sub==="th"&&T>s0*1.05?"Iceberg ×"+(T/s0).toFixed(1):{tt:"İşlendi",ct:"İptal",cx:"İptal",th:"İşlendi",rs:"Boyut",un:"Tuttu"}[sub]+(sub==="rs"||sub==="un"?"":" %"+(sub==="tt"||sub==="th"?pT:pC));
  // büyük duvar (≥1.5× eşik) ya da eşik kadar işlem: bildirim + ses; küçükler ve "değişmedi" sessizce listeye ve grafiğe yazılır
  const loud=sub!=="un"&&(Math.max(s0,c.sMax)>=1.5*c.thr||T>=c.thr);
  if(wcOn())wcPush({t:now,px:c.px,type:"wc",sub,dir,thru,text:lbl+pxS(c.px)+": "+head,det:det.join(" · "),short,t0:c.t0,T,C,A,s0,quiet:!loud},!loud);
}
function wcPush(e,quiet){if(!quiet)return pushEvent(e);const s=SILENT;SILENT=true;try{pushEvent(e)}finally{SILENT=s}
  if($("evlog").classList.contains("open"))renderLog()}
function wcStep(now){
  const W=S.wcS;if(!W||!W.act.length)return;const dl=wcDl(W);
  for(const c of W.act.slice()){
    wcPrice(c,now);
    if(c.thru&&now-c.thru>=dl+150)wcFinal(W,c,"thru",now);
    else if(!c.thru&&c.gone&&now-c.gone>=3000)wcFinal(W,c,"gone",now);
    else if(!c.thru&&c.away&&now-c.away>=2000)wcFinal(W,c,"away",now);
    else if(now-c.t0>=240000)wcFinal(W,c,"max",now);
  }
}

/* ================= B) HVN testi ================= */
function hvS(){if(!S.hvS)S.hvS={nodes:[],tests:[],at:-Infinity,live:false,stat:{b:0,hb:0,db:0,ac:0}};return S.hvS}
function hvNodes(){
  const g=g29(),tol=6*g,out=[];
  const add=(p,name,rank)=>{if(!(p>0))return;for(const o of out)if(Math.abs(o.p-p)<=tol){if(rank>o.rank){o.p=p;o.name=name;o.rank=rank}return}out.push({p,name,rank})};
  if(S.va&&S.va.poc!=null)add(S.va.poc,"POC",3);
  for(const p of LVL.hvn||[])add(p,"HVN",2);
  try{if(S.mode==="live"&&!RP.on&&LVL.pd&&LVL.pd.length&&LVL.pdKey===pdKey())LVL.pd.slice(0,2).forEach(d=>add(d.poc,d.name+" POC",1))}catch(e){}
  return out;
}
function hvRefresh(t,px){
  const H=hvS(),g=g29(),tol=6*g,A=15*g;
  if(t-H.at<(SILENT?60000:4000))return;H.at=t;
  if(!SILENT&&!H.live){H.live=true;LVL.at=0}
  try{if(SILENT||!$("nodes").checked||performance.now()-LVL.at>4000){calcNodes();if(!SILENT){LVL.at=performance.now();LVL.key=SYMB+"|"+S.tick}}}catch(e){}
  const nw=hvNodes(),keep=[];
  for(const q of nw){let n=null;for(const o of H.nodes)if(Math.abs(o.p-q.p)<=tol&&keep.indexOf(o)<0){n=o;break}
    if(n){if(!n.test)n.p=q.p;n.name=q.name}else{const d=px-q.p;n={p:q.p,name:q.name,side:Math.abs(d)>=A?Math.sign(d):0,armT:t,cool:0,brk:null,test:null}}
    keep.push(n)}
  for(const o of H.nodes)if(o.test&&keep.indexOf(o)<0)keep.push(o);         // açık testi olan seviye listeden düşse de izlenir
  H.nodes=keep;if(!SILENT)wc29Stat();
}
function hvTrade(t,px,sz,buy){
  if(!S.tick)return;if(SILENT&&t<Date.now()-4*3600000)return;               // 4 saatten eski geçmişte işlemler toplanmış: test edilmez
  const H=hvS(),g=g29(),z=5*g,A=15*g,ARM=20*60000;
  hvRefresh(t,px);
  // açık testler
  for(const T of H.tests.slice()){
    const m=(px-T.p)*T.dir,dt=Math.min(t-T.last,5000);
    if(T.inside&&dt>0)T.inZ+=dt;T.inside=Math.abs(m)<=z;T.last=t;
    if(m<T.ext)T.ext=m;if(m-T.ext>T.rb)T.rb=m-T.ext;
    if(Math.abs(m)<=z){if((buy?1:-1)===-T.dir)T.into+=sz;else T.away+=sz}
    T.dl+=buy?sz:-sz;
    if(m>=T.R)hvFinal(H,T,"b",t);
    else if(m<=-T.R)hvFinal(H,T,(T.inZ>=45000||T.rb>=0.4*T.R)?"hb":"db",t);
    else if(t-T.t0>=30*60000)hvFinal(H,T,"ac",t);
  }
  // kurulum ve yeni testler
  for(const n of H.nodes){
    if(n.test)continue;const d=px-n.p,sg=Math.sign(d);
    const crossed=n.side!==0&&sg!==0&&sg!==n.side;
    if(n.side!==0&&(Math.abs(d)<=z||crossed)&&t-n.armT<=ARM&&t>=n.cool){
      const R=(+(($("hvR")&&$("hvR").value)||25))*g,m=d*n.side;
      const T={n,p:n.p,name:n.name,dir:n.side,t0:t,last:t,inside:Math.abs(d)<=z,inZ:0,ext:m,rb:0,into:0,away:0,dl:buy?sz:-sz,R,
        re:!!(n.brk&&n.brk.dir===-n.side&&t-n.brk.t<3*3600000)};
      if(Math.abs(d)<=z){if((buy?1:-1)===-T.dir)T.into+=sz;else T.away+=sz}
      n.test=T;n.side=0;H.tests.push(T);
      if(hvOn()&&$("aHVs")&&$("aHVs").checked)pushEvent({t,px:n.p,type:"hvT",dir:T.dir,
        text:T.name+" "+pxS(n.p)+" testi — "+(T.dir>0?"destek (yukarıdan geldi)":"direnç (aşağıdan geldi)")+(T.re?" · kırılım sonrası tekrar test":""),
        det:"sonuç eşiği "+(T.R/g)+(g<1?" (×0.1 $)":" puan"),short:"test"});
      if(m<=-T.R)hvFinal(H,T,"db",t);                                         // tek işlemde seviyeyi R'den fazla atladı
    }else if(Math.abs(d)>=A){n.side=sg;n.armT=t}
  }
}
function hvFinal(H,T,res,t){
  H.tests.splice(H.tests.indexOf(T),1);const n=T.n;n.test=null;n.cool=t+60000;
  if(res==="hb"||res==="db")n.brk={t,dir:T.dir};
  const g=g29(),R=Math.round(T.R/g*10)/10,role=T.dir>0?"destek":"direnç",bt=bigThr(),thin=isFinite(bt)&&bt>0&&T.into+T.away<3*bt,abs=!thin&&T.into>=1.3*T.away&&T.into>0;
  const inL=T.dir>0?"satış":"alış",awL=T.dir>0?"alış":"satış",vol="bölgede "+inL+" "+fmt(T.into)+" / "+awL+" "+fmt(T.away)+(thin?" (hacim çok az)":"");
  const st=H.stat,det=[];let text,dir,type="hv",short;const head=T.name+" "+pxS(T.p)+": ";
  if(res==="b"){st.b++;dir=T.dir;text=head+"TUTTU → DÖNDÜ "+(T.dir>0?"▲":"▼")+R;short="HVN tuttu";
    det.push(role+(T.re?" (kırılım sonrası tekrar test)":""),vol+(abs?" → absorpsiyon (agresif "+inL+" emildi)":!thin&&T.away>T.into?" → karşı taraf savundu":""));
    if(T.ext<0)det.push("en fazla "+(Math.round(-T.ext/g*10)/10)+" seviyenin ötesine sarktı")}
  else if(res==="hb"){st.hb++;dir=-T.dir;text=head+"TUTTU → KIRILDI "+(T.dir>0?"▼":"▲")+R;short="HVN kırıldı";
    det.push(role+(T.re?" (kırılım sonrası tekrar test)":"")+" "+durS(T.inZ)+" bölgede tuttu"+(T.rb>=0.4*T.R?", "+(Math.round(T.rb/g*10)/10)+" sekti":"")+", sonra geçildi (breakthrough)",vol+(abs?" → absorpsiyon kırıldı":""))}
  else if(res==="db"){st.db++;dir=-T.dir;text=head+"DİREKT KIRILDI "+(T.dir>0?"▼":"▲")+R;short="HVN geçildi";
    det.push(role+(T.re?" (kırılım sonrası tekrar test)":"")+" tutmadı",vol)}
  else{st.ac++;dir=T.dir;type="hvx";text=head+"kabul — 30 dk karar yok";short="kabul";det.push(role,vol)}
  det.push("delta "+(T.dl>=0?"+":"−")+fmt(T.dl),durS(t-T.t0));
  wc29Stat();
  if(hvOn())pushEvent({t,px:T.p,type,sub:res,dir,text,det:det.join(" · "),short,t0:T.t0});
}

/* ================= bağlantılar ================= */
const _onFine29=onFine;
onFine=function(b,a,t){_onFine29(b,a,t);try{wcBook(t)}catch(e){console.error(e)}};
const _onTrade29=onTrade;
onTrade=function(t,px,sz,buy){_onTrade29(t,px,sz,buy);try{wcTrade(t,px,sz,buy)}catch(e){console.error(e)}try{hvTrade(t,px,sz,buy)}catch(e){console.error(e)}};
// canlıda işlem zamanı borsa saatidir; defterle aynı saate (mesajın geliş anı) çekilir
const _handleMsg29=handleMsg;
handleMsg=function(kind,m,t){const p=WC_ARR;WC_ARR=t;try{return _handleMsg29(kind,m,t)}finally{WC_ARR=p}};
setInterval(()=>{if(!S||!S.mode||SILENT)return;try{wcStep(NOW())}catch(e){}},400);
// bu açıkken temas sonucu duvar kırılımını zaten söyler: eski "duvar kırıldı" çını iki kez çalmasın
const _pushEvent29=pushEvent;
pushEvent=function(e){
  if(e&&e.type==="bo"&&e.short==="duvar"&&wcOn()&&S.wcS&&S.tick){const W=S.wcS,k=wcKey(e.dir>0?"a":"b",e.px);
    if(W.act.some(c=>c.k===k)||(W.done.has(k)&&e.t-W.done.get(k)<15000))return}
  return _pushEvent29(e)};
const _evColor29=evColor;
evColor=function(e){
  if(e.type==="wc")return e.sub==="tt"?(e.dir>0?"#3cf08a":"#ff5c70"):({th:"#4dd0ff",ct:"#ffa94d",cx:"#ffa94d",rs:"#c77dff",un:"#9aa4b2"}[e.sub]||"#9aa4b2");
  if(e.type==="hv")return e.sub==="b"?"#ffd646":(e.dir>0?"#3cf08a":"#ff5c70");
  if(e.type==="hvT")return "#ffa630";if(e.type==="hvx")return "#9aa4b2";
  return _evColor29(e)};
SFX.wcT=function(){const t=AC.currentTime;osc("square",330,t,0.07,0.12);osc("square",494,t+0.11,0.1,0.12)};
SFX.wcR=function(){const t=AC.currentTime;osc("sine",520,t,0.08,0.25);osc("sine",780,t+0.09,0.08,0.25);osc("sine",520,t+0.18,0.08,0.25)};
SFX.wcU=function(){const t=AC.currentTime;osc("sine",600,t,0.07,0.18)};
SFX.hvB=function(){const t=AC.currentTime;bell(988,t,0.9);bell(1319,t+0.14,0.9);bell(1760,t+0.28,0.9)};
SFX.hvK=function(){const t=AC.currentTime;bell(1319,t,0.9);bell(988,t+0.14,0.9);bell(740,t+0.28,0.9)};
SFX.hvS=function(){const t=AC.currentTime;osc("triangle",740,t,0.12,0.2)};
const VIB29={tt:[60,40,60],ct:[90],cx:[90],th:[25,40,25],rs:[20,30,20],un:[15],b:[40,30,40,30,90],hb:[90,40,90],db:[90,40,90],hvT:[20],hvx:[]};
const _sfx29=sfx;
sfx=function(e){
  if(e.type!=="wc"&&e.type!=="hv"&&e.type!=="hvT"&&e.type!=="hvx")return _sfx29(e);
  if($("snd").checked&&AC){try{
    if(e.type==="wc")({tt:e.dir>0?SFX.boUp:SFX.boDn,ct:SFX.pull,cx:SFX.pull,th:SFX.wcT,rs:SFX.wcR,un:SFX.wcU}[e.sub]||SFX.wcU)();
    else if(e.type==="hv")(e.sub==="b"?SFX.hvB:SFX.hvK)();
    else if(e.type==="hvT")SFX.hvS();
  }catch(x){}}
  const v=e.type==="hvT"?VIB29.hvT:e.type==="hvx"?VIB29.hvx:VIB29[e.sub];
  if($("vib").checked&&navigator.vibrate&&v&&v.length)try{navigator.vibrate(v)}catch(x){}
};
// olay listesi: ayrıntı satırı da gösterilir
renderLog=function(){
  const L=$("evlog"),ev=S.events.slice(-80).reverse();
  L.innerHTML=ev.length?ev.map(e=>`<div><span style="color:#7d8898">${hhmmss(e.t)}</span> <b style="color:${evColor(e)}">${e.text}</b>`+
    (e.det?`<br><small style="color:#9aa6b5">${e.det}</small>`:"")+`</div>`).join(""):"<div>Henüz olay yok.</div>";
};
// grafik: açık temas / açık test canlı gösterilir; sonuçlar kendi işaretiyle
const _drawPart6_29=drawPart6;
drawPart6=function(R){
  const E=S.events,mine=e=>e.type==="wc"||e.type==="hv"||e.type==="hvT"||e.type==="hvx";
  S.events=E.filter(e=>!mine(e));
  try{_drawPart6_29(R)}finally{S.events=E}
  try{draw29(R,E.filter(mine))}catch(e){console.error("draw29",e)}
};
function draw29(R,list){
  const {x,y,PW,HH,now,t0}=R;if(!S.tick)return;
  ctx.save();ctx.beginPath();ctx.rect(0,0,PW,HH);ctx.clip();
  const g=g29(),z=5*g,live=now>=NOW()-2000;
  const cw=t=>{ctx.font="bold 10px system-ui";return ctx.measureText(t).width+8};
  const chipC=(X,Y,t,col)=>chip(Math.max(2,Math.min(X,PW-cw(t)-2)),Math.max(10,Math.min(HH-10,Y)),t,col);
  // sonuç işaretleri (yalnızca son 3'ü yazılı)
  if($("showEv").checked){
    const vis=list.filter(e=>e.t>=t0&&e.t<=now),recent=new Set(vis.filter(e=>e.type!=="hvT").slice(-3));
    ctx.textAlign="center";ctx.font="bold 12px system-ui";
    for(const e of vis){
      const X=x(e.t),Y=y(e.px);if(Y<-10||Y>HH+10)continue;const col=evColor(e);
      let icon;
      if(e.type==="wc")icon={tt:e.dir>0?"↑":"↓",th:"●",ct:"✕",cx:"✕",rs:"↕",un:"▮"}[e.sub]||"•";
      else if(e.type==="hv")icon=e.dir>0?"⇧":"⇩";else if(e.type==="hvT")icon="◇";else icon="≈";
      if(e.type==="hv"||e.type==="wc"){const X0=x(Math.max(e.t0||e.t,t0));ctx.strokeStyle=col;ctx.globalAlpha=.55;ctx.lineWidth=1.2;ctx.setLineDash([3,3]);
        ctx.beginPath();ctx.moveTo(X0,Y);ctx.lineTo(X,Y);ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=1}
      ctx.lineWidth=3;ctx.strokeStyle="rgba(0,0,0,.9)";ctx.strokeText(icon,X,Y+4);ctx.fillStyle=col;ctx.fillText(icon,X,Y+4);
      if(recent.has(e))chipC(X+8,Y-12,icon+" "+e.short,col);
    }
  }
  // açık HVN testleri: bant + süre
  if(hvOn()&&S.hvS&&live)for(const T of S.hvS.tests){
    const Y1=y(T.p+z),Y2=y(T.p-z);if(Y2<-20||Y1>HH+20)continue;
    const X1=Math.max(0,x(Math.max(T.t0,t0))),X2=Math.min(PW,x(now));
    ctx.fillStyle="rgba(255,166,48,.13)";ctx.fillRect(X1,Y1,Math.max(2,X2-X1),Y2-Y1);
    ctx.strokeStyle="rgba(255,166,48,.75)";ctx.lineWidth=1;ctx.setLineDash([4,3]);ctx.strokeRect(X1+.5,Y1+.5,Math.max(2,X2-X1)-1,Y2-Y1-1);ctx.setLineDash([]);
    const s=Math.max(0,Math.round((NOW()-T.t0)/1000));
    const lb=T.name+" testi "+Math.floor(s/60)+":"+String(s%60).padStart(2,"0")+(T.dir>0?" · destek":" · direnç");chipC(X2-cw(lb)-4,Y1-10,lb,"#ffa630");
  }
  // açık duvar temasları: canlı işlendi/iptal
  if(wcOn()&&S.wcS&&live)for(const c of S.wcS.act){
    const Y=y(c.px);if(Y<-10||Y>HH+10)continue;
    const X1=Math.max(0,x(Math.max(c.t0,t0))),X2=Math.min(PW,x(now));
    ctx.lineWidth=4;ctx.strokeStyle="rgba(0,0,0,.7)";ctx.beginPath();ctx.moveTo(X1,Y);ctx.lineTo(X2,Y);ctx.stroke();
    ctx.lineWidth=2;ctx.strokeStyle="#ffd646";ctx.stroke();
    const r=wcDecomp(c,wcDl(S.wcS),false),s0=Math.max(c.s0,1e-9),net=r.A-r.C;
    const lb="Temas "+fmt(c.s0)+": işlenen %"+pct(r.T/s0)+" · iptal %"+pct(-net/s0)+(net>0.05*s0?" · eklenen +"+fmt(net):"");chipC(X2-cw(lb)-4,Y+(c.side==="a"?-12:12),lb,"#ffd646");
  }
  ctx.restore();
}
wc29Stat();
