"use strict";
/* ===== g34: üstte delta =====
   Üst şerit: içinde bulunulan mumun deltası (alışlar − satışlar) ve delta yüzdesi (delta / hacim). Varsayılan 5 dk.
   Altında ince delta şeridi: her mumun deltası, grafikle aynı zaman hizasında. Renk koyuluğu delta yüzdesidir:
   koyu yeşil = alıcı baskın, koyu kırmızı = satıcı baskın, soluk = dengeli. Hücreye dokununca saat, delta, yüzde, alış ve satış yazar.
   Süre: Ayarlar > Görünüm > Delta şeridi (Otomatik: pencereye göre sayı sığacak en kısa süre). */
const DS={tf:0,key:"",at:0,L:[],tip:null,tipAt:0,S:null},DS_TF=[5,10,15,30,60,120,300,600,900,1800,3600,7200,14400,28800],DS_B=5000;
(function(){
  const at=$("side").closest("label"),l=document.createElement("label");
  l.innerHTML='Delta şeridi <select id="dlt"><option value="auto" selected>Otomatik</option><option value="60">1 dk</option><option value="300">5 dk</option><option value="900">15 dk</option><option value="0">Kapalı</option></select>';
  at.before(l);const el=$("dlt");
  try{const v=localStorage.getItem("of_dlt");if(v!=null&&el.querySelector('option[value="'+v+'"]'))el.value=v}catch(e){}
  const ap=()=>{$("dS").hidden=el.value==="0";DS.key="";DS.tip=null;drawSig=""};
  el.addEventListener("change",()=>{try{localStorage.setItem("of_dlt",el.value)}catch(e){}ap()});ap();
})();
// 5 saniyelik alış/satış toplamları: CVD ile aynı işlemlerden
const _onTrade34=onTrade;
onTrade=function(t,px,sz,buy){
  _onTrade34(t,px,sz,buy);
  const M=S.d5||(S.d5=new Map()),k=Math.floor(t/DS_B),e=M.get(k);
  if(e)e[buy?0:1]+=sz;else{M.set(k,buy?[sz,0]:[0,sz]);if(M.size>25000)M.delete(M.keys().next().value)}
};
function dsSum(a,b){let B=0,s=0;const M=S.d5;if(M)for(let k=Math.floor(a/DS_B);k*DS_B<b;k++){const e=M.get(k);if(e){B+=e[0];s+=e[1]}}return {b:B,s,d:B-s,v:B+s}}
function dsNum(d){const a=Math.abs(d);return a<.05?"0":(d>0?"+":"−")+(a>=1e3?fmt(a):a>=10?a.toFixed(0):a.toFixed(1))}
function dsPct(q){return q.v>0?(q.d>0?"+":q.d<0?"−":"")+Math.abs(q.d/q.v*100).toFixed(0)+"%":""}
function dsLab(s){return s<60?s+" sn":s<3600?s/60+" dk":s/3600+" sa"}
function dsOff(TF){if(TF<3600000)return 0;const s=sessStart(NOW());return isFinite(s)?s%TF:0}   // saatlik ve üstü hücreler oturum başından sayılır
function dsTF(R){const v=$("dlt").value;if(v!=="auto")return +v;
  const need=R.span/1000*36/Math.max(1,R.PW);return DS_TF.find(t=>t>=need)||DS_TF[DS_TF.length-1]}
function dsDraw(R){
  const el=$("dS");if(el.hidden)return;
  const W=el.clientWidth,H=el.clientHeight,dpr=Math.min(2.5,window.devicePixelRatio||1),c=el.getContext("2d");
  if(el.width!==Math.round(W*dpr)||el.height!==Math.round(H*dpr)){el.width=Math.round(W*dpr);el.height=Math.round(H*dpr)}
  c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle="#07090e";c.fillRect(0,0,W,H);
  if(!R||!R.x||!S.d5)return;
  const {PW,x,t0,now}=R,tf=dsTF(R),TF=tf*1000,O=dsOff(TF),b0=Math.floor((t0-O)/TF),pn=performance.now(),key=tf+"|"+S.trVer+"|"+b0+"|"+O;
  if(DS.S!==S||DS.tf!==tf||(DS.key!==key&&pn-DS.at>200)){DS.S=S;DS.tf=tf;DS.key=key;DS.at=pn;DS.L=[];
    for(let t=b0*TF+O;t<=now;t+=TF){const q=dsSum(t,t+TF);if(q.v>0){q.t=t;DS.L.push(q)}}}
  c.textBaseline="middle";c.textAlign="center";const M=H/2+.5;
  if(DS.tip&&pn-DS.tipAt<6000){
    const q=dsSum(DS.tip.t,DS.tip.t+DS.tip.w),T=[[hhmmss(DS.tip.t).slice(0,DS.tip.w<60000?8:5)+" · "+dsLab(DS.tip.w/1000),"#9aa6b5"],["Δ "+dsNum(q.d)+"  "+dsPct(q),q.d>=0?"#26d66a":"#ff4258"],["Alış "+fmt(q.b),"#e4e9f1"],["Satış "+fmt(q.s),"#e4e9f1"]];
    c.textAlign="left";c.font="bold 11.5px system-ui";let X=10;for(const [s,k] of T){c.fillStyle=k;c.fillText(s,X,M);X+=c.measureText(s).width+14}
    return}
  c.save();c.beginPath();c.rect(0,0,PW,H);c.clip();c.font="bold 10.5px system-ui";
  for(const q of DS.L){
    const X0=Math.max(-40,x(q.t)),X1=Math.min(PW,x(q.t+TF)),w=X1-X0-1.5;if(X1<=0||w<=0)continue;
    const p=Math.min(1,Math.abs(q.d)/q.v/.6),up=q.d>=0;
    c.fillStyle="rgba("+(up?"38,214,106":"255,66,88")+","+(.13+.55*p).toFixed(2)+")";
    c.beginPath();if(c.roundRect)c.roundRect(X0+.75,2.5,w,H-5,3);else c.rect(X0+.75,2.5,w,H-5);c.fill();
    const s=dsNum(q.d),a=Math.max(0,X0),mw=c.measureText(s).width;if(X1-a>=mw+4){c.fillStyle="#fff";c.fillText(s,(a+X1)/2,M)}
  }
  c.restore();
  c.textAlign="left";c.font="10.5px system-ui";c.fillStyle="#8b95a5";c.fillText("Delta "+dsLab(tf),PW+6,M);
}
const _draw34=draw;
draw=function(dt){CURR=null;_draw34(dt);try{dsDraw(CURR)}catch(e){console.error(e)}};
// dokunulan mumun ayrıntısı 6 sn görünür; tekrar dokununca kapanır
$("dS").addEventListener("click",e=>{
  if(DS.tip&&performance.now()-DS.tipAt<6000){DS.tip=null;drawSig="";return}
  const R=CURR;if(!R||!R.x||!DS.tf)return;const X=e.clientX-$("dS").getBoundingClientRect().left;if(X>R.PW)return;
  const t=R.now-(R.PW-X)/R.PW*R.span,TF=DS.tf*1000,O=dsOff(TF),k=Math.floor((t-O)/TF)*TF+O;
  if(dsSum(k,k+TF).v>0){DS.tip={t:k,w:TF};DS.tipAt=performance.now();drawSig=""}
});
// üst şerit: içinde bulunulan mum (Otomatik'te 5 dk; süre seçiliyse o süre)
const _uTop34=uTop;
uTop=function(){
  _uTop34();
  const v=+$("dlt").value,tf=v>0?v:300,n=NOW(),t=Math.floor(n/(tf*1000))*tf*1000,q=dsSum(t,n+1),C=$("uDl").children,ok=S.d5!=null;
  uSet(C[0],"Delta "+dsLab(tf));uSet(C[1],ok?dsNum(q.d):"—");C[1].className=!ok||!q.v?"":q.d>=0?"pos":"neg";uSet(C[2],ok?dsPct(q):"");
};
uTop();
