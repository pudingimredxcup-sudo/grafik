"use strict";
/* ===== g47: L4 defter (GoldRush) =====
   Hyperliquid defterindeki her emir tek tek ve cüzdanıyla gelir. Anahtar yalnızca bu telefonda durur (localStorage of_l4k);
   koda, GitHub'a ya da kaydediciye gitmez, yalnızca GoldRush bağlantısının adresinde kullanılır.
   - Duvar: en az 60 sn'dir yerinde duran emirlerin toplamı (US100 2 puanlık, altın 0.2 $'lık aralıkta), aynı yöndeki dolu aralıkların
     ortancasının en az 4 katı. Sürekli çekilip yenilenen emirler sayılmaz. Fiyatın %0.8 çevresinde, her yönde en çok 2 tane.
   - "3 kişi": o aralıkta emri duran cüzdan sayısı. "kaçıyor": duvarın yarısından çoğu, bugün fiyat yaklaşınca büyük emrini en az 2 kez çekmiş bir cüzdanın.
   - Duvar kalkınca Olaylar listesine sessizce yazılır: işlendi mi, çekildi mi.
   - Kredi: piyasa başına dakikada 3. Ekran 1 dk'dan uzun kapalı kalırsa bağlantı kapanır, açılınca yeniden kurulur.
   Fiyatlar Hyperliquid'indir; altın kaynağı Binance ise aradaki fark kadar kaydırılıp çizilir. */
const L4={ws:null,gen:0,coin:"",O:new Map(),U:new Map(),pend:new Map(),W:[],T:new Map(),off:0,bb:null,ba:null,snap:false,t0:0,min:0,fail:0,rt:0,hid:0,msg:"",bad:0,at:0};
const L4_URL="wss://hypercore.goldrushdata.com/ws?key=",L4_RATE=3;
function l4Key(){try{return localStorage.getItem("of_l4k")||""}catch(e){return ""}}
function l4On(){return $("l4S").checked&&!!l4Key()}
(function(){
  const d=document.createElement("div");d.style.cssText="display:contents";
  d.innerHTML='<form id="l4F" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0"><label>GoldRush anahtarı (L4) <input id="l4K" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="GoldRush anahtarı" style="width:150px"></label><button id="l4Sv" type="submit">Kaydet</button><button id="l4Dl" type="button">Sil</button></form><label>L4 duvarları <input id="l4S" type="checkbox" checked></label><small id="l4N" style="color:var(--mut)"></small>';
  $("recurl").closest(".grp").append(d);
  try{if(localStorage.getItem("of_l4s")==="0")$("l4S").checked=false}catch(e){}
  $("l4F").addEventListener("submit",e=>{e.preventDefault();const raw=$("l4K").value.replace(/\s+/g,""),v=(raw.match(/(?:cqt|gr_ek|ckey)_[A-Za-z0-9_-]+/)||[raw])[0];$("l4K").value="";if(!v)return;
    try{localStorage.setItem("of_l4k",v)}catch(e){L4.msg="Telefon hafızasına yazılamadı";return l4Note()}
    L4.fail=0;L4.msg="";l4Close();l4Sync();l4Note()});
  $("l4Dl").addEventListener("click",()=>{try{localStorage.removeItem("of_l4k")}catch(e){}l4Close();L4.msg="";l4Note()});
  $("l4S").addEventListener("change",()=>{try{localStorage.setItem("of_l4s",$("l4S").checked?"1":"0")}catch(e){}L4.fail=0;L4.msg="";l4Sync();l4Note()});
})();
/* ---- kredi sayacı (tahmin): başlayan her dakika tam sayılır ---- */
function l4Cred(n){const m=new Date().toISOString().slice(0,7);let o=null;try{o=JSON.parse(localStorage.getItem("of_l4c")||"null")}catch(e){}
  if(!o||o.m!==m)o={m,n:0};if(n){o.n+=n;try{localStorage.setItem("of_l4c",JSON.stringify(o))}catch(e){}}return o.n}
function l4Bill(){if(!L4.t0)return;const k=Math.max(1,Math.ceil((Date.now()-L4.t0)/60000));if(k>L4.min){l4Cred((k-L4.min)*L4_RATE);L4.min=k}}
function l4Note(){
  const k=l4Key(),e=$("l4K");e.placeholder=k?"kayıtlı ✓":"buraya yapıştır";$("l4Dl").hidden=!k;
  let s;if(!k)s="Anahtar yok. Yalnızca bu telefonda saklanır.";else if(!$("l4S").checked)s="Kapalı";
  else if(L4.snap){const u=new Set();for(const o of L4.O.values())u.add(o.u);s="Bağlı · "+L4.O.size+" emir · "+u.size+" cüzdan"}
  else s=L4.msg?L4.msg+(L4.rt?" · yeniden deniyor":""):L4.ws?"Bağlanıyor...":S.mode!=="live"?"Uygulama canlı değil: önce Bağlan'a bas":"Başlıyor...";
  if(k)s+=" · bu ay ≈"+l4Cred(0)+" kredi";$("l4N").textContent=s;
}
/* ---- bağlantı ---- */
function l4Clear(){L4.O.clear();L4.pend.clear();L4.W=[];L4.T.clear();L4.snap=false;L4.bb=L4.ba=null;L4.off=0;L4.bad=0}
function l4Close(){
  L4.gen++;clearTimeout(L4.rt);L4.rt=0;const w=L4.ws;L4.ws=null;
  if(w){l4Bill();w.onopen=w.onmessage=w.onclose=w.onerror=null;try{w.close()}catch(e){}}
  L4.t0=0;L4.min=0;L4.coin="";l4Clear();
}
function l4Want(){return l4On()&&S.mode==="live"&&!RP.on&&!(L4.hid&&Date.now()-L4.hid>60000)?SYM[SYMB].hl:""}
function l4Sync(){
  const c=l4Want();if(!c){if(L4.ws||L4.rt)l4Close();return}
  if((L4.ws||L4.rt)&&L4.coin===c)return;
  if(L4.fail>=4&&L4.coin===""&&L4.dead===c)return;
  l4Close();l4Open(c);
}
function l4Open(coin){
  const gen=L4.gen;L4.coin=coin;L4.dead="";let w,op=false,snapT;
  try{w=new WebSocket(L4_URL+encodeURIComponent(l4Key()))}catch(e){L4.msg="Bağlantı açılamadı";return}
  L4.ws=w;
  w.onopen=()=>{if(gen!==L4.gen)return;op=true;L4.msg="Anahtar kabul edildi, defter bekleniyor";w.send(JSON.stringify({method:"subscribe",subscription:{type:"l4Book",coin}}));L4.t0=Date.now();L4.min=0;l4Bill();
    snapT=setTimeout(()=>{if(gen===L4.gen&&!L4.snap&&/bekleniyor$/.test(L4.msg))L4.msg="Bağlandı ama defter gelmedi ("+coin+")"},20000)};
  w.onmessage=ev=>{if(gen!==L4.gen)return;let m;try{m=JSON.parse(ev.data)}catch(e){return}
    try{let d=m.data;if(m.channel==="l4Book"&&typeof d==="string")d=JSON.parse(d);
      if(m.channel==="l4Book"&&d){if(d.Snapshot)l4Snap(d.Snapshot);else if(d.Updates&&L4.snap)l4Upd(d.Updates)}
      else if(!L4.snap&&m.channel!=="subscriptionResponse"&&m.channel!=="pong"){const t=m.data||m.error||m.message||m;L4.msg="GoldRush: "+(typeof t==="string"?t:JSON.stringify(t)).slice(0,140)}}catch(e){console.error("L4",e)}};
  w.onclose=e=>{if(gen!==L4.gen)return;clearTimeout(snapT);const had=L4.snap;l4Bill();L4.ws=null;L4.t0=0;L4.min=0;l4Clear();L4.fail=had?1:L4.fail+1;
    if(!/^GoldRush:/.test(L4.msg))L4.msg=op?"GoldRush bağlantıyı kapattı (kod "+e.code+(e.reason?": "+String(e.reason).slice(0,80):"")+")":"GoldRush bağlantıyı reddetti: anahtar yanlış ya da kredi/paket yok";
    if(L4.fail>=4){L4.dead=coin;L4.coin="";return l4Note()}
    L4.rt=setTimeout(()=>{L4.rt=0;if(gen===L4.gen)l4Open(coin)},Math.min(60000,4000*2**L4.fail))};
}
setInterval(()=>{const w=L4.ws;if(w&&w.readyState===1)try{w.send('{"method":"ping"}')}catch(e){}},30000);
document.addEventListener("visibilitychange",()=>{L4.hid=document.hidden?Date.now():0;if(!document.hidden)l4Sync()});
/* ---- defter ---- */
function l4Snap(d){   // her bağlantıda tek piyasa var: coin adı yazımına bakılmaz
  l4Clear();const now=Date.now();
  (d.levels||[]).forEach((L,i)=>{for(const o of L){if(o.isTrigger)continue;const px=+o.limitPx,sz=+o.sz;if(!(px>0&&sz>0))continue;
    L4.O.set(String(o.oid),{u:o.user||"?",b:o.side?o.side==="B":i===0,px,sz,t:+o.timestamp||now})}});
  L4.snap=true;L4.fail=0;L4.msg="";L4.at=0;
}
function l4Upd(d){
  const now=+d.time||Date.now(),st=L4.pend;
  for(const q of d.order_statuses||[]){const o=q.order;if(!o||o.oid==null)continue;st.set(String(o.oid),{s:String(q.status||"").toLowerCase(),b:o.side==="B",u:q.user||o.user,t:now})}
  for(const f of d.book_diffs||[]){
    const id=String(f.oid),r=f.raw_book_diff,q=st.get(id),old=L4.O.get(id);
    if(r==="remove"||r&&r.remove!==undefined){if(old){L4.O.delete(id);l4Gone(old,old.sz,q?q.s==="filled"?1:/cancel|scheduled|withdraw/.test(q.s)?0:-1:-1,now)}continue}
    const n=r&&r.new,p=r&&(r.update||r.modified);
    if(n){const sz=+n.sz;if(!(sz>0))continue;const px=+f.px||old&&old.px;if(!(px>0))continue;
      const b=f.side?f.side==="B":q?q.b:old?old.b:L4.bb!=null?px<=(L4.bb+L4.ba)/2:null;if(b==null)continue;
      L4.O.set(id,{u:f.user||q&&q.u||"?",b,px,sz,t:old?old.t:now})}
    else if(p&&old){const sz=+(p.newSz!==undefined?p.newSz:p.sz);if(!(sz>=0))continue;if(sz<old.sz)l4Gone(old,old.sz-sz,1,now);old.sz=sz;if(!sz)L4.O.delete(id)}
  }
  if(st.size>4000)for(const [k,v] of st)if(now-v.t>10000)st.delete(k);
}
function l4B(){return 2*g29()}
function l4Id(o){return (o.b?"b":"a")+Math.round(o.px/l4B())}
// defterden çıkan miktar: how 1 işlendi, 0 çekildi, -1 bilinmiyor
function l4Gone(o,sz,how,now){
  const w=L4.T.get(l4Id(o));if(w&&now-o.t>=60000)w[how===1?"f":how===0?"c":"x"]+=sz;
  if(how===0&&L4.thr&&sz>=L4.thr*.5&&now-o.t>=5000&&L4.bb!=null&&Math.abs(o.px-(L4.bb+L4.ba)/2)<=25*g29())L4.U.set(o.u,(L4.U.get(o.u)||0)+1);
}
function l4Fmt(v){return v>=1e4?fmt(v):v>=20?String(Math.round(v)):v>=1?v.toFixed(1):fmt(v)}
// saniyede bir: 60 sn'dir duran emirlerden duvarlar
function l4Calc(){
  if(!L4.snap||!L4.O.size)return;const now=Date.now(),B=l4B();let bb=-Infinity,ba=Infinity;
  for(const o of L4.O.values())if(o.b){if(o.px>bb)bb=o.px}else if(o.px<ba)ba=o.px;
  if(!isFinite(bb)||!isFinite(ba))return;L4.bb=bb;L4.ba=ba;const mid=(bb+ba)/2;
  // defter bozulduysa (alış ≥ satış 15 sn) baştan alınır
  if(bb>=ba){L4.bad=L4.bad||now;if(now-L4.bad>15000){const c=L4.coin;l4Close();l4Open(c)}return}L4.bad=0;
  const sm=S.bb!=null&&S.ba!=null?(S.bb+S.ba)/2:S.last;
  if(srcFor()==="bn"&&sm!=null){const d=sm-mid;L4.off=L4.off&&Math.abs(d-L4.off)<3?L4.off+(d-L4.off)*.1:d}else L4.off=0;
  const M=new Map();
  for(const o of L4.O.values()){if(now-o.t<60000||Math.abs(o.px-mid)>mid*.008)continue;const k=l4Id(o);let e=M.get(k);if(!e)M.set(k,e={b:o.b,sz:0,pv:0,u:new Map()});e.sz+=o.sz;e.pv+=o.px*o.sz;e.u.set(o.u,(e.u.get(o.u)||0)+o.sz)}
  const W=[];let th=Infinity;
  for(const b of [true,false]){const E=[...M].filter(([,e])=>e.b===b);if(E.length<6)continue;
    const s=E.map(([,e])=>e.sz).sort((x,y)=>x-y),thr=s[s.length>>1]*4;th=Math.min(th,thr);
    for(const [k,e] of E.filter(([k,e])=>e.sz>=thr*(L4.T.has(k)?.7:1)).sort((x,y)=>y[1].sz*(L4.T.has(y[0])?1.3:1)-x[1].sz*(L4.T.has(x[0])?1.3:1)).slice(0,2)){
      let u="",mx=0;for(const [q,v] of e.u)if(v>mx){mx=v;u=q}
      let w=L4.T.get(k);if(!w)L4.T.set(k,w={f:0,c:0,x:0,max:0,t:now});w.max=Math.max(w.max,e.sz);w.p=e.pv/e.sz;w.sz=e.sz;w.b=b;w.n=e.u.size;w.seen=now;
      w.run=mx>=e.sz*.5&&(L4.U.get(u)||0)>=2;W.push(w)}}
  if(isFinite(th))L4.thr=th;L4.W=W;
  // kalkan duvar: ne oldu
  for(const [k,w] of L4.T){if(w.seen===now)continue;const e=M.get(k);
    if(e&&e.sz>=w.max*.25){if(now-w.seen>120000)L4.T.delete(k);continue}
    if(Math.abs(w.p-mid)>mid*.008){L4.T.delete(k);continue}
    const g=w.f+w.c;if(now-w.t>=10000&&g>=w.max*.4){const q=SILENT;SILENT=true;const f=w.f/g;
      try{pushEvent({t:now,px:+(w.p+L4.off).toFixed(2),type:"wall",dir:w.b?1:-1,text:"L4: "+(w.b?"alış":"satış")+" duvarı "+(w.p+L4.off).toFixed(SYMB==="XAUUSD"?1:0)+" ("+l4Fmt(w.max)+", "+w.n+" kişi) "+(f>=.6?"işlendi":f<=.4?"çekildi":"yarı işlendi, yarı çekildi")})}finally{SILENT=q}}
    L4.T.delete(k)}
}
setInterval(()=>{try{l4Sync();l4Bill();l4Calc();if($("set").classList.contains("open")||$("set").offsetParent)l4Note()}catch(e){console.error("L4",e)}},1000);
l4Note();
/* ---- çizim (Temiz görünüm): sağ kenardan sola kısa çubuk; uzunluk = boy ---- */
const _tzDraw47=tzDraw;
tzDraw=function(R){
  _tzDraw47(R);if(!L4.W.length||R.pan||RP.on||!l4On())return;
  const {PW,HH,y,vTop,vBot}=R,mx=Math.max(...L4.W.map(w=>w.sz)),used=(R.tzB||[]).map(d=>[d.X-d.r,d.X+d.r,d.Y-d.r,d.Y+d.r]);
  ctx.save();ctx.beginPath();ctx.rect(0,0,PW,HH);ctx.clip();ctx.textAlign="right";ctx.font="bold 10.5px system-ui";
  for(const w of L4.W){const p=w.p+L4.off;if(p>vTop||p<vBot)continue;
    const c=w.b?TZ.U:TZ.D,Y=y(p),len=PW*(.08+.16*w.sz/mx);
    ctx.fillStyle="rgba("+c+",.9)";ctx.fillRect(PW-len,Y-2.5,len,5);
    const s=l4Fmt(w.sz)+" · "+w.n+" kişi"+(w.run?" · kaçıyor":""),tw=ctx.measureText(s).width,X=PW-4,free=q=>q>12&&q<HH-3&&!used.some(u=>u[0]<X&&u[1]>X-tw&&u[2]<q+2&&u[3]>q-10);
    const Yt=[Y-6,Y+14,Y-19,Y+27].find(free);if(Yt==null)continue;used.push([X-tw,X,Yt-10,Yt+2]);tzText(s,X,Yt,"rgb("+c+")")}
  ctx.restore();
};
