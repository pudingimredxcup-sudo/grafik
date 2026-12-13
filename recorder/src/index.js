// xyzflow kaydedici: Hyperliquid defter + işlem akışını 7/24 kaydeder, uygulama açılınca geçmişi verir.
// Her coin için bir Durable Object sürekli bağlı kalır; veriler dakikalık satırlar halinde SQLite'a yazılır.
import { DurableObject } from "cloudflare:workers";

const KEEP_MS = 3 * 24 * 3600 * 1000; // 3 gün sakla
const FINE_MS = 2000, COARSE_MS = 5000, THIN_MS = 15000;
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, OPTIONS", "Cache-Control": "no-store" };
const flat = a => { const o = []; for (const l of a) o.push(+l.px, +(+l.sz).toFixed(5)); return o };

export class Recorder extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.env = env;
    this.sql = ctx.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS m (k INTEGER PRIMARY KEY, tr TEXT, bk TEXT, b15 TEXT)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, val TEXT)");
    const r = [...this.sql.exec("SELECT val FROM kv WHERE key='coin'")];
    this.coin = r.length ? r[0].val : null;
    this.cur = null; this.ws = {}; this.last = {}; this.lastF = 0; this.lastC = 0; this.thin = {}; this.lastClean = 0;
    this.started = Date.now(); this.reconnects = 0; this.nTr = 0; this.busy = null;
  }

  // ---------- dakikalık tampon ----------
  push(kind, t, s) {
    const k = Math.floor(t / 60000);
    if (!this.cur || this.cur.k !== k) {
      this.flush(); this.cur = { k, tr: [], bk: [], b15: [] };
      // yeniden başlatma sonrası aynı dakikanın önceden yazılmış kısmı korunur
      for (const r of this.sql.exec("SELECT tr,bk,b15 FROM m WHERE k=?", k)) {
        if (r.tr) this.cur.tr.push(r.tr); if (r.bk) this.cur.bk.push(r.bk); if (r.b15) this.cur.b15.push(r.b15) }
    }
    if (kind === "T") { this.cur.tr.push(s); return }
    this.cur.bk.push(s);
    const tb = Math.floor(t / THIN_MS);
    if (this.thin[kind] !== tb) { this.thin[kind] = tb; this.cur.b15.push(s) }
  }
  save() {
    const c = this.cur; if (!c || !(c.tr.length || c.bk.length)) return;
    this.sql.exec("INSERT OR REPLACE INTO m (k,tr,bk,b15) VALUES (?,?,?,?)", c.k, c.tr.join(","), c.bk.join(","), c.b15.join(","));
  }
  flush() { this.save(); this.cur = null }

  // ---------- Hyperliquid bağlantısı ----------
  async open(kind, subs) {
    const url = (this.env.HL_WS || "wss://api.hyperliquid.xyz/ws").replace(/^ws/, "http");
    const resp = await fetch(url, { headers: { Upgrade: "websocket" } });
    const ws = resp.webSocket; if (!ws) throw new Error("websocket yok: " + resp.status);
    ws.accept();
    this.ws[kind] = ws; this.last[kind] = Date.now();
    ws.addEventListener("message", ev => this.onMsg(kind, ev.data));
    const drop = () => { if (this.ws[kind] === ws) { this.save(); this.ws[kind] = null; setTimeout(() => this.ensure().catch(() => {}), 2000) } };
    ws.addEventListener("close", drop); ws.addEventListener("error", drop);
    for (const s of subs) ws.send(JSON.stringify({ method: "subscribe", subscription: s }));
  }
  onMsg(kind, data) {
    const t = Date.now(); this.last[kind] = t;
    let m; try { m = JSON.parse(data) } catch (e) { return }
    if (m.channel === "l2Book" && m.data && m.data.levels) {
      const L = m.data.levels; if (!L[0].length || !L[1].length) return;
      if (kind === "fine") { if (t - this.lastF < FINE_MS) return; this.lastF = t;
        this.push("F", t, JSON.stringify(["F", t, flat(L[0]), flat(L[1])])) }
      else { if (t - this.lastC < COARSE_MS) return; this.lastC = t;
        this.push("C", t, JSON.stringify(["C", t, flat(L[0]), flat(L[1])])) }
    } else if (m.channel === "trades" && Array.isArray(m.data)) {
      for (const x of m.data) { this.nTr++;
        this.push("T", t, JSON.stringify(["T", +x.time, +x.px, +(+x.sz).toFixed(5), x.side === "B" ? 1 : 0])) }
    }
  }
  alive(kind) { const w = this.ws[kind]; return !!w && w.readyState === 1 && Date.now() - (this.last[kind] || 0) < 90000 }
  ensure() { if (!this.busy) this.busy = this._ensure().finally(() => { this.busy = null }); return this.busy }
  async _ensure() {
    if (this.coin) {
      const coin = this.coin;
      for (const kind of ["fine", "coarse"]) {
        if (this.alive(kind)) continue;
        try { this.ws[kind] && this.ws[kind].close() } catch (e) {}
        this.ws[kind] = null; this.reconnects++;
        try {
          if (kind === "fine") await this.open("fine", [{ type: "l2Book", coin }, { type: "trades", coin }]);
          else await this.open("coarse", [{ type: "l2Book", coin, nSigFigs: 4 }]);
          this.err = null;
        } catch (e) { this.err = String(e) }
      }
    }
    const a = await this.ctx.storage.getAlarm(); if (a == null) await this.ctx.storage.setAlarm(Date.now() + 20000);
  }
  async alarm() {
    // dakika değiştiyse tamponu yaz, bağlantıyı canlı tut, eskiyi sil
    if (this.cur && this.cur.k !== Math.floor(Date.now() / 60000)) this.flush(); else this.save();
    for (const w of Object.values(this.ws)) try { w && w.readyState === 1 && w.send('{"method":"ping"}') } catch (e) {}
    if (Date.now() - this.lastClean > 3600000) { this.lastClean = Date.now(); this.sql.exec("DELETE FROM m WHERE k < ?", Math.floor((Date.now() - KEEP_MS) / 60000)) }
    await this.ctx.storage.setAlarm(Date.now() + 20000);
    await this.ensure();
  }

  // ---------- istekler ----------
  async fetch(req) {
    const u = new URL(req.url), coin = u.searchParams.get("coin");
    if (coin && coin !== this.coin) { this.coin = coin; this.sql.exec("INSERT OR REPLACE INTO kv (key,val) VALUES ('coin',?)", coin) }
    await this.ensure();
    if (u.pathname === "/ping") return new Response("ok"); // dakikalık cron: SQL okuması yok
    const H = { ...CORS, "Content-Type": "application/json" };
    if (u.pathname === "/ev") {
      // eski kısım 15 sn'de bir defter (b15), son "detail" kısmı tam defter; işlemlerin hepsi
      const now = Date.now(), from = +u.searchParams.get("from") || now - 4 * 3600000, to = +u.searchParams.get("to") || now;
      const detail = +u.searchParams.get("detail") || now - 25 * 60000;
      const k0 = Math.floor(from / 60000) - 1, k1 = Math.floor(to / 60000) + 1, kd = Math.floor(detail / 60000);
      // step (ms) verilirse eski kısım seyreltilir: her step için bir F ve bir C defteri, işlemler step+yön+fiyat başına toplanır
      const step = +u.searchParams.get("step") || 0, agg = step >= 30000 ? new Map() : null, lastB = {}, c = this.cur;
      const parts = [];
      for (const r of this.sql.exec("SELECT k,tr,bk,b15 FROM m WHERE k>=? AND k<=? ORDER BY k", k0, k1)) {
        if (c && r.k === c.k) continue; // güncel dakika aşağıda tampondan eklenir (çift sayılmasın)
        if (!agg || r.k >= kd) { if (r.tr) parts.push(r.tr); const b = r.k >= kd ? r.bk : r.b15; if (b) parts.push(b); continue }
        try {
          if (r.b15) for (const e of JSON.parse("[" + r.b15 + "]")) { const q = Math.floor(e[1] / step); if (lastB[e[0]] !== q) { lastB[e[0]] = q; parts.push(JSON.stringify(e)) } }
          if (r.tr) for (const e of JSON.parse("[" + r.tr + "]")) {
            const key = Math.floor(e[1] / step) + "|" + e[4] + "|" + e[2], g = agg.get(key);
            if (g) { if (e[1] > g[1]) g[1] = e[1]; g[3] += e[3] } else agg.set(key, ["T", e[1], e[2], e[3], e[4]]) }
        } catch (err) {}
      }
      if (agg) for (const g of agg.values()) { g[3] = +g[3].toFixed(5); parts.push(JSON.stringify(g)) }
      if (c && c.k >= k0 && c.k <= k1) { if (c.tr.length) parts.push(c.tr.join(",")); const b = c.k >= kd ? c.bk : c.b15; if (b.length) parts.push(b.join(",")) }
      return new Response('{"now":' + now + ',"coin":' + JSON.stringify(this.coin) + ',"ev":[' + parts.join(",") + "]}", { headers: H });
    }
    // COUNT(*) tüm tabloyu tarar (her çağrıda ~4300 satır okuma); ayrı MIN/MAX birer satır okur
    const r = [...this.sql.exec("SELECT (SELECT MIN(k) FROM m) a, (SELECT MAX(k) FROM m) b")][0] || {};
    r.n = r.a != null ? r.b - r.a + 1 : 0;
    return new Response(JSON.stringify({
      ver: 2, coin: this.coin, fine: this.alive("fine"), coarse: this.alive("coarse"), trades: this.nTr, reconnects: this.reconnects,
      upMin: Math.round((Date.now() - this.started) / 60000), err: this.err || null,
      from: r.a ? new Date(r.a * 60000).toISOString() : null, to: r.b ? new Date(r.b * 60000).toISOString() : null, minutes: r.n || 0
    }), { headers: H });
  }
}

const coins = env => (env.COINS || "xyz:XYZ100").split(",").map(s => s.trim()).filter(Boolean);
const stub = (env, coin) => env.REC.get(env.REC.idFromName(coin));

export default {
  async fetch(req, env) {
    if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
    const u = new URL(req.url), list = coins(env), coin = u.searchParams.get("coin") || list[0];
    if (!list.includes(coin)) return new Response('{"error":"coin kaydedilmiyor"}', { status: 404, headers: { ...CORS, "Content-Type": "application/json" } });
    u.searchParams.set("coin", coin);
    return stub(env, coin).fetch(new Request(u.toString(), req));
  },
  // her dakika: kaydedici uyanık ve bağlı mı
  async scheduled(ev, env, ctx) {
    for (const coin of coins(env)) ctx.waitUntil(stub(env, coin).fetch("https://rec/ping?coin=" + encodeURIComponent(coin)));
  }
};
