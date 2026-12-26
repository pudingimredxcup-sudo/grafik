"use strict";
/* ===== g54: NDX ve QQQ gamma duvarları =====
   NDX seviyeleri: wyckflow.com/gex → .github/workflows/gamma.yml → gamma.json (hafta içi yaklaşık yarım saatte bir), uygulama 5 dk'da bir okur.
   Sayfa NDX seviyesini NQ ölçeğine ORANLA taşır (NQ fiyatı / NDX); geri çevirme de oranla yapılır. CFD ≈ NDX (nakit endeks).
   QQQ: ZeroGEX'in kendi ücretsiz kartı (≈15 dk gecikmeli, kendini yeniler) Gamma sayfasında durur. Kart başka siteden geldiği için sayısı
   grafiğe kendiliğinden çizilemez (otomatik veri ücretli anahtar ister); karttaki üç sayı yazılırsa QQQ çizgileri de çizilir. QQQ × 41,13 ≈ NDX.
   Veri, sonraki işlem gününün NY kapanışına kadar geçerlidir (hafta sonu ve ABD tatilleri sayılmaz); 0DTE yalnızca kendi günü 16:00'ya kadar.
   Temiz görünümde duvar = ince bant; ekran dışındaki en yakın duvar üstte / altta yazar, dokununca liste açılır. */
const G47={K:41.13,hide:false,sig:"",
  T:["2026-12-25","2027-01-01","2027-01-18","2027-02-15","2027-03-26","2027-05-31","2027-06-18","2027-07-05","2027-09-06","2027-11-25","2027-12-24"]};
function g47Ny(t){const o={};for(const x of CF_NY.formatToParts(new Date(t)))o[x.type]=x.value;return {d:o.year+"-"+o.month+"-"+o.day,h:+o.hour+o.minute/60}}
function g47Old(t){
  let d=g47Ny(t).d;do{const x=new Date(d+"T12:00:00Z");x.setUTCDate(x.getUTCDate()+1);d=x.toISOString().slice(0,10)}while([0,6].includes(new Date(d+"T12:00:00Z").getUTCDay())||G47.T.includes(d));
  const n=g47Ny(Date.now());return n.d>d||n.d===d&&n.h>=16}
function g47Q(){const q=cfGet("of_qqq");return q&&!g47Old(q.t)?q:null}
// bütün seviyeler: n ad, p uygulama fiyatı, k tür (c/p/f), w önem (2 ana, 1 yakın vade, 0 yalnızca listede)
function g47All(){
  gmLoad();const j=GM.j,au=SYMB==="XAUUSD",L=[],add=(n,p,k,w)=>{if(p>0)L.push({n,p:+p.toFixed(1),k,w})};
  if(j&&!g47Old(Date.parse(j.at))){
    if(au){const e=j.gc||{},o=cfOn()?-15:-15+((G39.j&&G39.j.fark&&G39.j.fark[srcFor()==="bn"?"bn":"hl"])||0),v=x=>x>0?x+o:0;
      add("Call wall",v(e.cw),"c",2);add("Put wall",v(e.pw),"p",2);add("Gamma flip",v(e.flip),"f",2);add("Call wall 2",v(e.c2),"c",0);add("Put wall 2",v(e.p2),"p",0)}
    else{const e=j.nq,o=cfOn()?0:cfEst("hl",CF.hm).d,r=e.px>0?e.px/(e.px-e.basis):0,q=x=>r?x/r:x-(e.basis||0),v=x=>x>0?Math.round(q(x)/5)*5+o:0;
      const a=g47Ny(Date.parse(j.at)),b=g47Ny(Date.now()),z=a.d===b.d&&b.h<16;
      add("NDX call wall",v(e.cw),"c",2);add("NDX put wall",v(e.pw),"p",2);add("Gamma flip",e.flip>0?q(e.flip)+o:0,"f",2);
      add("NDX call wall 7 gün",v(e.nc),"c",1);add("NDX put wall 7 gün",v(e.np),"p",1);
      if(z){add("0DTE call wall",v(e.zc),"c",1);add("0DTE put wall",v(e.zp),"p",1);add("0DTE flip",e.zf>0?q(e.zf)+o:0,"f",1)}
      add("NDX call wall 2",v(e.c2),"c",0);add("NDX put wall 2",v(e.p2),"p",0)}}
  if(!au){const q=g47Q(),o=cfOn()?0:cfEst("hl",CF.hm).d,v=x=>x>0?x*G47.K+o:0;
    if(q){add("QQQ call wall "+q.c,v(q.c),"c",2);add("QQQ put wall "+q.p,v(q.p),"p",2);add("QQQ flip "+q.f,v(q.f),"f",1)}}
  return L;
}
function g47On(){return $("gmB").checked&&S.mode==="live"&&!RP.on}
// yakın seviyeler tek çizgide toplanır
gmLv=function(){
  if(G47.hide||!g47On())return [];const m=SYMB==="XAUUSD"?2:12,r=[];
  for(const o of g47All().filter(o=>o.w>0).sort((a,b)=>b.w-a.w)){const s=r.find(q=>Math.abs(q.p-o.p)<m);if(s){if(!s.n.includes(o.n))s.n+=" + "+o.n}else r.push({n:o.n,p:o.p,k:o.k,w:o.w===2?1.5:1,c:o.k==="f"?GM.C.f:o.k==="c"?GM.C.c:GM.C.p})}
  return r;
};
const g47Rgb=k=>k==="f"?"255,179,0":k==="c"?TZ.D:TZ.U;
/* ---- Temiz görünüm: bant + ad ---- */
const _tzLines54=tzLines;
tzLines=function(R,B){
  R.g54=gmLv();G47.hide=true;let L;try{L=_tzLines54(R,B)}finally{G47.hide=false}
  const {PW,HH,y}=R;ctx.save();ctx.beginPath();ctx.rect(0,0,PW,HH);ctx.clip();
  for(const o of R.g54){const Y=Math.round(y(o.p)),c=g47Rgb(o.k),h=o.k==="f"?0:o.w>1?7:4;if(Y<-8||Y>HH+8)continue;
    if(h){ctx.fillStyle="rgba("+c+",.13)";ctx.fillRect(0,Y-h,PW,2*h)}
    ctx.strokeStyle="rgba("+c+",.75)";ctx.lineWidth=1;ctx.setLineDash(o.w>1&&h?[]:[6,4]);ctx.beginPath();ctx.moveTo(0,Y+.5);ctx.lineTo(PW,Y+.5);ctx.stroke()}
  ctx.restore();return L;
};
const _tzDraw54=tzDraw;
tzDraw=function(R){
  _tzDraw54(R);const {PW,HH,y,dec}=R,ys=(R.b45||[]).filter(b=>(b.X0||0)<PW-60).map(b=>[b.Y-b.h/2-4,b.X0||0]);ctx.save();ctx.textAlign="left";ctx.font="bold 10.5px system-ui";
  for(const o of (R.g54||[]).slice().sort((a,b)=>b.w-a.w)){const Y=y(o.p);if(Y<12||Y>HH-6)continue;
    const s=o.n+" · "+o.p.toFixed(SYMB==="XAUUSD"?dec:0),w=ctx.measureText(s).width;const up=Y-(o.k==="f"?4:9),dn=Y+(o.k==="f"?13:18),RX=Math.max(6,PW-w-6),ok=([X,Q])=>Q>=12&&Q<HH-2&&!ys.some(([q,x,e])=>Math.abs(q-Q)<13&&x<X+w&&(e||x+70)>X);
    const [X,Q]=[[6,up],[6,dn],[RX,up],[RX,dn]].find(ok)||[RX,up];ys.push([Q,X,X+w]);tzText(s,X,Q,"rgb("+g47Rgb(o.k)+")")}
  ctx.restore();
};
/* ---- ekran dışındaki en yakın duvar + Gamma sayfası ---- */
(function(){
  const st=document.createElement("style");
  st.textContent=`.gmE{position:absolute;left:4px;z-index:6;display:none;height:26px;padding:0 9px;border:1px solid #232a36;border-radius:8px;background:rgba(11,11,13,.82);font-size:11px;font-weight:600;white-space:nowrap}
#gmU{top:22px}#gms table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}#gms td{padding:9px 0;border-bottom:1px solid var(--line)}#gms td+td{text-align:right}#gms td:last-child{color:var(--mut);width:74px}
#gms tr.now td{color:var(--fg);font-weight:700}#gms iframe{border:0;width:100%;height:230px;display:block;margin-top:4px;border-radius:12px}#gms p{color:var(--mut);font-size:12px;margin:8px 0;line-height:1.45}
#gmQ{display:flex;gap:6px;margin:8px 0}#gmQ input{flex:1;min-width:0;height:40px;font-size:15px}#gmQ button{height:40px}`;
  document.head.append(st);
  for(const id of ["gmU","gmD"]){const b=document.createElement("button");b.id=id;b.className="gmE";b.type="button";b.title="Gamma listesi";b.onclick=()=>g47Show(true);b.addEventListener("pointerdown",e=>e.stopPropagation());$("stage").append(b)}
  const s=document.createElement("section");s.id="gms";s.className="sheet";s.setAttribute("aria-label","Gamma");
  s.innerHTML='<div class="sh"><b>Gamma duvarları</b><button class="x" aria-label="Kapat">✕</button></div><div class="sb"><div id="gmF"></div><p id="gmI"></p><table id="gmL"></table><div id="gmC"><p>QQQ kartı: <a href="https://zerogex.io/qqq-gamma-levels" target="_blank" rel="noopener" style="color:#8fb4ff">ZeroGEX</a>, yaklaşık 15 dk gecikmeli, kendini yeniler.</p><p>QQQ çizgisi de istersen karttaki üç sayıyı yaz:</p><div id="gmQ"><input id="gqC" type="number" step="0.01" inputmode="decimal" placeholder="Call"><input id="gqP" type="number" step="0.01" inputmode="decimal" placeholder="Put"><input id="gqF" type="number" step="0.01" inputmode="decimal" placeholder="Flip"><button id="gqB" type="button">Çiz</button></div><p id="gqN"></p></div></div>';
  $("evs").after(s);s.querySelector(".x").onclick=()=>g47Show(false);
  const _u=uShow;uShow=function(id){$("gms").classList.remove("open");_u(id)};
  $("gqB").onclick=()=>{
    const c=+$("gqC").value,p=+$("gqP").value,f=+$("gqF").value,n=$("gqN");
    if(!c&&!p&&!f){try{localStorage.removeItem("of_qqq")}catch(e){}n.textContent="QQQ çizgileri kaldırıldı.";return g47List()}
    const m=S.bb!=null?(S.bb+S.ba)/2/G47.K:0,bad=[c,p,f].some(x=>x&&(m?Math.abs(x/m-1)>.15:x<100||x>2000));
    if(bad||c&&p&&c<=p){n.textContent="Sayılar QQQ fiyatına uymuyor, kontrol et (örnek: 680 665 670).";return}
    cfPut("of_qqq",{c,p,f,t:Date.now()});n.textContent="Çizildi. Sonraki işlem gününün kapanışına kadar kalır.";g47List()};
  const b=document.createElement("button");b.type="button";b.textContent="Gamma listesi (NDX, QQQ)";b.onclick=()=>g47Show(true);$("gmT").before(b);
  $("gmN").previousSibling.previousSibling.textContent="Gamma duvarları (otomatik)";
})();
// kart kendi yüksekliğini bildirir (ZeroGEX'in gömme betiği yüklenmez: bu sayfada başka sitenin kodu çalışmasın)
addEventListener("message",e=>{const f=$("gmF")&&$("gmF").firstChild,d=e.data;
  if(e.origin==="https://zerogex.io"&&f&&e.source===f.contentWindow&&d&&d.zerogexEmbed===1&&d.height>60&&d.height<700)f.style.height=Math.ceil(d.height)+"px"});
function g47Show(on){
  if(on)uShow("");$("gms").classList.toggle("open",on);$("shade").classList.toggle("show",on);if(!on)return;
  const q=cfGet("of_qqq");if(q&&g47Q()){$("gqC").value=q.c||"";$("gqP").value=q.p||"";$("gqF").value=q.f||""}
  $("gmC").style.display=$("gmF").style.display=SYMB==="XAUUSD"?"none":"";
  if(SYMB!=="XAUUSD"&&!$("gmF").firstChild)for(const k of ["QQQ"]){const f=document.createElement("iframe");f.src="https://zerogex.io/embed/"+k+"?theme=dark";f.title=k+" gamma seviyeleri (ZeroGEX)";$("gmF").append(f)}
  g47List();
}
function g47When(t){return new Date(t).toLocaleString("tr-TR",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}
function g47List(){
  const j=GM.j,L=g47All(),m=S.bb!=null?(S.bb+S.ba)/2:null,d=SYMB==="XAUUSD"?1:0,e=j&&(SYMB==="XAUUSD"?j.gc:j.nq);
  const old=j&&g47Old(Date.parse(j.at)),reg=e&&e.reg?(e.reg>0?" Pozitif gamma: hareketler genelde sakinleşir.":" Negatif gamma: hareketler genelde sertleşir."):"";
  const i=!j?"Gamma verisi bekleniyor…":(old?"Veri eski ("+g47When(j.at)+"), çizilmiyor.":(d?"Altın":"NDX")+" duvarları (WyckFlow), son veri "+g47When(j.at)+"."+reg);if($("gmI").textContent!==i)$("gmI").textContent=i;
  if(m!=null)L.push({n:"Şu anki fiyat",p:m,k:"now"});
  L.sort((a,b)=>b.p-a.p);
  const h=L.map(o=>'<tr'+(o.k==="now"?' class="now"':'')+'><td'+(o.k==="now"?'':' style="color:rgb('+g47Rgb(o.k)+')"')+'>'+o.n+'</td><td>'+o.p.toFixed(d)+'</td><td>'+(o.k==="now"||m==null?"":(o.p>=m?"+":"−")+Math.abs(o.p-m).toFixed(d))+'</td></tr>').join("");
  if(G47.sig!==h){G47.sig=h;$("gmL").innerHTML=h}
}
function g47Edge(){
  const R=CURR,on=g47On()&&S.ready&&tz()&&R&&R.vTop!=null&&S.bb!=null,L=on?gmLv():[],m=on?(S.bb+S.ba)/2:0,d=SYMB==="XAUUSD"?1:0;
  const put=(b,o,a)=>{if(!o){if(b.style.display!=="none")b.style.display="none";return}
    const s=a+" "+o.n+" "+o.p.toFixed(d)+" ("+(o.p>=m?"+":"−")+Math.abs(o.p-m).toFixed(d)+")";if(b.textContent!==s)b.textContent=s;b.style.color="rgb("+g47Rgb(o.k)+")";b.style.display="block"};
  put($("gmU"),L.filter(o=>on&&o.p>R.vTop).sort((a,b)=>a.p-b.p)[0],"▲");
  const D=$("gmD");put(D,L.filter(o=>on&&o.p<R.vBot).sort((a,b)=>b.p-a.p)[0],"▼");if(on)D.style.bottom=R.VH+R.CH+R.TA+20+"px";
  const j=GM.j,t=!j?"bekleniyor":(g47Old(Date.parse(j.at))?"Veri eski: ":"Son veri: ")+g47When(j.at);if($("gmN").textContent!==t)$("gmN").textContent=t;
  if($("gms").classList.contains("open"))g47List();
}
setInterval(()=>{try{g47Edge()}catch(e){console.error("G47",e)}},700);
gmLoad=function(){   // 5 dk'da bir
  const n=performance.now();if(GM.at&&n-GM.at<(GM.j?300000:30000))return;GM.at=n;
  const q="gamma.json?t="+Math.floor(Date.now()/240000),g=u=>fetch(u).then(r=>r.ok?r.json():Promise.reject());
  g("https://raw.githubusercontent.com/pudingimredxcup-sudo/grafik/main/"+q).catch(()=>g(q)).then(j=>{if(j&&j.nq&&j.at)GM.j=j}).catch(()=>{});
};
