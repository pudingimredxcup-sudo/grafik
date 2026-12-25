"use strict";
/* ===== g52: momentum şeridi (her görünümde: Temiz, Detaylı, footprint, ısı haritası; hacmin üstünde ince şerit) =====
   M = şimdiki fiyat / "süre" önceki fiyat − 1. Çubuk yukarı: fiyat o süre öncesine göre yüksek, aşağı: düşük.
   Canlı renk = momentum güçleniyor, soluk renk = zayıflıyor, gri = yatay (tipik hareketin yarısından az).
   Çubuk boyu son 24 saatin tipik hareketine göredir; noktalı çizgiler ±1 tipik hareket. Sağdaki sayı M'nin kendisidir.
   Süre: Ayarlar > Görünüm > Momentum. Otomatik: 10 dk pencerede 3 dk, 1 saatte 15 dk, 4 saatte 1 saat, 24 saatte 4 saat.
   Bu bir durum göstergesidir, sinyal değil: Mayıs–Kasım 2026 dakikalık verisinde "güçleniyor" ve "zayıflıyor" sonrası
   aynı süre içinde fiyatın o yönde gitme oranı yaklaşık yarıydı (Nasdaq ve altın, 5–60 dk). Bu yüzden ses ve bildirim yok. */
const MO={S:null,k:0,at:0,g:0,b0:0,P:[],typ:0,r:null,H:46};
(function(){
  const l=document.createElement("label");
  l.innerHTML='Momentum <select id="moS"><option value="auto" selected>Otomatik</option><option value="5">5 dk</option><option value="15">15 dk</option><option value="30">30 dk</option><option value="60">1 saat</option><option value="240">4 saat</option><option value="0">Kapalı</option></select>';
  $("vcM").closest("label").after(l);const el=$("moS");
  try{const v=localStorage.getItem("of_mo");if(v&&el.querySelector('option[value="'+v+'"]'))el.value=v}catch(e){}
  el.addEventListener("change",()=>{try{localStorage.setItem("of_mo",el.value)}catch(e){}MO.at=0;drawSig=""});
})();
function moOn(){return $("moS").value!=="0"}
function moLook(span){const v=$("moS").value;if(v!=="auto")return +v*60000;
  let b=1;for(const m of [1,3,5,15,30,60,240])if(Math.abs(Math.log(m*300000/span))<Math.abs(Math.log(b*300000/span)))b=m;return b*60000}
const _vcH51=vcH;
vcH=function(H,p){const r=_vcH51(H,p);return moOn()?[r[0]+MO.H,r[1]]:r};
// fiyat ızgarası: her adımın son fiyatı; boşluk süreden uzunsa boş kalır
function moGrid(look){
  const pn=performance.now();if(MO.S===S&&MO.k===look&&pn-MO.at<1000)return;
  const g=Math.max(4000,Math.min(60000,Math.round(look/15))),C=S.cols;MO.S=S;MO.k=look;MO.at=pn;MO.g=g;MO.P=[];MO.typ=0;if(!C.length)return;
  const b0=MO.b0=Math.floor(C[0].t/g),P=MO.P;
  for(const k of C){const p=k.hist?k.px:k.bb!=null&&k.ba!=null?(k.bb+k.ba)/2:null;if(p!=null)P[Math.floor((k.hist?k.t-1:k.t)/g)-b0]=p}
  let last=null,li=0;const mx=Math.max(look,300000)/g;
  for(let i=0;i<P.length;i++){if(P[i]!=null){last=P[i];li=i}else P[i]=i-li<=mx?last:null}
  const n=Math.round(look/g),a=[],st=Math.max(1,Math.floor(Math.min(P.length,86400000/g)/1500));
  for(let i=Math.max(n,P.length-Math.round(86400000/g));i<P.length;i+=st)if(P[i]&&P[i-n])a.push(Math.abs(P[i]/P[i-n]-1));
  if(a.length>=20){a.sort((x,y)=>x-y);MO.typ=Math.max(a[a.length>>1],2*S.tick/last)}
}
function moAt(t){const i=Math.min(MO.P.length-1,Math.floor(t/MO.g)-MO.b0),n=Math.round(MO.k/MO.g);return i>=n&&MO.P[i]&&MO.P[i-n]?MO.P[i]/MO.P[i-n]-1:null}
function moAvg(t,d){let s=0,n=0;for(let q=0;q<4;q++){const m=moAt(t-d*q/4);if(m!=null){s+=m;n++}}return n?s/n:null}
// her mum için: momentum, yön ve güçleniyor (1) / zayıflıyor (−1) / yatay (0); küçük oynamalarda önceki durum korunur
function moList(t0,now,TF){
  const out=[],d=MO.k/5,ty=MO.typ;let st=0,sg=0;if(!ty)return out;
  for(let b=Math.floor(t0/TF)-6;b*TF<now;b++){const te=Math.min((b+1)*TF-1,now),m=moAt(te),s=moAvg(te,d),p=moAvg(te-d,d);if(m==null||s==null)continue;
    const z=m/ty,sn=m>0?1:-1;
    if(Math.abs(z)<(st===0?.55:.45))st=0;
    else{const gr=p==null?0:(s-p)/ty*sn;if(sn!==sg||st===0)st=gr>=0?1:-1;else if(gr>.2)st=1;else if(gr<-.2)st=-1}
    sg=sn;out.push({b,m,z,st,sn})}
  return out;
}
function moDraw(R,TF,bw,cw){
  const {W,HH,PW,x,t0,now,span}=R,H=MO.H,yc=HH+H/2+7,hh=H/2-8;
  ctx.fillStyle="#26262c";ctx.fillRect(0,HH,W,1);
  const look=moLook(span);moGrid(look);const L=moList(t0,now,TF),e=L[L.length-1];MO.r=e||null;
  let mx=1.5;for(const q of L)if((q.b+1)*TF>=t0)mx=Math.max(mx,Math.min(4,Math.abs(q.z)));
  ctx.save();ctx.beginPath();ctx.rect(0,HH+1,PW,H-1);ctx.clip();
  ctx.fillStyle="rgba(140,144,156,.35)";ctx.fillRect(0,yc-.5,PW,1);
  ctx.strokeStyle="rgba(140,144,156,.28)";ctx.lineWidth=1;ctx.setLineDash([1.5,4]);ctx.beginPath();for(const s of [-1,1]){const Y=Math.round(yc+s*hh/mx)+.5;ctx.moveTo(0,Y);ctx.lineTo(PW,Y)}ctx.stroke();ctx.setLineDash([]);
  for(const q of L){let X=x(q.b*TF+TF/2);if(X<-cw||X>PW+cw)continue;X=Math.min(X,PW-bw/2-.5);
    const h=Math.max(1,Math.min(mx,Math.abs(q.z))/mx*hh),c=q.z>0?TZ.U:TZ.D;
    ctx.fillStyle=q.st===0?"rgba(140,144,156,.55)":"rgba("+c+","+(q.st>0?.95:.38)+")";ctx.fillRect(X-bw/2,q.z>0?yc-h:yc,bw,h)}
  ctx.restore();
  const lab=look>=3600000?look/3600000+" sa":look/60000+" dk";ctx.textAlign="left";ctx.font="10.5px system-ui";
  const s="Momentum "+lab;tzText(s,6,HH+13,"#8d8f98");
  if(!e){tzText("veri birikiyor",12+ctx.measureText(s).width,HH+13,"#8d8f98");return}
  const w=ctx.measureText(s).width,c=e.st===0?"#a4a7b0":"rgb("+(e.sn>0?TZ.U:TZ.D)+")";ctx.font="bold 11px system-ui";
  tzText(e.st===0?"yatay":(e.sn>0?"↑ yukarı, ":"↓ aşağı, ")+(e.st>0?"güçleniyor":"zayıflıyor"),12+w,HH+13,c);
  ctx.fillStyle=c;const v=Math.abs(e.m*100).toFixed(2);ctx.fillText((v==="0.00"?"":e.m>0?"+":"−")+v+"%",PW+6,yc+4);
}
const _tzVol51=tzVol;
tzVol=function(R,TF,A,dir,bw,cw){
  if(!moOn()||R.VH<=MO.H+20)return _tzVol51(R,TF,A,dir,bw,cw);
  try{moDraw(R,TF,bw,cw)}catch(e){console.error("MO",e)}
  _tzVol51({...R,HH:R.HH+MO.H,VH:R.VH-MO.H},TF,A,dir,bw,cw);
};
// eski çizim (Detaylı, footprint, ısı haritası): alt paneller şerit kadar aşağıdan başlar
const _dp10_52=drawPart10,_dp11_52=drawPart11;
function moShift(R,f){const {HH,VH}=R,r={...R,HH:HH+MO.H,VH:VH-MO.H};f(r);Object.assign(R,r,{HH,VH})}
drawPart10=function(R){
  if(!moOn()||R.VH<=MO.H+20)return _dp10_52(R);
  moShift(R,_dp10_52);
  try{const {W,HH,PW,span,x}=R,TF=ocTF(span,PW),cw=x(TF)-x(0);
    ctx.save();ctx.setLineDash([]);ctx.globalAlpha=1;ctx.fillStyle="#07090e";ctx.fillRect(0,HH,W,MO.H);moDraw(R,TF,Math.max(1.5,Math.min(14,cw*.7)),cw);ctx.restore()}catch(e){console.error("MO",e)}
};
drawPart11=function(R){if(!moOn()||R.VH<=MO.H+20)return _dp11_52(R);moShift(R,_dp11_52)}; const _dPrep53=drawPrep;drawPrep=function(R){const ok=_dPrep53(R),c=$("ecCard");if(ok&&c){const b=R.VH+R.CH+R.TA+6+"px";if(c.style.bottom!==b)c.style.bottom=b}return ok};   // giriş adayı kartı momentum ve hacmin üstünde durur
