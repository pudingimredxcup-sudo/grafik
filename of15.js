"use strict";
/* ================= sembol değiştirme ================= */
function loadThr(){let th={};try{th=JSON.parse(localStorage.getItem("of_thr_"+SYMB)||"{}")}catch(e){}
  $("bigThr").value=th.big||0;$("wallThr").value=th.wall||0}
function saveThr(){try{localStorage.setItem("of_thr_"+SYMB,JSON.stringify({big:+$("bigThr").value||0,wall:+$("wallThr").value||0}))}catch(e){}}
function setSym(s,init){
  if(!SYM[s])s="US100";
  const was=init?null:S.mode;
  SYMB=s;$("sym").value=s;$("coin").value=SYM[s].hl;document.title=SYM[s].title;
  $("xgrp").style.display=s==="XAUUSD"?"":"none";
  loadThr();loadChartDrawings();const fpo=$("view").querySelector('option[value="fp"]');if(fpo){fpo.hidden=fpo.disabled=s==="XAUUSD";if(s==="XAUUSD"&&$("view").value==="fp"){$("view").value="map";FP.ver=-1;HM.dirty=true}}
  if(init)return;
  try{localStorage.setItem("of_sym",s);const st=JSON.parse(localStorage.getItem("gx_settings")||"{}");st.sym=s;localStorage.setItem("gx_settings",JSON.stringify(st))}catch(e){}
  if(was==="replay")exitReplay(false);
  if(was==="live"||was==="demo"){stopAll();if(was==="live")openLive(true);else startDemo()}
  else if(was!=="replay"){S=freshState();resetView();setStatus(s+" seçildi. \"Bağlan\"a bas.","")}
}
(()=>{
  try{const x=JSON.parse(localStorage.getItem("of_xau")||"{}");if(x.src)$("xsrc").value=x.src;if(x.row)$("xrow").value=x.row}catch(e){}
  const saveX=()=>{try{localStorage.setItem("of_xau",JSON.stringify({src:$("xsrc").value,row:$("xrow").value}))}catch(e){}};
  $("xsrc").onchange=()=>{saveX();BN.fallback=false;if(S.mode==="live"&&SYMB==="XAUUSD")openLive(true)};
  $("xrow").onchange=()=>{saveX();if(S.mode==="live"&&srcFor()==="bn")openLive(true)};
  $("sym").onchange=()=>setSym($("sym").value,false);
  $("bigThr").addEventListener("change",saveThr);$("wallThr").addEventListener("change",saveThr);
  /* "Tüm veri" seans hesabı değildir: kalıcı saklanmaz, sonraki açılışta Günlük gelir. g28: eski kayıtlı seçim bir kez Günlük'e döner */
  try{let p=localStorage.getItem("of_pstart");if(!localStorage.getItem("of_ps28")){localStorage.setItem("of_ps28","1");if(p&&p!=="day"){p=null;localStorage.removeItem("of_pstart")}}if(p==="all")p=null;if(p&&$("pstart").querySelector('option[value="'+p+'"]'))$("pstart").value=p;$("recurl").value=localStorage.getItem("of_rec")||""}catch(e){}const relive=()=>{if(S.mode==="live")openLive(true);else if(S.mode==="demo")startDemo()};const hs=$("hist");if(hs){try{const h=localStorage.getItem("of_hist");if(h&&hs.querySelector('option[value="'+h+'"]'))hs.value=h}catch(e){}HIST_MS=(+hs.value||4)*3600000;hs.onchange=()=>{try{localStorage.setItem("of_hist",hs.value)}catch(e){}HIST_MS=(+hs.value||4)*3600000;relive()}}$("pstart").onchange=()=>{try{const v=$("pstart").value;if(v==="all")localStorage.removeItem("of_pstart");else localStorage.setItem("of_pstart",v)}catch(e){}relive()};$("recurl").onchange=()=>{try{localStorage.setItem("of_rec",$("recurl").value.trim())}catch(e){}relive()};setSym(SYMB,true);for(const [v,l] of [[3600,"1 sa"],[14400,"4 sa"],[86400,"24 sa"],[259200,"3 gün"]]){const o=document.createElement("option");o.value=v;o.textContent=l;$("win").insertBefore(o,$("winx"))}const saveNow=()=>{if(S.mode!=="live"||!S.ready||REC.ev.length<20)return;const cut=Date.now()-SAVE_MS;let i=0;while(i<REC.ev.length&&REC.ev[i][1]<cut)i++;idbPut("live:"+REC.coin,{coin:REC.coin,last:Date.now(),ev:REC.ev.slice(i)}).catch(()=>{})};let hidAt=0;const dead=()=>!wsF||wsF.readyState>1||BN.retryVis||Date.now()-lastRx>(srcFor()==="bn"?5000:15000);document.addEventListener("visibilitychange",()=>{if(document.hidden){hidAt=Date.now();saveNow();return}if(S.mode!=="live"||userStop)return;const away=hidAt?Date.now()-hidAt:0;if(away>5000&&srcFor()!=="bn"&&recUrl()){BN.retryVis=false;openLive(true);return}setTimeout(()=>{if(document.hidden||S.mode!=="live"||userStop||!dead())return;BN.retryVis=false;openLive(away>120000)},2000)});setInterval(()=>{if(!document.hidden&&S.mode==="live"&&!userStop&&dead()&&Date.now()-lastRx>(srcFor()==="bn"?8000:25000)){BN.retryVis=false;setStatus("Veri durdu, yeniden bağlanıyor...","err");openLive(false)}},4000);addEventListener("pagehide",saveNow);setTimeout(()=>{if(S.mode==null&&!RP.on)openLive(true)},400);
})();
