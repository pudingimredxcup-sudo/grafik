"use strict";
/* ===== Journal (demo hesap) =====
   Order flow'daki demo hesabın kapanan işlemlerini funded hesap paneli gibi gösterir: kural durumu (kâr hedefi, günlük kayıp,
   maksimum kayıp, işlem günü, tutarlılık), bakiye eğrisi, takvim, işlem listesi ve analiz. Her işleme ve güne not, setup etiketi,
   duygu, hata, puan ve ekran görüntüsü eklenir. Veriler telefonda: of_jrnl (of26 yazar), of_jnote, of_jcfg; resimler IndexedDB'de. */
const $=id=>document.getElementById(id);
const ld=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k)||"null");return v==null?d:v}catch(e){return d}};
const sv=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){alert("Kaydedilemedi (telefon hafızası dolu olabilir).");return false}};
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fm=v=>Math.abs(v).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
const money=v=>(v<-0.004?"−":v>0.004?"+":"")+fm(v)+" $";
const cl=v=>v>0.004?"up":v<-0.004?"dn":"";
const pct=(v,d)=>(v>0?"+":v<0?"−":"")+Math.abs(v).toFixed(d==null?1:d)+"%";
const rTxt=v=>(v>=0?"+":"−")+Math.abs(v).toFixed(2)+"R";
const pfTxt=v=>v===Infinity?"∞":v?v.toFixed(2):"—";
const pad=n=>String(n).padStart(2,"0");
const dk=t=>{const d=new Date(t);return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())};
const iso=t=>{const d=new Date(t);return dk(t)+" "+pad(d.getHours())+":"+pad(d.getMinutes())+":"+pad(d.getSeconds())};
const DF=new Intl.DateTimeFormat("tr-TR",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
const DFS=new Intl.DateTimeFormat("tr-TR",{day:"numeric",month:"short",year:"numeric"});
const dur=ms=>{const s=Math.max(0,Math.round(ms/1000));if(s<60)return s+" sn";const m=Math.floor(s/60);if(m<60)return m+" dk "+(s%60)+" sn";const h=Math.floor(m/60);return h+" sa "+(m%60)+" dk"};
const ago=t=>{const s=Math.round((Date.now()-t)/1000);return s<60?s+" sn önce":s<3600?Math.round(s/60)+" dk önce":Math.round(s/3600)+" sa önce"};
const WDN=["Paz","Pzt","Sal","Çar","Per","Cum","Cmt"];
const MON=["Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"];
const PRE={bg1:{ad:"Blue Guardian 1-Step",target:10,daily:4,maxl:6,trail:true,lock:false,minDays:3,cons:0},
  ozel:{ad:"Özel",target:10,daily:5,maxl:10,trail:false,lock:false,minDays:0,cons:0}};
const SETUPS=["Giriş adayı","Emilim","Stacked","Uyumsuzluk","Naked POC","VWAP","HVN/LVN","POC/VAH/VAL","Kırılım","Gold POC"];
const EMO=["Sakin","Odaklı","Sabırsız","FOMO","Korku","İntikam","Aşırı güven","Yorgun"];
const MIS=["Erken giriş","Geç giriş","Erken çıkış","SL'yi taşıdım","Plan dışı","Fazla lot","Stopsuz","Haber saati"];
const MOOD=["😀","🙂","😐","😕","😣"];
const ECN={cand:"ADAY",ready:"HAZIRLAN",watch:"İZLE",far:"UZAK"};
const CK=["Dokundu","Emilim","Delta","Stacked","Uyumsuzluk","Defter","Dönüş"];
const NYF=new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",hour:"numeric",minute:"numeric",hourCycle:"h23"});
function ses(t){try{const p=NYF.formatToParts(new Date(t)),h=+p.find(x=>x.type==="hour").value%24,m=+p.find(x=>x.type==="minute").value,v=h+m/60;
  return v>=9.5&&v<16?"New York":v>=3&&v<9.5?"Londra":v>=16&&v<18?"NY kapanış":"Asya"}catch(e){return ""}}

let J,A,LV,N,C,cur=null,tab="g",F={p:"all",sym:"",dir:"",res:"",tag:""},calM=null,shK=null,shDay=null,nT=null;
const num=v=>{const x=parseFloat(String(v==null?"":v).replace(",","."));return isFinite(x)?x:NaN};
function myDl(){const v=A&&A.cfg?num(A.cfg.dl):80;return isFinite(v)?v:0}
function mult(r){if(r.m)return r.m;const c=A&&A.cfg||{};return r.sym==="XAUUSD"?(num(c.mXAU)>0?num(c.mXAU):100):(num(c.mUS)>0?num(c.mUS):1)}
function load(){
  A=ld("of_acct",null);LV=ld("of_jlive",null);
  N=ld("of_jnote",{});N.tr=N.tr||{};N.day=N.day||{};N.tags=N.tags||[];
  C=Object.assign({pre:"bg1"},PRE.bg1,ld("of_jcfg",{}));
  J=ld("of_jrnl",null);
  if(!J||J.v!==1){const h=A&&A.hist||[];J={v:1,cur:1,acc:[{n:1,t0:h.length?Math.min(...h.map(x=>x.t)):Date.now(),bal0:A?A.bal0:5000,t1:null}],tr:[],tk:{},mx:{}}}
  merge();
  if(cur==null||!J.acc.some(a=>a.n===cur))cur=J.cur;
}
// order flow açılmadan kapanan işlemler de journal'a girsin (of26 ile aynı anahtar: hesap_pozisyon_kapanış)
function merge(){
  if(!A)return;let ch=false;const keys=new Set(J.tr.map(r=>r.k)),mx=J.mx[J.cur]||0;
  if(mx>0&&A.nid<=mx){const a=J.acc.find(x=>x.n===J.cur);if(a)a.t1=Date.now();
    J.cur=Math.max(...J.acc.map(x=>x.n))+1;J.acc.push({n:J.cur,t0:Date.now(),bal0:A.bal0,t1:null});J.tk={};ch=true}
  if(A.nid-1>(J.mx[J.cur]||0)){J.mx[J.cur]=A.nid-1;ch=true}
  for(const h of A.hist||[]){const k=J.cur+"_"+h.id+"_"+h.tc;if(keys.has(k))continue;const t=J.tk&&J.tk[h.id]||{};
    J.tr.push({k,a:J.cur,id:h.id,g:t.g||0,sym:h.sym,d:h.d,dir:h.dir,lot:h.lot,e:h.e,x:h.x,t:h.t,tc:h.tc,pnl:h.pnl,why:h.why,r0:h.r0||0,
      sl0:t.sl0!=null?t.sl0:null,tp0:t.tp0!=null?t.tp0:null,sl:t.sl!=null?t.sl:null,tp:t.tp!=null?t.tp:null,
      mae:t.mae!=null?t.mae:null,mfe:t.mfe!=null?t.mfe:null,ec:t.ec||null,ses:t.ses||ses(h.t),m:0});
    keys.add(k);ch=true}
  if(ch)sv("of_jrnl",J);
}
const trades=a=>J.tr.filter(r=>r.a===a).sort((x,y)=>x.tc-y.tc);
const nkey=r=>r.a+"_"+r.id;
const note=r=>N.tr[nkey(r)]||{};
// kısmi kapanışlar tek pozisyon: aynı hesap + pozisyon numarası tek satırda birleşir, parçalar p.parts içinde
function positions(a){const m=new Map();
  for(const r of trades(a)){const id=r.a+"_"+r.id;let p=m.get(id);
    if(!p){p=Object.assign({},r,{lot:0,pnl:0,r0:0,xs:0,parts:[]});m.set(id,p)}
    p.lot+=r.lot;p.pnl+=r.pnl;p.r0+=r.r0||0;p.xs+=r.x*r.lot;p.tc=r.tc;p.sl=r.sl;p.tp=r.tp;
    if(r.mae!=null)p.mae=p.mae==null?r.mae:Math.min(p.mae,r.mae);if(r.mfe!=null)p.mfe=p.mfe==null?r.mfe:Math.max(p.mfe,r.mfe);
    if(!p.ec&&r.ec)p.ec=r.ec;p.parts.push({lot:r.lot,x:r.x,pnl:r.pnl,why:r.why,tc:r.tc})}
  return [...m.values()].map(p=>{if(p.lot>0)p.x=p.xs/p.lot;p.why=p.parts.map(q=>q.why).join(" + ");return p}).sort((x,y)=>x.tc-y.tc)}
// işlem günü: sıfırlama saatinden başlar (öğleden sonraki saatlerde ertesi günün tarihini alır)
function dayK(t){const h=+C.rh||0,sh=h>=12?(24-h)*3600000:-h*3600000;return dk(t+sh)}

/* ---- hesap değerlendirmesi: funded kuralları ---- */
function evalAcc(a){
  const acc=J.acc.find(x=>x.n===a)||{bal0:5000,t0:Date.now()},b0=acc.bal0,T=trades(a),
    dl=C.daily/100*b0,ml=C.maxl/100*b0,tg=C.target/100*b0,flo=pk=>{let f=C.trail?pk-ml:b0-ml;if(C.trail&&C.lock)f=Math.min(f,b0);return f};
  let bal=b0,pk=b0,br=null;const cv=[{t:acc.t0,b:b0,fl:flo(b0)}],days={};
  for(const r of T){const k=dayK(r.tc),D=days[k]||(days[k]={pnl:0,n:0,w:0,l:0,low:0});const fl=flo(pk);
    bal+=r.pnl;D.pnl+=r.pnl;D.low=Math.min(D.low,D.pnl);
    if(!br){if(bal<fl-1e-9)br={w:"Maksimum kayıp sınırı aşıldı",t:r.tc};else if(D.low<-dl-1e-9)br={w:"Günlük kayıp limiti aşıldı",t:r.tc}}
    if(bal>pk)pk=bal;cv.push({t:r.tc,b:bal,fl:flo(pk)})}
  const floor=flo(pk),L=LV&&LV.a===a&&a===J.cur&&Date.now()-LV.t<30*60000?LV:null,op=L?L.op:0,eq=bal+op,
    TD=days[dayK(Date.now())]||{pnl:0,n:0,w:0,l:0,low:0},todayLow=Math.min(TD.low,TD.pnl+op),P=positions(a);
  for(const p of P){const D=days[dayK(p.tc)];if(!D)continue;D.n++;if(p.pnl>0.004)D.w++;else if(p.pnl<-0.004)D.l++}
  if(L&&!br){if(eq<floor-1e-9)br={w:"Maksimum kayıp sınırı (açık pozisyonla) aşıldı",t:L.t};
    else if(TD.pnl+op<-dl-1e-9)br={w:"Günlük kayıp limiti (açık pozisyonla) aşıldı",t:L.t}}
  const dlist=Object.values(days),profit=bal-b0,best=dlist.reduce((m,D)=>Math.max(m,D.pnl),0),
    cons=profit>0?best/profit*100:null,consOk=!(C.cons>0)||cons==null||cons<=C.cons,md=myDl();
  return {acc,b0,T,P,bal,eq,op,L,pk,floor,br,days,nDays:dlist.length,worst:dlist.reduce((m,D)=>Math.min(m,D.low),0),todayLow,TD,profit,tg,dl,ml,best,cons,consOk,
    myDl:md,myHits:dlist.filter(D=>md>0&&D.low<=-md+1e-9).length,cv,pass:!br&&profit>=tg-1e-9&&dlist.length>=C.minDays&&consOk};
}
function stats(T){
  const o={n:T.length,w:0,l:0,be:0,gp:0,gl:0,net:0,rs:0,rn:0,mcw:0,mcl:0,dw:0,dl:0,lg:{n:0,w:0,net:0},sh:{n:0,w:0,net:0},best:null,worst:null,mdd:0,maeL:0,maeLn:0,mfeW:0,mfeWn:0,capt:0,captN:0};
  let cw=0,cL=0,run=0,pk=0;
  for(const r of T){const p=r.pnl;o.net+=p;
    if(p>0.004){o.w++;o.gp+=p;cw++;cL=0;o.dw+=r.tc-r.t}else if(p<-0.004){o.l++;o.gl-=p;cL++;cw=0;o.dl+=r.tc-r.t}else o.be++;
    o.mcw=Math.max(o.mcw,cw);o.mcl=Math.max(o.mcl,cL);
    if(r.r0>0){o.rs+=p/r.r0;o.rn++}
    const s=r.dir>0?o.lg:o.sh;s.n++;s.net+=p;if(p>0.004)s.w++;
    if(!o.best||p>o.best.pnl)o.best=r;if(!o.worst||p<o.worst.pnl)o.worst=r;
    run+=p;if(run>pk)pk=run;o.mdd=Math.max(o.mdd,pk-run);
    const m=mult(r)*r.lot;
    if(r.mae!=null&&p<-0.004){o.maeL+=r.mae*m;o.maeLn++}
    if(r.mfe!=null&&p>0.004){o.mfeW+=r.mfe*m;o.mfeWn++;if(r.mfe>0){o.capt+=Math.min(1,(r.x-r.e)*r.dir/r.mfe);o.captN++}}}
  o.wr=o.w+o.l?o.w/(o.w+o.l)*100:0;o.pf=o.gl>0?o.gp/o.gl:(o.gp>0?Infinity:0);
  o.aw=o.w?o.gp/o.w:0;o.al=o.l?o.gl/o.l:0;o.exp=o.n?o.net/o.n:0;o.ar=o.rn?o.rs/o.rn:null;o.payoff=o.al>0?o.aw/o.al:null;
  return o;
}
function filt(T){
  const n=new Date(),d0=new Date(n.getFullYear(),n.getMonth(),n.getDate());
  const t0=F.p==="d"?d0.getTime():F.p==="w"?d0.getTime()-((d0.getDay()+6)%7)*86400000:F.p==="m"?new Date(n.getFullYear(),n.getMonth(),1).getTime():0;
  const td=dayK(Date.now());
  return T.filter(r=>(F.p==="d"?dayK(r.tc)===td:r.tc>=t0)&&(!F.sym||r.sym===F.sym)&&(!F.dir||r.dir===+F.dir)&&
    (!F.res||(F.res==="w"?r.pnl>0.004:F.res==="l"?r.pnl<-0.004:Math.abs(r.pnl)<=0.004))&&(!F.tag||(note(r).set||[]).includes(F.tag)));
}

/* ---- sayfa ---- */
function render(){
  $("acc").innerHTML=J.acc.slice().reverse().map(a=>`<option value="${a.n}"${a.n===cur?" selected":""}>Hesap #${a.n}${a.n===J.cur?" · aktif":" · "+DFS.format(a.t1||a.t0)}</option>`).join("");
  for(const b of $("nav").children)b.classList.toggle("on",b.dataset.t===tab);
  $("main").innerHTML=tab==="g"?rGen():tab==="i"?rList():tab==="a"?rAna():rSet();
}
const heat=f=>f<.5?"#39ff88":f<.8?"#ffd60a":"#ff3b5c";
const ob=(name,val,frac,col,sub)=>`<div class="obj"><div class="t"><span>${name}</span><b>${val}</b></div>${frac==null?"":`<div class="bar"><i style="width:${Math.max(0,Math.min(100,frac*100)).toFixed(1)}%;background:${col}"></i></div>`}${sub?`<div class="mut s">${sub}</div>`:""}</div>`;
function rGen(){
  const E=evalAcc(cur),S0=stats(E.P),pr=E.profit/E.b0*100;
  const [c,t1,t2]=E.br?["dn","✗ KURAL İHLALİ",E.br.w+" · "+DF.format(E.br.t)]:E.pass?["up","✓ HEDEF TAMAMLANDI","Kâr hedefi"+(C.minDays?" ve en az "+C.minDays+" işlem günü":"")+" sağlandı"]:["gd","● DEVAM EDİYOR",""];
  let h=`<div class="ban" style="background:${{dn:"rgba(255,59,92,.1)",up:"rgba(57,255,136,.08)",gd:"rgba(255,214,10,.07)"}[c]};border-color:${{dn:"#ff3b5c",up:"#39ff88",gd:"#6b5a12"}[c]}"><b class="${c}">${t1}</b><span class="mut s">Hesap #${cur} · ${fm(E.b0)} $ · ${esc(C.ad)} kuralları${cur===J.cur?"":" · kapanmış deneme"}</span>${t2?`<span class="s" style="width:100%">${esc(t2)}</span>`:""}</div>`;
  h+=`<div class="kpi" style="margin-bottom:10px">
<div><small>Bakiye</small><b>${fm(E.bal)} $</b><small>başlangıç ${fm(E.b0)} $</small></div>
<div><small>Varlık</small><b>${E.L?fm(E.eq)+" $":"—"}</b><small>${E.L?"açık "+money(E.op)+" · "+ago(E.L.t):"order flow açıkken güncellenir"}</small></div>
<div><small>Net kâr/zarar</small><b class="${cl(E.profit)}">${money(E.profit)}</b><small>${pct(pr,2)}</small></div>
<div><small>Bugün</small><b class="${cl(E.TD.pnl+E.op)}">${money(E.TD.pnl+E.op)}</b><small>${E.TD.n} işlem${E.op?" · açık dahil":""}</small></div>
<div><small>Kazanma oranı</small><b>${S0.n?S0.wr.toFixed(0)+"%":"—"}</b><small>${S0.w} K · ${S0.l} Z${S0.be?" · "+S0.be+" BE":""}</small></div>
<div><small>Profit factor</small><b>${pfTxt(S0.pf)}</b><small>ort. ${fm(S0.aw)} / ${fm(S0.al)} $</small></div>
<div><small>Beklenti</small><b class="${cl(S0.exp)}">${S0.n?money(S0.exp):"—"}</b><small>işlem başına</small></div>
<div><small>Ortalama R</small><b class="${cl(S0.ar||0)}">${S0.ar!=null?rTxt(S0.ar):"—"}</b><small>${S0.rn?"toplam "+rTxt(S0.rs):"SL'li işlem yok"}</small></div></div>`;
  const used=Math.max(0,-E.todayLow),room=(E.L?E.eq:E.bal)-E.floor,fd=E.dl>0?used/E.dl:0,fm2=E.ml>0?1-room/E.ml:0;
  h+=`<div class="card"><h2>Hedefler ve kurallar</h2>`+
    ob(`Kâr hedefi · %${C.target}`,`${money(E.profit)} / ${fm(E.tg)} $`,E.tg>0?E.profit/E.tg:0,"#39ff88",`${pct(pr,2)} · hedefe kalan ${fm(Math.max(0,E.tg-E.profit))} $`)+
    ob(`Günlük kayıp limiti · %${C.daily}`,`bugün ${fm(used)} / ${fm(E.dl)} $`,fd,heat(fd),`bugün kalan ${fm(Math.max(0,E.dl-used))} $ · en kötü gün ${money(E.worst)}`)+
    ob(`Maksimum kayıp · %${C.maxl} ${C.trail?"trailing":"sabit"}`,`kalan ${fm(Math.max(0,room))} $`,fm2,heat(fm2),`taban ${fm(E.floor)} $${C.trail?" · en yüksek bakiye "+fm(E.pk)+" $":""}`)+
    (C.minDays>0?ob("En az işlem günü",`${E.nDays} / ${C.minDays}`,E.nDays/C.minDays,"#5aa9ff",""):`<div class="obj mut s">İşlem günü şartı yok · ${E.nDays} gün işlem yapıldı</div>`)+
    (C.cons>0?ob(`Tutarlılık · en iyi gün ≤ %${C.cons}`,E.cons!=null?"%"+E.cons.toFixed(0):"—",E.cons!=null?E.cons/C.cons:0,E.consOk?"#39ff88":"#ff3b5c","en iyi gün "+money(E.best)):"")+
    `<div class="obj s"><span class="mut">Kendi kuralın:</span> günlük −${fm(E.myDl)} $ → ${E.myHits?`<b class="dn">${E.myHits} günde doldu</b>`:'<b class="up">hiç dolmadı</b>'}</div>`+
    `<div class="mut s">Kapanan işlemlere göre${E.L?"; bugün ve taban hesabına açık pozisyon da dahil":""}. Değerler Ayarlar sekmesinden değişir.</div></div>`;
  h+=`<div class="card"><h2>Bakiye eğrisi</h2>${svgEq(E)}</div><div class="card"><h2>Takvim</h2>${rCal(E)}</div>`;
  if(E.L&&E.L.pos.length)h+=`<div class="card"><h2>Açık pozisyonlar · ${ago(E.L.t)}</h2>${E.L.pos.map(p=>{const d=p.d||0;return `<div class="t1 s" style="padding:4px 0"><b class="${p.dir>0?"up":"dn"}">${p.dir>0?"▲ AL":"▼ SAT"}</b><span>${p.lot.toFixed(2)} ${p.sym} @ ${p.e.toFixed(d)}</span><span class="mut">SL ${p.sl==null?"—":p.sl.toFixed(d)} · TP ${p.tp==null?"—":p.tp.toFixed(d)}</span><b class="pnl ${cl(p.pnl)}">${money(p.pnl)}</b></div>`}).join("")}</div>`;
  if(!E.T.length)h+=`<div class="empty">Henüz kapanmış işlem yok. Order flow → 💼 Demo hesap'tan işlem aç; kapanınca burada kendiliğinden görünür.</div>`;
  return h;
}
function svgEq(E){
  const cv=E.cv;if(cv.length<2)return `<div class="mut s">Grafik için en az bir kapanmış işlem gerekli.</div>`;
  const W=600,H=230,pl=52,pr=10,pt=12,pb=22,tg=E.b0+E.tg,f=v=>v.toFixed(1);
  let lo=Math.min(...cv.map(p=>Math.min(p.b,p.fl))),hi=Math.max(tg,...cv.map(p=>p.b));const pd=(hi-lo)*.06||1;lo-=pd;hi+=pd;
  const X=i=>pl+(W-pl-pr)*i/(cv.length-1),Y=v=>pt+(H-pt-pb)*(1-(v-lo)/(hi-lo));
  const ln=cv.map((p,i)=>(i?"L":"M")+f(X(i))+","+f(Y(p.b))).join(""),fl=cv.map((p,i)=>(i?"L":"M")+f(X(i))+","+f(Y(p.fl))).join("");
  const col=cv[cv.length-1].b>=E.b0?"#39ff88":"#ff3b5c";let g="";
  for(let k=0;k<=4;k++){const v=lo+(hi-lo)*k/4,y=Y(v);g+=`<line x1="${pl}" x2="${W-pr}" y1="${f(y)}" y2="${f(y)}" stroke="#18202d"/><text x="${pl-4}" y="${f(y+3.5)}" fill="#6b7686" font-size="10" text-anchor="end">${Math.round(v).toLocaleString("en-US")}</text>`}
  const hl=(v,c,t)=>v<lo||v>hi?"":`<line x1="${pl}" x2="${W-pr}" y1="${f(Y(v))}" y2="${f(Y(v))}" stroke="${c}" stroke-dasharray="5 4" stroke-width="1.2"/><text x="${W-pr-2}" y="${f(Y(v)-3)}" fill="${c}" font-size="10" text-anchor="end">${t}</text>`;
  return `<svg class="eq" viewBox="0 0 ${W} ${H}"><defs><linearGradient id="eg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".28"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>${g}${hl(E.b0,"#8a95a6","Başlangıç")}${hl(tg,"#39ff88","Kâr hedefi "+Math.round(tg).toLocaleString("en-US"))}<path d="${fl}" fill="none" stroke="#ff3b5c" stroke-width="1.2" stroke-dasharray="3 3"/><path d="${ln}L${f(X(cv.length-1))},${H-pb}L${f(X(0))},${H-pb}Z" fill="url(#eg)"/><path d="${ln}" fill="none" stroke="${col}" stroke-width="2"/><text x="${pl}" y="${H-6}" fill="#6b7686" font-size="10">${DFS.format(cv[0].t)}</text><text x="${W-pr}" y="${H-6}" fill="#6b7686" font-size="10" text-anchor="end">${E.P.length} işlem · kırmızı kesikli: kayıp tabanı</text></svg>`;
}
function shortM(v){const a=Math.abs(v);return (v<-0.004?"−":v>0.004?"+":"")+(a>=1000?(a/1000).toFixed(1)+"K":a.toFixed(a>=100?0:2))}
function rCal(E){
  const now=new Date();if(!calM)calM={y:now.getFullYear(),m:now.getMonth()};
  const {y,m}=calM,nd=new Date(y,m+1,0).getDate(),st=(new Date(y,m,1).getDay()+6)%7,keys=[];
  for(let d=1;d<=nd;d++)keys.push(y+"-"+pad(m+1)+"-"+pad(d));
  const mx=Math.max(1,...keys.map(k=>E.days[k]?Math.abs(E.days[k].pnl):0)),tk=dayK(Date.now());
  let h=`<div class="calh"><button data-cal="-1">‹</button><b>${MON[m]} ${y}</b><button data-cal="1">›</button></div><div class="cal">`+["Pzt","Sal","Çar","Per","Cum","Cmt","Paz","Hafta"].map(w=>`<div class="cw">${w}</div>`).join("");
  let d=1-st,mt=0,mn=0,md=0;
  while(d<=nd){let wt=0,wn=0;
    for(let i=0;i<7;i++,d++){if(d<1||d>nd){h+='<div class="cd x"></div>';continue}
      const k=keys[d-1],D=E.days[k],nt=N.day[k];let bg="";
      if(D){const a=(.14+.46*Math.min(1,Math.abs(D.pnl)/mx)).toFixed(2);bg=D.pnl>=0?`background:rgba(57,255,136,${a})`:`background:rgba(255,59,92,${a})`;wt+=D.pnl;wn+=D.n;mt+=D.pnl;mn+=D.n;md++}
      h+=`<div class="cd${k===tk?" td":""}" data-day="${k}" style="${bg}"><span class="n0">${d}</span>${D?`<b>${shortM(D.pnl)}</b><small>${D.n} işlem</small>`:""}${nt&&(nt.plan||nt.rev||nt.mood)?'<i class="nt">✎</i>':""}</div>`}
    h+=`<div class="cd wk">${wn?`<b class="${cl(wt)}">${shortM(wt)}</b><small>${wn} işlem</small>`:""}</div>`}
  return h+`</div><div class="mut s" style="margin-top:6px">Ay: <b class="${cl(mt)}">${money(mt)}</b> · ${mn} işlem · ${md} gün · bir güne dokun: işlemler ve günlük notlar</div>`;
}
function rFil(T){
  const syms=[...new Set(T.map(r=>r.sym))],tags=[...new Set(T.flatMap(r=>note(r).set||[]))],o=(v,t,s)=>`<option value="${esc(v)}"${s===v?" selected":""}>${esc(t)}</option>`;
  return `<div class="fl">${[["all","Tümü"],["d","Bugün"],["w","Bu hafta"],["m","Bu ay"]].map(([v,t])=>`<span class="chip${F.p===v?" on":""}" data-fp="${v}">${t}</span>`).join("")}</div>
<div class="fl"><select data-ff="sym">${o("","Tüm semboller",F.sym)}${syms.map(s=>o(s,s,F.sym)).join("")}</select><select data-ff="dir">${o("","AL + SAT",F.dir)}${o("1","AL",F.dir)}${o("-1","SAT",F.dir)}</select><select data-ff="res">${o("","Tüm sonuçlar",F.res)}${o("w","Kazanç",F.res)}${o("l","Kayıp",F.res)}${o("b","Başabaş",F.res)}</select>${tags.length?`<select data-ff="tag">${o("","Tüm setup'lar",F.tag)}${tags.map(s=>o(s,s,F.tag)).join("")}</select>`:""}</div>`;
}
function rowH(r){
  const n=note(r),R=r.r0>0?r.pnl/r.r0:null,d=r.d!=null?r.d:2;
  return `<div class="tr" data-k="${r.k}"><div class="t1"><span class="mut s">${DF.format(r.tc)}</span><b class="${r.dir>0?"up":"dn"}">${r.dir>0?"▲ AL":"▼ SAT"}</b><span>${r.lot.toFixed(2)} ${r.sym}</span><span class="why">${esc(r.why)}</span><b class="pnl ${cl(r.pnl)}">${money(r.pnl)}</b></div>
<div class="t2 mut">${r.e.toFixed(d)} → ${r.x.toFixed(d)} · ${dur(r.tc-r.t)}${r.parts&&r.parts.length>1?" · "+r.parts.length+" kapanış":""}${r.ses?" · "+r.ses:""}${R!=null?` · <span class="${cl(R)}">${rTxt(R)}</span>`:""}${r.ec?` · 🎯 ${ECN[r.ec.st]||""} ${r.ec.n}/7`:""}${n.rate?` · <span class="gd">${"★".repeat(n.rate)}</span>`:""}${(n.set||[]).length?" · #"+n.set.map(esc).join(" #"):""}${n.txt||(n.img||[]).length?" · ✎":""}</div></div>`;
}
function rList(){
  const T=positions(cur),L=filt(T).reverse(),S0=stats(L);
  let h=`<div class="card">${rFil(T)}<div class="s">${S0.n} işlem · kazanma ${S0.n?S0.wr.toFixed(0)+"%":"—"} · <b class="${cl(S0.net)}">${money(S0.net)}</b> · PF ${pfTxt(S0.pf)}${S0.ar!=null?" · ort. "+rTxt(S0.ar):""}</div></div>`;
  if(!L.length)return h+`<div class="empty">${T.length?"Bu filtreye uyan işlem yok.":"Henüz kapanmış işlem yok."}</div>`;
  return h+`<div class="card">${L.slice(0,400).map(rowH).join("")}${L.length>400?'<div class="mut s">İlk 400 işlem gösteriliyor.</div>':""}</div>`;
}
function grp(T,fn){const m=new Map();
  for(const r of T){let ks=fn(r);if(!Array.isArray(ks))ks=[ks];
    for(const k of ks){if(k==null||k==="")continue;const g=m.get(k)||{k,n:0,w:0,l:0,net:0,rs:0,rn:0};
      g.n++;g.net+=r.pnl;if(r.pnl>0.004)g.w++;else if(r.pnl<-0.004)g.l++;if(r.r0>0){g.rs+=r.pnl/r.r0;g.rn++}m.set(k,g)}}
  return [...m.values()]}
function gtab(title,rows,byKey,order){if(!rows.length)return "";
  if(order)rows.sort((a,b)=>order.indexOf(a.k)-order.indexOf(b.k));else if(byKey)rows.sort((a,b)=>a.k<b.k?-1:1);else rows.sort((a,b)=>b.n-a.n);
  return `<div class="card"><h2>${title}</h2><table><tr><th></th><th>İşlem</th><th>Kazanma</th><th>Net</th><th>Ort. R</th></tr>${rows.map(g=>`<tr><td>${esc(g.k)}</td><td>${g.n}</td><td>${g.w+g.l?(g.w/(g.w+g.l)*100).toFixed(0)+"%":"—"}</td><td class="${cl(g.net)}">${money(g.net)}</td><td>${g.rn?rTxt(g.rs/g.rn):"—"}</td></tr>`).join("")}</table></div>`}
const grTxt=s=>s.n?`${s.n} işlem · %${(s.w/s.n*100).toFixed(0)} · <span class="${cl(s.net)}">${money(s.net)}</span>`:"—";
function rAna(){
  const T=positions(cur),L=filt(T),S0=stats(L),tr=(a,b,c)=>`<tr><td>${a}</td><td class="${c||""}">${b}</td></tr>`;
  let h=`<div class="card">${rFil(T)}</div>`;
  if(!L.length)return h+`<div class="empty">Analiz için işlem yok.</div>`;
  h+=`<div class="card"><h2>Performans</h2><table>`+tr("İşlem",`${S0.n} (${S0.w} K · ${S0.l} Z${S0.be?" · "+S0.be+" BE":""})`)+tr("Kazanma oranı",S0.wr.toFixed(1)+"%")+
    tr("Net kâr/zarar",money(S0.net),cl(S0.net))+tr("Brüt kâr / brüt zarar",`${fm(S0.gp)} / ${fm(S0.gl)} $`)+tr("Profit factor",pfTxt(S0.pf))+
    tr("Ort. kazanç / ort. kayıp",`${fm(S0.aw)} / ${fm(S0.al)} $`)+tr("Kazanç / kayıp oranı",S0.payoff!=null?S0.payoff.toFixed(2):"—")+
    tr("Beklenti (işlem başına)",money(S0.exp),cl(S0.exp))+tr("Ortalama R / toplam R",S0.ar!=null?rTxt(S0.ar)+" / "+rTxt(S0.rs):"—")+
    tr("En iyi / en kötü işlem",`${money(S0.best.pnl)} / ${money(S0.worst.pnl)}`)+tr("Art arda en çok kazanç / kayıp",`${S0.mcw} / ${S0.mcl}`)+
    tr("En büyük düşüş (kapanışlara göre)",fm(S0.mdd)+" $")+tr("Ort. süre: kazanan / kaybeden",`${S0.w?dur(S0.dw/S0.w):"—"} / ${S0.l?dur(S0.dl/S0.l):"—"}`)+
    tr("AL",grTxt(S0.lg))+tr("SAT",grTxt(S0.sh))+`</table></div>`;
  if(S0.maeLn||S0.mfeWn)h+=`<div class="card"><h2>Fiyat hareketi (MAE / MFE)</h2><table>`+
    (S0.maeLn?tr("Kaybedenlerde ort. en ters hareket (MAE)",money(S0.maeL/S0.maeLn),"dn"):"")+
    (S0.mfeWn?tr("Kazananlarda ort. en lehte hareket (MFE)",money(S0.mfeW/S0.mfeWn),"up"):"")+
    (S0.captN?tr("Kazananlarda hareketin alınan kısmı","%"+(S0.capt/S0.captN*100).toFixed(0)):"")+
    `</table><div class="mut s">Alınan kısım düşükse kârı erken kapatıyorsun demektir. MAE/MFE order flow açıkken ölçülür.</div></div>`;
  const ECL={cand:"🎯 ADAY",ready:"HAZIRLAN",watch:"İZLE",far:"UZAK"};
  return h+gtab("Girişteki giriş kartı",grp(L,r=>r.ec?ECL[r.ec.st]:"kart kaydı yok"))+gtab("Setup",grp(L,r=>(note(r).set||[]).length?note(r).set:"etiketsiz"))+
    gtab("Seans",grp(L,r=>r.ses||"—"))+gtab("Sembol",grp(L,r=>r.sym))+gtab("Çıkış",grp(L,r=>r.why))+
    gtab("Giriş saati",grp(L,r=>pad(new Date(r.t).getHours())+":00"),true)+gtab("Haftanın günü",grp(L,r=>WDN[new Date(r.t).getDay()]),false,["Pzt","Sal","Çar","Per","Cum","Cmt","Paz"])+
    gtab("Duygu",grp(L,r=>note(r).emo||null))+gtab("Plana uyum",grp(L,r=>note(r).rule==null?null:note(r).rule?"Uydum":"Uymadım"))+
    gtab("Hatalar",grp(L,r=>note(r).mis||[]))+gtab("Puan",grp(L,r=>note(r).rate?"★".repeat(note(r).rate):null),true);
}
function rSet(){
  const accs=J.acc.slice().reverse().map(a=>{const T=positions(a.n),net=T.reduce((s,r)=>s+r.pnl,0);
    return `<tr><td>#${a.n}${a.n===J.cur?" (aktif)":""}</td><td>${DFS.format(a.t0)}${a.t1?" – "+DFS.format(a.t1):""}</td><td>${T.length}</td><td class="${cl(net)}">${money(net)}</td></tr>`}).join("");
  return `<div class="card"><h2>Hesap kuralları</h2>
<div class="row"><label>Hazır ayar <select id="cPre">${Object.entries(PRE).map(([k,p])=>`<option value="${k}"${C.pre===k?" selected":""}>${p.ad}</option>`).join("")}</select></label></div>
<div class="row"><label>Kâr hedefi % <input id="cT" type="number" step="0.5" min="0" value="${C.target}"></label><label>Günlük kayıp % <input id="cD" type="number" step="0.5" min="0" value="${C.daily}"></label></div>
<div class="row"><label>Maksimum kayıp % <input id="cM" type="number" step="0.5" min="0" value="${C.maxl}"></label><label><input id="cTr" type="checkbox"${C.trail?" checked":""}> Trailing (en yüksek bakiyeden)</label></div>
<div class="row"><label><input id="cLk" type="checkbox"${C.lock?" checked":""}> Trailing taban başlangıç bakiyesinde durur</label></div>
<div class="row"><label>Günlük sıfırlama saati <input id="cRh" type="number" step="1" min="0" max="23" value="${+C.rh||0}"></label><span class="mut s">Günlük kayıp, "Bugün" ve takvim bu saatte yeni güne geçer (telefon saati). Firman NY 17:00'de sıfırlıyorsa Üsküp için 23 yaz.</span></div>
<div class="row"><label>En az işlem günü <input id="cMd" type="number" step="1" min="0" value="${C.minDays}"></label><label>Tutarlılık % (0 = yok) <input id="cC" type="number" step="5" min="0" value="${C.cons}"></label></div>
<div class="mut s">Yüzdeler başlangıç bakiyesine göre. Blue Guardian 1-Step için kaynaklar farklı değer veriyor (kâr hedefi %9 ya da %10); kendi panelindeki kurallarla eşitle. Günlük −${fm(myDl())} $ kendi kuralın, demo hesap ayarlarından gelir.</div></div>
<div class="card"><h2>Hesap denemeleri</h2><table><tr><th>Hesap</th><th>Tarih</th><th>İşlem</th><th>Net</th></tr>${accs}</table><div class="mut s">Demo hesabı sıfırladığında yeni deneme başlar; eski kayıtlar burada kalır.</div></div>
<div class="card"><h2>Özel setup etiketleri</h2><div class="fl">${N.tags.map(t=>`<span class="chip" data-deltag="${esc(t)}">${esc(t)} ✕</span>`).join("")||'<span class="mut s">Yok. İşlem notunda "+ etiket" ile eklenir.</span>'}</div></div>
<div class="card"><h2>Dışa aktar / yedek</h2><div class="row"><button id="xCsv">⬇ CSV (bu hesap)</button><button id="xBak">⬇ Yedek al (JSON)</button><button id="xRes">⬆ Yedekten yükle</button></div>
<div class="mut s">Veriler bu telefonda, tarayıcı hafızasında durur. Tarayıcı verisini silmeden önce yedek al. Ekran görüntüleri yedeğe girmez.</div></div>`;
}

/* ---- alt sayfa: işlem ve gün ---- */
function openSheet(h){$("shc").innerHTML=h;const s=$("sh");if(s.hidden){s.hidden=false;history.pushState({sh:1},"")}}
function closeSheet(){if(!$("sh").hidden)history.back()}
function flushNote(){if(nT){clearTimeout(nT);nT=null;sv("of_jnote",N)}}
function saveSoon(){clearTimeout(nT);nT=setTimeout(()=>{nT=null;sv("of_jnote",N)},400)}
addEventListener("popstate",()=>{if(!$("sh").hidden){flushNote();$("sh").hidden=true;shK=null;shDay=null;render()}});
function openTrade(k){if(!J.tr.some(x=>x.k===k))return;shK=k;shDay=null;rTrade()}
function rTrade(){
  const r0=J.tr.find(x=>x.k===shK);if(!r0)return;const r=positions(r0.a).find(x=>x.a===r0.a&&x.id===r0.id);if(!r)return;
  const n=note(r),m=mult(r)*r.lot,R=r.r0>0?r.pnl/r.r0:null,d=r.d!=null?r.d:2,p=v=>v==null?"—":(+v).toFixed(d),
    parts=r.parts.length,rS=v=>(v<0?"−":"")+Math.abs(v).toFixed(2)+"R",risk=r.sl0!=null?Math.abs(r.e-r.sl0):null;
  const chips=(f,list,sel,multi)=>list.map(v=>`<span class="chip${(multi?(sel||[]).includes(v):sel===v)?" on":""}" data-f="${f}" data-v="${esc(v)}">${esc(v)}</span>`).join("");
  let h=`<div class="shh"><b class="${r.dir>0?"up":"dn"}">${r.dir>0?"▲ AL":"▼ SAT"} ${r.lot.toFixed(2)} ${r.sym}</b><b class="${cl(r.pnl)}" style="flex:0;white-space:nowrap">${money(r.pnl)}</b><button data-x="1">✕</button></div>
<div class="kv"><span>Açılış</span><span>${DF.format(r.t)}${r.ses?" · "+r.ses:""}</span><span>Kapanış</span><span>${DF.format(r.tc)} · ${dur(r.tc-r.t)} · ${esc(r.why)}</span>
<span>Giriş → ${parts>1?"ort. ":""}çıkış</span><span>${p(r.e)} → ${p(r.x)} (${(r.x-r.e)*r.dir>=0?"+":"−"}${Math.abs(r.x-r.e).toFixed(d)} puan)</span>
${parts>1?`<span>Kapanışlar</span><span>${r.parts.map(q=>q.lot.toFixed(2)+" lot @ "+p(q.x)+" · "+esc(q.why)+" · "+money(q.pnl)).join("<br>")}</span>`:""}
<span>SL</span><span>${r.sl0!=null?"ilk "+p(r.sl0):"yoktu"}${r.sl!=null&&r.sl!==r.sl0?" → son "+p(r.sl):""}</span>
<span>TP</span><span>${r.tp0!=null?"ilk "+p(r.tp0):"yoktu"}${r.tp!=null&&r.tp!==r.tp0?" → son "+p(r.tp):""}</span>
<span>Risk</span><span>${r.r0>0?fm(r.r0)+" $ · sonuç "+rTxt(R):"SL yoktu, R hesaplanmaz"}</span>
${r.mae!=null?`<span>MAE / MFE</span><span><span class="dn">${money(r.mae*m)}</span> / <span class="up">${money(r.mfe*m)}</span>${risk?` (${rS(r.mae/risk)} / ${rS(r.mfe/risk)})`:""}</span>`:""}</div>`;
  h+=r.ec?`<div class="lbl">Girişteki giriş kartı</div><div class="s">🎯 ${r.dir>0?"destek":"direnç"} ${p(r.ec.L)} · <b>${ECN[r.ec.st]||""} ${r.ec.n}/7</b>${r.ec.nm?` <span class="mut">(${esc(r.ec.nm)})</span>`:""}</div><div>${CK.map((c,i)=>`<span class="ck ${r.ec.ok[i]==="1"?"up":"mut"}">${r.ec.ok[i]==="1"?"✓":"✗"}${c}</span>`).join("")}</div>`
    :`<div class="mut s" style="margin-top:6px">Girişte kart kaydı yok (journal kaydedici eklenmeden önce açılmış ya da giriş kartı kapalıydı).</div>`;
  h+=`<div class="lbl">Setup</div><div class="fl">${chips("set",[...SETUPS,...N.tags],n.set,true)}<span class="chip" data-f="newtag">+ etiket</span></div>
<div class="lbl">Duygu</div><div class="fl">${chips("emo",EMO,n.emo,false)}</div>
<div class="lbl">Plana uydum mu?</div><div class="fl">${chips("rule",["Evet","Hayır"],n.rule==null?null:n.rule?"Evet":"Hayır",false)}</div>
<div class="lbl">Hatalar</div><div class="fl">${chips("mis",MIS,n.mis,true)}</div>
<div class="lbl">Puan</div><div>${[1,2,3,4,5].map(i=>`<span class="star${(n.rate||0)>=i?" on":""}" data-f="rate" data-v="${i}">★</span>`).join("")}</div>
<div class="lbl">Not</div><textarea id="nTxt" placeholder="Neden girdim, ne gördüm, ne öğrendim...">${esc(n.txt||"")}</textarea>
<div class="lbl">Ekran görüntüsü (en çok 3)</div><div class="imgs" id="nImg"></div>${(n.img||[]).length<3?'<button data-f="addimg" style="margin-top:6px">📷 Ekle</button>':""}`;
  const y=$("shc").scrollTop;openSheet(h);$("shc").scrollTop=y;loadImgs(n.img||[]);
}
function openDay(k){shDay=k;shK=null;rDay()}
function rDay(){
  const k=shDay,E=evalAcc(cur),D=E.days[k],T=E.P.filter(r=>dayK(r.tc)===k).reverse(),n=N.day[k]||{},[y,m,d]=k.split("-").map(Number);
  let h=`<div class="shh"><b>${new Date(y,m-1,d).toLocaleDateString("tr-TR",{weekday:"long",day:"numeric",month:"long",year:"numeric"})}</b><button data-x="1">✕</button></div>`;
  h+=D?`<div class="s">Gün: <b class="${cl(D.pnl)}">${money(D.pnl)}</b> · ${D.n} işlem · ${D.w} K / ${D.l} Z · gün içi en kötü ${money(D.low)}</div>`:'<div class="mut s">Bu gün kapanmış işlem yok.</div>';
  if(T.length)h+=`<div class="card" style="margin-top:8px">${T.map(rowH).join("")}</div>`;
  h+=`<div class="lbl">Ruh hali</div><div class="fl">${MOOD.map(v=>`<span class="chip${n.mood===v?" on":""}" data-f="mood" data-v="${v}">${v}</span>`).join("")}</div>
<div class="lbl">Günün planı (seans öncesi)</div><textarea id="dPlan" placeholder="Hangi seviyeleri izliyorum, hangi setup'ı arıyorum, ne yapmayacağım...">${esc(n.plan||"")}</textarea>
<div class="lbl">Gün sonu değerlendirmesi</div><textarea id="dRev" placeholder="Plana uydum mu, ne iyi gitti, neyi düzelteceğim...">${esc(n.rev||"")}</textarea>`;
  const sy=$("shc").scrollTop;openSheet(h);$("shc").scrollTop=sy;
}

/* ---- ekran görüntüleri: küçültülüp IndexedDB'de saklanır ---- */
const IDB={db:null,
  open(){return this.db?Promise.resolve(this.db):new Promise((res,rej)=>{const q=indexedDB.open("of_jimg",1);q.onupgradeneeded=()=>q.result.createObjectStore("img");q.onsuccess=()=>{this.db=q.result;res(this.db)};q.onerror=()=>rej(q.error)})},
  run(mode,fn){return this.open().then(db=>new Promise((res,rej)=>{const tx=db.transaction("img",mode),q=fn(tx.objectStore("img"));tx.oncomplete=()=>res(q&&q.result);tx.onerror=()=>rej(tx.error)}))},
  put(k,b){return this.run("readwrite",s=>s.put(b,k))},get(k){return this.run("readonly",s=>s.get(k))},del(k){return this.run("readwrite",s=>s.delete(k))}};
function shrink(file){return new Promise((res,rej)=>{const u=URL.createObjectURL(file),im=new Image();
  im.onload=()=>{const s=Math.min(1,1280/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);
    c.getContext("2d").drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);c.toBlob(b=>b?res(b):rej(new Error("resim küçültülemedi")),"image/jpeg",0.78)};
  im.onerror=()=>{URL.revokeObjectURL(u);rej(new Error("resim açılamadı"))};im.src=u})}
const URLS=[];
async function loadImgs(ids){const box=$("nImg");if(!box)return;for(const u of URLS.splice(0))URL.revokeObjectURL(u);let h="";
  for(const id of ids){try{const b=await IDB.get(id);if(!b)continue;const u=URL.createObjectURL(b);URLS.push(u);h+=`<div><img src="${u}" data-img="${u}" alt=""><button data-delimg="${esc(id)}">✕</button></div>`}catch(e){}}
  box.innerHTML=h||'<span class="mut s">Yok</span>'}

/* ---- olaylar ---- */
$("nav").onclick=e=>{const b=e.target.closest("[data-t]");if(!b)return;tab=b.dataset.t;render();scrollTo(0,0)};
$("acc").onchange=e=>{cur=+e.target.value;render()};
$("main").addEventListener("click",e=>{const t=e.target;let x;
  if((x=t.closest("[data-cal]"))){let {y,m}=calM;m+=+x.dataset.cal;if(m<0){m=11;y--}if(m>11){m=0;y++}calM={y,m};render();return}
  if((x=t.closest("[data-day]"))){openDay(x.dataset.day);return}
  if((x=t.closest("[data-k]"))){openTrade(x.dataset.k);return}
  if((x=t.closest("[data-fp]"))){F.p=x.dataset.fp;render();return}
  if((x=t.closest("[data-deltag]"))){const v=x.dataset.deltag;if(confirm(`"${v}" etiketi listeden kaldırılsın mı? (Etiketli işlemlerde kalır.)`)){N.tags=N.tags.filter(z=>z!==v);sv("of_jnote",N);render()}return}
  if(t.id==="xCsv")csv();else if(t.id==="xBak")backup();else if(t.id==="xRes")$("fjson").click();
});
$("main").addEventListener("change",e=>{const t=e.target;
  if(t.dataset.ff!=null){F[t.dataset.ff]=t.value;render();return}
  if(t.id==="cPre"){Object.assign(C,PRE[t.value],{pre:t.value});sv("of_jcfg",C);render();return}
  if(t.id==="cRh"){const v=Math.round(num(t.value));if(v>=0&&v<=23){C.rh=v;sv("of_jcfg",C);render()}return}
  const map={cT:"target",cD:"daily",cM:"maxl",cMd:"minDays",cC:"cons"};
  if(map[t.id]){const v=num(t.value);if(isFinite(v)&&v>=0){C[map[t.id]]=v;C.pre="ozel";C.ad="Özel";sv("of_jcfg",C)}return}
  if(t.id==="cTr"){C.trail=t.checked;C.pre="ozel";C.ad="Özel";sv("of_jcfg",C)}else if(t.id==="cLk"){C.lock=t.checked;sv("of_jcfg",C)}
});
$("sh").addEventListener("click",e=>{if(e.target.id==="sh")closeSheet()});
$("shc").addEventListener("click",async e=>{
  const t=e.target.closest("[data-x],[data-k],[data-img],[data-delimg],[data-f]");if(!t)return;
  if(t.dataset.x!=null){closeSheet();return}
  if(t.dataset.k!=null){flushNote();openTrade(t.dataset.k);return}
  if(t.dataset.img!=null){$("ivi").src=t.dataset.img;$("iv").hidden=false;return}
  const f=t.dataset.f,v=t.dataset.v;
  if(shDay){if(f==="mood"){const n=N.day[shDay]||(N.day[shDay]={});n.mood=n.mood===v?null:v;sv("of_jnote",N);rDay()}return}
  const r=J.tr.find(x=>x.k===shK);if(!r)return;const k=nkey(r),n=N.tr[k]||(N.tr[k]={});
  if(t.dataset.delimg!=null){const id=t.dataset.delimg;if(!confirm("Ekran görüntüsü silinsin mi?"))return;try{await IDB.del(id)}catch(err){}
    n.img=(n.img||[]).filter(z=>z!==id);sv("of_jnote",N);rTrade();return}
  if(f==="set"||f==="mis"){const a=n[f]||(n[f]=[]),i=a.indexOf(v);if(i>=0)a.splice(i,1);else a.push(v)}
  else if(f==="emo")n.emo=n.emo===v?null:v;
  else if(f==="rule"){const cv=n.rule==null?null:n.rule?"Evet":"Hayır";n.rule=cv===v?null:v==="Evet"}
  else if(f==="rate")n.rate=n.rate===+v?0:+v;
  else if(f==="newtag"){const s=(prompt("Yeni setup etiketi:")||"").trim().slice(0,30);if(!s)return;
    if(!N.tags.includes(s)&&!SETUPS.includes(s))N.tags.push(s);const a=n.set||(n.set=[]);if(!a.includes(s))a.push(s)}
  else if(f==="addimg"){$("fimg").click();return}
  sv("of_jnote",N);rTrade();
});
$("shc").addEventListener("input",e=>{const t=e.target;
  if(t.id==="nTxt"){const r=J.tr.find(x=>x.k===shK);if(!r)return;const k=nkey(r);(N.tr[k]||(N.tr[k]={})).txt=t.value;saveSoon()}
  else if((t.id==="dPlan"||t.id==="dRev")&&shDay){const n=N.day[shDay]||(N.day[shDay]={});n[t.id==="dPlan"?"plan":"rev"]=t.value;saveSoon()}});
$("iv").onclick=()=>{$("iv").hidden=true};
$("fimg").addEventListener("change",async e=>{const f=e.target.files[0];e.target.value="";if(!f||!shK)return;
  const r=J.tr.find(x=>x.k===shK);if(!r)return;const k=nkey(r),n=N.tr[k]||(N.tr[k]={});n.img=n.img||[];if(n.img.length>=3)return;
  try{const b=await shrink(f),id=k+"#"+Date.now();await IDB.put(id,b);n.img.push(id);sv("of_jnote",N);rTrade()}catch(err){alert("Resim eklenemedi: "+err.message)}});

/* ---- dışa aktar / yedek ---- */
function dl(name,txt,type){const b=new Blob([txt],{type}),u=URL.createObjectURL(b),a=document.createElement("a");a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),3000)}
function csv(){
  const q=v=>{const s=String(v==null?"":v);return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s},nn=v=>v==null?"":v;
  const H=["hesap","acilis","kapanis","sure_dk","sembol","yon","lot","giris","cikis","sl_ilk","tp_ilk","kar_zarar","R","cikis_sebebi","kapanis_sayisi","seans","kart","kart_kosullar","mae_usd","mfe_usd","setup","duygu","plana_uydu","hatalar","puan","not"];
  const rows=positions(cur).map(r=>{const n=note(r),m=mult(r)*r.lot;return [r.a,iso(r.t),iso(r.tc),((r.tc-r.t)/60000).toFixed(1),r.sym,r.dir>0?"AL":"SAT",r.lot.toFixed(2),r.e,r.x,nn(r.sl0),nn(r.tp0),
    r.pnl.toFixed(2),r.r0>0?(r.pnl/r.r0).toFixed(2):"",r.why,r.parts.length,r.ses||"",r.ec?(ECN[r.ec.st]||"")+" "+r.ec.n+"/7":"",r.ec?r.ec.ok:"",
    r.mae!=null?(r.mae*m).toFixed(2):"",r.mfe!=null?(r.mfe*m).toFixed(2):"",(n.set||[]).join("|"),n.emo||"",n.rule==null?"":n.rule?"evet":"hayir",(n.mis||[]).join("|"),n.rate||"",n.txt||""]});
  dl("journal_hesap"+cur+".csv","﻿"+[H,...rows].map(r=>r.map(q).join(",")).join("\n"),"text/csv");
}
function backup(){dl("journal_yedek_"+dk(Date.now())+".json",JSON.stringify({v:1,t:Date.now(),jrnl:J,note:N,cfg:C}),"application/json")}
$("fjson").addEventListener("change",async e=>{const f=e.target.files[0];e.target.value="";if(!f)return;
  try{const o=JSON.parse(await f.text());if(!o||!o.jrnl||o.jrnl.v!==1)throw new Error("bu bir journal yedeği değil");
    if(!confirm("Yedek yüklensin mi? Şu anki journal kayıtları yedektekiyle değiştirilir."))return;
    sv("of_jrnl",o.jrnl);if(o.note)sv("of_jnote",o.note);if(o.cfg)sv("of_jcfg",o.cfg);cur=null;load();render();alert("Yedek yüklendi.")}
  catch(err){alert("Yüklenemedi: "+err.message)}});

load();render();
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&$("sh").hidden){load();render()}});
