"use strict";
function startReplay(rec){
  if(!rec||!rec.ev||rec.ev.length<10){setStatus("Oynatılacak kayıt yok. Önce Bağlan ya da Demo ile veri topla.","err");return}
  userStop=true;closeAll();if(demoT){clearInterval(demoT);demoT=null}
  RP.ev=rec.ev.slice().sort((a,b)=>a[1]-b[1]);RP.t0=RP.ev[0][1];RP.t1=RP.ev[RP.ev.length-1][1];
  RP.on=true;RP.playing=true;RP.speed=+$("rspd").value;replayReset();
  // ilk 15 saniyeyi sessizce yükle ki ekran boş başlamasın
  SILENT=true;advanceTo(Math.min(RP.t1,RP.t0+15000));SILENT=false;
  $("rbar").classList.add("open");$("rpp").textContent="⏸";$("go").textContent="Bağlan";
  setStatus("TEKRAR OYNATMA: "+(rec.coin||"")+" "+hhmmss(RP.t0)+"–"+hhmmss(RP.t1),"rep");
}
function replayTick(dt){
  if(!RP.playing)return;
  const T=Math.min(RP.t1,RP.clock+dt*RP.speed);
  // hızlı oynatmada çok sayıda olay sesi üst üste binmesin
  SILENT=RP.speed>10;advanceTo(T);SILENT=false;
  if(T>=RP.t1){RP.playing=false;$("rpp").textContent="▶"}
}
function seekTo(T){
  SILENT=true;
  if(T<RP.clock)replayReset();
  advanceTo(T);SILENT=false;HM.dirty=true;
}
function exitReplay(quiet){
  if(!RP.on)return;RP.on=false;$("rbar").classList.remove("open");
  if(!quiet){S=freshState();resetView();setStatus("Tekrar oynatma kapandı.","")}
}

/* ================= dokunma / yakınlaştırma ================= */
const ptrs=new Map();let lastTap=0,pinch0=null,WINX=null,winHM=0;function winSec(){const s=$("win");return s.value==="x"&&WINX?WINX:+s.value||180} function setWin(sec){WINX=Math.max(10,Math.min(259200,sec));const s=$("win");let o=$("winx");if(!o){o=document.createElement("option");o.id="winx";o.value="x";s.appendChild(o)}o.textContent=WINX<90?Math.round(WINX)+" sn":(WINX<3600?(WINX/60).toFixed(WINX<600?1:0)+" dk":(WINX/3600).toFixed(1)+" sa");s.value="x";FP.ver=-1;if(!winHM||Math.abs(WINX/winHM-1)>0.08){winHM=WINX;HM.dirty=true;GR.ver=-1}}
function markManual(zoom){S.autoZoom=false;if(!zoom)S.autoCenter=false;$("zc").classList.remove("on")}
cvEl.addEventListener("pointerdown",e=>{
  audioInit();
  cvEl.setPointerCapture(e.pointerId);ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,ax:null});
  if(ptrs.size===2){const [a,b]=[...ptrs.values()],dx=Math.abs(a.x-b.x),dy=Math.abs(a.y-b.y),ang=Math.atan2(dy,dx)*180/Math.PI;pinch0={d:Math.hypot(dx,dy),h:S.half,w:winSec(),ax:ang<30?"h":ang>60?"v":"hv"}}
  if(ptrs.size===1){const t=Date.now();if(t-lastTap<300)autoView();lastTap=t}
});
cvEl.addEventListener("pointermove",e=>{
  const p=ptrs.get(e.pointerId);if(!p)return;
  // tek parmak: ilk 8 px'te yön seçilir; dikey = fiyatta kaydır, yatay = zamanda kaydır
  if(ptrs.size===1&&S.tick){
    if(!p.ax){if(Math.hypot(e.clientX-p.sx,e.clientY-p.sy)<8)return;p.ax=Math.abs(e.clientX-p.sx)>Math.abs(e.clientY-p.sy)?"h":"v"}
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    if(p.ax==="v"){if(dy!==0){S.center+=dy/S.rowH*S.tick;S.target=S.center;markManual(false)}}
    else if(dx!==0&&S.msPx)panBy(dx*S.msPx);
  }
  p.x=e.clientX;p.y=e.clientY;
  if(ptrs.size===2&&pinch0){const [a,b]=[...ptrs.values()],d=Math.hypot(a.x-b.x,a.y-b.y);
    if(d>10){const f=pinch0.d/d;if(pinch0.ax!=="h"){S.half=Math.max(6,Math.min(HMAX,pinch0.h*f));markManual(true)}if(pinch0.ax!=="v")setWin(pinch0.w*f)}}
});
const up=e=>{ptrs.delete(e.pointerId);if(ptrs.size<2){if(pinch0&&pinch0.ax!=="v"){HM.dirty=true;GR.ver=-1;FP.ver=-1;winHM=WINX}pinch0=null}};
cvEl.addEventListener("pointerup",up);cvEl.addEventListener("pointercancel",up);
cvEl.addEventListener("wheel",e=>{e.preventDefault();if(e.shiftKey){setWin(winSec()*(e.deltaY>0?1.12:0.89));return}S.half=Math.max(6,Math.min(HMAX,S.half*(e.deltaY>0?1.12:0.89)));markManual(true)},{passive:false});
function liveView(){S.viewT=null;HM.dirty=true;GR.ver=-1;GR.at=0;FP.ver=-1;FP.at=0}
// geçmişe kaydırma: sağa çekince eski veri gelir; en sağa gelince canlıya döner
function panBy(ms){const rn=NOW(),v=(S.viewT!=null?S.viewT:rn)-ms;
  if(v>=rn){if(S.viewT!=null){liveView();if(S.autoZoom&&S.autoCenter)$("zc").classList.add("on")}return}
  const minT=S.firstT!=null?S.firstT+S.msPx*60:rn;S.viewT=Math.max(Math.min(minT,rn),v);$("zc").classList.remove("on");
  if(!(Math.abs(S.viewT-(S.panInv||0))<S.msPx*20)){S.panInv=S.viewT;GR.ver=-1;GR.at=0;FP.ver=-1;FP.at=0}}
function autoView(){S.autoZoom=true;S.autoCenter=true;liveView();$("zc").classList.add("on")}
$("zin").onclick=()=>{S.half=Math.max(6,S.half*0.75);markManual(true)};
$("zout").onclick=()=>{S.half=Math.min(HMAX,S.half*1.33);markManual(true)};
$("zc").onclick=autoView;$("zin").style.display=$("zout").style.display="none";

/* ================= kontroller ================= */
document.addEventListener("click",audioInit,{capture:true});
$("go").onclick=()=>{if(S.mode==="live")stopAll();else openLive(true)};
$("demo").onclick=startDemo;
$("gear").onclick=()=>$("set").classList.toggle("open");
$("bell").onclick=()=>{const L=$("evlog");L.classList.toggle("open");if(L.classList.contains("open"))renderLog()};
const showV=()=>{$("upperV").textContent=$("upper").value+"%";$("lowerV").textContent=$("lower").value+"%";S.thrInit=false;HM.dirty=true};
$("upper").oninput=showV;$("lower").oninput=showV;showV();
$("pal").onchange=()=>buildLUT($("pal").value);
$("bstyle").onchange=()=>SP.clear();
$("win").onchange=()=>{winHM=0;HM.dirty=true;GR.ver=-1;FP.ver=-1};
$("view").onchange=()=>{FP.ver=-1;HM.dirty=true};
$("coarse").onchange=()=>rebuild();
$("vol").oninput=setVol;
$("sndTest").onclick=()=>{audioInit();const seq=[["boUp",0],["boDn",900],["big",1800],["wall",2400],["pull",3000],["abs",3700]];
  for(const [k,d] of seq)setTimeout(()=>{try{SFX[k]()}catch(e){}},d)};
$("rplayBtn").onclick=()=>startReplay({coin:REC.coin,ev:REC.ev});
$("rsave").onclick=()=>{
  if(!REC.ev.length){setStatus("Kaydedilecek veri yok.","err");return}
  const blob=new Blob([JSON.stringify({v:1,coin:REC.coin,start:REC.ev[0][1],ev:REC.ev})],{type:"application/json"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);
  a.download="orderflow-"+(REC.coin||"kayit").replace(/[^a-z0-9]/gi,"_")+"-"+new Date(REC.ev[0][1]).toISOString().slice(0,16).replace(/[:T]/g,"-")+".json";
  document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000);
};
$("rloadBtn").onclick=()=>$("rload").click();
$("rload").onchange=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();
  r.onload=()=>{try{const j=JSON.parse(r.result);startReplay(j)}catch(x){setStatus("Kayıt dosyası okunamadı.","err")}};r.readAsText(f);e.target.value=""};
$("rpp").onclick=()=>{if(RP.clock>=RP.t1){seekTo(RP.t0)}RP.playing=!RP.playing;$("rpp").textContent=RP.playing?"⏸":"▶"};
$("rspd").onchange=()=>{RP.speed=+$("rspd").value};
$("rseek").addEventListener("input",()=>{RP.drag=true;$("rtime").textContent=hhmmss(RP.t0+(RP.t1-RP.t0)*$("rseek").value/1000)});
$("rseek").addEventListener("change",()=>{RP.drag=false;seekTo(RP.t0+(RP.t1-RP.t0)*$("rseek").value/1000)});
$("rexit").onclick=()=>exitReplay(false);
buildLUT("pro");
setInterval(stats,300);
requestAnimationFrame(frame);
