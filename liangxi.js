/* BTC-007 News — 时空穿越者凉兮, CoinW futures lead trader, separate module.
   Public CoinW endpoints, called from the visitor's browser:
   - POST https://futuresapi.coinw.com/follow/v2/leader/leaderDetail
   - POST https://futuresapi.coinw.com/follow/v2/leader/leaderTradeStatistic  (daily yield curve, queryKind 1)
   - POST https://futuresapi.coinw.com/follow/v1/leader/leaderHistoryFollowList
   Current open positions: /follow/v1/leader/leaderCurrentFollowList returns 401 when not logged in.
   Price candles: Binance USDT-M public klines. */
(() => {
  "use strict";

  const LEADER_ID = "1977243";
  const API = "https://futuresapi.coinw.com";
  const POLL_MS = 5000;
  const KLINE_MS = 20000;

  const STR = {
    zh: {
      title: "时空穿越者凉兮",
      sub: "币赢合约",
      live: "实时",
      updated: "更新于",
      perf: "交易表现",
      pnlChart: "盈亏曲线",
      priceChart: "开平仓 K 线",
      history: "历史开平仓",
      openPos: "当前持仓",
      openPosNote: "币赢未登录时不公开当前持仓，这里只显示已经平仓的记录。",
      rate: "收益率",
      amount: "收益额",
      win: "胜率",
      copiers: "跟单人数",
      balance: "带单余额",
      aum: "管理规模",
      trades: "已平仓",
      plr: "盈亏比",
      long: "多",
      short: "空",
      open: "开仓",
      close: "平仓",
      openPx: "开仓价",
      closePx: "平仓价",
      openT: "开仓时间",
      closeT: "平仓时间",
      pnl: "净盈亏",
      lev: "杠杆",
      pair: "品种",
      side: "方向",
      loading: "正在读取币赢数据…",
      fail: "暂时无法读取币赢数据",
      note: "数据来自币赢公开接口，约每 5 秒刷新。仅供参考，不构成投资建议。",
      legendOpenLong: "开多",
      legendOpenShort: "开空",
      legendClose: "平仓",
      empty: "暂无历史记录",
      range1d: "近1天",
      range3d: "近3天",
      rangeAll: "全部",
      noTrades: "该时段无开平仓",
      klineFail: "K 线数据暂时无法加载，稍后自动重试",
      closeBy: "平仓方式",
      liq: "爆仓",
      partial: "强制减仓",
      adl: "ADL减仓",
      byManual: "手动平仓",
      byStopLoss: "止损平仓",
      byStopProfit: "止盈平仓",
      byPlan: "限价平仓",
      byFollow: "跟随平仓"
    },
    en: {
      title: "时空穿越者凉兮",
      sub: "CoinW futures lead trader",
      live: "Live",
      updated: "Updated",
      perf: "Performance",
      pnlChart: "PnL curve",
      priceChart: "Open / close on K-line",
      history: "Closed trades",
      openPos: "Open positions",
      openPosNote: "CoinW does not publish current positions to visitors who are not logged in. Only closed trades are shown.",
      rate: "Return",
      amount: "PnL",
      win: "Win rate",
      copiers: "Copiers",
      balance: "Lead balance",
      aum: "AUM",
      trades: "Closed",
      plr: "P/L ratio",
      long: "Long",
      short: "Short",
      open: "Open",
      close: "Close",
      openPx: "Open price",
      closePx: "Close price",
      openT: "Opened",
      closeT: "Closed",
      pnl: "Net PnL",
      lev: "Leverage",
      pair: "Market",
      side: "Side",
      loading: "Loading CoinW lead data…",
      fail: "CoinW lead data is unavailable right now",
      note: "Data comes from CoinW public lead-trader endpoints and refreshes about every 5 seconds. Not investment advice.",
      legendOpenLong: "Open long",
      legendOpenShort: "Open short",
      legendClose: "Close",
      empty: "No closed trades",
      range1d: "1D",
      range3d: "3D",
      rangeAll: "All",
      noTrades: "No trades in this range",
      klineFail: "K-line data is unavailable right now; retrying automatically",
      closeBy: "Closed by",
      liq: "Liquidated",
      partial: "Partial liquidation",
      adl: "ADL",
      byManual: "Manual close",
      byStopLoss: "Stop loss",
      byStopProfit: "Take profit",
      byPlan: "Limit close",
      byFollow: "Follow close"
    }
  };

  let active = false;
  let built = false;
  let timer = null;
  let klineTimer = null;
  let detail = null;
  let history = [];
  let curve = [];
  let candles = { ETH: [], BTC: [] };
  let klineFailed = { ETH: false, BTC: false };
  let klineSource = { ETH: "", BTC: "" };
  let klineInflight = false;
  let symbol = "ETH";
  let range = "1d";
  let status = "loading";
  let updatedAt = 0;
  let inflight = false;
  let priceMarks = [];

  function lang() {
    const l = document.documentElement.lang || "zh";
    if (l.startsWith("en")) return "en";
    return STR[l] ? l : "zh";
  }
  function t(key) {
    const pack = STR[lang()] || STR.zh;
    return pack[key] || STR.zh[key] || key;
  }
  function root() { return document.getElementById("liangxi-view"); }

  function num(v) {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  function pct(v) {
    const n = num(v);
    if (n == null) return "—";
    const p = n * 100;
    return (p > 0 ? "+" : "") + p.toFixed(2) + "%";
  }
  function money(v) {
    const n = num(v);
    if (n == null) return "—";
    const sign = n > 0 ? "+" : "";
    return sign + n.toLocaleString("en-US", { maximumFractionDigits: 2, minimumFractionDigits: 2 });
  }
  function px(v) {
    const n = num(v);
    if (n == null) return "—";
    return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  }
  function when(ms) {
    const n = num(ms);
    if (n == null) return "—";
    const d = new Date(n);
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Hong_Kong",
      month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false
    }).formatToParts(d);
    const get = (type) => (parts.find((p) => p.type === type) || {}).value || "";
    return get("month") + "-" + get("day") + " " + get("hour") + ":" + get("minute");
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  async function post(path, body) {
    const res = await fetch(API + path, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body)
    });
    if (!res.ok) throw new Error("http " + res.status);
    const data = await res.json();
    if (data.code !== 0) throw new Error("code " + data.code);
    return data.data;
  }

  async function loadHistory() {
    const rows = [];
    let page = 1;
    let total = Infinity;
    while (rows.length < total && page <= 6) {
      const data = await post("/follow/v1/leader/leaderHistoryFollowList", {
        queryParameter: LEADER_ID,
        pageNum: page,
        page: page,
        pageSize: 50
      });
      const batch = (data && data.rows) || [];
      total = Number(data && data.total) || batch.length;
      rows.push(...batch);
      if (!batch.length) break;
      page += 1;
    }
    return rows;
  }

  function findCurve(listData) {
    const found = [];
    const walk = (o) => {
      if (!o) return;
      if (Array.isArray(o)) { o.forEach(walk); return; }
      if (typeof o === "object") {
        if (String(o.leaderId) === LEADER_ID && Array.isArray(o.traderYieldLineChartList)) {
          found.push(o.traderYieldLineChartList);
        }
        Object.values(o).forEach(walk);
      }
    };
    walk(listData);
    return found[0] || [];
  }

  function curveFromStatistic(payload) {
    if (Array.isArray(payload)) return payload;
    if (payload && typeof payload === "object") {
      for (const key of ["list", "rows", "data", "traderYieldLineChartList"]) {
        if (Array.isArray(payload[key])) return payload[key];
      }
    }
    return [];
  }

  function hkToday() {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Hong_Kong", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  }

  // The daily statistic series settles once a day and lags by one day, so append
  // today's live 30-day yield as the last point.
  function withTodayPoint(series, d) {
    if (!Array.isArray(series) || !series.length) return series;
    const today = hkToday();
    const lastDate = String((series[series.length - 1] || {}).date || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(lastDate) || lastDate > today) return series;
    // days30ProfitRate can stay frozen after later closes. profitRate is the
    // live return shown on the page, and it moves when today's trades close.
    const pm = d && d.performanceMetrics && d.performanceMetrics["30"];
    const cands = [d && d.profitRate, d && d.totalProfitRate, d && d.days30ProfitRate, pm && pm.returnRate];
    let rate = null;
    for (const c of cands) {
      if (c === null || c === undefined || c === "") continue;
      const n = Number(c);
      if (Number.isFinite(n)) { rate = n; break; }
    }
    if (rate == null) return series;
    if (lastDate === today) {
      const copy = series.slice();
      copy[copy.length - 1] = Object.assign({}, series[series.length - 1], { value: rate });
      return copy;
    }
    return series.concat([{ date: today, value: rate }]);
  }

  const KLINE_TIMEOUT_MS = 8000;
  // Sources in priority order. CoinW futures first: same venue as the trades and
  // ~15 days of 15m candles. Binance futures (fapi) answers 451 from some regions,
  // so it is last; Binance's public market-data host and Gate futures come before it.
  const KLINE_SOURCES = [
    {
      name: "coinw",
      url: (sym) => "https://futuresapi.coinw.com/v1/markets/quotes/swap/" + sym + "/candles?granularity=15&limit=1500",
      parse: (j) => {
        if (!j || j.code !== 0 || !Array.isArray(j.data)) throw new Error("coinw kline payload");
        return j.data.map((k) => ({ t: Number(k[0]), o: Number(k[1]), h: Number(k[2]), l: Number(k[3]), c: Number(k[4]) }));
      }
    },
    {
      name: "binance-vision",
      url: (sym) => "https://data-api.binance.vision/api/v3/klines?symbol=" + sym + "USDT&interval=15m&limit=1000",
      parse: (j) => {
        if (!Array.isArray(j)) throw new Error("vision kline payload");
        return j.map((k) => ({ t: Number(k[0]), o: Number(k[1]), h: Number(k[2]), l: Number(k[3]), c: Number(k[4]) }));
      }
    },
    {
      name: "gate",
      url: (sym) => "https://api.gateio.ws/api/v4/futures/usdt/candlesticks?contract=" + sym + "_USDT&interval=15m&limit=1000",
      parse: (j) => {
        if (!Array.isArray(j)) throw new Error("gate kline payload");
        return j.map((k) => ({ t: Number(k.t) * 1000, o: Number(k.o), h: Number(k.h), l: Number(k.l), c: Number(k.c) }));
      }
    },
    {
      name: "binance-fapi",
      url: (sym) => "https://fapi.binance.com/fapi/v1/klines?symbol=" + sym + "USDT&interval=15m&limit=1500",
      parse: (j) => {
        if (!Array.isArray(j)) throw new Error("fapi kline payload");
        return j.map((k) => ({ t: Number(k[0]), o: Number(k[1]), h: Number(k[2]), l: Number(k[3]), c: Number(k[4]) }));
      }
    }
  ];

  async function fetchJsonTimeout(url) {
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), KLINE_TIMEOUT_MS) : null;
    try {
      const res = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
      if (!res.ok) throw new Error("kline " + res.status);
      return await res.json();
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function cleanCandles(list) {
    const out = list
      .filter((k) => Number.isFinite(k.t) && [k.o, k.h, k.l, k.c].every((v) => Number.isFinite(v) && v > 0))
      .sort((a, b) => a.t - b.t);
    if (out.length < 2) throw new Error("kline empty");
    return out;
  }

  async function loadKlines(sym) {
    let lastErr = null;
    for (const src of KLINE_SOURCES) {
      try {
        const list = cleanCandles(src.parse(await fetchJsonTimeout(src.url(sym))));
        klineSource[sym] = src.name;
        return list;
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr || new Error("kline unavailable");
  }

  async function refresh(force = false) {
    if (inflight || (!active && !force) || document.hidden) return;
    inflight = true;
    try {
      const [d, hist, stat] = await Promise.all([
        post("/follow/v2/leader/leaderDetail", { leaderId: Number(LEADER_ID) }),
        loadHistory(),
        post("/follow/v2/leader/leaderTradeStatistic", {
          leaderId: Number(LEADER_ID) || 1977243,
          recentDay: 30,
          queryKind: 1
        }).catch(() => null)
      ]);
      detail = d;
      history = hist;
      const nextCurve = curveFromStatistic(stat);
      // Keep a previously drawn curve if the statistic request failed or returned nothing usable.
      if (nextCurve.length >= 2 || curve.length < 2) curve = nextCurve;
      curve = withTodayPoint(curve, d);
      updatedAt = Date.now();
      status = "ok";
      render();
      notifySummary();
    } catch (err) {
      if (!detail) status = "fail";
      render();
      notifySummary();
    } finally {
      inflight = false;
    }
  }

  async function refreshKlines() {
    if (!active || document.hidden || klineInflight) return;
    klineInflight = true;
    try {
      await Promise.all(["ETH", "BTC"].map(async (sym) => {
        try {
          candles[sym] = await loadKlines(sym);
          klineFailed[sym] = false;
        } catch (err) {
          // Keep previously loaded candles; otherwise show the K-line error hint.
          if (!candles[sym].length) klineFailed[sym] = true;
        }
      }));
      drawPrice();
    } finally {
      klineInflight = false;
    }
  }


  // CoinW returns one history row per partial close. Rows of the same position
  // share openId/openTime, but later rows can carry an updated average openPrice,
  // so the open marker uses the openPrice of the earliest-closed row.
  function openRows(trades) {
    const best = new Map();
    trades.forEach((r, i) => {
      const id = r && r.openId;
      const key = id !== null && id !== undefined && id !== ""
        ? "id:" + id
        : "row:" + [r && r.instrument, r && r.direction, r && r.openTime, i].join("|");
      const ct = num(r && r.closeTime);
      const rank = ct == null ? Infinity : ct;
      const prev = best.get(key);
      if (!prev || rank < prev.rank) best.set(key, { r, rank });
    });
    return [...best.values()].map((x) => x.r);
  }

  function isLiq(r) {
    const by = r && r.liquidateBy;
    return by === "coerceClose" || by === "coerceCloseV2";
  }
  function liqBadge(r) {
    if (!isLiq(r)) return "";
    return `<span class="lx-badge lx-badge-liq">${esc(t("liq"))}</span>`;
  }

  function stat(label, value, tone) {
    return `<div class="lx-stat"><span>${esc(label)}</span><strong class="${tone || ""}">${esc(value)}</strong></div>`;
  }

  function toneOf(v) {
    const n = num(v);
    if (n == null || n === 0) return "";
    return n > 0 ? "is-up" : "is-down";
  }

  function render() {
    const box = root();
    if (!box || !built) return;
    if (status === "loading" && !detail) {
      box.innerHTML = `<p class="lx-status">${esc(t("loading"))}</p>`;
      return;
    }
    if (status === "fail" && !detail) {
      box.innerHTML = `<p class="lx-status">${esc(t("fail"))}</p>`;
      return;
    }
    const d = detail || {};
    const stamp = updatedAt ? when(updatedAt) : "—";
    const rows = history.map((r) => {
      const side = r.direction === "long" ? t("long") : t("short");
      const sideClass = r.direction === "long" ? "is-up" : "is-down";
      return `<tr>
        <td>${esc(r.instrument)}</td>
        <td class="${sideClass}">${esc(side)}</td>
        <td>${esc(r.leverage)}x</td>
        <td>${esc(px(r.openPrice))}</td>
        <td>${esc(when(r.openTime))}</td>
        <td>${esc(px(r.closePrice))}</td>
        <td>${esc(when(r.closeTime))}</td>
        <td class="${toneOf(r.profitRate)}">${esc(pct(r.profitRate))}</td>
        <td class="${toneOf(r.netProfit)}">${esc(money(r.netProfit))}</td>
        <td>${liqBadge(r)}</td>
      </tr>`;
    }).join("");
    const cards = history.map((r) => {
      const side = r.direction === "long" ? t("long") : t("short");
      const sideClass = r.direction === "long" ? "is-up" : "is-down";
      return `<article class="lx-card">
        <div class="lx-card-top">
          <strong>${esc(r.instrument)} <span class="${sideClass}">${esc(side)}</span> ${esc(r.leverage)}x ${liqBadge(r)}</strong>
          <b class="${toneOf(r.netProfit)}">${esc(money(r.netProfit))}</b>
        </div>
        <div class="lx-card-grid">
          <div><span>${esc(t("open"))}</span><b>${esc(px(r.openPrice))}</b> · ${esc(when(r.openTime))}</div>
          <div><span>${esc(t("close"))}</span><b>${esc(px(r.closePrice))}</b> · ${esc(when(r.closeTime))}</div>
          <div><span>${esc(t("rate"))}</span><b class="${toneOf(r.profitRate)}">${esc(pct(r.profitRate))}</b></div>
        </div>
      </article>`;
    }).join("");

    box.innerHTML = `
      <header class="lx-head">
        <div>
          <h2>${esc(t("title"))}</h2>
          <p>${esc(t("sub"))}</p>
        </div>
        <p class="lx-live"><i></i>${esc(t("live"))} · ${esc(t("updated"))} ${esc(stamp)}</p>
      </header>
      <section class="lx-block">
        <h3>${esc(t("perf"))}</h3>
        <div class="lx-stats">
          ${stat(t("rate"), pct(d.profitRate), toneOf(d.profitRate))}
          ${stat(t("amount"), money(d.profitAmount), toneOf(d.profitAmount))}
          ${stat(t("win"), d.winRate == null ? "—" : (Number(d.winRate) * 100).toFixed(2) + "%")}
          ${stat(t("copiers"), d.followerCount == null ? "—" : String(d.followerCount))}
          ${stat(t("balance"), money(d.balance).replace(/^\+/, ""))}
          ${stat(t("aum"), money(d.aum).replace(/^\+/, ""))}
          ${stat(t("trades"), history.length ? String(history.length) : (d.positionCount == null ? "—" : String(d.positionCount)))}
          ${stat(t("plr"), d.profitAndLossRatio || "—")}
        </div>
      </section>
      <section class="lx-block lx-charts">
        <div class="lx-chart-pane lx-chart-pnl">
          <h3>${esc(t("pnlChart"))}</h3>
          <canvas id="lx-pnl" class="lx-canvas" width="900" height="180"></canvas>
        </div>
        <div class="lx-chart-pane lx-chart-k">
        <div class="lx-chart-bar">
          <h3>${esc(t("priceChart"))}</h3>
          <div class="lx-chart-tools">
            <div class="lx-tabs" role="tablist">
              <button type="button" data-lx-range="1d" class="${range === "1d" ? "is-on" : ""}">${esc(t("range1d"))}</button>
              <button type="button" data-lx-range="3d" class="${range === "3d" ? "is-on" : ""}">${esc(t("range3d"))}</button>
              <button type="button" data-lx-range="all" class="${range === "all" ? "is-on" : ""}">${esc(t("rangeAll"))}</button>
            </div>
            <div class="lx-tabs" role="tablist">
              <button type="button" data-lx-sym="ETH" class="${symbol === "ETH" ? "is-on" : ""}">ETH</button>
              <button type="button" data-lx-sym="BTC" class="${symbol === "BTC" ? "is-on" : ""}">BTC</button>
            </div>
          </div>
        </div>
        <p class="lx-legend">
          <span class="lg-long">▲ ${esc(t("legendOpenLong"))}</span>
          <span class="lg-short">▼ ${esc(t("legendOpenShort"))}</span>
          <span class="lg-close">● ${esc(t("legendClose"))}</span>
          <span class="lg-liq">✕ ${esc(t("liq"))}</span>
        </p>
        <canvas id="lx-price" class="lx-canvas lx-price" width="900" height="240"></canvas>
        </div>
      </section>
      <section class="lx-block">
        <h3>${esc(t("openPos"))}</h3>
        <p class="lx-note">${esc(t("openPosNote"))}</p>
      </section>
      <section class="lx-block">
        <h3>${esc(t("history"))}</h3>
        <div class="lx-cards">${cards || `<p class="lx-note">${esc(t("empty"))}</p>`}</div>
        <div class="lx-table-wrap">
          <table class="lx-table">
            <thead><tr>
              <th>${esc(t("pair"))}</th><th>${esc(t("side"))}</th><th>${esc(t("lev"))}</th>
              <th>${esc(t("openPx"))}</th><th>${esc(t("openT"))}</th>
              <th>${esc(t("closePx"))}</th><th>${esc(t("closeT"))}</th>
              <th>${esc(t("rate"))}</th><th>${esc(t("pnl"))}</th>
              <th>${esc(t("closeBy"))}</th>
            </tr></thead>
            <tbody>${rows || `<tr><td colspan="10">${esc(t("empty"))}</td></tr>`}</tbody>
          </table>
        </div>
      </section>
      <p class="lx-note">${esc(t("note"))}</p>
    `;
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

  function drawPnl() {
    const canvas = document.getElementById("lx-pnl");
    if (!canvas) return;
    const { ctx, w, h } = fit(canvas);
    ctx.clearRect(0, 0, w, h);
    const pts = curve.map((p) => ({ date: p.date, v: Number(p.value) })).filter((p) => Number.isFinite(p.v));
    if (pts.length < 2) {
      ctx.fillStyle = "#8a8076";
      ctx.font = "13px sans-serif";
      ctx.fillText("—", 12, 24);
      return;
    }
    const thin = h < 120;
    const pad = thin ? { l: 44, r: 8, t: 8, b: 16 } : { l: 46, r: 12, t: 14, b: 28 };
    const vals = pts.map((p) => p.v);
    let min = Math.min(...vals, 0);
    let max = Math.max(...vals, 0);
    if (min === max) { min -= 0.01; max += 0.01; }
    const x = (i) => pad.l + (i / (pts.length - 1)) * (w - pad.l - pad.r);
    const y = (v) => pad.t + (1 - (v - min) / (max - min)) * (h - pad.t - pad.b);
    ctx.strokeStyle = "#ddd3c5";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad.l, y(0));
    ctx.lineTo(w - pad.r, y(0));
    ctx.stroke();
    ctx.strokeStyle = "#8d3b32";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    pts.forEach((p, i) => { if (i === 0) ctx.moveTo(x(i), y(p.v)); else ctx.lineTo(x(i), y(p.v)); });
    ctx.stroke();
    ctx.fillStyle = "#8a8076";
    ctx.font = "11px sans-serif";
    ctx.fillText((max * 100).toFixed(1) + "%", 4, pad.t + 8);
    ctx.fillText((min * 100).toFixed(1) + "%", 4, thin ? h - pad.b - 1 : h - pad.b);
    const dateY = thin ? h - 3 : h - 8;
    ctx.fillText(pts[0].date.slice(5), pad.l + (thin ? 6 : 0), dateY);
    ctx.fillText(pts[pts.length - 1].date.slice(5), w - pad.r - 32, dateY);
  }

  function drawPrice() {
    const canvas = document.getElementById("lx-price");
    if (!canvas) return;
    const { ctx, w, h } = fit(canvas);
    ctx.clearRect(0, 0, w, h);
    let ks = candles[symbol] || [];
    const tradesAll = history.filter((r) => r.instrument === symbol);
    const opens = tradesAll.map((r) => num(r.openTime)).filter((n) => n != null);
    if (opens.length && ks.length > 2) {
      const start = Math.min(...opens) - 8 * 60 * 60 * 1000;
      const sliced = ks.filter((k) => k.t >= start);
      if (sliced.length >= 2) ks = sliced;
    }
    if (range !== "all" && ks.length > 2) {
      const span = (range === "1d" ? 1 : 3) * 24 * 60 * 60 * 1000;
      const cut = ks[ks.length - 1].t - span;
      const sliced = ks.filter((k) => k.t >= cut);
      if (sliced.length >= 2) ks = sliced;
    }
    if (ks.length < 2) {
      ctx.fillStyle = "#8a8076";
      ctx.font = "13px sans-serif";
      ctx.fillText(klineFailed[symbol] ? t("klineFail") : t("loading"), 12, 24);
      return;
    }
    const trades = tradesAll;
    const opensDedup = openRows(tradesAll);
    const pad = { l: 52, r: 12, t: 16, b: 26 };
    priceMarks = [];
    let min = Math.min(...ks.map((k) => k.l));
    let max = Math.max(...ks.map((k) => k.h));
    const from = ks[0].t - 15 * 60 * 1000;
    const to = ks[ks.length - 1].t + 15 * 60 * 1000;
    const inView = (ts) => ts != null && ts >= from && ts <= to;
    trades.forEach((r) => {
      const ts = num(r.closeTime);
      const n = num(r.closePrice);
      if (inView(ts) && n != null) {
        min = Math.min(min, n);
        max = Math.max(max, n);
      }
    });
    opensDedup.forEach((r) => {
      const ts = num(r.openTime);
      const n = num(r.openPrice);
      if (inView(ts) && n != null) {
        min = Math.min(min, n);
        max = Math.max(max, n);
      }
    });
    const span = max - min || 1;
    min -= span * 0.04;
    max += span * 0.04;
    const plotW = w - pad.l - pad.r;
    const plotH = h - pad.t - pad.b;
    const cw = plotW / ks.length;
    const xAt = (time) => {
      if (time <= ks[0].t) return pad.l + cw / 2;
      if (time >= ks[ks.length - 1].t) return pad.l + (ks.length - 0.5) * cw;
      let i = 0;
      while (i < ks.length - 1 && ks[i + 1].t <= time) i += 1;
      const next = ks[i + 1] ? ks[i + 1].t : ks[i].t + 15 * 60 * 1000;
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
      ctx.fillText(v.toFixed(symbol === "BTC" ? 0 : 1), 4, yy + 3);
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
      if (up) {
        ctx.moveTo(x, y - 7);
        ctx.lineTo(x - 5, y + 4);
        ctx.lineTo(x + 5, y + 4);
      } else {
        ctx.moveTo(x, y + 7);
        ctx.lineTo(x - 5, y - 4);
        ctx.lineTo(x + 5, y - 4);
      }
      ctx.closePath();
      ctx.fill();
    }

    const pending = [];
    trades.forEach((r) => {
      const ct = num(r.closeTime);
      const cp = num(r.closePrice);
      if (ct != null && cp != null && ct >= ks[0].t - 15 * 60 * 1000 && ct <= ks[ks.length - 1].t + 15 * 60 * 1000) {
        const kindClose = isLiq(r) ? "liq" : "";
        pending.push({
          x: xAt(ct),
          y: yAt(cp),
          kind: kindClose || "close",
          text: (kindClose ? t(kindClose) : t("close")) + " " + r.instrument + " " + px(cp) + " · " + when(ct)
        });
      }
    });
    opensDedup.forEach((r) => {
      const ot = num(r.openTime);
      const op = num(r.openPrice);
      if (ot != null && op != null && ot >= ks[0].t - 15 * 60 * 1000 && ot <= ks[ks.length - 1].t + 15 * 60 * 1000) {
        const long = r.direction === "long";
        const side = long ? t("legendOpenLong") : t("legendOpenShort");
        pending.push({
          x: xAt(ot),
          y: yAt(op),
          kind: long ? "long" : "short",
          text: side + " " + r.instrument + " " + px(op) + " · " + when(ot)
        });
      }
    });
    const rank = { close: 0, long: 1, short: 1, liq: 3 };
    pending.sort((a, b) => (rank[a.kind] || 0) - (rank[b.kind] || 0));
    pending.forEach((m) => {
      if (m.kind === "liq") {
        ctx.strokeStyle = "#fbf8f3";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(m.x - 6, m.y - 6);
        ctx.lineTo(m.x + 6, m.y + 6);
        ctx.moveTo(m.x + 6, m.y - 6);
        ctx.lineTo(m.x - 6, m.y + 6);
        ctx.stroke();
        ctx.strokeStyle = "#9b1d4a";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(m.x - 6, m.y - 6);
        ctx.lineTo(m.x + 6, m.y + 6);
        ctx.moveTo(m.x + 6, m.y - 6);
        ctx.lineTo(m.x - 6, m.y + 6);
        ctx.stroke();
      } else if (m.kind === "close") {
        ctx.beginPath();
        ctx.fillStyle = "#1c1916";
        ctx.arc(m.x, m.y, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#fbf8f3";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      } else {
        tri(m.x, m.y, m.kind === "long", m.kind === "long" ? "#1d6b45" : "#b23c2e");
      }
      priceMarks.push({ x: m.x, y: m.y, text: m.text });
    });

    if (!pending.length) {
      const label = t("noTrades");
      ctx.font = "12px sans-serif";
      const tw = ctx.measureText(label).width;
      const cx = pad.l + plotW / 2;
      const cy = pad.t + 14;
      ctx.fillStyle = "rgba(251, 248, 243, 0.85)";
      ctx.fillRect(cx - tw / 2 - 8, cy - 12, tw + 16, 20);
      ctx.fillStyle = "#8a8076";
      ctx.textAlign = "center";
      ctx.fillText(label, cx, cy + 3);
      ctx.textAlign = "start";
    }

    const fmt = (ms) => when(ms).slice(0, 5);
    ctx.fillStyle = "#8a8076";
    ctx.fillText(fmt(ks[0].t), pad.l, h - 8);
    ctx.fillText(fmt(ks[ks.length - 1].t), w - pad.r - 36, h - 8);
  }


  function tipEl() {
    let el = document.getElementById("lx-tip");
    if (!el) {
      el = document.createElement("div");
      el.id = "lx-tip";
      el.hidden = true;
      document.body.appendChild(el);
    }
    return el;
  }
  function onMove(e) {
    const canvas = e.target.closest && e.target.closest("#lx-price");
    const tip = tipEl();
    if (!canvas || !priceMarks.length) { tip.hidden = true; return; }
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const near = priceMarks
      .map((m) => ({ m, d: Math.hypot(m.x - x, m.y - y) }))
      .filter((o) => o.d <= 14)
      .sort((a, b) => a.d - b.d)
      .slice(0, 4);
    if (!near.length) { tip.hidden = true; return; }
    const seen = new Set();
    const lines = [];
    near.forEach((o) => { if (!seen.has(o.m.text)) { seen.add(o.m.text); lines.push(o.m.text); } });
    tip.textContent = lines.join("\n");
    tip.hidden = false;
    tip.style.left = Math.min(window.innerWidth - 220, e.clientX + 12) + "px";
    tip.style.top = Math.min(window.innerHeight - 80, e.clientY + 12) + "px";
  }

  function onClick(e) {
    const rangeBtn = e.target.closest("[data-lx-range]");
    if (rangeBtn) {
      range = rangeBtn.getAttribute("data-lx-range");
      render();
      return;
    }
    const btn = e.target.closest("[data-lx-sym]");
    if (btn) {
      symbol = btn.getAttribute("data-lx-sym");
      render();
      return;
    }
    if (e.target.closest && e.target.closest("#lx-price")) onMove(e);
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
      refresh();
      refreshKlines();
      if (!timer) timer = setInterval(refresh, POLL_MS);
      if (!klineTimer) klineTimer = setInterval(refreshKlines, KLINE_MS);
    } else {
      if (timer) { clearInterval(timer); timer = null; }
      if (klineTimer) { clearInterval(klineTimer); klineTimer = null; }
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
    const main = detail ? pct(detail.profitRate) : "—";
    const mainTone = detail ? toneOf(detail.profitRate) : "";
    const sub = detail ? `${t("amount")} ${money(detail.profitAmount)}` : "";
    let summary = t("loading");
    if (history.length) {
      const r = history[0];
      const side = r.direction === "long" ? t("long") : t("short");
      const isLiqRow = isLiq(r) || /liq|强平|爆仓/i.test(String(r.closeType || r.closeBy || ""));
      summary = isZh
        ? `未公开持仓 · 最近${isLiqRow ? t("liq") : t("close")} ${r.instrument} ${side} ${money(r.netProfit)}`
        : `Positions hidden · Last ${isLiqRow ? t("liq") : t("close")} ${r.instrument} ${side} ${money(r.netProfit)}`;
    } else if (status === "fail") {
      summary = t("fail");
    } else if (detail) {
      summary = isZh ? "未公开持仓 · 暂无历史记录" : "Positions hidden · No closed trades";
    }
    const roiRaw = detail ? num(detail.profitRate) : null;
    const pnlRaw = detail ? num(detail.profitAmount) : null;
    const winDetail = detail ? num(detail.winRate) : null;
    let winRatePct = winDetail != null ? (Math.abs(winDetail) <= 1 ? winDetail * 100 : winDetail) : null;
    if (winRatePct == null && history.length >= 3) {
      const scored = history.filter((r) => num(r.netProfit) != null);
      if (scored.length) winRatePct = (scored.filter((r) => num(r.netProfit) > 0).length / scored.length) * 100;
    }
    const levs = history.map((r) => num(r.leverage)).filter((x) => x != null && x > 0);
    const liqCount = history.filter((r) => isLiq(r) || /liq|强平|爆仓/i.test(String(r.closeType || r.closeBy || ""))).length;
    let tradesPerDay = null;
    if (history.length >= 2) {
      const times = history.map((r) => num(r.closeTime) || num(r.openTime)).filter((x) => x != null && x > 0);
      if (times.length >= 2) {
        const spanDays = Math.max(0.25, (Math.max(...times) - Math.min(...times)) / 86400000);
        tradesPerDay = history.length / spanDays;
      }
    }
    let mddPct = null;
    const mddCand = detail ? (num(detail.maxDrawdown) ?? num(detail.maxDrawdownRate) ?? num(detail.mdd)) : null;
    if (mddCand != null) {
      mddPct = Math.abs(mddCand) <= 1 ? Math.abs(mddCand) * 100 : Math.abs(mddCand);
    }
    const metrics = {
      ready: !!(detail || history.length),
      roiPct: roiRaw != null ? roiRaw * 100 : null,
      pnl: pnlRaw,
      monthPnl: null,
      winRatePct,
      mddPct,
      avgLeverage: levs.length ? levs.reduce((a, b) => a + b, 0) / levs.length : null,
      maxLeverage: levs.length ? Math.max(...levs) : null,
      positionMultiple: null,
      tradesPerDay,
      tradeCount: history.length,
      liqKnown: history.length > 0,
      liqCount,
      liqRatePct: history.length ? (liqCount / history.length) * 100 : null,
      accountValue: null,
      openCount: 0
    };
    return { status: st, statusText, main, mainTone, sub, summary, metrics };
  }

  window.BTC007_LIANGXI = {
    setActive,
    rerender() { if (built) render(); },
    getSummary,
    fetchSummary() { return refresh(true); },
    onUpdate(fn) { if (typeof fn === "function") summaryListeners.add(fn); },
    klineSources() { return Object.assign({}, klineSource); }
  };
})();
