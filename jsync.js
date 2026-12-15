"use strict";
/* ===== Journal senkronu (Claude için) =====
   Demo hesabın kapanan işlemleri (girişteki bağlam ve mum yoluyla), journal notları, günlük notlar, ayarlar ve açık
   pozisyonlar senin Cloudflare kaydedicine gönderilir; Claude istediğinde oradan okur. Sadece değişen kayıtlar gider.
   Anahtar telefonda "of_jk"da durur; bir kere "#jk=..." bağlantısıyla açılınca kaydedilir. Anahtar yoksa hiçbir şey gönderilmez.
   orderflow.html ve journal.html ikisi de yükler. */
(function(){
  const REC0="https://xyzflow-rec.pudingimredxcup.workers.dev";
  const LS=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
  const PJ=(k,d)=>{try{const v=JSON.parse(LS(k)||"null");return v==null?d:v}catch(e){return d}};
  const Y={busy:false,sig:"",ok:0,err:"",pause:0,n:0};window.JSY=Y;
  // tek seferlik bağlantı: ...html#jk=ANAHTAR → kaydet, adres çubuğundan sil
  try{const m=/(?:^#|&)jk=([A-Za-z0-9_-]{16,64})/.exec(location.hash);
    if(m){localStorage.setItem("of_jk",m[1]);history.replaceState(null,"",location.pathname+location.search)}}catch(e){}
  const url=()=>{const u=(LS("of_rec")||REC0).trim().replace(/\/+$/,"");return /^https:\/\/\S+$/.test(u)||/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(u)?u:""};
  function h32(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(36)}
  function liveV(){const L=PJ("of_jlive",null);if(!L)return null;
    return {a:L.a,pos:(L.pos||[]).map(p=>({id:p.id,sym:p.sym,dir:p.dir,lot:p.lot,e:p.e,sl:p.sl,tp:p.tp}))}}
  function acctV(){const A=PJ("of_acct",null);return A?{bal0:A.bal0,bal:A.bal,cfg:A.cfg||null}:null}
  function items(){
    const out=[],J=PJ("of_jrnl",null),N=PJ("of_jnote",{})||{};
    if(J&&J.v===1){for(const r of J.tr||[]){const v=Object.assign({},r);delete v.px;out.push({id:"tr:"+r.k,t:r.tc,v});if(r.px)out.push({id:"px:"+r.k,t:r.tc,v:r.px})}
      out.push({id:"acc",v:{cur:J.cur,acc:J.acc}})}
    for(const k in N.tr||{})out.push({id:"nt:"+k,v:N.tr[k]});
    for(const k in N.day||{})out.push({id:"dy:"+k,v:N.day[k]});
    out.push({id:"cfg",v:{jr:PJ("of_jcfg",null),tags:N.tags||[],demo:acctV()}});
    out.push({id:"live",v:liveV()});
    return out}
  async function post(u,k,it){
    const body=JSON.stringify({k,it});
    const r=await fetch(u+"/j",{method:"POST",headers:{"Content-Type":"text/plain"},body,keepalive:body.length<60000,cache:"no-store"});
    let j=null;try{j=await r.json()}catch(e){}
    if(r.status===403)throw new Error("anahtar geçersiz");
    if(!r.ok||!j||j.ok!==true)throw new Error("kaydedici güncel değil");
  }
  async function sync(force){
    const k=LS("of_jk"),u=url();if(!k||!u||Y.busy)return;
    if(!force&&Date.now()<Y.pause)return;
    const sig=h32((LS("of_jrnl")||"")+"|"+(LS("of_jnote")||"")+"|"+(LS("of_jcfg")||"")+"|"+JSON.stringify(liveV())+"|"+JSON.stringify(acctV()));
    if(sig===Y.sig&&!force)return;
    Y.busy=true;show();
    try{
      const sent=PJ("of_jsent",{})||{},ch=[];
      for(const it of items()){const hv=h32(JSON.stringify(it.v));if(sent[it.id]!==hv){it.h=hv;ch.push(it)}}
      // en fazla ~300 KB'lık parçalar halinde gönder; her başarılı parçadan sonra işaretle
      let i=0;
      while(i<ch.length){const part=[];let sz=0;
        while(i<ch.length&&(part.length===0||sz<300000)&&part.length<1500){const it=ch[i++];sz+=JSON.stringify(it.v).length+60;part.push(it)}
        await post(u,k,part.map(x=>({id:x.id,t:x.t,v:x.v})));
        for(const x of part)sent[x.id]=x.h;
        try{localStorage.setItem("of_jsent",JSON.stringify(sent))}catch(e){}
        Y.n+=part.length}
      Y.sig=sig;Y.ok=Date.now();Y.err="";Y.pause=0;
    }catch(e){Y.err=String(e&&e.message||e);Y.pause=Date.now()+120000}
    finally{Y.busy=false;show()}
  }
  Y.sync=sync;
  // durum satırı: order flow'da Ayarlar → Piyasa, journal'da başlığın altı
  function el(){let s=document.getElementById("jsyS");if(s)return s;
    s=document.createElement("small");s.id="jsyS";s.style.cssText="display:block;color:#8a95a6;font-size:11px;margin:3px 0";
    const nav=document.getElementById("nav"),rec=document.getElementById("recurl"),g=rec&&rec.closest(".grp");
    if(nav&&!rec){s.style.margin="0 0 6px";nav.after(s)}else if(g)g.appendChild(s);else return null;return s}
  function ago(t){const s=Math.round((Date.now()-t)/1000);return s<60?"az önce":s<3600?Math.round(s/60)+" dk önce":Math.round(s/3600)+" sa önce"}
  function show(){const s=el();if(!s)return;
    if(!LS("of_jk")){s.textContent="☁ Claude senkronu kapalı (anahtar yok)";return}
    s.textContent=Y.busy?"☁ Claude'a gönderiliyor…":Y.err?"☁ Claude'a gönderilemedi: "+Y.err+" · 2 dk sonra tekrar":Y.ok?"☁ Claude'a gönderildi · "+ago(Y.ok):"☁ Claude senkronu açık"}
  setTimeout(()=>sync(true),3000);
  setInterval(()=>{if(!document.hidden)sync(false);show()},20000);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)sync(false)});
  addEventListener("pagehide",()=>sync(false));
})();
