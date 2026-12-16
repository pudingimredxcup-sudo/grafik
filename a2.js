'use strict';
// ---------- data ----------
const SOURCES = {
  XAUUSD: [ {name:'Binance XAUUSDT', kind:'binance', sym:'XAUUSDT'}, {name:'Hyperliquid xyz:GOLD', kind:'hl', sym:'xyz:GOLD'} ],
  US100:  [ {name:'Hyperliquid xyz:XYZ100', kind:'hl', sym:'xyz:XYZ100'} ],
};
function mk(ms, o, h, l, c, v, tb){
  const off = +S.off[S.sym] || 0;
  // UTC clock by default (same as the TradingView chart); 'local' shows phone time
  return { time: Math.round(ms/1000) - (S.tz==='local' ? new Date(ms).getTimezoneOffset()*60 : 0), open:+o+off, high:+h+off, low:+l+off, close:+c+off, vol:+v||0, tb: tb==null ? null : +tb };
}
async function fetchHist(src, iv, count){
  let rows;
  if(src.kind === 'binance'){
    const r = await fetch(`https://fapi.binance.com/fapi/v1/klines?symbol=${src.sym}&interval=${iv}&limit=${count}`);
    const j = await r.json();
    if(!Array.isArray(j)) throw new Error(j.msg || ('HTTP '+r.status));
    rows = j.map(k => mk(k[0], k[1], k[2], k[3], k[4], k[5], k[9]));
  } else {
    const end = Date.now(), start = end - count*tfSec*1000;
    const r = await fetch('https://api.hyperliquid.xyz/info', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({type:'candleSnapshot', req:{coin:src.sym, interval:iv, startTime:start, endTime:end}})});
    const j = await r.json();
    if(!Array.isArray(j)) throw new Error((j && (j.error||j.msg)) || ('HTTP '+r.status));
    rows = j.map(c => mk(c.t, c.o, c.h, c.l, c.c, c.v, null));
  }
  if(!rows.length) throw new Error('boş yanıt');
  const m = new Map(); rows.forEach(b => m.set(b.time, b));
  return [...m.values()].sort((a,b)=>a.time-b.time);
}

let bars = [], tfSec = 900, src = null, lastUpdate = null, liveOk = false;
let lastMsg = 0; // son canlı mumun geldiği an: bağlantı açık görünse de veri gelmiyorsa yedek yenileme çalışır
let ws = null, reconnectT = null, pollT = null, pingT = null, emaT = null;
function stopLive(){
  clearTimeout(reconnectT); clearInterval(pollT); clearInterval(pingT); liveOk = false;
  if(ws){ ws.onclose = ws.onmessage = ws.onerror = null; try{ ws.close(); }catch(e){} ws = null; }
}
function applyBar(b){
  const last = bars[bars.length-1];
  if(!last || b.time < last.time) return;
  if(b.time === last.time) bars[bars.length-1] = b; else bars.push(b);
  series.update(b); updatePx(); lastUpdate = new Date(); dirty = true;
  if(!emaT) emaT = setTimeout(() => { emaT = null; applyEMAs(); }, 1000);
}
function startLive(s, iv, seq){
  stopLive();
  const url = s.kind==='binance' ? `wss://fstream.binance.com/market/ws/${s.sym.toLowerCase()}@kline_${iv}` : 'wss://api.hyperliquid.xyz/ws';
  try{ ws = new WebSocket(url); }catch(e){ ws = null; }
  if(ws){
    ws.onopen = () => {
      if(s.kind==='hl'){ ws.send(JSON.stringify({method:'subscribe', subscription:{type:'candle', coin:s.sym, interval:iv}})); pingT = setInterval(() => { try{ ws.send('{"method":"ping"}'); }catch(e){} }, 30000); }
      fillGap(s, iv, seq);
    };
    ws.onmessage = ev => {
      if(seq !== loadSeq) return;
      let m; try{ m = JSON.parse(ev.data); }catch(e){ return; }
      if((m.e==='kline' && m.k) || (m.channel==='candle' && m.data)){ lastMsg = Date.now(); liveOk = true; }
      if(m.e==='kline' && m.k) applyBar(mk(m.k.t, m.k.o, m.k.h, m.k.l, m.k.c, m.k.v, m.k.V));
      else if(m.channel==='candle' && m.data){
        const list = Array.isArray(m.data) ? m.data : [m.data];
        for(const d of list) if(d.s===s.sym && d.i===iv) applyBar(mk(d.t, d.o, d.h, d.l, d.c, d.v, null));
      }
      showDataStatus();
    };
    ws.onclose = () => { liveOk = false; markGap(); clearInterval(pingT); if(seq===loadSeq){ showDataStatus(); reconnectT = setTimeout(() => startLive(s, iv, seq), 5000); } };
  }
  // REST fallback while the socket is down
  pollT = setInterval(() => {
    if(liveOk && Date.now() - lastMsg > 40000){ liveOk = false; showDataStatus(); }
    if(!liveOk || gapT!=null) fillGap(s, iv, seq);
  }, 15000);
}
// son mumdan bugüne eksik mumları tamamlar (kopma, telefon kilidi, yedek yenileme); görünüm yerinde kalır
let gapBusy = 0, gapT = null; // gapT: kopmadan önceki son mum; doldurma başarılı olana kadar saklanır
const markGap = () => { if(gapT==null && bars.length) gapT = bars[bars.length-1].time; };
async function fillGap(s, iv, seq){
  markGap();
  if(!bars.length || document.hidden || seq!==loadSeq || gapBusy===seq) return;
  const nowT = mk(Date.now(), 0, 0, 0, 0, 0, null).time, n = Math.min(1500, Math.max(3, Math.ceil((nowT - gapT)/tfSec) + 3));
  gapBusy = seq;
  try{
    const nb = await fetchHist(s, iv, n); if(seq!==loadSeq) return;
    const m = new Map(bars.map(b => [b.time, b])), end = bars[bars.length-1].time;
    let old = false;
    for(const b of nb){ const p = m.get(b.time); if(p && b.vol < p.vol) continue; if(b.time < end && !(p && p.close===b.close && p.high===b.high && p.low===b.low && p.vol===b.vol)) old = true; m.set(b.time, b); }
    if(old){ bars = [...m.values()].sort((a,b) => a.time-b.time); series.setData(bars); applyEMAs(); updatePx(); dirty = true; }
    else nb.forEach(b => { if(m.get(b.time) === b) applyBar(b); });
    gapT = null; lastUpdate = new Date(); showDataStatus();
  }catch(e){} finally{ if(gapBusy===seq) gapBusy = 0; }
}
let loadSeq = 0;
async function load(){
  const seq = ++loadSeq;
  stopLive();
  tfSec = TFS.find(x=>x[0]===S.tf)[2];
  document.querySelectorAll('#syms button').forEach(b=>b.classList.toggle('on', b.dataset.sym===S.sym));
  setStatus('Yükleniyor…');
  let got = null, errs = [];
  for(const s of SOURCES[S.sym]){
    try{ got = await fetchHist(s, S.tf, 1500); src = s; break; }
    catch(e){ errs.push(s.name+': '+e.message); }
  }
  if(seq !== loadSeq) return;
  drawings = store.get('draw_'+S.sym, []); sel = null; pending = null;
  if(!got){
    bars = []; series.setData([]); applyEMAs(); updatePx(); src = null;
    setMode('cursor');
    const netBlocked = errs.every(e => /fetch|network|load failed|NetworkError/i.test(e));
    setStatus(netBlocked
      ? 'İnternete bağlanılamadı. Claude uygulamasının dosya önizlemesi internete izin vermez: dosyayı indirip Chrome ile aç. Chrome\'daysan bağlantını kontrol edip ⟳ bas.'
      : 'Veri alınamadı, ⟳ ile tekrar dene — ' + errs.join(' | '), true);
    dirty = true; return;
  }
  bars = got; gapT = null; lastUpdate = new Date();
  series.setData(bars); applyEMAs(); updatePx();
  chart.timeScale().setVisibleLogicalRange({from: Math.max(0,bars.length-120), to: bars.length+10});
  setMode('cursor');
  showDataStatus();
  startLive(src, S.tf, seq);
  dirty = true;
}
function showDataStatus(){
  if(!src || mode!=='cursor' || sel) return;
  const t = lastUpdate ? lastUpdate.toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit',second:'2-digit',timeZone: S.tz==='local' ? undefined : 'UTC'})+(S.tz==='local'?'':' UTC') : '';
  const off = +S.off[S.sym] ? ` · fark ${S.off[S.sym] > 0 ? '+' : ''}${S.off[S.sym]}` : '';
  setStatus(`${src.name} · ${TFS.find(x=>x[0]===S.tf)[1]} · ${liveOk ? '● canlı' : '○ 15 sn yenileme'} · ${t}${off}`);
}
let hidT = 0;
document.addEventListener('visibilitychange', () => {
  if(document.hidden){ hidT = Date.now(); markGap(); return; }
  if(!src || !bars.length){ load(); return; }
  if(liveOk && Date.now() - hidT < 10000 && Date.now() - lastMsg < 15000) return;
  // uzun süre arka planda kaldıysa soket ölü olabilir: yenisi açılır, aradaki mumlar tamamlanır
  startLive(src, S.tf, loadSeq); fillGap(src, S.tf, loadSeq);
});
