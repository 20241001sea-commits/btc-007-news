/* BTC-007 News — 麻吉大兄弟, one Hyperliquid wallet, separate module (local draft).
   Public Hyperliquid info endpoint, called from the visitor's browser (CORS: *):
   - POST https://api.hyperliquid.xyz/info  clearinghouseState      (perp account value, open positions, unrealized PnL)
   - POST https://api.hyperliquid.xyz/info  spotClearinghouseState  (spot balances)
   - POST https://api.hyperliquid.xyz/info  portfolio               (account value / PnL history: day, week, month, allTime)
   - POST https://api.hyperliquid.xyz/info  userFills               (latest 2000 fills; used to detect fills newer than the snapshot)
   - POST https://api.hyperliquid.xyz/info  candleSnapshot          (K-line)
   Older fills: Hyperliquid only serves roughly the latest 10k fills per request window and this wallet has
   154,085 fills in the retained window, so the per-position history (grouped from every retained fill,
   2026-09-29 15:09 HKT .. 2026-12-10 23:07 HKT) is precomputed into ./data/maji-history.json. */
(() => {
  "use strict";

  const ADDRESS = "0x020ca66c30bec2c4fe3861a94e4db4a498a35872";
  const API = "https://api.hyperliquid.xyz/info";
  const SNAPSHOT = "./data/maji-history.json";
  const POLL_MS = 30000;
  const SYMBOLS = ["HYPE", "ETH", "BTC", "PUMP"];

  const STR = {
    zh: {
      title: "麻吉大兄弟",
      sub: "Hyperliquid 钱包盈亏",
      live: "实时",
      updated: "更新于",
      perf: "交易表现",
      pnlChart: "盈亏曲线",
      priceChart: "开平仓 K 线",
      history: "历史持仓（按开仓到清仓合并）",
      openPos: "当前持仓",
      noOpen: "当前没有持仓。",
      acct: "账户权益",
      upnl: "未实现盈亏",
      allPnl: "累计盈亏",
      perpAllPnl: "合约累计盈亏",
      monthPnl: "近30天盈亏",
      realized: "已实现盈亏",
      fees: "手续费",
      funding: "资金费",
      fundingAll: "资金费（全部）",
      positions: "持仓笔数",
      win: "胜率",
      liqCount: "被强平持仓",
      lastTrade: "最近成交",
      pair: "品种",
      side: "方向",
      openPx: "开仓均价",
      closePx: "平仓均价",
      openT: "开仓时间",
      closeT: "平仓时间",
      size: "平仓数量",
      pnl: "已实现盈亏",
      fee: "手续费",
      net: "扣费后",
      fills: "成交笔数",
      flag: "备注",
      long: "多",
      short: "空",
      loading: "正在读取 Hyperliquid 数据…",
      fail: "暂时无法读取 Hyperliquid 数据",
      legendOpenLong: "开多",
      legendOpenShort: "开空",
      legendClose: "平仓",
      liq: "强平",
      preWindow: "早于可查区间",
      spot: "现货",
      empty: "暂无历史记录",
      range1d: "近1天",
      range3d: "近3天",
      rangeAll: "全部",
      noTrades: "该时段无开平仓",
      klineFail: "K 线数据暂时无法加载，稍后自动重试",
      curveAll: "全部",
      curveMonth: "近30天",
      newerFills: "快照之后有新的成交，历史持仓尚未包含这些成交。",
      defAcct: "账户权益 = 合约账户价值（clearinghouseState.marginSummary.accountValue）+ 现货 USDC。",
      defWindow: "已实现盈亏、手续费、资金费只统计 Hyperliquid 仍保留的成交：",
      defRealized: "已实现盈亏 = 这些成交 closedPnl 之和，不含手续费和资金费；扣费后 = 已实现 − 手续费 + 资金费。",
      defCum: "累计盈亏、合约累计盈亏、近30天盈亏直接取 portfolio 的 pnlHistory 最后一个点（已扣除出入金影响）。",
      defPos: "历史持仓按品种把成交合并：从仓位为 0 开仓到再次回到 0 算一笔；均价按成交量加权。",
      to: "至",
      fillsUnit: "笔成交",
      hkt: "HKT"
    },
    en: {
      title: "麻吉大兄弟",
      sub: "Hyperliquid wallet PnL",
      live: "Live",
      updated: "Updated",
      perf: "Performance",
      pnlChart: "PnL curve",
      priceChart: "Open / close on K-line",
      history: "Position history (grouped open to flat)",
      openPos: "Open positions",
      noOpen: "No open positions.",
      acct: "Account value",
      upnl: "Unrealized PnL",
      allPnl: "All-time PnL",
      perpAllPnl: "Perp all-time PnL",
      monthPnl: "30-day PnL",
      realized: "Realized PnL",
      fees: "Fees",
      funding: "Funding",
      fundingAll: "Funding (all)",
      positions: "Positions",
      win: "Win rate",
      liqCount: "Liquidated",
      lastTrade: "Last fill",
      pair: "Market",
      side: "Side",
      openPx: "Avg open",
      closePx: "Avg close",
      openT: "Opened",
      closeT: "Closed",
      size: "Closed size",
      pnl: "Realized PnL",
      fee: "Fees",
      net: "After fees",
      fills: "Fills",
      flag: "Note",
      long: "Long",
      short: "Short",
      loading: "Loading Hyperliquid data…",
      fail: "Hyperliquid data is unavailable right now",
      legendOpenLong: "Open long",
      legendOpenShort: "Open short",
      legendClose: "Close",
      liq: "Liquidated",
      preWindow: "Pre-window",
      spot: "Spot",
      empty: "No history",
      range1d: "1D",
      range3d: "3D",
      rangeAll: "All",
      noTrades: "No trades in this range",
      klineFail: "K-line data is unavailable right now; retrying automatically",
      curveAll: "All",
      curveMonth: "30D",
      newerFills: "There are fills newer than the snapshot; position history does not include them yet.",
      defAcct: "Account value = perp account value (clearinghouseState.marginSummary.accountValue) + spot USDC.",
      defWindow: "Realized PnL, fees and funding cover only the fills Hyperliquid still retains: ",
      defRealized: "Realized PnL = sum of closedPnl over those fills, excluding fees and funding; after fees = realized − fees + funding.",
      defCum: "All-time PnL, perp all-time PnL and 30-day PnL are the last point of portfolio pnlHistory (deposit/withdrawal adjusted).",
      defPos: "Position history groups fills per market from flat to flat; average prices are size-weighted.",
      to: "to",
      fillsUnit: "fills",
      hkt: "HKT"
    }
  };

  let active = false;
  let built = false;
  let timer = null;
  let inflight = false;
  let status = "loading";
  let updatedAt = 0;
  let perp = null;
  let spot = null;
  let portfolio = null;
  let snap = null;
  let newerFills = false;
  let candles = {};
  let candleIv = {};
  let klineFailed = {};
  let klineInflight = false;
  let symbol = "HYPE";
  let range = "1d";
  let curveRange = "all";
  let priceMarks = [];

  function lang() {
    const l = document.documentElement.lang || "zh";
    if (l.startsWith("en")) return "en";
    return STR[l] ? l : "zh";
  }
  function t(key) {
    const pack = STR[lang()] || STR.zh;
    return pack[key] != null ? pack[key] : (STR.zh[key] != null ? STR.zh[key] : key);
  }
  function root() { return document.getElementById("maji-view"); }
  function num(v) {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  function money(v, digits) {
    const n = num(v);
    if (n == null) return "—";
    const d = digits == null ? 2 : digits;
    const sign = n > 0 ? "+" : "";
    return sign + n.toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d });
  }
  function plain(v) {
    const n = num(v);
    if (n == null) return "—";
    return n.toLocaleString("en-US", { maximumFractionDigits: 2, minimumFractionDigits: 2 });
  }
  function px(v) {
    const n = num(v);
    if (n == null) return "—";
    const a = Math.abs(n);
    const d = a >= 1000 ? 1 : a >= 1 ? 3 : 6;
    return n.toLocaleString("en-US", { maximumFractionDigits: d });
  }
  function size(v) {
    const n = num(v);
    if (n == null) return "—";
    return n.toLocaleString("en-US", { maximumFractionDigits: n >= 1000 ? 0 : 4 });
  }
  function parts(ms) {
    const p = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Hong_Kong", year: "numeric",
      month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false
    }).formatToParts(new Date(ms));
    const o = {};
    p.forEach((x) => { o[x.type] = x.value; });
    return o;
  }
  function when(ms) {
    const n = num(ms);
    if (n == null) return "—";
    const o = parts(n);
    return o.month + "-" + o.day + " " + o.hour + ":" + o.minute;
  }
  function whenY(ms) {
    const n = num(ms);
    if (n == null) return "—";
    const o = parts(n);
    return o.year + "-" + o.month + "-" + o.day + " " + o.hour + ":" + o.minute;
  }
  function dayLabel(ms) {
    const o = parts(ms);
    return o.year.slice(2) + "-" + o.month + "-" + o.day;
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }
  function toneOf(v) {
    const n = num(v);
    if (n == null || n === 0) return "";
    return n > 0 ? "is-up" : "is-down";
  }

  async function info(body) {
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    const to = ctrl ? setTimeout(() => ctrl.abort(), 12000) : null;
    try {
      const res = await fetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: ctrl ? ctrl.signal : undefined
      });
      if (!res.ok) throw new Error("http " + res.status);
      return await res.json();
    } finally {
      if (to) clearTimeout(to);
    }
  }

  function portOf(key) {
    if (!Array.isArray(portfolio)) return null;
    const hit = portfolio.find((x) => Array.isArray(x) && x[0] === key);
    return hit ? hit[1] : null;
  }
  function lastOf(list) {
    return Array.isArray(list) && list.length ? num(list[list.length - 1][1]) : null;
  }

  async function loadSnapshot() {
    if (snap) return snap;
    const res = await fetch(SNAPSHOT, { cache: "no-cache" });
    if (!res.ok) throw new Error("snapshot " + res.status);
    snap = await res.json();
    return snap;
  }

  async function refresh(force = false) {
    if (inflight || (!active && !force) || document.hidden) return;
    inflight = true;
    try {
      const [p, s, pf, snapRes, fills] = await Promise.all([
        info({ type: "clearinghouseState", user: ADDRESS }),
        info({ type: "spotClearinghouseState", user: ADDRESS }).catch(() => null),
        info({ type: "portfolio", user: ADDRESS }),
        loadSnapshot().catch(() => null),
        info({ type: "userFills", user: ADDRESS }).catch(() => null)
      ]);
      perp = p;
      spot = s;
      portfolio = pf;
      if (snapRes) snap = snapRes;
      if (Array.isArray(fills) && fills.length && snap) {
        newerFills = fills.some((f) => Number(f.time) > Number(snap.fillsTo));
      }
      updatedAt = Date.now();
      status = "ok";
      render();
      notifySummary();
    } catch (err) {
      if (!portfolio && !snap) status = "fail";
      render();
      notifySummary();
    } finally {
      inflight = false;
    }
  }

  async function loadCandles(sym) {
    const now = Date.now();
    const iv = range === "all" ? "1h" : "15m";
    let start;
    if (range === "1d") start = now - 26 * 3600e3;
    else if (range === "3d") start = now - 74 * 3600e3;
    else start = (snap ? Number(snap.fillsFrom) : now - 80 * 86400e3) - 6 * 3600e3;
    const d = await info({ type: "candleSnapshot", req: { coin: sym, interval: iv, startTime: Math.floor(start), endTime: now } });
    if (!Array.isArray(d)) throw new Error("candles");
    const list = d.map((k) => ({ t: Number(k.t), o: Number(k.o), h: Number(k.h), l: Number(k.l), c: Number(k.c) }))
      .filter((k) => Number.isFinite(k.t) && [k.o, k.h, k.l, k.c].every((v) => Number.isFinite(v) && v > 0))
      .sort((a, b) => a.t - b.t);
    if (list.length < 2) throw new Error("candles empty");
    candles[sym + ":" + range] = list;
    candleIv[sym + ":" + range] = iv;
  }

  async function refreshKlines() {
    if (!active || document.hidden || klineInflight) return;
    klineInflight = true;
    const key = symbol + ":" + range;
    try {
      await loadSnapshot().catch(() => null);
      await loadCandles(symbol);
      klineFailed[key] = false;
    } catch (err) {
      if (!(candles[key] && candles[key].length)) klineFailed[key] = true;
    } finally {
      klineInflight = false;
      drawPrice();
    }
  }

  function positions() {
    return snap && Array.isArray(snap.positions) ? snap.positions : [];
  }

  function stat(label, value, tone) {
    return '<div class="lx-stat"><span>' + esc(label) + '</span><strong class="' + (tone || "") + '">' + esc(value) + "</strong></div>";
  }

  function flags(p) {
    const out = [];
    if (p.liq) out.push('<span class="lx-badge lx-badge-liq">' + esc(t("liq")) + "</span>");
    if (p.preWindow) out.push('<span class="lx-badge mj-badge-pre">' + esc(t("preWindow")) + "</span>");
    if (p.market === "spot") out.push('<span class="lx-badge mj-badge-pre">' + esc(t("spot")) + "</span>");
    return out.join(" ");
  }

  function render() {
    const box = root();
    if (!box || !built) return;
    if (status === "loading" && !portfolio && !snap) {
      box.innerHTML = '<p class="lx-status">' + esc(t("loading")) + "</p>";
      return;
    }
    if (status === "fail" && !portfolio && !snap) {
      box.innerHTML = '<p class="lx-status">' + esc(t("fail")) + "</p>";
      return;
    }
    const ms = (perp && perp.marginSummary) || {};
    const perpVal = num(ms.accountValue);
    const spotUsdc = spot && Array.isArray(spot.balances)
      ? num((spot.balances.find((b) => b.coin === "USDC") || {}).total) || 0
      : 0;
    const acct = perpVal == null ? null : perpVal + spotUsdc;
    const openList = perp && Array.isArray(perp.assetPositions) ? perp.assetPositions : [];
    const upnl = openList.reduce((a, x) => a + (num(x.position && x.position.unrealizedPnl) || 0), 0);
    const allPnl = lastOf((portOf("allTime") || {}).pnlHistory);
    const perpAll = lastOf((portOf("perpAllTime") || {}).pnlHistory);
    const monthPnl = lastOf((portOf("month") || {}).pnlHistory);
    const pos = positions();
    const wins = pos.filter((p) => Number(p.pnl) > 0).length;
    const liqs = pos.filter((p) => p.liq).length;
    const realized = snap ? num(snap.closedPnl) : null;
    const fees = snap ? num(snap.fees) : null;
    const funding = snap ? num(snap.fundingWindow) : null;
    const fundingAll = snap ? num(snap.fundingAll) : null;
    const short = ADDRESS.slice(0, 6) + "…" + ADDRESS.slice(-4);

    const openHtml = openList.length
      ? '<div class="lx-table-wrap mj-open-table"><table class="lx-table"><thead><tr><th>' + esc(t("pair")) + "</th><th>" + esc(t("side")) + "</th><th>" + esc(t("size")) + "</th><th>" + esc(t("openPx")) + "</th><th>" + esc(t("upnl")) + "</th></tr></thead><tbody>"
        + openList.map((x) => {
          const q = x.position || {};
          const szi = num(q.szi) || 0;
          return "<tr><td>" + esc(q.coin) + '</td><td class="' + (szi >= 0 ? "is-up" : "is-down") + '">' + esc(szi >= 0 ? t("long") : t("short")) + "</td><td>" + esc(size(Math.abs(szi))) + "</td><td>" + esc(px(q.entryPx)) + '</td><td class="' + toneOf(q.unrealizedPnl) + '">' + esc(money(q.unrealizedPnl)) + "</td></tr>";
        }).join("") + "</tbody></table></div>"
      : '<p class="lx-note">' + esc(t("noOpen")) + "</p>";

    const ordered = pos.slice().sort((a, b) => (b.closeT || b.openT) - (a.closeT || a.openT));
    const rows = ordered.map((p) => {
      const sideClass = p.side === "long" ? "is-up" : "is-down";
      
      return "<tr>"
        + "<td>" + esc(p.coin) + "</td>"
        + '<td class="' + sideClass + '">' + esc(p.side === "long" ? t("long") : t("short")) + (flags(p) ? '<span class="mj-flags">' + flags(p) + "</span>" : "") + "</td>"
        + "<td>" + esc(px(p.avgOpen)) + "</td>"
        + "<td>" + esc(when(p.openT)) + "</td>"
        + "<td>" + esc(px(p.avgClose)) + "</td>"
        + "<td>" + esc(when(p.closeT)) + "</td>"
        + '<td class="' + toneOf(p.pnl) + '">' + esc(money(p.pnl)) + "</td>"
        + "<td>" + esc(plain(p.fee)) + "</td>"
        + "</tr>";
    }).join("");
    const cards = ordered.map((p) => {
      const sideClass = p.side === "long" ? "is-up" : "is-down";
      return '<article class="lx-card">'
        + '<div class="lx-card-top"><strong>' + esc(p.coin) + ' <span class="' + sideClass + '">' + esc(p.side === "long" ? t("long") : t("short")) + "</span> " + flags(p) + "</strong>"
        + '<b class="' + toneOf(p.pnl) + '">' + esc(money(p.pnl)) + "</b></div>"
        + '<div class="lx-card-grid">'
        + "<div><span>" + esc(t("openPx")) + "</span><b>" + esc(px(p.avgOpen)) + "</b> · " + esc(when(p.openT)) + "</div>"
        + "<div><span>" + esc(t("closePx")) + "</span><b>" + esc(px(p.avgClose)) + "</b> · " + esc(when(p.closeT)) + "</div>"
        + "<div><span>" + esc(t("size")) + "</span><b>" + esc(size(p.closeSz)) + "</b></div>"
        + "<div><span>" + esc(t("fee")) + "</span><b>" + esc(plain(p.fee)) + "</b></div>"
        + "</div></article>";
    }).join("");

    const winLine = snap
      ? esc(t("defWindow")) + esc(whenY(snap.fillsFrom)) + " " + esc(t("to")) + " " + esc(whenY(snap.fillsTo)) + " " + esc(t("hkt")) + "，" + esc(Number(snap.fillCount).toLocaleString("en-US")) + " " + esc(t("fillsUnit")) + "。"
      : "";

    box.innerHTML = '<header class="lx-head"><div><h2>' + esc(t("title")) + "</h2><p>" + esc(t("sub"))
      + ' · <a class="mj-addr" href="https://hypurrscan.io/address/' + ADDRESS + '" target="_blank" rel="noopener noreferrer">' + esc(short) + "</a></p></div>"
      + '<p class="lx-live"><i></i>' + esc(t("live")) + " · " + esc(t("updated")) + " " + esc(updatedAt ? when(updatedAt) : "—") + "</p></header>"
      + '<section class="lx-block"><h3>' + esc(t("perf")) + '</h3><div class="lx-stats mj-stats">'
      + stat(t("acct"), plain(acct))
      + stat(t("upnl"), money(upnl), toneOf(upnl))
      + stat(t("allPnl"), money(allPnl), toneOf(allPnl))
      + stat(t("monthPnl"), money(monthPnl), toneOf(monthPnl))
      + stat(t("realized"), money(realized), toneOf(realized))
      + stat(t("fees"), plain(fees))
      + stat(t("funding"), money(funding), toneOf(funding))
      + stat(t("perpAllPnl"), money(perpAll), toneOf(perpAll))
      + stat(t("positions"), pos.length ? String(pos.length) : "—")
      + stat(t("win"), pos.length ? (wins / pos.length * 100).toFixed(1) + "%" : "—")
      + stat(t("liqCount"), pos.length ? String(liqs) : "—")
      + stat(t("lastTrade"), snap ? when(snap.fillsTo) : "—")
      + "</div>"
      + '<p class="lx-note mj-defs">' + esc(t("defAcct")) + " " + winLine + " " + esc(t("defRealized")) + " " + esc(t("defCum"))
      + (fundingAll != null ? " " + esc(t("fundingAll")) + " " + esc(money(fundingAll)) + "。" : "") + "</p>"
      + (newerFills ? '<p class="lx-note mj-warn">' + esc(t("newerFills")) + "</p>" : "")
      + "</section>"
      + '<section class="lx-block lx-charts"><div class="lx-chart-pane lx-chart-pnl"><div class="lx-chart-bar"><h3>' + esc(t("pnlChart")) + '</h3><div class="lx-tabs" role="tablist">'
      + '<button type="button" data-mj-curve="all" class="' + (curveRange === "all" ? "is-on" : "") + '">' + esc(t("curveAll")) + "</button>"
      + '<button type="button" data-mj-curve="month" class="' + (curveRange === "month" ? "is-on" : "") + '">' + esc(t("curveMonth")) + "</button>"
      + '</div></div><canvas id="mj-pnl" class="lx-canvas" width="900" height="180"></canvas></div>'
      + '<div class="lx-chart-pane lx-chart-k"><div class="lx-chart-bar"><h3>' + esc(t("priceChart")) + '</h3><div class="lx-chart-tools"><div class="lx-tabs" role="tablist">'
      + '<button type="button" data-mj-range="1d" class="' + (range === "1d" ? "is-on" : "") + '">' + esc(t("range1d")) + "</button>"
      + '<button type="button" data-mj-range="3d" class="' + (range === "3d" ? "is-on" : "") + '">' + esc(t("range3d")) + "</button>"
      + '<button type="button" data-mj-range="all" class="' + (range === "all" ? "is-on" : "") + '">' + esc(t("rangeAll")) + "</button>"
      + '</div><div class="lx-tabs" role="tablist">'
      + SYMBOLS.map((s) => '<button type="button" data-mj-sym="' + s + '" class="' + (symbol === s ? "is-on" : "") + '">' + s + "</button>").join("")
      + '</div></div></div><p class="lx-legend"><span class="lg-long">▲ ' + esc(t("legendOpenLong")) + '</span><span class="lg-short">▼ ' + esc(t("legendOpenShort")) + '</span><span class="lg-close">● ' + esc(t("legendClose")) + '</span><span class="lg-liq">✕ ' + esc(t("liq")) + '</span><span class="mj-empty-hint" id="mj-empty-hint" hidden>' + esc(t("noTrades")) + "</span></p>"
      + '<canvas id="mj-price" class="lx-canvas lx-price" width="900" height="240"></canvas></div></section>'
      + '<section class="lx-block"><h3>' + esc(t("openPos")) + "</h3>" + openHtml + "</section>"
      + '<section class="lx-block"><h3>' + esc(t("history")) + '</h3><p class="lx-note">' + esc(t("defPos")) + "</p>"
      + '<div class="lx-cards">' + (cards || '<p class="lx-note">' + esc(t("empty")) + "</p>") + "</div>"
      + '<div class="lx-table-wrap"><table class="lx-table"><thead><tr><th>' + esc(t("pair")) + "</th><th>" + esc(t("side")) + "</th><th>" + esc(t("openPx")) + "</th><th>" + esc(t("openT")) + "</th><th>" + esc(t("closePx")) + "</th><th>" + esc(t("closeT")) + "</th><th>" + esc(t("pnl")) + "</th><th>" + esc(t("fee")) + "</th></tr></thead><tbody>"
      + (rows || '<tr><td colspan="8">' + esc(t("empty")) + "</td></tr>") + "</tbody></table></div></section>";
    drawPnl();
    drawPrice();
  }

  function fit(canvas) {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(160, Math.floor(rect.width || 900));
    const h = Math.max(64, Math.floor(rect.height || canvas.height));
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }
  function compact(v) {
    const a = Math.abs(v);
    if (a >= 1e6) return (v / 1e6).toFixed(1) + "M";
    if (a >= 1e3) return (v / 1e3).toFixed(0) + "K";
    return v.toFixed(a < 10 ? 1 : 0);
  }

  function drawPnl() {
    const canvas = document.getElementById("mj-pnl");
    if (!canvas) return;
    const { ctx, w, h } = fit(canvas);
    ctx.clearRect(0, 0, w, h);
    const src = portOf(curveRange === "month" ? "month" : "allTime");
    const pts = src && Array.isArray(src.pnlHistory)
      ? src.pnlHistory.map((p) => ({ t: Number(p[0]), v: Number(p[1]) })).filter((p) => Number.isFinite(p.v) && Number.isFinite(p.t))
      : [];
    if (pts.length < 2) {
      ctx.fillStyle = "#8a8076";
      ctx.font = "13px sans-serif";
      ctx.fillText(status === "loading" ? t("loading") : "—", 12, 24);
      return;
    }
    const thin = h < 120;
    const pad = thin ? { l: 50, r: 8, t: 8, b: 16 } : { l: 54, r: 12, t: 14, b: 28 };
    const vals = pts.map((p) => p.v);
    let min = Math.min(...vals, 0);
    let max = Math.max(...vals, 0);
    if (min === max) { min -= 1; max += 1; }
    const t0 = pts[0].t;
    const t1 = pts[pts.length - 1].t;
    const x = (p) => pad.l + ((p.t - t0) / Math.max(1, t1 - t0)) * (w - pad.l - pad.r);
    const y = (v) => pad.t + (1 - (v - min) / (max - min)) * (h - pad.t - pad.b);
    ctx.strokeStyle = "#ddd3c5";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad.l, y(0));
    ctx.lineTo(w - pad.r, y(0));
    ctx.stroke();
    const last = pts[pts.length - 1].v;
    ctx.strokeStyle = last < 0 ? "#b23c2e" : "#1d6b45";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    pts.forEach((p, i) => { if (i === 0) ctx.moveTo(x(p), y(p.v)); else ctx.lineTo(x(p), y(p.v)); });
    ctx.stroke();
    ctx.fillStyle = "#8a8076";
    ctx.font = "11px sans-serif";
    ctx.fillText(compact(max), 4, pad.t + 8);
    ctx.fillText(compact(min), 4, thin ? h - pad.b - 1 : h - pad.b);
    const dateY = thin ? h - 3 : h - 8;
    ctx.fillText(dayLabel(t0), pad.l + (thin ? 6 : 0), dateY);
    const endL = dayLabel(t1);
    ctx.fillText(endL, w - pad.r - ctx.measureText(endL).width, dateY);
  }

  function drawPrice() {
    const canvas = document.getElementById("mj-price");
    if (!canvas) return;
    const { ctx, w, h } = fit(canvas);
    ctx.clearRect(0, 0, w, h);
    const key = symbol + ":" + range;
    let ks = candles[key] || [];
    const hint = document.getElementById("mj-empty-hint");
    if (hint) hint.hidden = true;
    if (ks.length < 2) {
      ctx.fillStyle = "#8a8076";
      ctx.font = "13px sans-serif";
      ctx.fillText(klineFailed[key] ? t("klineFail") : t("loading"), 12, 24);
      return;
    }
    if (range !== "all") {
      const span = (range === "1d" ? 1 : 3) * 86400e3;
      const cut = ks[ks.length - 1].t - span;
      const sliced = ks.filter((k) => k.t >= cut);
      if (sliced.length >= 2) ks = sliced;
    }
    const step = (candleIv[key] === "1h" ? 60 : 15) * 60e3;
    const mine = positions().filter((p) => p.coin === symbol);
    const pad = { l: 56, r: 12, t: 16, b: 26 };
    priceMarks = [];
    let min = Math.min(...ks.map((k) => k.l));
    let max = Math.max(...ks.map((k) => k.h));
    const from = ks[0].t;
    const to = ks[ks.length - 1].t + step;
    const inView = (ts) => ts != null && ts >= from && ts <= to;
    let marksInView = 0;
    mine.forEach((p) => {
      if (!p.preWindow && inView(p.openT) && p.avgOpen != null) { min = Math.min(min, p.avgOpen); max = Math.max(max, p.avgOpen); marksInView++; }
      if (inView(p.closeT) && p.avgClose != null) { min = Math.min(min, p.avgClose); max = Math.max(max, p.avgClose); marksInView++; }
    });
    if (hint && marksInView === 0) hint.hidden = false;
    const spanP = max - min || 1;
    min -= spanP * 0.04;
    max += spanP * 0.04;
    const plotW = w - pad.l - pad.r;
    const plotH = h - pad.t - pad.b;
    const cw = plotW / ks.length;
    const xAt = (time) => {
      if (time <= ks[0].t) return pad.l + cw / 2;
      if (time >= ks[ks.length - 1].t) return pad.l + (ks.length - 0.5) * cw;
      let i = 0;
      while (i < ks.length - 1 && ks[i + 1].t <= time) i += 1;
      const next = ks[i + 1] ? ks[i + 1].t : ks[i].t + step;
      const frac = (time - ks[i].t) / Math.max(1, next - ks[i].t);
      return pad.l + (i + frac) * cw + cw / 2;
    };
    const yAt = (price) => pad.t + (1 - (price - min) / (max - min)) * plotH;
    ctx.strokeStyle = "#e6ddd0";
    ctx.fillStyle = "#8a8076";
    ctx.font = "11px sans-serif";
    for (let g = 0; g <= 4; g++) {
      const v = min + (max - min) * (g / 4);
      const yy = yAt(v);
      ctx.beginPath();
      ctx.moveTo(pad.l, yy);
      ctx.lineTo(w - pad.r, yy);
      ctx.stroke();
      ctx.fillText(px(v), 4, yy + 3);
    }
    ks.forEach((k, i) => {
      const cx = pad.l + i * cw + cw / 2;
      const up = k.c >= k.o;
      ctx.strokeStyle = up ? "#1d6b45" : "#b23c2e";
      ctx.fillStyle = up ? "#1d6b45" : "#b23c2e";
      ctx.beginPath();
      ctx.moveTo(cx, yAt(k.h));
      ctx.lineTo(cx, yAt(k.l));
      ctx.stroke();
      const top = yAt(Math.max(k.o, k.c));
      const bot = yAt(Math.min(k.o, k.c));
      const bw = Math.max(1.2, cw * 0.62);
      ctx.fillRect(cx - bw / 2, top, bw, Math.max(1, bot - top));
    });
    function tri(x, y, up, color) {
      ctx.fillStyle = color;
      ctx.beginPath();
      if (up) { ctx.moveTo(x, y - 7); ctx.lineTo(x - 5, y + 4); ctx.lineTo(x + 5, y + 4); }
      else { ctx.moveTo(x, y + 7); ctx.lineTo(x - 5, y - 4); ctx.lineTo(x + 5, y - 4); }
      ctx.closePath();
      ctx.fill();
    }
    const pending = [];
    mine.forEach((p) => {
      const side = p.side === "long" ? t("long") : t("short");
      if (inView(p.closeT) && p.avgClose != null) {
        pending.push({ x: xAt(p.closeT), y: yAt(p.avgClose), kind: p.liq ? "liq" : "close",
          text: (p.liq ? t("liq") : t("legendClose")) + " " + p.coin + " " + side + " " + px(p.avgClose) + " · " + when(p.closeT) + "\n" + t("pnl") + " " + money(p.pnl) });
      }
      if (!p.preWindow && inView(p.openT) && p.avgOpen != null) {
        pending.push({ x: xAt(p.openT), y: yAt(p.avgOpen), kind: p.side === "long" ? "long" : "short",
          text: (p.side === "long" ? t("legendOpenLong") : t("legendOpenShort")) + " " + p.coin + " " + px(p.avgOpen) + " · " + when(p.openT) });
      }
    });
    const rank = { close: 0, long: 1, short: 1, liq: 3 };
    pending.sort((a, b) => (rank[a.kind] || 0) - (rank[b.kind] || 0));
    pending.forEach((m) => {
      if (m.kind === "liq") {
        ctx.strokeStyle = "#fbf8f3"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(m.x - 6, m.y - 6); ctx.lineTo(m.x + 6, m.y + 6); ctx.moveTo(m.x + 6, m.y - 6); ctx.lineTo(m.x - 6, m.y + 6); ctx.stroke();
        ctx.strokeStyle = "#9b1d4a"; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(m.x - 6, m.y - 6); ctx.lineTo(m.x + 6, m.y + 6); ctx.moveTo(m.x + 6, m.y - 6); ctx.lineTo(m.x - 6, m.y + 6); ctx.stroke();
      } else if (m.kind === "close") {
        ctx.beginPath(); ctx.fillStyle = "#1c1916"; ctx.arc(m.x, m.y, 4.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#fbf8f3"; ctx.lineWidth = 1.4; ctx.stroke();
      } else {
        tri(m.x, m.y + (m.kind === "long" ? 9 : -9), m.kind === "long", m.kind === "long" ? "#1d6b45" : "#b23c2e");
      }
      priceMarks.push(m);
    });
    ctx.fillStyle = "#8a8076";
    ctx.font = "11px sans-serif";
    const a = when(ks[0].t);
    const b = when(ks[ks.length - 1].t);
    ctx.fillText(a, pad.l, h - 8);
    ctx.fillText(b, w - pad.r - ctx.measureText(b).width, h - 8);
  }

  function tipEl() {
    let el = document.getElementById("mj-tip");
    if (!el) {
      el = document.createElement("div");
      el.id = "mj-tip";
      el.hidden = true;
      document.body.appendChild(el);
    }
    return el;
  }
  function onMove(e) {
    const canvas = e.target.closest && e.target.closest("#mj-price");
    const tip = tipEl();
    if (!canvas || !priceMarks.length) { tip.hidden = true; return; }
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const near = priceMarks.filter((m) => Math.hypot(m.x - mx, m.y - my) < 12).slice(0, 4);
    if (!near.length) { tip.hidden = true; return; }
    tip.textContent = [...new Set(near.map((m) => m.text))].join("\n");
    tip.hidden = false;
    tip.style.left = Math.min(window.innerWidth - 240, e.clientX + 12) + "px";
    tip.style.top = Math.min(window.innerHeight - 80, e.clientY + 12) + "px";
  }

  function onClick(e) {
    const c = e.target.closest("[data-mj-curve]");
    if (c) { curveRange = c.getAttribute("data-mj-curve"); render(); return; }
    const r = e.target.closest("[data-mj-range]");
    if (r) {
      range = r.getAttribute("data-mj-range");
      render();
      if (!candles[symbol + ":" + range]) refreshKlines(); else drawPrice();
      return;
    }
    const s = e.target.closest("[data-mj-sym]");
    if (s) {
      symbol = s.getAttribute("data-mj-sym");
      render();
      if (!candles[symbol + ":" + range]) refreshKlines(); else drawPrice();
      return;
    }
    if (e.target.closest && e.target.closest("#mj-price")) onMove(e);
  }

  function build() {
    const box = root();
    if (!box) return;
    built = true;
    box.addEventListener("click", onClick);
    box.addEventListener("pointermove", onMove);
    box.addEventListener("pointerleave", () => { tipEl().hidden = true; });
    window.addEventListener("resize", () => { if (active) { drawPnl(); drawPrice(); } });
    render();
  }

  function setActive(on) {
    on = !!on;
    if (on && !built) build();
    if (on === active) return;
    active = on;
    if (on) {
      refresh().then(() => refreshKlines());
      if (!timer) timer = setInterval(() => { refresh(); refreshKlines(); }, POLL_MS);
    } else if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && active) { refresh(); refreshKlines(); }
  });

  const summaryListeners = new Set();
  function notifySummary() {
    for (const fn of summaryListeners) {
      try { fn(); } catch {}
    }
  }
  function getSummary() {
    const isZh = lang() === "zh";
    const st = status === "ok" ? "live" : (status === "fail" ? "delay" : "loading");
    const statusText = st === "live" ? t("live") : (st === "delay" ? (isZh ? "延迟" : "Delayed") : (isZh ? "连接中" : "Loading"));
    const ms = (perp && perp.marginSummary) || {};
    const perpVal = num(ms.accountValue);
    const spotUsdc = spot && Array.isArray(spot.balances)
      ? num((spot.balances.find((b) => b.coin === "USDC") || {}).total) || 0
      : 0;
    const acct = perpVal == null ? null : perpVal + spotUsdc;
    const allPnl = lastOf((portOf("allTime") || {}).pnlHistory);
    const main = allPnl != null
      ? (Math.abs(allPnl) >= 1e5 ? `${allPnl > 0 ? "+" : ""}${Math.round(allPnl).toLocaleString("en-US")}` : money(allPnl))
      : "—";
    const mainTone = toneOf(allPnl);
    const sub = acct != null ? `${isZh ? "权益" : t("acct")} ${plain(acct)}` : "";
    const openList = perp && Array.isArray(perp.assetPositions) ? perp.assetPositions : [];
    const pos = positions();
    let summary = t("loading");
    if (openList.length) {
      const q = openList[0].position || {};
      const szi = num(q.szi) || 0;
      const side = szi >= 0 ? t("long") : t("short");
      summary = isZh
        ? `持仓 ${openList.length} 笔 · ${q.coin} ${side} ${money(q.unrealizedPnl)}`
        : `${openList.length} open · ${q.coin} ${side} ${money(q.unrealizedPnl)}`;
    } else if (pos.length) {
      const ordered = pos.slice().sort((a, b) => (b.closeT || b.openT) - (a.closeT || a.openT));
      const p = ordered[0];
      const side = p.side === "long" ? t("long") : t("short");
      summary = isZh
        ? `当前无持仓 · 最近${p.liq ? t("liq") : t("legendClose")} ${p.coin} ${side}`
        : `No open positions · Last ${p.liq ? t("liq") : t("legendClose")} ${p.coin} ${side}`;
    } else if (status === "fail") {
      summary = t("fail");
    } else if (perp || snap) {
      summary = t("noOpen");
    }
    const monthPnl = lastOf((portOf("month") || {}).pnlHistory);
    const avHist = (portOf("allTime") || {}).accountValueHistory;
    let peakEq = 0;
    let mddPct = null;
    if (Array.isArray(avHist) && avHist.length >= 2) {
      let peak = 0;
      let maxDd = 0;
      for (const pt of avHist) {
        const v = num(Array.isArray(pt) ? pt[1] : pt && pt.v);
        if (v == null) continue;
        if (v > peak) peak = v;
        if (peak > 100 && v < peak) {
          const dd = ((peak - Math.max(0, v)) / peak) * 100;
          if (dd > maxDd) maxDd = dd;
        }
      }
      peakEq = peak;
      if (peak > 100) mddPct = Math.min(100, maxDd);
    }
    const closedPerp = pos.filter((p) => p.market !== "spot" && num(p.pnl) != null);
    const winRatePct = closedPerp.length
      ? (closedPerp.filter((p) => num(p.pnl) > 0).length / closedPerp.length) * 100
      : null;
    const liqCount = pos.filter((p) => !!p.liq).length;
    const levs = [];
    for (const item of openList) {
      const lv = item && item.position && item.position.leverage ? num(item.position.leverage.value) : null;
      if (lv != null && lv > 0) levs.push(lv);
    }
    let positionMultiple = null;
    const ntl = num(ms.totalNtlPos);
    if (ntl != null && ntl > 0 && acct != null && acct > 100) {
      positionMultiple = Math.abs(ntl) / acct;
    } else if (peakEq > 1000 && pos.length) {
      let maxNtl = 0;
      for (const p of pos) {
        const sz = num(p.closeSz) || num(p.openSz) || 0;
        const px = num(p.avgClose) || num(p.avgOpen) || 0;
        if (sz > 0 && px > 0) maxNtl = Math.max(maxNtl, sz * px);
      }
      if (maxNtl > 0) positionMultiple = maxNtl / peakEq;
    }
    let tradesPerDay = null;
    if (pos.length >= 2) {
      const times = pos.map((p) => num(p.closeT) || num(p.openT)).filter((x) => x != null && x > 0);
      if (times.length >= 2) {
        const spanDays = Math.max(0.25, (Math.max(...times) - Math.min(...times)) / 86400000);
        tradesPerDay = pos.length / spanDays;
      }
    }
    const metrics = {
      ready: !!(portfolio || snap || perp),
      roiPct: null,
      pnl: allPnl,
      monthPnl,
      winRatePct,
      mddPct,
      avgLeverage: levs.length ? levs.reduce((a, b) => a + b, 0) / levs.length : null,
      maxLeverage: levs.length ? Math.max(...levs) : null,
      positionMultiple,
      tradesPerDay,
      tradeCount: pos.length,
      liqKnown: pos.length > 0,
      liqCount,
      liqRatePct: pos.length ? (liqCount / pos.length) * 100 : null,
      accountValue: acct,
      openCount: openList.length
    };
    return { status: st, statusText, main, mainTone, sub, summary, metrics };
  }

  window.BTC007_MAJI = {
    setActive,
    rerender() { if (built) render(); },
    getSummary,
    fetchSummary() { return refresh(true); },
    onUpdate(fn) { if (typeof fn === "function") summaryListeners.add(fn); },
    state() { return { status, newerFills, symbol, range, curveRange }; }
  };
})();
