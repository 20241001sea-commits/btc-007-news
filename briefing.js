/* Quiet daily briefing for the default homepage.
   ETF is read from here.now Site Data (etf_feed) or ./data/etf-feed.json.
   Never calls /api/etf or CoinGecko. Notices come from the existing news feed.
*/
(function () {
  const ETF_SITE = "./.herenow/data/etf_feed?limit=5";
  const ETF_FILE = "./data/etf-feed.json";
  const PLAN_SITE = "./.herenow/data/plan_feed?limit=5";
  const PLAN_FILE = "./data/plan-feed.json";

  const NOTICE_CHANNELS = new Set(["binance", "tier2", "tier3", "korea", "earn"]);
  const EXCLUDE_CHANNELS = new Set([
    "pricechange", "oi", "major", "cz",
    "kol-trading", "trader-leaderboard",
    "tradfi", "tfmoves", "alpha"
  ]);
  const MAJOR_COINS = new Set(["BTC", "ETH", "BITCOIN", "ETHEREUM", "WBTC", "WETH"]);
  const ETF_RE = /\b(etf|ibit|fbtc|gbtc|bitb|arkb|etha|feth|ethe|spot\s*etf|资金流|資金流|资金净流入|资金净流出)\b/i;
  const POLICY_RE = /(delist|下架|上架|listing|list |contract size|合约乘数|合约面值|margin|保证金|halt|暂停交易|暂停充|wallet maintenance|fork|硬分叉|监管|sec\b|cftc|custody|托管|储备证明|proof of reserve)/i;
  const MAJOR_TEXT_RE = /\b(btc|bitcoin|eth|ethereum|比特币|以太坊)\b/i;

  const NOTICE_LIMIT = 3;
  const POLL_MS = 5 * 60 * 1000;

  let ctx = null;
  let started = false;
  let etfSnap = null;
  let etfOrigin = ""; // site-data | local-snapshot | error
  let etfError = false;
  let etfLoading = true;
  let planSnap = null;
  let noticePool = [];
  const NEWS_PROXY = "/api/eqn";
  const NEWS_PUBLIC = "https://api.eqn.news/public/v1";
  const NOTICE_FETCH_CHANNELS = ["binance", "tier2", "tier3", "korea", "earn"];

  function attach(c) {
    ctx = c;
    if (!started) {
      started = true;
      refreshEtf();
      refreshPlan();
      refreshNotices();
      setInterval(() => {
        if (document.hidden) return;
        refreshEtf();
        refreshPlan();
        refreshNotices();
      }, POLL_MS);
    }
    sync();
  }

  function updateSponsorScroll(strip) {
    const el = strip || document.getElementById("sponsor-strip");
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    el.classList.toggle("is-overflowing", max > 4);
    el.classList.toggle("is-scrolled", el.scrollLeft > 4);
    /* Hide CTAs that have collapsed to a sliver (a vertical stroke).
       Visibility only — do not collapse width, or units lock at min-width. */
    const minCtaPx = 20;
    el.querySelectorAll(".sponsor-unit .sponsor-cta").forEach((cta) => {
      cta.classList.remove("is-too-small");
      const w = cta.clientWidth;
      cta.classList.toggle("is-too-small", w > 0 && w < minCtaPx);
    });
  }

  function bindSponsorScroll(strip) {
    if (!strip || strip.dataset.scrollBound === "1") return;
    strip.dataset.scrollBound = "1";
    const upd = () => updateSponsorScroll(strip);
    strip.addEventListener("scroll", upd, { passive: true });
    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(upd).observe(strip);
    }
    window.addEventListener("resize", upd);
    upd();
  }


  function parkGaea() {
    const gaea = document.getElementById("gaea-watch");
    const col = document.querySelector(".feed-col");
    if (!gaea || !col) return;
    if (gaea.parentElement !== col) col.insertBefore(gaea, col.firstChild);
  }

  function placeGaea(home) {
    const gaea = document.getElementById("gaea-watch");
    const slot = document.getElementById("brief-sponsor-slot");
    if (!gaea) return;
    if (home && slot) slot.after(gaea);
    else parkGaea();
  }

  function placeSponsor(home) {
    const strip = document.getElementById("sponsor-strip");
    const dock = document.getElementById("sponsor-dock");
    const slot = document.getElementById("brief-sponsor-slot");
    if (!strip) return;
    if (home && slot) {
      slot.appendChild(strip);
      strip.classList.add("is-brief-inline");
    } else if (dock) {
      dock.after(strip);
      strip.classList.remove("is-brief-inline");
    }
    bindSponsorScroll(strip);
    updateSponsorScroll(strip);
  }

  function isHome() {
    if (!ctx || !ctx.state) return false;
    const s = ctx.state;
    if (s.view && s.view !== "feed") return false;
    if (s.channel && s.channel !== "all") return false;
    if (s.query) return false;
    if (s.coin) return false;
    return true;
  }

  function t(key, vars) {
    return ctx && ctx.t ? ctx.t(key, vars) : key;
  }

  function esc(s) {
    return ctx && ctx.esc ? ctx.esc(s) : String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function feedItems() {
    if (!ctx || !ctx.state) return [];
    const items = ctx.state.items;
    const order = ctx.state.order || [];
    const out = [];
    for (const id of order) {
      const it = items && (items.get ? items.get(id) : items[id]);
      if (it) out.push(it);
    }
    return out;
  }

  function itemText(it) {
    const title = ctx && ctx.pickText ? (ctx.pickText(it.i18n) || "") : "";
    const coins = (it.coins || []).map((c) => (c && c.symbol) || c || "").join(" ");
    const ch = (it.channels || []).join(" ");
    return `${title} ${coins} ${ch}`.toLowerCase();
  }

  function itemCoins(it) {
    const set = new Set();
    for (const c of it.coins || []) {
      const s = String((c && c.symbol) || c || "").toUpperCase();
      if (s) set.add(s);
    }
    return set;
  }

  function hasMajorCoin(it) {
    const coins = itemCoins(it);
    for (const c of coins) if (MAJOR_COINS.has(c)) return true;
    return MAJOR_TEXT_RE.test(itemText(it));
  }

  /* Structured so a future plan source and real material news can flip the
     verdict. Not frozen forever-hardcoded booleans. */
  function publishedPlan() {
    const snap = planSnap;
    if (!snap || snap.ok !== true || snap.published !== true) return null;
    if (!snap.btc && !snap.eth) return null;
    return snap;
  }

  function isMaterialNews(it) {
    if (!it) return false;
    const chs = it.channels || [];
    if (chs.some((c) => EXCLUDE_CHANNELS.has(c) && !NOTICE_CHANNELS.has(c))) {
      // Price-move / OI / CZ chatter is not material on its own.
      if (!chs.some((c) => NOTICE_CHANNELS.has(c) || c === "main" || c === "binance")) return false;
    }
    const text = itemText(it);
    const major = hasMajorCoin(it);
    if (ETF_RE.test(text) && major) return true;
    if (major && POLICY_RE.test(text)) return true;
    return false;
  }

  function materialNews(items) {
    if (items) return items.filter(isMaterialNews);
    const seen = new Set();
    const merged = [];
    for (const it of feedItems().concat(noticePool)) {
      const id = String((ctx && ctx.itemId) ? ctx.itemId(it) : (it.id || it.no || ""));
      if (!id || seen.has(id)) continue;
      seen.add(id);
      merged.push(it);
    }
    return merged.filter(isMaterialNews);
  }

  function isNotice(it) {
    if (!it) return false;
    const chs = it.channels || [];
    if (!chs.some((c) => NOTICE_CHANNELS.has(c))) return false;
    if (chs.some((c) => EXCLUDE_CHANNELS.has(c))) return false;
    return true;
  }

  function noticeSourceItems() {
    return noticePool.length ? noticePool : feedItems().filter(isNotice);
  }

  function noticeItems() {
    const seen = new Set();
    const out = [];
    for (const it of noticeSourceItems()) {
      if (noticePool.length && !isNotice(it)) continue;
      const id = (ctx && ctx.itemId) ? ctx.itemId(it) : String(it.id || it.no || "");
      if (!id || seen.has(id)) continue;
      seen.add(id);
      out.push(it);
      if (out.length >= NOTICE_LIMIT) break;
    }
    return out;
  }

  function normalizeNotice(it) {
    if (!it || typeof it !== "object") return null;
    const ts = it.published_ts || (it.time ? Date.parse(it.time) : 0);
    const coins = (it.coins || []).map((c) => (typeof c === "string" ? { symbol: c } : c));
    const source = it.source && typeof it.source === "object"
      ? it.source
      : { display: it.source || "", display_zh: it.source || "" };
    return {
      ...it,
      id: String(it.id ?? it.no ?? ""),
      no: it.no,
      published_ts: ts,
      channels: it.channels || [],
      source,
      i18n: it.i18n || { en: it.en, zh: it.zh, ko: it.ko, tr: it.tr, ru: it.ru },
      coins
    };
  }

  async function fetchNoticeChannel(ch) {
    const paths = [
      `${NEWS_PROXY}/news?limit=12&ch=${encodeURIComponent(ch)}`,
      `${NEWS_PUBLIC}/news?limit=12&channel=${encodeURIComponent(ch)}`
    ];
    for (const url of paths) {
      try {
        const res = await fetch(`${url}${url.includes("?") ? "&" : "?"}t=${Date.now()}`, {
          cache: "no-cache",
          headers: { Accept: "application/json" }
        });
        if (!res.ok) continue;
        const data = await res.json();
        const items = data.items || data.news || [];
        if (!Array.isArray(items)) continue;
        return items.map(normalizeNotice).filter(Boolean);
      } catch {
        continue;
      }
    }
    return [];
  }

  async function refreshNotices() {
    try {
      const lists = await Promise.all(NOTICE_FETCH_CHANNELS.map(fetchNoticeChannel));
      const seen = new Set();
      const all = [];
      for (const list of lists) {
        for (const it of list) {
          const id = String(it.id || it.no || "");
          if (!id || seen.has(id)) continue;
          seen.add(id);
          all.push(it);
        }
      }
      all.sort((a, b) => (Number(b.published_ts) || 0) - (Number(a.published_ts) || 0));
      noticePool = all;
    } catch {
      if (!noticePool.length) noticePool = [];
    }
    render();
  }

  function autoVerdict() {
    if (publishedPlan()) return "watch";
    if (materialNews().length) return "watch";
    return "clear";
  }

  function parseEtfPayload(data) {
    if (data && data.ok === true && data.btc && data.eth) return data;
    const records = data && Array.isArray(data.records) ? data.records : [];
    for (const rec of records) {
      const payload = rec && rec.data;
      if (!payload) continue;
      if (payload.key && payload.key !== "etf") continue;
      const snap = payload.snap;
      if (snap && snap.ok === true && snap.btc && snap.eth) return snap;
    }
    return null;
  }

  function parsePlanPayload(data) {
    if (!data) return null;
    if (data.ok === true && data.published === true) return data;
    const records = Array.isArray(data.records) ? data.records : [];
    for (const rec of records) {
      const payload = rec && rec.data;
      if (!payload) continue;
      if (payload.key && payload.key !== "plan") continue;
      const snap = payload.snap;
      if (snap && snap.ok === true && snap.published === true) return snap;
    }
    return null;
  }

  async function loadJson(url) {
    const joiner = url.includes("?") ? "&" : "?";
    const res = await fetch(`${url}${joiner}t=${Date.now()}`, { cache: "no-cache" });
    if (!res.ok) throw new Error("http " + res.status);
    return res.json();
  }

  async function refreshEtf() {
    etfLoading = !etfSnap;
    render();
    try {
      try {
        const snap = parseEtfPayload(await loadJson(ETF_SITE));
        if (!snap) throw new Error("shape");
        etfSnap = snap;
        etfOrigin = "site-data";
        etfError = false;
        etfLoading = false;
        render();
        return;
      } catch {
        const snap = parseEtfPayload(await loadJson(ETF_FILE));
        if (!snap) throw new Error("shape");
        etfSnap = snap;
        etfOrigin = "local-snapshot";
        etfError = false;
        etfLoading = false;
        render();
      }
    } catch {
      etfError = true;
      etfLoading = false;
      if (!etfSnap) etfOrigin = "error";
      render();
    }
  }

  async function refreshPlan() {
    // Optional future source. Absence must stay empty — never infer from OHLC.
    try {
      try {
        planSnap = parsePlanPayload(await loadJson(PLAN_SITE));
      } catch {
        planSnap = parsePlanPayload(await loadJson(PLAN_FILE));
      }
    } catch {
      planSnap = null;
    }
    render();
  }

  function fmtFlow(n, unpublished) {
    if (unpublished || n == null || Number.isNaN(Number(n))) return "—";
    const v = Number(n);
    const abs = Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    if (v > 0) return "+" + abs;
    if (v < 0) return "−" + abs;
    return "0.0";
  }

  function netClass(n, unpublished) {
    if (unpublished || n == null) return "is-flat";
    if (n > 0) return "is-up";
    if (n < 0) return "is-down";
    return "is-flat";
  }


  const FLOW_WINDOW = 8;
  const FLOW_IN_PAD = 0.14;

  function etfTodayLive() {
    if (!etfSnap || !etfSnap.ok || !etfSnap.today_iso) return false;
    return ["btc", "eth"].some((k) => ((etfSnap[k] && etfSnap[k].rows) || []).some((r) => r.date === etfSnap.today_iso && isSettledRow(r)));
  }

  function isSettledRow(row) {
    return !!(row && row.published === true && row.total != null && !Number.isNaN(Number(row.total)));
  }

  function dayNum(row) {
    const iso = (row && row.date) || "";
    const m = iso.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return row && (row.label || row.date) || "";
    return String(parseInt(m[3], 10));
  }

  function flowWindow(rows) {
    const list = Array.isArray(rows) ? rows : [];
    return list.slice(-FLOW_WINDOW);
  }

  function publishedStreak(rows) {
    const published = (Array.isArray(rows) ? rows : []).filter(isSettledRow);
    if (!published.length) return null;
    const last = Number(published[published.length - 1].total);
    if (last === 0) return null;
    const dir = last < 0 ? "out" : "in";
    let n = 0;
    for (let i = published.length - 1; i >= 0; i--) {
      const v = Number(published[i].total);
      if ((dir === "out" && v < 0) || (dir === "in" && v > 0)) n += 1;
      else break;
    }
    if (n < 2) return null;
    return { n, dir };
  }

  function renderFlowChart(rows) {
    const days = flowWindow(rows);
    if (!days.length) return "";
    const published = days.filter(isSettledRow);
    const maxOut = Math.max(0, ...published.map((r) => Math.min(0, Number(r.total))).map((v) => Math.abs(v)));
    const maxIn = Math.max(0, ...published.map((r) => Math.max(0, Number(r.total))));
    let zeroTop;
    if (!maxIn && !maxOut) zeroTop = 50;
    else if (!maxIn) zeroTop = FLOW_IN_PAD * 100;
    else if (!maxOut) zeroTop = 100 - FLOW_IN_PAD * 100;
    else zeroTop = Math.min(80, Math.max(20, (maxIn / (maxIn + maxOut)) * 100));
    const outRoom = 100 - zeroTop;
    const cols = days.map((row) => {
      const pending = !isSettledRow(row);
      if (pending) {
        return `<div class="etf-flow-col is-pending" title="${esc(t("brief_etf_unpublished"))}">
          <div class="etf-flow-track"><span class="etf-flow-slot" style="top:${zeroTop}%;height:18px"></span></div>
        </div>`;
      }
      const v = Number(row.total);
      if (v === 0) {
        return `<div class="etf-flow-col is-flat">
          <div class="etf-flow-track"></div>
        </div>`;
      }
      const isOut = v < 0;
      const style = isOut
        ? `top:${zeroTop}%;height:${maxOut ? (Math.abs(v) / maxOut) * outRoom : 0}%;`
        : `bottom:${100 - zeroTop}%;height:${maxIn ? (v / maxIn) * zeroTop : 0}%;`;
      return `<div class="etf-flow-col">
        <div class="etf-flow-track"><span class="etf-flow-bar ${isOut ? "is-out" : "is-in"}" style="${style}"></span></div>
      </div>`;
    }).join("");
    const labels = days.map((row) => {
      const pending = !isSettledRow(row);
      return `<span class="${pending ? "is-pending" : ""}">${esc(dayNum(row))}</span>`;
    }).join("");
    const streak = publishedStreak(rows);
    let streakHtml = "";
    if (streak) {
      const key = streak.dir === "out" ? "brief_etf_streak_out" : "brief_etf_streak_in";
      streakHtml = `<p class="etf-flow-streak ${streak.dir === "in" ? "is-up" : ""}">${esc(t(key, { n: streak.n }))}</p>`;
    }
    return `<div class="etf-flow">
      <div class="etf-flow-head">
        <p class="etf-flow-legend"><span><i class="is-in"></i>${esc(t("brief_etf_inflow"))}</span><span><i class="is-out"></i>${esc(t("brief_etf_outflow"))}</span></p>
      </div>
      <div class="etf-flow-chart">
        <span class="etf-flow-zero" style="top:${zeroTop}%"></span>
        ${cols}
      </div>
      <p class="etf-flow-labels">${labels}</p>
      ${streakHtml}
    </div>`;
  }

  function pickDay(asset) {
    const rows = (asset && asset.rows) || [];
    if (!rows.length) return null;
    const todayIso = (etfSnap && etfSnap.today_iso) || "";
    const today = rows.find((r) => r.date === todayIso) || rows[rows.length - 1];
    const published = [...rows].reverse().find(isSettledRow);
    return { today, published, rows };
  }

  function moverList(row, limit) {
    if (!row || !row.published || !row.flows) return [];
    const entries = Object.entries(row.flows)
      .filter(([, v]) => typeof v === "number" && v !== 0)
      .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
      .slice(0, limit);
    return entries;
  }

  function renderDayLine(row, unpublished, statusKey) {
    if (!row) return "";
    const net = unpublished ? null : row.total;
    const dateLabel = row.label || row.date || "—";
    const sub = unpublished ? t("brief_etf_unpublished") : t(statusKey || "brief_etf_published");
    const movers = unpublished ? [] : moverList(row, 4);
    const moversHtml = movers.length
      ? `<ul class="etf-movers">${movers.map(([k, v]) =>
          `<li class="${esc(netClass(v, false))}">${esc(k)} ${esc(fmtFlow(v, false))}</li>`
        ).join("")}</ul>`
      : "";
    if (unpublished) {
      return `<p class="etf-card-unpub"><span class="etf-status-tag">${esc(dateLabel)} · ${esc(sub)}</span></p>`;
    }
    return `<div class="etf-day is-settled">
      <p class="etf-card-date">${esc(dateLabel)} · ${esc(sub)}</p>
      <p class="etf-card-net ${esc(netClass(net, false))}">${esc(fmtFlow(net, false))}<span class="etf-card-unit">${esc(t("brief_etf_unit"))}</span></p>
      ${moversHtml}
    </div>`;
  }

  function pendingTodayLabel(pair) {
    const day = pair && pair.today;
    const pub = pair && pair.published;
    if (!day || isSettledRow(day)) return "";
    if (pub && pub.date === day.date) return "";
    return day.label || day.date || "";
  }

  function renderEtfCard(label, pair) {
    const day = pair && pair.today;
    const pub = pair && pair.published;
    const todayUnpub = !day || !isSettledRow(day);
    let body;
    if (todayUnpub) {
      // Lead with the latest published day. The empty "today · unpublished"
      // pill used to sit above it and read like the headline date.
      if (pub) body = renderDayLine(pub, false, "brief_etf_latest");
      else body = "";
    } else {
      body = renderDayLine(day, false);
    }
    const rows = (pair && pair.rows) || [];
    const chart = renderFlowChart(rows);
    return `<article class="etf-card">
      <p class="etf-card-name">${esc(label)}</p>
      ${body || `<p class="etf-card-date">—</p>`}
      ${chart}
    </article>`;
  }

  function formatClose(d) {
    try {
      return new Intl.DateTimeFormat("zh-CN", {
        timeZone: "Asia/Hong_Kong",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
      }).format(d).replace(/\//g, "-") + " HKT";
    } catch {
      return d.toISOString();
    }
  }

  function lastAndNextClose(now) {
    const t0 = now.getTime();
    // 4H bars close at UTC 00/04/08/12/16/20 (= 08/12/16/20/00/04 HKT).
    const utc = new Date(t0);
    const hour = utc.getUTCHours();
    const closeHour = Math.floor(hour / 4) * 4;
    const last = new Date(Date.UTC(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate(), closeHour, 0, 0, 0));
    const next = new Date(last.getTime() + 4 * 60 * 60 * 1000);
    return { last, next };
  }

  function planLevels(side) {
    const plan = publishedPlan();
    const block = plan && plan[side];
    if (!block) return { empty: true, target: "—", stop: "—", invalid: "—" };
    const target = block.target != null && block.target !== "" ? String(block.target) : "—";
    const stop = block.stop != null && block.stop !== "" ? String(block.stop) : "—";
    const invalid = (block.invalidation != null && block.invalidation !== "")
      ? String(block.invalidation)
      : (block.invalid != null && block.invalid !== "" ? String(block.invalid) : "—");
    const empty = target === "—" && stop === "—" && invalid === "—";
    return { empty, target, stop, invalid };
  }

  function renderPlanCard(name, side) {
    const lv = planLevels(side);
    return `<article class="plan-card">
      <h3>${esc(name)}</h3>
      <p class="plan-empty">${esc(lv.empty ? t("brief_plan_empty") : t("brief_plan_live"))}</p>
      <dl class="plan-rows">
        <dt>${esc(t("brief_plan_target"))}</dt><dd class="${lv.target === "—" ? "is-empty" : ""}">${esc(lv.target)}</dd>
        <dt>${esc(t("brief_plan_stop"))}</dt><dd class="${lv.stop === "—" ? "is-empty" : ""}">${esc(lv.stop)}</dd>
        <dt>${esc(t("brief_plan_invalid"))}</dt><dd class="${lv.invalid === "—" ? "is-empty" : ""}">${esc(lv.invalid)}</dd>
      </dl>
    </article>`;
  }

  function noticeTitle(it) {
    const raw = ctx && ctx.pickText ? (ctx.pickText(it.i18n) || "") : "";
    const head = raw.split(/\n\n+/)[0].trim();
    return head || raw || "—";
  }

  function renderNotices() {
    const rows = noticeItems();
    if (!rows.length) {
      return `<p class="brief-note">${esc(t("brief_notices_empty"))}</p>`;
    }
    return `<ol class="notice-list">${rows.map((it) => {
      const id = ctx.itemId ? ctx.itemId(it) : String(it.id || it.no || "");
      const ch = (it.channels && it.channels[0]) || "";
      const chLabel = ch && ctx.channelLabel ? ctx.channelLabel(ch) : ch;
      const src = ctx.sourceLabel && it.source ? ctx.sourceLabel(it.source) : "";
      const when = ctx.formatCardTime ? ctx.formatCardTime(Number(it.published_ts) || 0) : "";
      const whenText = when && when.time ? `${when.time} (${when.zone || "Asia/Hong_Kong"})` : "";
      return `<li><button type="button" class="notice-item" data-id="${esc(id)}">
        <p class="notice-title">${esc(noticeTitle(it))}</p>
        <div class="notice-meta">
          <span class="notice-confirmed">${esc(t("brief_notice_confirmed"))}</span>
          ${chLabel ? `<span>${esc(chLabel)}</span>` : ""}
          ${src ? `<span>${esc(src)}</span>` : ""}
          ${whenText ? `<time>${esc(whenText)}</time>` : ""}
        </div>
      </button></li>`;
    }).join("")}</ol>`;
  }

  function bindNoticeClicks(root) {
    root.querySelectorAll(".notice-item[data-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-id");
        if (id && ctx && ctx.openArticle) ctx.openArticle(id, true);
      });
    });
  }

  function render() {
    const root = document.getElementById("briefing");
    if (!root || !ctx) return;
    // Park the live sponsor row before rewriting briefing HTML.
    placeSponsor(false);
    parkGaea();
    const home = isHome();
    root.hidden = !home;
    const col = document.querySelector(".feed-col");
    if (col) col.classList.toggle("is-briefing-home", home);
    document.body.classList.toggle("is-briefing-home", home);
    if (!home) {
      placeSponsor(false);
      if (ctx.measureChrome) ctx.measureChrome();
      return;
    }

    const closes = lastAndNextClose(new Date());
    const planFoot = t("brief_plan_footnote", {
      last: formatClose(closes.last),
      next: formatClose(closes.next)
    });
    const hasPlan = !!publishedPlan();
    const planHtml = hasPlan
      ? `<section class="brief-panel brief-demoted" aria-labelledby="plan-heading">
        <div class="brief-panel-head">
          <h2 id="plan-heading" class="brief-plan-title">${esc(t("brief_plan_title"))}</h2>
        </div>
        <div class="plan-grid">
          ${renderPlanCard("BTC", "btc")}
          ${renderPlanCard("ETH", "eth")}
        </div>
        <p class="brief-foot">${esc(planFoot)}</p>
      </section>`
      : `<p class="brief-plan-emptyline" id="plan-heading">${esc(t("brief_plan_title"))} · ${esc(t("brief_plan_empty"))}<span class="brief-plan-emptyhint"> ${esc(planFoot)}</span></p>`;

    let etfBody;
    const etfPanelClass = etfLoading && !etfSnap ? "is-loading" : (etfError && !etfSnap ? "is-error" : (etfSnap ? "is-ready" : "is-loading"));
    if (etfSnap && etfSnap.ok) {
      const btc = pickDay(etfSnap.btc);
      const eth = pickDay(etfSnap.eth);
      const srcWhen = etfSnap.fetched_at || "";
      const pendingLabel = pendingTodayLabel(btc) || pendingTodayLabel(eth);
      const waitHtml = pendingLabel
        ? `<p class="etf-wait">${esc(t("brief_etf_wait", { date: pendingLabel }))}</p>`
        : "";
      etfBody = `${waitHtml}<div class="etf-grid">
        ${renderEtfCard(t("brief_etf_btc"), btc)}
        ${renderEtfCard(t("brief_etf_eth"), eth)}
      </div>
      <p class="etf-flow-hint">${esc(t("brief_etf_flow_hint"))}</p>
      <p class="brief-source" data-etf-origin="${esc(etfOrigin)}">${esc(t("brief_etf_source"))} · ${esc(srcWhen)}</p>`;
    } else if (etfError) {
      etfBody = `<p class="etf-status">${esc(t("brief_etf_fail"))}</p>`;
    } else {
      etfBody = `<p class="etf-status">${esc(t("brief_etf_loading"))}</p>`;
    }

    root.innerHTML = `
      <div id="brief-sponsor-slot" class="brief-sponsor-slot"></div>
      <section class="brief-panel" id="etf-panel" data-etf-origin="${esc(etfOrigin)}" aria-labelledby="etf-heading">
        <div class="brief-panel-head">
          <h2 id="etf-heading">${esc(t("brief_etf_title"))}${etfTodayLive() ? ` <span class="etf-live-tag">${esc(t("brief_etf_live"))}</span>` : ""}</h2>
        </div>
        ${etfBody}
      </section>
      <section class="brief-panel" aria-labelledby="notices-heading">
        <div class="brief-panel-head">
          <h2 id="notices-heading">${esc(t("brief_notices_title"))}</h2>
        </div>
        ${renderNotices()}
      </section>
      ${planHtml}
      <p class="brief-disclaimer">${esc(t("brief_disclaimer"))}</p>
    `;

    const panel = document.getElementById("etf-panel");
    if (panel) {
      panel.classList.toggle("is-ready", etfPanelClass === "is-ready");
      panel.classList.toggle("is-loading", etfPanelClass === "is-loading");
      panel.classList.toggle("is-error", etfPanelClass === "is-error");
    }
    bindNoticeClicks(root);
    placeSponsor(true);
    placeGaea(true);
    if (ctx.measureChrome) ctx.measureChrome();
  }

  function sync() {
    render();
  }

  window.BTC007_BRIEFING = {
    attach,
    sync,
    isHome,
    publishedPlan,
    materialNews,
    autoVerdict
  };
})();
