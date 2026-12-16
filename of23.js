"use strict";
/* ===== g18: Demo hesap (kâğıt işlem, gerçek hesaba bağlanmaz) =====
   💼 tuşu: bakiye/varlık/günlük kâr-zarar, kesirli lot (0.01 adım), SL/TP (mesafe), 2 parça (ilk yarı TP'de, kalanın stopu girişe),
   risk $'ından lot hesabı, açık pozisyonlar (kapat / ½ / BE, SL-TP fiyatına dokun ya da grafikte çizgiyi sürükle), işlem geçmişi + CSV.
   Dolum: alış ask, satış bid (gerçek spread). SL/TP fiyat değince seviyeden dolar (kayma yok; kotasyon seviyeyi aşmışsa kotasyondan).
   Uygulama kapalıyken açık kalan pozisyonlar, yeniden açılınca kaydedici/geçmiş veriden kontrol edilir. Veriler telefonda saklanır. */
const ACC={st:null,R:null,lines:[],drag:null,sig:"",hsig:"",msgT:null};
(function(){
  const KEY="of_acct";
  const def=()=>({v:1,bal0:5000,bal:5000,pos:[],hist:[],nid:1,lock:"",
    cfg:{bal0:"5000",dl:"80",mUS:"1",mXAU:"100",com:"0",lot:"0.10",sl:"",tp:"",tp2:"",two:false,risk:""}});
  function load(){try{const o=JSON.parse(localStorage.getItem(KEY)||"null");
    if(o&&o.v===1){const d=def();o.cfg=Object.assign(d.cfg,o.cfg||{});return Object.assign(d,o)}}catch(e){}return def()}
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(ACC.st))}catch(e){}};
  ACC.st=load();
  const st=()=>ACC.st,cf=()=>ACC.st.cfg;
  const num=v=>{const x=parseFloat(String(v==null?"":v).replace(",","."));return isFinite(x)?x:NaN};
  const lotOf=v=>{const x=num(v);return isFinite(x)?Math.round(x*100)/100:NaN};
  const fm=v=>Math.abs(v).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
  const money=v=>(v<-0.004?"−":v>0.004?"+":"")+fm(v)+" $";
  const cls=v=>v>0.004?"aG":v<-0.004?"aL":"";
  const mult=sym=>sym==="XAUUSD"?(num(cf().mXAU)||100):(num(cf().mUS)||1);
  const dayKey=t=>{const d=new Date(t);return d.getFullYear()+"-"+(d.getMonth()+1)+"-"+d.getDate()};
  const live=()=>!!(typeof S!=="undefined"&&S&&S.ready&&S.mode==="live"&&!(typeof RP!=="undefined"&&RP&&RP.on));
  const quote=()=>{if(S.bb!=null&&S.ba!=null)return {b:S.bb,a:S.ba};return S.last!=null?{b:S.last,a:S.last}:null};
  const curQ=p=>(p.sym===SYMB&&live())?quote():null;
  const pnlOf=(p,q)=>{const x=q?(p.dir>0?q.b:q.a):p.lp;return x==null?0:(x-p.e)*p.dir*p.lot*mult(p.sym)};
  const openPnl=()=>{let s=0;for(const p of st().pos)s+=pnlOf(p,curQ(p));return s};
  const today=()=>{const k=dayKey(Date.now());let s=0;for(const h of st().hist)if(dayKey(h.tc)===k)s+=h.pnl;return s};
  const locked=()=>st().lock===dayKey(Date.now());
  const fp=(v,d)=>v==null?"—":v.toFixed(d);
  const beep=f=>{try{if(typeof AC!=="undefined"&&AC&&$("snd").checked)bell(f,AC.currentTime,0.35)}catch(e){}};
  function msg(t){const el=$("aMsg");if(!el)return;el.textContent=t;clearTimeout(ACC.msgT);ACC.msgT=setTimeout(()=>{el.textContent=""},4500)}

  function closePos(p,x,why,t,part){
    const s=st(),lot=part&&part<p.lot-1e-9?part:p.lot,com=(num(cf().com)||0)*lot;
    const pnl=(x-p.e)*p.dir*lot*mult(p.sym)-com;
    s.bal+=pnl;
    s.hist.push({id:p.id,sym:p.sym,d:p.d,dir:p.dir,lot,e:p.e,x,t:p.t,tc:t,pnl,why,r0:p.r0?p.r0*lot/p.lot0:0});
    if(s.hist.length>1000)s.hist.splice(0,s.hist.length-1000);
    if(lot<p.lot-1e-9)p.lot=Math.round((p.lot-lot)*100)/100;
    else{s.pos=s.pos.filter(z=>z!==p);
      if(why==="TP"&&p.g)for(const z of s.pos)if(z.g===p.g&&!z.be&&(z.sl==null||(z.e-z.sl)*z.dir>0)){z.sl=z.e;z.be=true}}
    save();ACC.sig="";return {pnl,lot};
  }

  function open(dir){
    try{audioInit()}catch(e){}
    const s=st(),c=cf();
    if(!live())return msg("Canlı bağlantı gerekli (Bağlan). Demo veri ve tekrar oynatmada işlem açılmaz.");
    if(locked())return msg("Günlük zarar limiti doldu — bugün yeni işlem açılmaz.");
    const q=quote();if(!q)return msg("Fiyat yok.");
    const lot=lotOf(c.lot);if(!(lot>=0.01))return msg("Lot en az 0.01 olmalı.");
    const t=S.tick||0.01,d=decimals(t),rd=v=>+(Math.round(v/t)*t).toFixed(d),px=dir>0?q.a:q.b;
    const slD=num(c.sl),tpD=num(c.tp),tp2D=num(c.tp2);
    const sl=slD>0?rd(px-dir*slD):null,tp=tpD>0?rd(px+dir*tpD):null;
    const T=S.trades,chk=T.length?T[T.length-1].t:Date.now(),now=Date.now(),m=mult(SYMB);
    const mk=(l,tpv,g)=>({id:s.nid++,g,sym:SYMB,d,dir,lot:l,lot0:l,e:px,sl,tp:tpv,t:now,chk,lp:dir>0?q.b:q.a,be:false,r0:sl!=null?Math.abs(px-sl)*l*m:0});
    if(c.two){const a=Math.floor(lot*100/2+1e-9)/100,b=Math.round((lot-a)*100)/100;
      if(!(a>=0.01&&b>=0.01))return msg("2 parça için lot en az 0.02 olmalı.");
      const g=s.nid;s.pos.push(mk(a,tp,g),mk(b,tp2D>0?rd(px+dir*tp2D):null,g))}
    else s.pos.push(mk(lot,tp,0));
    save();ACC.sig="";beep(dir>0?1320:990);ui();
  }

  function act(a,id){
    const s=st(),p=s.pos.find(z=>z.id===id);if(!p)return;
    const q=curQ(p),x=q?(p.dir>0?q.b:q.a):null;
    if(a==="x"||a==="h"){
      if(x==null)return msg(p.sym!==SYMB?"Bu pozisyon "+p.sym+" — kapatmak için o sembole geç.":"Canlı fiyat yok.");
      if(a==="h"){const part=Math.floor(p.lot*100/2+1e-9)/100;if(!(part>=0.01))return msg("Yarım kapatmak için lot en az 0.02 olmalı.");closePos(p,x,"½ Elle",Date.now(),part)}
      else closePos(p,x,"Elle",Date.now());
      beep(880);
    }else if(a==="be"){
      if(x==null)return msg("Canlı fiyat yok.");
      if((x-p.e)*p.dir<=0)return msg("Stopu girişe çekmek için pozisyon kârda olmalı.");
      p.sl=p.e;p.be=true;save();
    }else if(a==="sl"||a==="tp"){
      const v=prompt((a==="sl"?"Stop (SL)":"Hedef (TP)")+" fiyatı — boş bırakırsan kaldırılır",p[a]!=null?p[a].toFixed(p.d):"");
      if(v===null)return;
      if(v.trim()===""){p[a]=null;if(a==="sl")p.be=false}
      else{const n=num(v);if(!isFinite(n))return msg("Geçersiz fiyat.");
        if(x!=null){const ok=a==="sl"?(n-x)*p.dir<0:(n-x)*p.dir>0;if(!ok)return msg(a==="sl"?"Stop, mevcut fiyatın yanlış tarafında.":"Hedef, mevcut fiyatın yanlış tarafında.")}
        p[a]=n;if(a==="sl")p.be=n===p.e}
      save();
    }
    ACC.sig="";ui();
  }

  // SL/TP kontrolü: yeni işlemler (bid'den çıkan satışlar / ask'tan çıkan alışlar) + anlık kotasyon; uygulama kapalıyken kaçan kısım geçmiş mumlardan
  function tick(){
    const s=st();
    if(live()){
      const T=S.trades,n=T.length,q=quote();
      for(const p of s.pos.slice()){
        if(p.sym!==SYMB)continue;
        let hit=0,x=null,th=0;
        if(n&&p.chk<T[0].t)for(const c of S.cols){if(!c.hist||c.t-60000<p.chk||c.t>T[0].t)continue;
          const a=p.sl!=null&&(p.dir>0?c.lo<=p.sl:c.hi>=p.sl),b=p.tp!=null&&(p.dir>0?c.hi>=p.tp:c.lo<=p.tp);
          if(a||b){hit=a?-1:1;x=a?p.sl:p.tp;th=c.t;break}}
        if(!hit)for(let i=lowerBound(T,p.chk+1);i<n;i++){const r=T[i];
          const a=p.sl!=null&&(p.dir>0?r.px<=p.sl:r.px>=p.sl),b=p.tp!=null&&(p.dir>0?(!r.buy&&r.px>=p.tp):(r.buy&&r.px<=p.tp));
          if(a||b){hit=a?-1:1;x=a?p.sl:p.tp;th=r.t;break}}
        if(!hit&&q){const v=p.dir>0?q.b:q.a;
          if(p.sl!=null&&(p.dir>0?v<=p.sl:v>=p.sl)){hit=-1;x=v;th=Date.now()}
          else if(p.tp!=null&&(p.dir>0?v>=p.tp:v<=p.tp)){hit=1;x=p.tp;th=Date.now()}}
        if(hit){const why=hit>0?"TP":(p.be&&p.sl===p.e?"BE":"SL"),r=closePos(p,x,why,th||Date.now());
          pushEvent({t:th||Date.now(),px:x,type:"ac",dir:r.pnl>=0?1:-1,short:why,
            text:"💼 "+why+" · "+(p.dir>0?"AL ":"SAT ")+r.lot.toFixed(2)+" "+p.sym+" @ "+x.toFixed(p.d)+" · "+money(r.pnl)});
          continue}
        if(n)p.chk=T[n-1].t;if(q)p.lp=p.dir>0?q.b:q.a;
      }
      const dl=num(cf().dl);
      if(dl>0&&!locked()&&today()+openPnl()<=-dl){s.lock=dayKey(Date.now());save();
        pushEvent({t:Date.now(),px:S.last||0,type:"ac",dir:-1,short:"Limit",text:"💼 Günlük zarar limiti ("+money(-dl)+") doldu — bugün yeni işlem açılmaz"})}
    }
    ui();
  }

  // ---------- arayüz ----------
  const css=document.createElement("style");
  css.textContent=`#acct{position:absolute;left:0;right:0;bottom:0;max-height:64%;overflow:auto;z-index:30;display:none;background:rgba(5,6,9,.97);border-top:1px solid #2a3342;padding:8px 10px 14px;font-size:13px}
#acct.open{display:block}#acct .aH{display:flex;align-items:center;gap:8px;margin-bottom:6px}#acct .aH b{font-size:14px}#aX{margin-left:auto}
#acct .aSum{display:flex;flex-wrap:wrap;gap:4px 14px;margin-bottom:4px;font-variant-numeric:tabular-nums}
#acct .aR{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:7px 0}
#acct input[inputmode]{width:64px;padding:6px;border-radius:6px;border:1px solid #2a3342;background:#0c0f14;color:inherit;font-size:14px}
#aLot{width:72px!important;font-weight:700;text-align:center}.aSm{width:36px}.aChips{display:flex;gap:4px;flex-wrap:wrap}.aChips button{padding:4px 7px;font-size:12px}
.aBtns button{flex:1;height:54px;font-size:16px;font-weight:800;border:0!important;border-radius:8px;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center}
#aSell{background:#c92a3e!important}#aBuy{background:#13a052!important}.aBtns small{font-size:12px;font-weight:600;opacity:.9}.aBtns button:disabled{opacity:.35}
#aWarn{color:#ff8b9a;font-weight:600}#aMsg{color:#ffd646}
.aPos{border:1px solid #232a36;border-radius:8px;padding:6px 8px;margin:6px 0;font-variant-numeric:tabular-nums}
.aPos .t{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.aPos .b{display:flex;gap:6px;margin-top:6px;flex-wrap:wrap}.aPos .b button{padding:5px 10px;font-size:12px}
.aPos .lv{text-decoration:underline dotted;cursor:pointer;padding:2px 0}
.aG{color:#3cf08a}.aL{color:#ff5c70}.aMut{color:var(--mut)}
#aHL div{padding:4px 0;border-bottom:1px solid #151b25;font-variant-numeric:tabular-nums;font-size:12px}
#acct details{margin-top:8px}#acct summary{cursor:pointer;padding:4px 0}
#aPill{position:absolute;left:6px;top:6px;z-index:25;display:none;background:rgba(6,8,12,.92);border:1px solid #2a3342;border-radius:16px;padding:4px 10px;font-size:12px;font-variant-numeric:tabular-nums;cursor:pointer}
#acctBtn.on{border-color:#ffd646;color:#ffd646}`;
  document.head.appendChild(css);
  const hb=$("rfr")||$("bell");
  if(hb&&!$("acctBtn")){const b=document.createElement("button");b.id="acctBtn";b.textContent="💼";b.setAttribute("aria-label","Demo hesap");hb.after(b)}
  const P=document.createElement("div");P.id="acct";
  P.innerHTML=`<div class="aH"><b>💼 Demo hesap</b><span id="aSym" class="aMut"></span><button id="aX" aria-label="Kapat">✕</button></div>
<div class="aSum"><span>Bakiye <b id="aBal"></b></span><span>Varlık <b id="aEq"></b></span><span>Açık <b id="aOpen"></b></span><span>Bugün <b id="aDay"></b></span><span id="aLimW">Limite kalan <b id="aLim"></b></span></div>
<div id="aWarn"></div><div id="aMsg"></div>
<div class="aR">Lot <button id="aLm" class="aSm">−</button><input id="aLot" inputmode="decimal" autocomplete="off"><button id="aLp" class="aSm">+</button>
<span class="aChips"><button data-l="0.01">0.01</button><button data-l="0.05">0.05</button><button data-l="0.1">0.10</button><button data-l="0.5">0.50</button><button data-l="1">1.00</button></span></div>
<div class="aR">SL <input id="aSL" inputmode="decimal" placeholder="mesafe" autocomplete="off"> TP <input id="aTP" inputmode="decimal" placeholder="mesafe" autocomplete="off"> <span id="aUnit" class="aMut"></span></div>
<div class="aR"><label><input id="a2p" type="checkbox"> 2 parça</label><span id="aTP2w">TP2 <input id="aTP2" inputmode="decimal" placeholder="boş = yok" autocomplete="off"></span></div>
<div class="aR">Risk <input id="aRisk" inputmode="decimal" placeholder="$" autocomplete="off"><button id="aCalc">Lot hesapla</button><span id="aRiskV" class="aMut"></span></div>
<div class="aR aBtns"><button id="aSell">SAT<small id="aBid"></small></button><button id="aBuy">AL<small id="aAsk"></small></button></div>
<div id="aPos"></div>
<details id="aHd"><summary>İşlem geçmişi <span id="aSt" class="aMut"></span></summary><div class="aR"><button id="aCsv">⬇ CSV indir</button></div><div id="aHL"></div></details>
<details><summary>Hesap ayarları</summary>
<div class="aR">Başlangıç bakiyesi <input id="aB0" inputmode="decimal"> $</div>
<div class="aR">Günlük zarar limiti <input id="aDL" inputmode="decimal"> $ <span class="aMut">(0 = kapalı)</span></div>
<div class="aR">US100: 1 lot = <input id="aMU" inputmode="decimal"> $ / puan</div>
<div class="aR">XAUUSD: 1 lot = <input id="aMX" inputmode="decimal"> ons</div>
<div class="aR">Komisyon <input id="aCom" inputmode="decimal"> $ / lot (gidiş-dönüş)</div>
<div class="aR"><button id="aReset">Hesabı sıfırla</button><span class="aMut">Yeni başlangıç bakiyesi sıfırlayınca geçerli olur.</span></div></details>`;
  $("stage").appendChild(P);
  const pill=document.createElement("div");pill.id="aPill";$("stage").appendChild(pill);

  const c0=cf(),bind=(id,k)=>{const el=$(id);el.value=c0[k]==null?"":c0[k];el.addEventListener("input",()=>{cf()[k]=el.value.trim();save();ui()})};
  bind("aLot","lot");bind("aSL","sl");bind("aTP","tp");bind("aTP2","tp2");bind("aRisk","risk");
  bind("aB0","bal0");bind("aDL","dl");bind("aMU","mUS");bind("aMX","mXAU");bind("aCom","com");
  $("aLot").addEventListener("change",()=>{const l=lotOf($("aLot").value);if(l>=0.01){cf().lot=l.toFixed(2);$("aLot").value=cf().lot}else $("aLot").value=cf().lot;save();ui()});
  const setLot=l=>{l=Math.max(0.01,Math.round(l*100)/100);cf().lot=l.toFixed(2);$("aLot").value=cf().lot;save();ui()};
  $("aLm").onclick=()=>setLot((lotOf(cf().lot)||0.01)-0.01);
  $("aLp").onclick=()=>setLot((lotOf(cf().lot)||0)+0.01);
  for(const b of P.querySelectorAll(".aChips button"))b.onclick=()=>setLot(+b.dataset.l);
  $("a2p").checked=!!c0.two;$("a2p").onchange=()=>{cf().two=$("a2p").checked;save();ui()};
  $("aCalc").onclick=()=>{const r=num(cf().risk),sl=num(cf().sl),m=mult(SYMB);
    if(!(r>0))return msg("Önce risk tutarını ($) yaz.");if(!(sl>0))return msg("Lot hesabı için SL mesafesi gerekli.");
    const l=Math.floor(r/(sl*m)*100+1e-9)/100;if(!(l>=0.01))return msg("Bu risk ve SL ile lot 0.01'in altında kalıyor.");setLot(l)};
  $("aBuy").onclick=()=>open(1);$("aSell").onclick=()=>open(-1);
  $("aPos").addEventListener("click",e=>{const el=e.target.closest("[data-act]");if(el)act(el.dataset.act,+el.dataset.id)});
  const toggle=on=>{P.classList.toggle("open",on);$("acctBtn").classList.toggle("on",on);ACC.sig="";ACC.hsig="";ui()};
  $("acctBtn").onclick=()=>toggle(!P.classList.contains("open"));$("aX").onclick=()=>toggle(false);pill.onclick=()=>toggle(true);
  $("aReset").onclick=()=>{if(!confirm("Demo hesap sıfırlansın mı? Açık pozisyonlar ve işlem geçmişi silinir."))return;
    const b0=num(cf().bal0)>0?num(cf().bal0):5000,cfg=cf();ACC.st=Object.assign(def(),{bal0:b0,bal:b0,cfg});save();ACC.sig="";ACC.hsig="";ui()};
  $("aCsv").onclick=()=>{const rows=[["acilis","kapanis","sembol","yon","lot","giris","cikis","kar_zarar","sebep","R"]];
    for(const h of st().hist)rows.push([new Date(h.t).toISOString(),new Date(h.tc).toISOString(),h.sym,h.dir>0?"AL":"SAT",h.lot.toFixed(2),h.e,h.x,h.pnl.toFixed(2),h.why,h.r0?(h.pnl/h.r0).toFixed(2):""]);
    const blob=new Blob([rows.map(r=>r.join(",")).join("\n")],{type:"text/csv"}),a=document.createElement("a");
    a.href=URL.createObjectURL(blob);a.download="demo-hesap-"+new Date().toISOString().slice(0,10)+".csv";document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000)};

  function stats(){const H=st().hist;if(!H.length)return "";let w=0,gp=0,gl=0,rs=0,rn=0,b=st().bal0,pk=b,dd=0;
    for(const h of H){if(h.pnl>0){w++;gp+=h.pnl}else gl-=h.pnl;if(h.r0){rs+=h.pnl/h.r0;rn++}b+=h.pnl;if(b>pk)pk=b;if(pk-b>dd)dd=pk-b}
    return H.length+" işlem · %"+Math.round(w/H.length*100)+" kazanç · "+money(gp-gl)+(gl>0?" · PF "+(gp/gl).toFixed(2):"")+(rn?" · ort. "+(rs/rn).toFixed(2)+"R":"")+" · en büyük düşüş "+fm(dd)+" $"}
  const fmtT=t=>{const d=new Date(t),z=v=>String(v).padStart(2,"0");return z(d.getDate())+"."+z(d.getMonth()+1)+" "+z(d.getHours())+":"+z(d.getMinutes())};

  function ui(){
    const s=st(),open=P.classList.contains("open"),lv=live(),q=lv?quote():null,op=openPnl(),td=today(),dl=num(cf().dl);
    // pill
    const mine=s.pos.filter(p=>p.sym===SYMB);
    if(!open&&s.pos.length){let ol=0,lots=0;const dirs=new Set();for(const p of mine){ol+=pnlOf(p,curQ(p));lots+=p.lot;dirs.add(p.dir)}
      const side=dirs.size===1?([...dirs][0]>0?"AL ":"SAT "):"";const other=s.pos.length-mine.length;
      pill.innerHTML="💼 "+(mine.length?side+lots.toFixed(2)+" · <b class='"+cls(ol)+"'>"+money(ol)+"</b>":"")+(other?" <span class='aMut'>+"+other+" diğer</span>":"")+" · Gün <b class='"+cls(td+op)+"'>"+money(td+op)+"</b>";
      pill.style.display="block"}else pill.style.display="none";
    if(!open)return;
    $("aSym").textContent=SYMB+(lv?"":" · canlı değil");
    $("aBal").textContent=fm(s.bal)+" $";$("aEq").textContent=fm(s.bal+op)+" $";
    const oe=$("aOpen");oe.textContent=money(op);oe.className=cls(op);const de=$("aDay");de.textContent=money(td+op);de.className=cls(td+op);
    if(dl>0){$("aLimW").style.display="";$("aLim").textContent=fm(Math.max(0,dl+td+op))+" $"}else $("aLimW").style.display="none";
    $("aWarn").textContent=locked()?"⛔ Günlük zarar limiti doldu — bugün yeni işlem açılmaz.":(!lv?"İşlem için canlı bağlantı gerekli (Bağlan).":"");
    const dis=!lv||locked();$("aBuy").disabled=dis;$("aSell").disabled=dis;
    const d=decimals(S&&S.tick||0.01);$("aBid").textContent=q?q.b.toFixed(d):"";$("aAsk").textContent=q?q.a.toFixed(d):"";
    $("aUnit").textContent=SYMB==="XAUUSD"?"($ hareket)":"(puan)";
    $("aTP2w").style.display=cf().two?"":"none";
    const lot=lotOf(cf().lot),sl=num(cf().sl);
    $("aRiskV").textContent=lot>=0.01&&sl>0?"Risk "+fm(sl*lot*mult(SYMB))+" $ (%"+(sl*lot*mult(SYMB)/s.bal*100).toFixed(2)+")":(lot>=0.01?"SL yok":"Geçersiz lot");
    // pozisyonlar
    const sig=s.pos.map(p=>[p.id,p.lot,p.sl,p.tp,p.sym===SYMB].join(":")).join("|")+"|"+SYMB;
    if(sig!==ACC.sig){ACC.sig=sig;
      $("aPos").innerHTML=s.pos.length?s.pos.map(p=>`<div class="aPos"><div class="t"><b class="${p.dir>0?"aG":"aL"}">${p.dir>0?"AL":"SAT"}</b><b>${p.lot.toFixed(2)}</b><span>${p.sym}</span><span class="aMut">@ ${p.e.toFixed(p.d)}</span><b id="aPP${p.id}"></b>${p.g?'<span class="aMut">2P</span>':""}</div>
<div class="t">SL <span class="lv" data-act="sl" data-id="${p.id}">${fp(p.sl,p.d)}</span> · TP <span class="lv" data-act="tp" data-id="${p.id}">${fp(p.tp,p.d)}</span>${p.be?' <span class="aMut">(BE)</span>':""}</div>
<div class="b"><button data-act="x" data-id="${p.id}">Kapat</button><button data-act="h" data-id="${p.id}">½ Kapat</button><button data-act="be" data-id="${p.id}">Stop → giriş</button></div></div>`).join(""):'<div class="aMut">Açık pozisyon yok. SL/TP fiyatına dokunarak ya da grafikteki çizgiyi sürükleyerek değiştirebilirsin.</div>'}
    for(const p of s.pos){const el=$("aPP"+p.id);if(!el)continue;const v=pnlOf(p,curQ(p));el.textContent=money(v)+(p.sym===SYMB?"":" (son)");el.className=cls(v)}
    // geçmiş
    const hs=s.hist.length+":"+s.bal;
    if(hs!==ACC.hsig){ACC.hsig=hs;$("aSt").textContent=stats();
      $("aHL").innerHTML=s.hist.length?s.hist.slice(-80).reverse().map(h=>`<div>${fmtT(h.tc)} <b class="${h.dir>0?"aG":"aL"}">${h.dir>0?"AL":"SAT"}</b> ${h.lot.toFixed(2)} ${h.sym} ${h.e.toFixed(h.d)} → ${h.x.toFixed(h.d)} <b class="${cls(h.pnl)}">${money(h.pnl)}</b> <span class="aMut">${h.why}${h.r0?" · "+(h.pnl/h.r0).toFixed(2)+"R":""}</span></div>`).join(""):'<div class="aMut">Henüz işlem yok.</div>'}
  }

  // ---------- grafik: giriş / SL / TP çizgileri, SL-TP sürüklenebilir ----------
  function draw(R){
    ACC.lines=[];const s=st();if(!s.pos.length)return;
    const {y,PW,HH}=R,mine=s.pos.filter(p=>p.sym===SYMB);if(!mine.length)return;
    const groups=new Map();for(const p of mine){const k=p.g||("i"+p.id);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(p)}
    ctx.save();ctx.beginPath();ctx.rect(0,0,PW,HH);ctx.clip();ctx.font="bold 11px system-ui";ctx.textAlign="left";
    const line=(p,col,dash,label,lc,drag)=>{const Y=Math.round(y(p))+0.5;if(Y<-2||Y>HH+2)return;
      ctx.setLineDash(dash);ctx.lineWidth=1.5;ctx.strokeStyle=col;ctx.beginPath();ctx.moveTo(0,Y);ctx.lineTo(PW,Y);ctx.stroke();ctx.setLineDash([]);
      const w=ctx.measureText(label).width+10;ctx.fillStyle="rgba(5,6,9,.88)";ctx.fillRect(4,Y-17,w,15);ctx.fillStyle=lc;ctx.fillText(label,9,Y-6);
      if(drag){ctx.fillStyle=col;ctx.fillRect(PW-30,Y-5,22,10);ctx.fillStyle="#05060a";ctx.fillText("⇕",PW-23,Y+4);ACC.lines.push(Object.assign({Y},drag))}};
    for(const L of groups.values()){
      const p0=L[0],lot=L.reduce((a,p)=>a+p.lot,0),pnl=L.reduce((a,p)=>a+pnlOf(p,curQ(p)),0),m=mult(p0.sym);
      line(p0.e,"#dfe6f0",[6,4],(p0.dir>0?"AL ":"SAT ")+lot.toFixed(2)+" · "+money(pnl),pnl>=0?"#3cf08a":"#ff5c70",null);
      const sls=new Map();for(const p of L)if(p.sl!=null){if(!sls.has(p.sl))sls.set(p.sl,[]);sls.get(p.sl).push(p)}
      for(const [v,ps] of sls){const l=ps.reduce((a,p)=>a+p.lot,0);line(v,"#ff5c70",[],(ps[0].be&&v===p0.e?"BE ":"SL ")+v.toFixed(p0.d)+" · "+money((v-p0.e)*p0.dir*l*m),"#ff8b9a",{w:"sl",ids:ps.map(p=>p.id),dir:p0.dir})}
      L.forEach((p,i)=>{if(p.tp!=null)line(p.tp,"#3cf08a",[],(L.length>1?"TP"+(i+1)+" ":"TP ")+p.tp.toFixed(p.d)+" · "+money((p.tp-p.e)*p.dir*p.lot*m),"#7dffb0",{w:"tp",ids:[p.id],dir:p.dir})});
    }
    ctx.restore();
  }
  const _drawPart6AC=drawPart6;
  drawPart6=function(R){
    const E=S.events;S.events=E.filter(e=>e.type!=="ac");
    try{_drawPart6AC(R)}finally{S.events=E}
    ACC.R={center:R.center,tick:R.tick,rowH:R.rowH,HH:R.HH,PW:R.PW,AX:R.AX};
    try{draw(R)}catch(e){}
  };
  const stg=$("stage");
  stg.addEventListener("pointerdown",e=>{
    if(e.target!==cvEl||!ACC.lines.length||!ACC.R)return;
    const r=cvEl.getBoundingClientRect(),X=e.clientX-r.left,Y=e.clientY-r.top;if(X>ACC.R.PW+ACC.R.AX)return;
    let best=null,bd=18;for(const L of ACC.lines){const d=Math.abs(L.Y-Y);if(d<bd){bd=d;best=L}}
    if(!best)return;
    e.stopPropagation();e.preventDefault();ACC.drag={L:best,pid:e.pointerId};try{stg.setPointerCapture(e.pointerId)}catch(_){}
  },{capture:true});
  stg.addEventListener("pointermove",e=>{const d=ACC.drag,R=ACC.R;if(!d||e.pointerId!==d.pid||!R)return;e.preventDefault();
    const r=cvEl.getBoundingClientRect(),Y=e.clientY-r.top,t=R.tick,dc=decimals(t);
    let p=+(Math.round((R.center+(R.HH/2-Y)*t/R.rowH)/t)*t).toFixed(dc);
    const q=live()?quote():null;
    if(q){const x=d.L.dir>0?q.b:q.a,lim=+(x-(d.L.w==="sl"?1:-1)*d.L.dir*t).toFixed(dc);
      if(d.L.w==="sl"?(p-x)*d.L.dir>=0:(p-x)*d.L.dir<=0)p=lim}
    for(const id of d.L.ids){const P2=st().pos.find(z=>z.id===id);if(P2){P2[d.L.w]=p;if(d.L.w==="sl")P2.be=p===P2.e}}
    ACC.sig="";
  });
  const endDrag=e=>{const d=ACC.drag;if(!d||e.pointerId!==d.pid)return;ACC.drag=null;save();ACC.sig="";ui()};
  stg.addEventListener("pointerup",endDrag);stg.addEventListener("pointercancel",endDrag);

  // olay rengi, ses
  const _evColorAC=evColor;
  evColor=function(e){if(e.type==="ac")return e.dir>0?"#3cf08a":"#ff5c70";return _evColorAC(e)};
  SFX.ac=function(){const t=AC.currentTime;bell(1175,t,0.8);bell(1568,t+0.14,0.9)};
  VIB.ac=[50,30,50,30,50];

  // uygulama iki yerde açıksa (ana ekran + Chrome) hesap ortak kalır: öbür sekmenin yazdığı son durum alınır
  addEventListener("storage",e=>{if(e.key!==KEY||!e.newValue)return;ACC.st=load();ACC.sig="";ACC.hsig="";
    const c=cf();for(const [id,k] of [["aLot","lot"],["aSL","sl"],["aTP","tp"],["aTP2","tp2"],["aRisk","risk"],["aB0","bal0"],["aDL","dl"],["aMU","mUS"],["aMX","mXAU"],["aCom","com"]])$(id).value=c[k]==null?"":c[k];
    $("a2p").checked=!!c.two;ui()});
  setInterval(tick,250);
  ui();
})();
