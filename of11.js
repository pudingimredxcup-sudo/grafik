"use strict";
function stats(){
  if(S.bb==null){$("stats").innerHTML="";return}
  let bs=0,as=0;if(S.fine){for(const l of S.fine.b)bs+=l.sz;for(const l of S.fine.a)as+=l.sz}
  const tot=bs+as||1,imb=(bs-as)/tot*100,dec=decimals(S.tick||1),lp=S.last!=null?S.last:(S.bb+S.ba)/2;
  $("stats").innerHTML=
    `<span>Son <b>${lp.toFixed(dec)}</b></span><span>Spread <b>${(S.ba-S.bb).toFixed(dec)}</b></span>`+
    `<span>Defter <b class="${imb>=0?"pos":"neg"}">${imb>=0?"+":""}${imb.toFixed(0)}%</b></span>`+
    (self.cvHead?cvHead():`<span>CVD <b class="${S.cvd>=0?"pos":"neg"}">${S.cvd>=0?"+":""}${S.cvd.toFixed(1)}</b></span>`)+
    (S.vwNow?`<span>VWAP <b>${S.vwNow.m.toFixed(dec)}</b></span>`:"")+`<span>İşlem <b>${S.count}</b></span>`;
  const mb=+$("bigThr").value;$("bigA").textContent=mb>0?"("+cEq(mb)+")":isFinite(S.bigA)?"(oto "+fmt(S.bigA)+" "+cEq(S.bigA)+")":"(oto)";
  const wt=wallThr();$("wallA").textContent=+$("wallThr").value>0?"":isFinite(wt)?"(oto "+fmt(wt)+")":"(oto)";
  const mins=REC.ev.length?((REC.ev[REC.ev.length-1][1]-REC.ev[0][1])/60000).toFixed(1):"0";
  $("recInfo").textContent="Kayıtta "+mins+" dk veri";
}

/* ================= canlı bağlantı (Hyperliquid) ================= */
// VWAP/VAH/VAL hangi andan beri hesaplanıyor: durum satırında her zaman yazar, oturum değişince kendiliğinden yenilenir
function psLbl(){if(S.ps==null)return "";const s=PSES[$("pstart").value];
  if(!s||!isFinite(S.ps))return " · ⚠ VWAP/VAH/VAL seans değil, tüm veri";
  const d=new Date(S.ps);return " · VWAP/VAH/VAL: "+s[3].replace(/ \(.*/,"")+", "+["Paz","Pzt","Sal","Çar","Per","Cum","Cmt"][d.getDay()]+" "+hhmmss(S.ps).slice(0,5)+" başlangıçlı"}
let wsF=null,wsC=null,userStop=true,retryT=null,pingT=null,LG=0,lastRx=0;
function closeAll(){
  for(const w of [wsF,wsC])if(w){w.onclose=null;w.onerror=null;w.onmessage=null;try{w.close()}catch(e){}}
  wsF=wsC=null;clearTimeout(retryT);clearInterval(pingT);try{BN.gen++;clearInterval(BN.emitT);clearTimeout(BN.failT)}catch(e){}
}
function openWs(subs,kind,posts){
  const w=new WebSocket(WS_URL);
  w.onopen=()=>{for(const s of subs)w.send(JSON.stringify({method:"subscribe",subscription:s}));
    for(const p of posts||[])try{w.send(JSON.stringify(p))}catch(e){}};
  w.onmessage=ev=>{
    lastRx=Date.now();let m;try{m=JSON.parse(ev.data)}catch(e){return}
    if(m.channel==="error"){setStatus("Hata: "+JSON.stringify(m.data),"err");return}
    if(m.channel==="post"){
      const r=m.data&&m.data.response,pl=r&&r.payload,arr=pl&&(Array.isArray(pl)?pl:pl.data);
      if(Array.isArray(arr)&&histCandles==null){histCandles=arr;tryReady()}
      return;
    }
    if(m.channel!=="l2Book"&&m.channel!=="trades"&&m.channel!=="bbo")return;
    const t=Date.now();
    // bağlantı 12 sn'den uzun koptuysa arada kaçan işlemler kaydediciden alınır (yoksa VWAP/POC/CVD eksik kalır)
    if(kind==="fine"&&S.ready&&S.mode==="live"){const g=S.lmT?t-S.lmT:0,rc=S.rc;S.lmT=t;S.rc=false;
      if(rc&&g>12000&&S.cl&&t-(S.rdT||0)>60000){openLive(true);return}}
    // geçmiş ve kayıtlı oturum hazır olana kadar canlı mesajlar sırayla bekletilir
    if(!S.ready){liveQ.push([kind,m,t]);if(kind==="fine")tryReady();return}
    handleMsg(kind,m,t);
  };
  w.onerror=()=>setStatus("Bağlantı hatası, yeniden deneniyor...","err");
  w.onclose=()=>{if(!userStop){setStatus("Bağlantı koptu, yeniden bağlanıyor...","err");clearTimeout(retryT);retryT=setTimeout(()=>openLive(false),2500)}};
  return w;
}
function handleMsg(kind,m,t){
  if(m.channel==="l2Book"&&m.data&&m.data.levels){
    const L=m.data.levels,b=L[0].map(l=>({px:+l.px,sz:+l.sz})),a=L[1].map(l=>({px:+l.px,sz:+l.sz}));
    if(kind==="fine")onFine(b,a,t);else onCoarse(b,a,t);
    if(S.mode==="live")setStatus("Canlı: "+srcLabel()+(S.bboOn?" · hızlı fiyat":"")+(S.histInfo?" · "+S.histInfo:"")+psLbl(),"live");
  }else if(m.channel==="bbo"&&m.data&&Array.isArray(m.data.bbo)){
    // en iyi alış/satış her blokta gelir (defter en fazla 0.5 sn'de bir): fiyat ve demo dolumları gecikmesin
    const q=m.data.bbo;if(!q[0]||!q[1])return;const b=+q[0].px,a=+q[1].px;
    if(b>0&&a>b){S.bb=b;S.ba=a;S.bboOn=true;fastQ()}
  }else if(m.channel==="trades"&&Array.isArray(m.data)){
    const arr=m.data.slice().sort((p,q)=>p.time-q.time);
    const mid=S.bb!=null?(S.bb+S.ba)/2:null;let lt=null;
    const seen=S.tids||(S.tids=new Set());if(seen.size>6000)S.tids=new Set([...seen].slice(-3000));
    for(const tr of arr)if(!(tr.time<=S.skipT)&&!(tr.tid!=null&&S.tids.has(tr.tid))&&!(mid&&Math.abs(+tr.px/mid-1)>0.05)){if(tr.tid!=null)S.tids.add(tr.tid);onTrade(tr.time,+tr.px,+tr.sz,tr.side==="B");lt=tr}
    // işlem defterin ötesinde gerçekleştiyse en iyi fiyat da oraya kaymıştır (bir sonraki defteri bekleme)
    if(lt&&S.bb!=null&&S.tick){const px=+lt.px,tk=S.tick,d=decimals(tk);let ch=false;
      if(lt.side==="B"&&px>S.ba){S.ba=px;if(S.bb>=px)S.bb=+(px-tk).toFixed(d);ch=true}
      else if(lt.side!=="B"&&px<S.bb){S.bb=px;if(S.ba<=px)S.ba=+(px+tk).toFixed(d);ch=true}
      if(ch)fastQ()}
  }
}
// demo paneldeki AL/SAT düğmelerinin fiyatı her güncellemede yenilenir (panel 250 ms'de bir yeniliyor)
function fastQ(){const eb=$("aBid");if(!eb||!eb.offsetParent||S.bb==null)return;const d=decimals(S.tick||0.01);eb.textContent=S.bb.toFixed(d);const ea=$("aAsk");if(ea)ea.textContent=S.ba.toFixed(d)}

/* ---- gerçek geçmiş + kayıtlı oturum ---- */
const INFO_URL="https://api.hyperliquid.xyz/info",SAVE_MS=30*60*1000;
// geçmiş süresi Ayarlar → Piyasa → Geçmiş ile seçilir (4 sa / 24 sa / 3 gün)
let HIST_MS=4*3600*1000;
let liveQ=[],histCandles=null,restored,histTimer=null,cloud=null;
// mum geçmişi: seçilen süre; oturum profili daha eskiden başlıyorsa oradan (en çok 25 saat ya da seçilen süre)
function histFrom(now){return Math.max(now-Math.max(25*3600000,HIST_MS),Math.min(now-HIST_MS,sessStart(now)))}
function candleReq(coin){const now=Date.now();return {type:"candleSnapshot",req:{coin,interval:"1m",startTime:histFrom(now),endTime:now}}}
/* ---- 7/24 bulut kaydedici (Cloudflare): telefon kapalıyken de kaydedilen order flow ---- */
const REC_DEF="https://xyzflow-rec.pudingimredxcup.workers.dev",DETAIL_MS=25*60000;
function recUrl(){let u="";try{u=localStorage.getItem("of_rec")||""}catch(e){}u=(u||REC_DEF).trim().replace(/\/+$/,"");return /^https:\/\/[^\s]+$/.test(u)?u:""}
// kaydedici yeniden bağlanınca borsa son işlemleri tekrar gönderebilir: geliş sırasına göre geriye düşen VE aynısı
// zaten kayıtlı olan işlem atılır (aynı milisaniyedeki gerçek eş dolumlar kalır)
function dedupEv(ev){const K=new Set();let mx=-Infinity;
  return ev.filter(e=>{if(!Array.isArray(e)||e[0]!=="T")return true;const k=e[1]+"|"+e[2]+"|"+e[3]+"|"+e[4];
    if(e[1]<mx&&K.has(k))return false;K.add(k);if(e[1]>mx)mx=e[1];return true})}
// kayıttaki 4 dk'dan uzun boşluklar (kaydedici kapalıyken ya da bir parça inmediğinde) 1 dk mumlarla doldurulur
const HOLE_MS=240000;
function playEvs(evs,cs,cut,now){
  let i0=0,nh=0;
  for(let i=1;i<=evs.length;i++){
    if(i<evs.length&&evs[i][1]-evs[i-1][1]<=HOLE_MS)continue;
    simulate(evs.slice(i0,i),cut);i0=i;if(i===evs.length)break;
    const a=evs[i-1][1],b=evs[i][1],lc=S.cols.length?S.cols[S.cols.length-1].t:-Infinity;
    for(const c of cs)if(c.t>a&&c.T<b){addHist(c,c.T<=lc||c.T<now-HIST_MS);nh++}
  }
  return nh;
}
// parça parça çekilir: son 4 sa 15 sn'lik defterle, 4–24 sa 1 dk, daha eskisi 2 dk (işlemler fiyat başına toplanmış)
function loadCloud(coin){
  const u=recUrl();if(!u)return Promise.resolve(null);
  const now=Date.now(),H=3600000,A=t=>Math.floor(t/120000)*120000,f=A(histFrom(now)),b4=Math.max(f,A(now-4*H)),b24=Math.max(f,A(now-24*H));
  const segs=[[b4,now+60000,0]];
  for(let e=b4;e>b24;){const s=Math.max(b24,e-10*H);segs.push([s,e,60000]);e=s}
  for(let e=b24;e>f;){const s=Math.max(f,e-24*H);segs.push([s,e,120000]);e=s}
  const one=([s,e,st],i)=>Promise.race([
    fetch(u+"/ev?coin="+encodeURIComponent(coin)+"&from="+s+"&to="+e+"&detail="+(now-DETAIL_MS)+(st?"&step="+st:"")).then(r=>r.ok?r.json():null)
      .then(d=>d&&Array.isArray(d.ev)?(st?d.ev:dedupEv(d.ev)).filter(x=>Array.isArray(x)&&x[1]>=s&&x[1]<e):null).catch(()=>null),
    new Promise(res=>setTimeout(()=>res(null),i?30000:9000))]);
  return Promise.all(segs.map(one)).then(L=>{
    if(!L[0])return null;
    const ev=[];for(const p of L)if(p)for(const x of p)ev.push(x);
    return ev.length?ev.sort((a,b)=>a[1]-b[1]):null});
}
function tryReady(){
  if(S.ready||S.mode!=="live"||histCandles==null||restored===undefined||cloud===undefined)return;
  const fq=liveQ.find(q=>q[0]==="fine"&&q[1].channel==="l2Book");if(!fq)return;
  const L=fq[1].data.levels,b=L[0].map(l=>({px:+l.px,sz:+l.sz})),a=L[1].map(l=>({px:+l.px,sz:+l.sz}));
  const g=Math.min(minGap(b),minGap(a));if(isFinite(g))S.tick=+g.toPrecision(6);
  if(S.tick==null)return;
  SILENT=true;
  const now=Date.now(),useCloud=!!(cloud&&cloud.length),evs=useCloud?cloud:restored&&restored.ev||[];
  sessInit(now);
  const rStart=evs.length?evs[0][1]:Infinity,rEnd=evs.length?evs[evs.length-1][1]:-Infinity;
  const cs=histCandles.map(c=>({t:+c.t,T:+c.T,o:+c.o,h:+c.h,l:+c.l,c:+c.c,v:+c.v})).filter(c=>isFinite(c.t)&&isFinite(c.c)).sort((p,q)=>p.t-q.t);
  let nh=0,hole=0;
  for(const c of cs)if(c.T<rStart&&c.T<=now){if(c.T<now-HIST_MS)addHist(c,true);else{addHist(c);nh++}}
  if(evs.length){hole=playEvs(evs,cs,now-DETAIL_MS,now);S.skipT=rEnd;
    for(const c of cs)if(c.t>rEnd&&c.T<=now){addHist(c);nh++}}
  SILENT=false;
  const parts=[];
  if(nh)parts.push("geçmiş "+(nh>=60?(nh/60).toFixed(1)+" sa":nh+" dk")+" (1 dk mum)");
  else if(!evs.length)parts.push("geçmiş alınamadı");
  if(evs.length){const mm=(rEnd-rStart)/60000,d=mm<1?"<1 dk":mm>=60?(mm/60).toFixed(1)+" sa":mm.toFixed(0)+" dk";parts.push(useCloud?"kaydedici "+d:"önceki oturum "+d+" geri yüklendi")}
  else if(recUrl()&&srcFor()!=="bn")parts.push("kaydediciye ulaşılamadı");
  if(hole)parts.push("kayıttaki "+hole+" dk boşluk mumla dolduruldu");
  S.histInfo=parts.join(" · ");
  S.ready=true;S.cl=useCloud;S.rdT=now;HM.dirty=true;GR.ver=-1;FP.ver=-1;
  const q=liveQ;liveQ=[];for(const [kind,m,t] of q)handleMsg(kind,m,t);
}
// oturum telefona kaydedilir (IndexedDB); erişilemezse sessizce atlanır
function idb(){return new Promise((res,rej)=>{try{const r=indexedDB.open("xyzflow",1);r.onupgradeneeded=()=>r.result.createObjectStore("rec");r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}catch(e){rej(e)}})}
async function idbGet(k){const db=await idb();return new Promise((res,rej)=>{const q=db.transaction("rec").objectStore("rec").get(k);q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})}
async function idbPut(k,v){const db=await idb();return new Promise((res,rej)=>{const tx=db.transaction("rec","readwrite");tx.objectStore("rec").put(v,k);tx.oncomplete=()=>res();tx.onerror=()=>rej(tx.error)})}
function loadSaved(coin){
  return Promise.race([
    idbGet("live:"+coin).then(r=>r&&r.ev&&r.ev.length&&r.last>Date.now()-HIST_MS?r:null).catch(()=>null),
    new Promise(res=>setTimeout(()=>res(null),2000))]);
}
