"use strict";
/* ===== g21: Journal kaydedici =====
   Demo hesapta kapanan her işlemi kalıcı journal'a ("of_jrnl") yazar. Hesap sıfırlansa da kayıtlar kalır; her sıfırlama
   yeni bir "hesap denemesi" (#1, #2 ...) olur. Pozisyon açılınca bağlam kaydedilir: seans, ilk SL/TP ve o anki giriş kartı
   (durum + 7 koşul). Açıkken MAE/MFE (en ters / en lehte fiyat hareketi) izlenir. Varlık anlık görüntüsü "of_jlive"a yazılır.
   journal.html bu verileri okur ve gösterir. */
const JR={J:null,keys:null,lt:0,st:0,dirty:false};
const JR_NY=new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",hour:"numeric",minute:"numeric",hourCycle:"h23"});
function jrSes(t){try{const p=JR_NY.formatToParts(new Date(t)),h=+p.find(x=>x.type==="hour").value%24,m=+p.find(x=>x.type==="minute").value,v=h+m/60;
  return v>=9.5&&v<16?"New York":v>=3&&v<9.5?"Londra":v>=16&&v<18?"NY kapanış":"Asya"}catch(e){return ""}}
function jrMult(sym){const c=ACC.st&&ACC.st.cfg||{},n=v=>{const x=parseFloat(String(v==null?"":v).replace(",","."));return isFinite(x)&&x>0?x:NaN};
  return sym==="XAUUSD"?(n(c.mXAU)||100):(n(c.mUS)||1)}
function jrLoad(){
  if(JR.J)return JR.J;let J=null;try{J=JSON.parse(localStorage.getItem("of_jrnl")||"null")}catch(e){}
  if(!J||J.v!==1){const s=ACC.st,t0=s&&s.hist.length?Math.min(...s.hist.map(h=>h.t)):Date.now();
    J={v:1,cur:1,acc:[{n:1,t0,bal0:s?s.bal0:5000,t1:null}],tr:[],tk:{},mx:{}}}
  JR.J=J;JR.keys=new Set(J.tr.map(r=>r.k));return J}
function jrSave(){if(!JR.J)return;try{localStorage.setItem("of_jrnl",JSON.stringify(JR.J))}catch(e){}JR.dirty=false;JR.st=Date.now()}
// girişteki kart (of25): pozisyon yönündeki tarafın durumu ve 7 koşul
function jrEc(dir){try{if(typeof EC==="undefined"||!EC.sides)return null;const o=EC.sides.find(z=>z.s===dir);if(!o)return null;
  return {st:o.st,n:o.n,L:o.L,ok:o.ok.map(x=>x[1]?1:0).join(""),nm:(o.names||[]).join(" + ")}}catch(e){return null}}
function jrLive(){return typeof S!=="undefined"&&S.ready&&S.mode==="live"&&!(typeof RP!=="undefined"&&RP&&RP.on)}
// girişteki piyasa bağlamı (Claude analizi için): fiyat, VWAP, POC/VAH/VAL, giriş öncesi delta, 15 dk aralık, defter dengesi, en yakın naked POC'lar
function jrCx(te){try{const T=S.trades,dec=decimals(S.tick||1),r=v=>v==null||!isFinite(v)?null:+(+v).toFixed(dec),o={px:r(S.last),bb:r(S.bb),ba:r(S.ba)};
  if(S.vwNow){o.vw=r(S.vwNow.m);o.sd=r(S.vwNow.sd)}
  if(S.va){o.poc=r(S.va.poc);o.vah=r(S.va.vah);o.val=r(S.va.val)}
  if(T&&T.length){let d1=0,d5=0,hi=-Infinity,lo=Infinity;
    for(let i=lowerBound(T,te-15*60000);i<T.length&&T[i].t<=te;i++){const x=T[i];if(x.px>hi)hi=x.px;if(x.px<lo)lo=x.px;
      if(x.t>=te-300000){const q=x.buy?x.sz:-x.sz;d5+=q;if(x.t>=te-60000)d1+=q}}
    o.d1=+d1.toFixed(3);o.d5=+d5.toFixed(3);if(hi>=lo){o.hi15=r(hi);o.lo15=r(lo)}
    const c=T[T.length-1].c;if(c!=null)o.cvd=+(+c).toFixed(2)}
  if(S.fine){let bs=0,as=0;for(const l of S.fine.b)bs+=l.sz;for(const l of S.fine.a)as+=l.sz;if(bs+as>0)o.imb=Math.round((bs-as)/(bs+as)*100)}
  if(typeof NP!=="undefined"&&NP.list&&S.last!=null)o.np=NP.list.slice().sort((a,b)=>Math.abs(a.poc-S.last)-Math.abs(b.poc-S.last)).slice(0,3).map(d=>({p:d.poc,n:d.name}));
  return o}catch(e){return null}}
// girişten 15 dk önceden kapanışa kadar mum yolu: {s: başlangıç ms, tf: sn, b: [[açılış,yüksek,düşük,kapanış,alış hacmi,satış hacmi] | null]}
function jrBars(t0,t1){try{const T=S.trades;if(!T||!T.length)return null;const from=t0-15*60000,tf=t1-from>4*3600000?300000:60000,dec=decimals(S.tick||1);
  const s=Math.floor(from/tf)*tf,n=Math.min(300,Math.floor((t1-s)/tf)+1),b=new Array(n).fill(null);
  for(let i=lowerBound(T,s);i<T.length&&T[i].t<=t1;i++){const x=T[i],j=Math.floor((x.t-s)/tf);if(j<0||j>=n)continue;let c=b[j];
    if(!c)c=b[j]=[x.px,x.px,x.px,x.px,0,0];if(x.px>c[1])c[1]=x.px;if(x.px<c[2])c[2]=x.px;c[3]=x.px;if(x.buy)c[4]+=x.sz;else c[5]+=x.sz}
  if(!b.some(Boolean))return null;
  for(const c of b)if(c){for(let q=0;q<4;q++)c[q]=+c[q].toFixed(dec);c[4]=+c[4].toFixed(3);c[5]=+c[5].toFixed(3)}
  return {s,tf:tf/1000,b}}catch(e){return null}}

function jrSync(){
  const s=ACC.st;if(!s)return;const J=jrLoad(),now=Date.now();let ch=false;
  // hesap sıfırlandı mı? nid sadece artar; geriye düştüyse yeni hesap denemesi başlar
  const mx=J.mx[J.cur]||0;
  if(mx>0&&s.nid<=mx){const a=J.acc.find(x=>x.n===J.cur);if(a)a.t1=now;
    J.cur=Math.max(...J.acc.map(x=>x.n))+1;J.acc.push({n:J.cur,t0:now,bal0:s.bal0,t1:null});J.tk={};ch=true}
  const a=J.acc.find(x=>x.n===J.cur);
  if(a&&a.bal0!==s.bal0&&!J.tr.some(r=>r.a===J.cur)){a.bal0=s.bal0;ch=true}
  if(s.nid-1>(J.mx[J.cur]||0)){J.mx[J.cur]=s.nid-1;ch=true}
  // açık pozisyonlar: yeni pozisyonsa bağlamı kaydet; SL/TP değişikliklerini ve MAE/MFE'yi izle
  const T=typeof S!=="undefined"?S.trades:[],lv=jrLive();
  for(const p of s.pos){let k=J.tk[p.id];
    if(!k){k=J.tk[p.id]={t:p.t,g:p.g||0,sl0:p.sl,tp0:p.tp,sl:p.sl,tp:p.tp,mae:0,mfe:0,chk:p.t,
      ec:now-p.t<15000?jrEc(p.dir):null,cx:now-p.t<15000&&lv&&p.sym===SYMB?jrCx(p.t):null,ses:jrSes(p.t)};ch=true}
    if(k.sl!==p.sl||k.tp!==p.tp){k.sl=p.sl;k.tp=p.tp;ch=true}
    if(lv&&p.sym===SYMB&&T.length){
      for(let i=lowerBound(T,k.chk);i<T.length;i++){const v=(T[i].px-p.e)*p.dir;if(v<k.mae){k.mae=v;JR.dirty=true}if(v>k.mfe){k.mfe=v;JR.dirty=true}}
      k.chk=T[T.length-1].t+1}}
  // kapanan işlemler (kısmi kapanışlar ayrı satır)
  for(const h of s.hist){const key=J.cur+"_"+h.id+"_"+h.tc;if(JR.keys.has(key))continue;
    const k=J.tk[h.id]||{};
    // pozisyon iki kontrol arasında kapanmış olabilir: kapanışa kadarki işlemler ve çıkış fiyatı da MAE/MFE'ye girer
    if(k.chk!=null){if(h.sym===SYMB&&T.length)for(let i=lowerBound(T,k.chk);i<T.length&&T[i].t<=h.tc;i++){const w=(T[i].px-h.e)*h.dir;if(w<k.mae)k.mae=w;if(w>k.mfe)k.mfe=w}
      const v=(h.x-h.e)*h.dir;if(v<k.mae)k.mae=v;if(v>k.mfe)k.mfe=v}
    J.tr.push({k:key,a:J.cur,id:h.id,g:k.g||0,sym:h.sym,d:h.d,dir:h.dir,lot:h.lot,e:h.e,x:h.x,t:h.t,tc:h.tc,pnl:h.pnl,why:h.why,r0:h.r0||0,
      sl0:k.sl0!=null?k.sl0:null,tp0:k.tp0!=null?k.tp0:null,sl:k.sl!=null?k.sl:null,tp:k.tp!=null?k.tp:null,
      mae:k.mae!=null?k.mae:null,mfe:k.mfe!=null?k.mfe:null,ec:k.ec||null,cx:k.cx||null,ses:k.ses||jrSes(h.t),m:jrMult(h.sym),
      px:lv&&h.sym===SYMB?jrBars(h.t,h.tc):null});
    JR.keys.add(key);ch=true;
    if(!s.pos.some(p=>p.id===h.id))delete J.tk[h.id]}
  if(J.tr.length>5000)J.tr.splice(0,J.tr.length-5000);
  // mum yolları telefonda sadece son 150 kapanış için tutulur (eskiler kaydedicide kalır)
  if(ch){let c=0;for(let i=J.tr.length-1;i>=0;i--)if(J.tr[i].px&&++c>150)delete J.tr[i].px}
  if(ch||(JR.dirty&&now-JR.st>10000))jrSave();
  // canlı varlık görüntüsü (journal'daki "Varlık" ve açık pozisyonlar için)
  if(now-JR.lt>2000){JR.lt=now;let op=0;
    const pos=s.pos.map(p=>{const q=lv&&p.sym===SYMB&&S.bb!=null&&S.ba!=null?(p.dir>0?S.bb:S.ba):p.lp,
      pnl=q==null?0:(q-p.e)*p.dir*p.lot*jrMult(p.sym);op+=pnl;return {id:p.id,sym:p.sym,dir:p.dir,lot:p.lot,e:p.e,sl:p.sl,tp:p.tp,d:p.d,pnl}});
    try{localStorage.setItem("of_jlive",JSON.stringify({t:now,a:J.cur,bal:s.bal,op,pos,live:lv}))}catch(e){}}
}
addEventListener("storage",e=>{if(e.key==="of_jrnl"){JR.J=null;JR.dirty=false}});
addEventListener("pageshow",e=>{if(e.persisted){JR.J=null;JR.dirty=false}});
setInterval(()=>{try{jrSync()}catch(e){}},1000);
addEventListener("pagehide",()=>{try{jrSync();jrSave()}catch(e){}});
document.addEventListener("visibilitychange",()=>{if(document.hidden)try{jrSync();jrSave()}catch(e){}});

// demo panelin başlığına "📒 Journal" düğmesi
(function(){
  const x=$("aX");if(!x||$("aJr"))return;
  const st=document.createElement("style");
  st.textContent="#aJr{margin-left:auto;padding:3px 10px;border:1px solid #3a4456;border-radius:8px;color:#ffd60a;text-decoration:none;font-size:12px;font-weight:700}#acct .aH #aX{margin-left:0}";
  document.head.appendChild(st);
  const b=document.createElement("a");b.id="aJr";b.href="journal.html";b.textContent="📒 Journal";
  b.addEventListener("click",()=>{try{jrSync();jrSave()}catch(e){}});
  x.before(b);
})();
