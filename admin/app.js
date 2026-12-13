(() => {
  const RANGES = ["24h", "7d", "30d", "90d", "all"];
  const HK_TZ = "Asia/Hong_Kong";
  const LANG_KEY = "btc007-admin-lang";
  const THEME_KEY = "btc007-admin-theme";
  const RANGE_KEY = "btc007-admin-range";
  const SELF_HOSTS = new Set(["polite-lotus-yhf8.here.now", "www.polite-lotus-yhf8.here.now"]);
  const RANGE_MS = { "24h": 24 * 3600e3, "7d": 7 * 86400e3, "30d": 30 * 86400e3, "90d": 90 * 86400e3 };
  const PAGE_SIZE = 25;
  const VISIT_PAGE = 100;
  const VISIT_MAX = 1000;
  const VISIT_PAGES = 15;
  const AD_PAGE = 100;
  const AD_MAX = 2000;
  const AD_PAGES = 20;
  const AD_LIST = [
    { id: "pokepay", key: "ad_pokepay" },
    { id: "derouter", key: "ad_derouter" },
    { id: "gmgn", key: "ad_gmgn" },
    { id: "binance", key: "ad_binance" }
  ];
  const AD_IDS = new Set(AD_LIST.map((a) => a.id));

  const state = {
    lang: "zh",
    range: "30d",
    data: null,
    visits: [],
    visitsStatus: "empty",
    adClicks: [],
    adsStatus: "empty",
    loading: false,
    recentPage: 0,
    chart: { mode: "daily", points: [] }
  };

  const $ = (id) => document.getElementById(id);

  function t(key) {
    const pack = I18N[state.lang] || I18N.zh;
    return pack[key] || I18N.en[key] || key;
  }

  function rangeLabel(range) {
    const key = range === "all" ? "range_all" : `range_${range}`;
    const label = t(key);
    return label && label !== key ? label : range;
  }

  function channelLabel(key) {
    const pack = (typeof CHANNEL_LABELS !== "undefined" && CHANNEL_LABELS[state.lang]) || {};
    return pack[key] || pack.all && key === "all" && pack.all || key || t("unknown");
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function setLang(lang) {
    state.lang = lang === "en" ? "en" : "zh";
    localStorage.setItem(LANG_KEY, state.lang);
    document.documentElement.lang = state.lang === "zh" ? "zh-Hans" : "en";
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      el.textContent = t(el.getAttribute("data-i18n"));
    });
    document.querySelectorAll("[data-i18n-aria]").forEach((el) => {
      el.setAttribute("aria-label", t(el.getAttribute("data-i18n-aria")));
    });
    document.title = state.lang === "zh" ? "BTC-007 News 后台" : "BTC-007 News analytics";
    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.setAttribute("aria-pressed", btn.dataset.lang === state.lang ? "true" : "false");
    });
    if (state.data) renderAll();
    else renderMeta();
  }

  function setTheme(theme) {
    const next = theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem(THEME_KEY, next);
    const color = next === "light" ? "#eef1f4" : "#071018";
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", color));
    if (state.data) drawChart();
  }

  function formatInt(n) {
    const value = Number(n);
    if (!Number.isFinite(value)) return "—";
    return new Intl.NumberFormat(state.lang === "zh" ? "zh-CN" : "en-US").format(value);
  }

  function formatPct(n) {
    if (!Number.isFinite(n)) return "—";
    const digits = n > 0 && n < 0.1 ? 1 : 0;
    return `${new Intl.NumberFormat(state.lang === "zh" ? "zh-CN" : "en-US", {
      maximumFractionDigits: digits,
      minimumFractionDigits: digits
    }).format(n)}%`;
  }


  function formatShare(n) {
    if (!Number.isFinite(n)) return "—";
    if (n <= 0) return "0%";
    const digits = n < 1 ? (n < 0.1 ? 2 : 1) : (n < 10 ? 1 : 0);
    return `${new Intl.NumberFormat(state.lang === "zh" ? "zh-CN" : "en-US", {
      maximumFractionDigits: digits,
      minimumFractionDigits: digits
    }).format(n)}%`;
  }


  function formatRatio(n) {
    if (!Number.isFinite(n)) return "—";
    return new Intl.NumberFormat(state.lang === "zh" ? "zh-CN" : "en-US", {
      maximumFractionDigits: 2,
      minimumFractionDigits: n >= 10 ? 1 : 2
    }).format(n);
  }

  function hkParts(date, opts) {
    return new Intl.DateTimeFormat(state.lang === "zh" ? "zh-CN" : "en-GB", {
      timeZone: HK_TZ,
      hour12: false,
      ...opts
    }).formatToParts(date);
  }

  function part(parts, type) {
    return (parts.find((p) => p.type === type) || {}).value || "";
  }

  function formatHk(iso, mode) {
    if (!iso) return "—";
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "—";
    if (mode === "short") {
      const p = hkParts(date, { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
      return `${part(p, "month")}-${part(p, "day")} ${part(p, "hour")}:${part(p, "minute")} HKT`;
    }
    const formatted = new Intl.DateTimeFormat(state.lang === "zh" ? "zh-CN" : "en-GB", {
      timeZone: HK_TZ,
      year: "numeric",
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false
    }).format(date);
    return `${formatted} HKT`;
  }

  function countryName(code) {
    if (!code || code === "Unknown" || code === "unknown") return t("unknown");
    try {
      const names = new Intl.DisplayNames([state.lang === "zh" ? "zh-CN" : "en"], { type: "region" });
      const name = names.of(String(code).toUpperCase()) || code;
      return { name, code: String(code).toUpperCase() };
    } catch {
      return { name: code, code };
    }
  }

  function prettyReferrer(raw) {
    const value = String(raw || "").trim();
    if (!value || /^direct$/i.test(value)) return t("direct");
    let host = value;
    try {
      if (/^https?:/i.test(value)) host = new URL(value).hostname;
    } catch { /* keep */ }
    host = host.replace(/^www\./, "");
    if (SELF_HOSTS.has(host) || host.endsWith("polite-lotus-yhf8.here.now")) return t("internal");
    if (host === "t.co" || host === "x.com" || host === "twitter.com" || host === "mobile.twitter.com") return "X";
    return host;
  }

  function showStatus(message, kind) {
    const el = $("status-line");
    if (!message) {
      el.hidden = true;
      el.textContent = "";
      return;
    }
    el.hidden = false;
    el.dataset.kind = kind || "error";
    el.textContent = message;
  }

  function rangeStart(range) {
    if (range === "all" || !RANGE_MS[range]) return 0;
    return Date.now() - RANGE_MS[range];
  }

  function hkDayKey(date) {
    const d = date instanceof Date ? date : new Date(date);
    if (!(d instanceof Date) || Number.isNaN(d.getTime())) return "";
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: HK_TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(d);
  }

  function dayInAdRange(dayKey, range) {
    if (!dayKey || !/^\d{4}-\d{2}-\d{2}$/.test(dayKey)) return false;
    if (range === "all") return true;
    const today = hkDayKey(new Date());
    if (dayKey > today) return false;
    if (range === "24h") return dayKey === today;
    const startKey = hkDayKey(new Date(rangeStart(range)));
    return !!startKey && dayKey >= startKey;
  }

  function inRange(iso, range) {
    if (range === "all") return true;
    const ts = Date.parse(iso);
    if (!Number.isFinite(ts)) return false;
    return ts >= rangeStart(range);
  }

  function visitsInRange() {
    return state.visits.filter((r) => inRange(r.createdAt, state.range));
  }

  function renderMeta() {
    const data = state.data;
    const parts = [];
    if (data && data.analyticsStartedAt) parts.push(`${t("started")} ${formatHk(data.analyticsStartedAt)}`);
    if (data && data.lastEventAt) parts.push(`${t("last_event")} ${formatHk(data.lastEventAt)}`);
    else if (data) parts.push(t("no_events"));
    if (data && data.range) parts.push(`${t("range_label")} ${rangeLabel(data.range)}`);
    const ranged = visitsInRange();
    if (state.visitsStatus === "ok" && ranged.length) {
      parts.push(`${formatInt(ranged.length)} ${t("of_visits")}`);
    }
    $("meta-line").textContent = parts.join("  ·  ");
  }

  function renderKpis() {
    const totals = (state.data && state.data.totals) || {};
    $("kpi-all-time").textContent = formatInt(totals.allTimeViews);
    $("kpi-range-views").textContent = formatInt(totals.rangeViews);
    $("kpi-range-visitors").textContent = formatInt(totals.rangeVisitors);
    const views = Number(totals.rangeViews);
    const visitors = Number(totals.rangeVisitors);
    $("kpi-vpv").textContent = visitors > 0 && Number.isFinite(views) ? formatRatio(views / visitors) : "—";

    if (state.visitsStatus === "error") {
      $("kpi-site-views").textContent = "—";
      $("kpi-site-visitors").textContent = "—";
      $("kpi-returning").textContent = "—";
      return;
    }
    const rows = visitsInRange();
    if (state.visitsStatus !== "ok" && !rows.length) {
      $("kpi-site-views").textContent = formatInt(0);
      $("kpi-site-visitors").textContent = formatInt(0);
      $("kpi-returning").textContent = t("empty");
      return;
    }
    const vids = new Map();
    rows.forEach((r) => {
      const id = r.vid;
      if (!id) return;
      if (!vids.has(id)) vids.set(id, !!r.returning);
      else if (r.returning) vids.set(id, true);
    });
    const unique = vids.size;
    const returning = [...vids.values()].filter(Boolean).length;
    $("kpi-site-views").textContent = formatInt(rows.length);
    $("kpi-site-visitors").textContent = formatInt(unique);
    $("kpi-returning").textContent = unique ? formatPct((returning / unique) * 100) : t("empty");
  }

  function countBy(rows, getter) {
    const map = new Map();
    rows.forEach((r) => {
      const key = getter(r);
      const k = key == null || key === "" ? "" : String(key);
      map.set(k, (map.get(k) || 0) + 1);
    });
    return [...map.entries()]
      .map(([key, count]) => ({ key, count }))
      .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
  }

  function collapseOthers(items, limit) {
    if (items.length <= limit) return items;
    const head = items.slice(0, limit);
    const rest = items.slice(limit).reduce((s, x) => s + x.count, 0);
    head.push({ key: "__other__", count: rest });
    return head;
  }

  function renderBars(el, items, { labelOf, emptyText } = {}) {
    if (!el) return;
    if (!items || !items.length) {
      el.innerHTML = `<p class="empty">${escapeHtml(emptyText || t("empty"))}</p>`;
      return;
    }
    const total = items.reduce((s, x) => s + x.count, 0) || 1;
    const max = Math.max(...items.map((x) => x.count), 1);
    el.innerHTML = items.map((item) => {
      const label = item.key === "__other__" ? t("others") : (labelOf ? labelOf(item.key, item) : (item.key || t("unknown")));
      const pct = (item.count / total) * 100;
      const width = Math.max(3, Math.round((item.count / max) * 100));
      return `<div class="brk-row">
        <div class="brk-lab" title="${escapeHtml(typeof label === "string" ? label : item.key)}">${typeof label === "string" ? escapeHtml(label) : label}</div>
        <div class="brk-track"><span class="brk-fill" style="width:${width}%"></span></div>
        <div class="brk-val"><b>${escapeHtml(formatInt(item.count))}</b><em>${escapeHtml(formatPct(pct))}</em></div>
      </div>`;
    }).join("");
  }

  function siteLangLabel(code) {
    const key = `lang_${String(code || "").toLowerCase()}`;
    if (I18N[state.lang] && I18N[state.lang][key]) return t(key);
    return code || t("unknown");
  }

  function navLangLabel(code) {
    if (!code) return t("unknown");
    try {
      const names = new Intl.DisplayNames([state.lang === "zh" ? "zh-CN" : "en"], { type: "language" });
      return names.of(code) || names.of(String(code).split("-")[0]) || code;
    } catch {
      return code;
    }
  }

  function deviceLabel(v) {
    if (v === "phone" || v === "tablet" || v === "desktop") return t(`device_${v}`);
    return v || t("unknown");
  }

  function viewLabel(v) {
    if (v === "feed" || v === "markets" || v === "article") return t(`view_${v}`);
    return v || t("unknown");
  }

  function renderBreakdowns() {
    const rows = visitsInRange();
    const emptySite = state.visitsStatus === "error" ? t("visits_error") : (t("recent_empty"));
    const useEmpty = !rows.length;
    const emptyEl = $("site-empty");
    if (emptyEl) {
      emptyEl.hidden = !useEmpty;
      emptyEl.textContent = emptySite;
    }
    document.querySelectorAll('[data-src="site"]').forEach((el) => {
      el.hidden = useEmpty;
    });

    renderBars($("break-channels"), useEmpty ? [] : collapseOthers(countBy(rows, (r) => r.channel || "all"), 12), {
      labelOf: (k) => channelLabel(k || "all"),
      emptyText: useEmpty ? emptySite : t("empty")
    });
    renderBars($("break-lang"), useEmpty ? [] : countBy(rows, (r) => r.lang), {
      labelOf: siteLangLabel,
      emptyText: useEmpty ? emptySite : t("empty")
    });
    renderBars($("break-navlang"), useEmpty ? [] : collapseOthers(countBy(rows, (r) => r.nav_lang), 12), {
      labelOf: navLangLabel,
      emptyText: useEmpty ? emptySite : t("empty")
    });
    renderBars($("break-device"), useEmpty ? [] : countBy(rows, (r) => r.device), {
      labelOf: deviceLabel,
      emptyText: useEmpty ? emptySite : t("empty")
    });
    renderBars($("break-os"), useEmpty ? [] : countBy(rows, (r) => r.os), {
      labelOf: (k) => k || t("unknown"),
      emptyText: useEmpty ? emptySite : t("empty")
    });
    renderBars($("break-browser"), useEmpty ? [] : countBy(rows, (r) => r.browser), {
      labelOf: (k) => k || t("unknown"),
      emptyText: useEmpty ? emptySite : t("empty")
    });
    renderBars($("break-vw"), useEmpty ? [] : countBy(rows, (r) => r.vw), {
      labelOf: (k) => k || t("unknown"),
      emptyText: useEmpty ? emptySite : t("empty")
    });
    renderBars($("break-tz"), useEmpty ? [] : collapseOthers(countBy(rows, (r) => r.tz), 12), {
      labelOf: (k) => k || t("unknown"),
      emptyText: useEmpty ? emptySite : t("empty")
    });
    renderBars($("break-view"), useEmpty ? [] : countBy(rows, (r) => r.view), {
      labelOf: viewLabel,
      emptyText: useEmpty ? emptySite : t("empty")
    });

    const coins = rows.filter((r) => r.coin);
    const coinPanel = $("panel-coins");
    if (!coins.length) coinPanel.hidden = true;
    else {
      coinPanel.hidden = false;
      renderBars($("break-coins"), collapseOthers(countBy(coins, (r) => r.coin), 12), {
        labelOf: (k) => k
      });
    }

    const hasUtm = rows.some((r) => r.utm_source || r.utm_medium || r.utm_campaign);
    const utmPanel = $("panel-utm");
    if (!hasUtm) utmPanel.hidden = true;
    else {
      utmPanel.hidden = false;
      const blocks = [
        ["utm_source", t("utm_source")],
        ["utm_medium", t("utm_medium")],
        ["utm_campaign", t("utm_campaign")]
      ].filter(([key]) => rows.some((r) => r[key]));
      $("break-utm").innerHTML = blocks.map(([key, title]) => {
        const wrap = document.createElement("div");
        wrap.innerHTML = `<p class="break-subhead">${escapeHtml(title)}</p><div class="break-list"></div>`;
        renderBars(wrap.querySelector(".break-list"), collapseOthers(countBy(rows.filter((r) => r[key]), (r) => r[key]), 8), {
          labelOf: (k) => k || t("unknown")
        });
        return wrap.innerHTML;
      }).join("");
    }

    renderReferrers(rows);
    renderCountries();
    renderSecondary();
  }

  function renderReferrers(rows) {
    const el = $("break-referrers");
    const siteItems = countBy(rows, (r) => prettyReferrer(r.ref_host || "Direct"));
    const hnRaw = (state.data && state.data.topReferrers) || [];
    const hnMap = new Map();
    hnRaw.forEach((r) => {
      const label = prettyReferrer(r.referrer);
      hnMap.set(label, (hnMap.get(label) || 0) + (r.views || 0));
    });
    const hnItems = [...hnMap.entries()].map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count);
    const siteHtml = document.createElement("div");
    renderBars(siteHtml, collapseOthers(siteItems, 10), { labelOf: (k) => k, emptyText: t("empty") });
    const hnHtml = document.createElement("div");
    renderBars(hnHtml, collapseOthers(hnItems, 10), { labelOf: (k) => k, emptyText: t("empty") });
    el.innerHTML = `<p class="break-subhead">${escapeHtml(t("referrers_site"))}</p>${siteHtml.innerHTML}<p class="break-subhead">${escapeHtml(t("referrers_hn"))}</p>${hnHtml.innerHTML}`;
  }

  function renderCountries() {
    const el = $("break-countries");
    const rows = (state.data && state.data.topCountries) || [];
    renderBars(el, rows.map((r) => ({ key: r.country || "", count: r.views || 0 })), {
      labelOf: (k) => {
        const c = countryName(k);
        if (typeof c === "string") return c;
        return `${c.name} · ${c.code}`;
      }
    });
  }

  function renderSecondary() {
    const paths = (state.data && state.data.topPaths) || [];
    renderBars($("break-paths"), paths.map((r) => ({ key: r.path || "/", count: r.views || 0 })), {
      labelOf: (k) => k || "/"
    });
    const crawlers = (state.data && state.data.topCrawlers) || [];
    renderBars($("break-crawlers"), crawlers.map((r) => ({ key: r.crawler || "", count: r.hits || 0 })), {
      labelOf: (k) => k || t("unknown")
    });
    const missing = (state.data && state.data.top404Paths) || [];
    const el = $("table-404");
    if (!missing.length) {
      el.innerHTML = `<p class="empty">${escapeHtml(t("empty"))}</p>`;
      return;
    }
    const max = Math.max(...missing.map((r) => r.hits || 0), 1);
    el.innerHTML = `<table><thead><tr>
      <th>${escapeHtml(t("col_path"))}</th>
      <th>${escapeHtml(t("col_referrer"))}</th>
      <th class="num">${escapeHtml(t("col_hits"))}</th>
    </tr></thead><tbody>${missing.map((r) => `<tr>
      <td class="path">${escapeHtml(r.path || "/")}</td>
      <td class="clip">${escapeHtml(prettyReferrer(r.referrer || "—"))}</td>
      <td class="num">${escapeHtml(formatInt(r.hits))}</td>
    </tr>`).join("")}</tbody></table>`;
    void max;
  }

  function renderRecent() {
    const el = $("table-recent");
    const pager = $("recent-pager");
    const rows = visitsInRange().slice().sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    $("recent-meta").textContent = state.visitsStatus === "error"
      ? t("visits_error")
      : (rows.length ? `${formatInt(rows.length)} ${t("of_visits")}` : "");
    if (!rows.length) {
      el.innerHTML = `<p class="empty">${escapeHtml(state.visitsStatus === "error" ? t("visits_error") : t("recent_empty"))}</p>`;
      pager.hidden = true;
      return;
    }
    const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    if (state.recentPage >= pages) state.recentPage = pages - 1;
    if (state.recentPage < 0) state.recentPage = 0;
    const slice = rows.slice(state.recentPage * PAGE_SIZE, (state.recentPage + 1) * PAGE_SIZE);
    el.innerHTML = `<table><thead><tr>
      <th>${escapeHtml(t("col_time"))}</th>
      <th>${escapeHtml(t("col_device"))}</th>
      <th>${escapeHtml(t("col_os"))}</th>
      <th>${escapeHtml(t("col_browser"))}</th>
      <th>${escapeHtml(t("col_lang"))}</th>
      <th>${escapeHtml(t("col_channel"))}</th>
      <th>${escapeHtml(t("col_view"))}</th>
      <th>${escapeHtml(t("col_coin_article"))}</th>
      <th>${escapeHtml(t("col_ref"))}</th>
      <th>${escapeHtml(t("col_tz"))}</th>
      <th>${escapeHtml(t("col_visitor"))}</th>
    </tr></thead><tbody>${slice.map((r) => {
      const extra = [r.coin, r.article].filter(Boolean).join(" · ") || "—";
      return `<tr>
        <td class="time">${escapeHtml(formatHk(r.createdAt, "short"))}</td>
        <td>${escapeHtml(deviceLabel(r.device))}</td>
        <td>${escapeHtml(r.os || "—")}</td>
        <td>${escapeHtml(r.browser || "—")}</td>
        <td>${escapeHtml(siteLangLabel(r.lang))}</td>
        <td class="clip">${escapeHtml(channelLabel(r.channel || "all"))}</td>
        <td>${escapeHtml(viewLabel(r.view))}</td>
        <td class="clip">${escapeHtml(extra)}</td>
        <td class="clip">${escapeHtml(r.ref_host ? prettyReferrer(r.ref_host) : t("direct"))}</td>
        <td class="clip">${escapeHtml(r.tz || "—")}</td>
        <td><span class="pill${r.returning ? " ret" : ""}">${escapeHtml(r.returning ? t("visitor_returning") : t("visitor_new"))}</span></td>
      </tr>`;
    }).join("")}</tbody></table>`;
    pager.hidden = pages <= 1;
    $("recent-page").textContent = `${t("page")} ${state.recentPage + 1} / ${pages}`;
    $("recent-prev").disabled = state.recentPage <= 0;
    $("recent-next").disabled = state.recentPage >= pages - 1;
  }

  function hourlyPoints(rows) {
    const startMs = Date.now() - RANGE_MS["24h"];
    const buckets = [];
    const map = new Map();
    for (let i = 23; i >= 0; i--) {
      const t0 = new Date(Date.now() - i * 3600e3);
      const key = hourKey(t0);
      if (map.has(key)) continue;
      map.set(key, { key, label: hourLabel(t0), start: t0, views: 0, visitors: new Set() });
      buckets.push(key);
    }
    rows.forEach((r) => {
      const ts = Date.parse(r.createdAt);
      if (!Number.isFinite(ts) || ts < startMs) return;
      const key = hourKey(new Date(ts));
      const b = map.get(key);
      if (!b) return;
      b.views += 1;
      if (r.vid) b.visitors.add(r.vid);
    });
    return buckets.map((k) => {
      const b = map.get(k);
      return { key: b.key, label: b.label, start: b.start, views: b.views, visitors: b.visitors.size };
    });
  }

  function hourKey(date) {
    const p = new Intl.DateTimeFormat("en-CA", {
      timeZone: HK_TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hour12: false
    }).formatToParts(date);
    const get = (ty) => (p.find((x) => x.type === ty) || {}).value;
    return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}`;
  }

  function hourLabel(date) {
    const p = new Intl.DateTimeFormat("en-GB", {
      timeZone: HK_TZ,
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hour12: false
    }).formatToParts(date);
    const get = (ty) => (p.find((x) => x.type === ty) || {}).value;
    return `${get("hour")}:00`;
  }

  function utcDayToHktRange(bucket) {
    const start = new Date(`${bucket}T00:00:00Z`);
    if (Number.isNaN(start.getTime())) return "";
    const end = new Date(start.getTime() + 86400e3);
    return `${formatHk(start.toISOString(), "short")} – ${formatHk(end.toISOString(), "short")}`;
  }

  function drawChart() {
    const svg = $("chart");
    const empty = $("chart-empty");
    const tooltip = $("chart-tooltip");
    const title = $("chart-title");
    const note = $("chart-note");
    const wrap = $("chart-wrap");
    const rows = visitsInRange();
    const useHourly = state.range === "24h" && rows.length > 0;
    if (title) title.textContent = t(useHourly ? "hourly_series" : "daily_series");
    if (note) note.textContent = t(useHourly ? "hourly_note" : "utc_note");

    const series = useHourly ? hourlyPoints(rows) : ((state.data && state.data.series) || []).map((p) => ({
      key: p.bucket,
      label: (p.bucket || "").slice(5),
      bucket: p.bucket,
      views: p.views || 0,
      visitors: p.visitors || 0
    }));
    state.chart = { mode: useHourly ? "hourly" : "daily", points: series };

    svg.innerHTML = "";
    if (!series.length) {
      empty.hidden = false;
      svg.setAttribute("aria-hidden", "true");
      return;
    }
    empty.hidden = true;
    svg.removeAttribute("aria-hidden");

    const w = Math.max(320, wrap.clientWidth || 800);
    const h = w < 640 ? 200 : 240;
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    const pad = { t: 14, r: 8, b: 32, l: 36 };
    const innerW = w - pad.l - pad.r;
    const innerH = h - pad.t - pad.b;
    const maxVal = Math.max(1, ...series.flatMap((p) => [p.views || 0, p.visitors || 0]));
    const niceMax = niceCeil(maxVal);
    const group = innerW / series.length;
    const y = (v) => pad.t + innerH - (v / niceMax) * innerH;

    const grid = [0, 0.25, 0.5, 0.75, 1].map((f) => {
      const val = Math.round(niceMax * f);
      const yy = y(val);
      return `<line class="chart-grid" x1="${pad.l}" x2="${w - pad.r}" y1="${yy}" y2="${yy}" />` +
        `<text class="chart-axis" x="${pad.l - 6}" y="${yy + 3}" text-anchor="end">${val}</text>`;
    }).join("");

    const labelStep = Math.max(1, Math.ceil(series.length / (w < 640 ? 6 : 10)));
    const labels = series.map((p, i) => {
      const show = i % labelStep === 0 || i === series.length - 1;
      if (!show) return "";
      const x = pad.l + group * i + group / 2;
      const lab = useHourly && i !== 0 && !String(p.key).endsWith("T00") ? String(p.label).replace(":00", "") : p.label;
      return `<text class="chart-axis" x="${x}" y="${h - 10}" text-anchor="middle">${escapeHtml(lab)}</text>`;
    }).join("");

    const gap = Math.min(6, Math.max(1, group * 0.12));
    const barSpace = Math.max(2, group - gap);
    const bars = series.map((p, i) => {
      const x0 = pad.l + group * i + gap / 2;
      if (useHourly) {
        const bw = barSpace;
        const bh = Math.max(p.views ? 2 : 0, innerH - (y(p.views) - pad.t));
        return `<rect class="bar-views" x="${x0}" y="${y(p.views)}" width="${bw}" height="${bh}" rx="1.5" />` +
          `<rect class="hit-col" data-i="${i}" x="${pad.l + group * i}" y="${pad.t}" width="${group}" height="${innerH}" fill="transparent" />`;
      }
      const bw = barSpace / 2;
      const h1 = Math.max(p.views ? 2 : 0, innerH - (y(p.views) - pad.t));
      const h2 = Math.max(p.visitors ? 2 : 0, innerH - (y(p.visitors) - pad.t));
      return `<rect class="bar-views" x="${x0}" y="${y(p.views)}" width="${bw}" height="${h1}" rx="1.5" />` +
        `<rect class="bar-visitors" x="${x0 + bw}" y="${y(p.visitors)}" width="${Math.max(1, bw - 0.5)}" height="${h2}" rx="1.5" />` +
        `<rect class="hit-col" data-i="${i}" x="${pad.l + group * i}" y="${pad.t}" width="${group}" height="${innerH}" fill="transparent" />`;
    }).join("");

    svg.innerHTML = `${grid}${bars}${labels}`;
    svg.setAttribute("aria-label", t(useHourly ? "hourly_series" : "daily_series"));

    svg.onmousemove = (ev) => {
      const hit = ev.target.closest("[data-i]");
      if (!hit) { tooltip.hidden = true; return; }
      const i = Number(hit.dataset.i);
      const p = series[i];
      if (!p) return;
      let head;
      if (useHourly) head = `${escapeHtml(p.key.replace("T", " "))} HKT`;
      else head = `${escapeHtml(p.bucket)}<br>${escapeHtml(utcDayToHktRange(p.bucket))}`;
      tooltip.hidden = false;
      tooltip.innerHTML = `<strong>${head}</strong><br>${escapeHtml(t("views"))} ${escapeHtml(formatInt(p.views))} · ${escapeHtml(t("visitors"))} ${escapeHtml(formatInt(p.visitors))}`;
      const tw = tooltip.offsetWidth || 160;
      const left = Math.min(window.innerWidth - tw - 8, ev.clientX + 12);
      const top = Math.min(window.innerHeight - 80, ev.clientY + 12);
      tooltip.style.left = `${Math.max(8, left)}px`;
      tooltip.style.top = `${Math.max(8, top)}px`;
    };
    svg.onmouseleave = () => { tooltip.hidden = true; };
  }

  function niceCeil(n) {
    if (n <= 10) return Math.max(4, n);
    const pow = Math.pow(10, Math.floor(Math.log10(n)));
    const m = n / pow;
    const nice = m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10;
    return nice * pow;
  }

  function renderAll() {
    renderMeta();
    renderKpis();
    renderAds();
    renderBreakdowns();
    renderRecent();
    drawChart();
  }

  function rangeClicksForRow(row, range) {
    if (!row) return 0;
    if (range === "all") return row.clicks || 0;
    let sum = 0;
    const daily = row.daily || {};
    Object.keys(daily).forEach((key) => {
      if (dayInAdRange(key, range)) sum += daily[key];
    });
    return sum;
  }

  function aggregateAds() {
    const byId = Object.fromEntries(AD_LIST.map((ad) => [ad.id, {
      id: ad.id,
      clicksAll: 0,
      uniquesAll: 0,
      clicksRange: 0,
      uniquesRange: 0,
      lastClick: ""
    }]));
    state.adClicks.forEach((row) => {
      const bucket = byId[row.ad];
      if (!bucket) return;
      bucket.clicksAll += row.clicks;
      bucket.uniquesAll += 1;
      const inRange = rangeClicksForRow(row, state.range);
      if (inRange > 0) {
        bucket.clicksRange += inRange;
        bucket.uniquesRange += 1;
      }
      const last = row.updatedAt || row.createdAt || "";
      if (last && (!bucket.lastClick || Date.parse(last) > Date.parse(bucket.lastClick))) {
        bucket.lastClick = last;
      }
    });
    return AD_LIST.map((ad) => byId[ad.id]);
  }

  function siteViewsForCtr() {
    if (state.visitsStatus === "ok") return visitsInRange().length;
    const totals = state.data && state.data.totals;
    if (totals && Number.isFinite(Number(totals.rangeViews))) return Number(totals.rangeViews);
    return 0;
  }

  function renderAds() {
    const el = $("table-ads");
    const meta = $("ads-meta");
    if (!el || !meta) return;
    if (state.adsStatus === "error") {
      meta.textContent = t("ads_error");
      el.innerHTML = `<p class="empty">${escapeHtml(t("ads_error"))}</p>`;
      return;
    }
    if (state.adsStatus !== "ok") {
      meta.textContent = "";
      el.innerHTML = `<p class="empty">${escapeHtml(t("ads_empty"))}</p>`;
      return;
    }
    const rows = aggregateAds();
    const clicksAll = rows.reduce((n, r) => n + r.clicksAll, 0);
    const clicksRange = rows.reduce((n, r) => n + r.clicksRange, 0);
    meta.textContent = `${formatInt(clicksAll)} ${t("col_clicks_all")} · ${formatInt(clicksRange)} ${t("col_clicks_range")}`;
    if (!clicksAll) {
      el.innerHTML = `<p class="empty">${escapeHtml(t("ads_empty"))}</p>`;
      return;
    }
    const views = siteViewsForCtr();
    const body = rows.map((r) => {
      const ctr = views > 0 ? formatShare((r.clicksRange / views) * 100) : "—";
      return `<tr>
        <td>${escapeHtml(t(AD_LIST.find((a) => a.id === r.id).key))}</td>
        <td class="num">${escapeHtml(formatInt(r.clicksAll))}</td>
        <td class="num">${escapeHtml(formatInt(r.uniquesAll))}</td>
        <td class="num">${escapeHtml(formatInt(r.clicksRange))}</td>
        <td class="num">${escapeHtml(formatInt(r.uniquesRange))}</td>
        <td class="num">${escapeHtml(ctr)}</td>
        <td class="time">${escapeHtml(r.lastClick ? formatHk(r.lastClick, "short") : "—")}</td>
      </tr>`;
    }).join("");
    el.innerHTML = `<table>
      <thead><tr>
        <th>${escapeHtml(t("col_ad"))}</th>
        <th class="num">${escapeHtml(t("col_clicks_all"))}</th>
        <th class="num">${escapeHtml(t("col_uniques_all"))}</th>
        <th class="num">${escapeHtml(t("col_clicks_range"))}</th>
        <th class="num">${escapeHtml(t("col_uniques_range"))}</th>
        <th class="num">${escapeHtml(t("col_ctr"))}</th>
        <th>${escapeHtml(t("col_last_click"))}</th>
      </tr></thead>
      <tbody>${body}</tbody>
    </table>`;
  }

  function normalizeVisit(rec) {
    if (!rec || typeof rec !== "object") return null;
    const data = rec.data && typeof rec.data === "object" ? rec.data : {};
    const createdAt = rec.createdAt || rec.created_at || "";
    return {
      createdAt,
      kind: String(data.kind || "view"),
      path: String(data.path || ""),
      view: String(data.view || ""),
      channel: String(data.channel || "all"),
      coin: String(data.coin || ""),
      article: String(data.article || ""),
      lang: String(data.lang || ""),
      nav_lang: String(data.nav_lang || ""),
      ref_host: String(data.ref_host || ""),
      utm_source: String(data.utm_source || ""),
      utm_medium: String(data.utm_medium || ""),
      utm_campaign: String(data.utm_campaign || ""),
      device: String(data.device || ""),
      os: String(data.os || ""),
      browser: String(data.browser || ""),
      vw: String(data.vw || ""),
      tz: String(data.tz || ""),
      theme: String(data.theme || ""),
      returning: data.returning === true,
      vid: String(data.vid || "")
    };
  }

  async function fetchVisits() {
    const out = [];
    let cursor = "";
    let pages = 0;
    try {
      while (pages < VISIT_PAGES && out.length < VISIT_MAX) {
        const params = new URLSearchParams({ limit: String(VISIT_PAGE) });
        if (cursor) params.set("cursor", cursor);
        const res = await fetch(`/api/visits?${params}`, {
          credentials: "same-origin",
          headers: { Accept: "application/json" }
        });
        if (res.status === 401 || res.status === 403) {
          throw Object.assign(new Error("unauthorized"), { code: "unauthorized" });
        }
        if (res.status === 404) {
          state.visits = [];
          state.visitsStatus = "empty";
          return;
        }
        if (!res.ok) throw new Error(`http_${res.status}`);
        const payload = await res.json();
        const recs = Array.isArray(payload.records) ? payload.records : [];
        recs.forEach((raw) => {
          const row = normalizeVisit(raw);
          if (row) out.push(row);
        });
        const next = payload.nextCursor || payload.next_cursor || "";
        pages += 1;
        if (!next || recs.length === 0) break;
        cursor = next;
      }
      state.visits = out;
      state.visitsStatus = "ok";
    } catch (err) {
      if (err && err.code === "unauthorized") throw err;
      state.visits = [];
      state.visitsStatus = "error";
    }
  }

  function normalizeAdClick(rec) {
    if (!rec || typeof rec !== "object") return null;
    const data = rec.data && typeof rec.data === "object" ? rec.data : {};
    const ad = String(data.ad || "").trim();
    if (!AD_IDS.has(ad)) return null;
    const clicks = Math.max(0, Math.floor(Number(data.clicks) || 0));
    const daily = {};
    if (data.daily && typeof data.daily === "object") {
      Object.keys(data.daily).forEach((key) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return;
        const n = Math.floor(Number(data.daily[key]) || 0);
        if (n > 0) daily[key] = n;
      });
    }
    return {
      ad,
      clicks,
      daily,
      createdAt: rec.createdAt || rec.created_at || "",
      updatedAt: rec.updatedAt || rec.updated_at || ""
    };
  }

  async function fetchAdClicks() {
    const out = [];
    let cursor = "";
    let pages = 0;
    try {
      while (pages < AD_PAGES && out.length < AD_MAX) {
        const params = new URLSearchParams({ limit: String(AD_PAGE) });
        if (cursor) params.set("cursor", cursor);
        const res = await fetch(`/api/ad-clicks?${params}`, {
          credentials: "same-origin",
          headers: { Accept: "application/json" }
        });
        if (res.status === 401 || res.status === 403) {
          throw Object.assign(new Error("unauthorized"), { code: "unauthorized" });
        }
        if (res.status === 404) {
          state.adClicks = [];
          state.adsStatus = "empty";
          return;
        }
        if (!res.ok) throw new Error(`http_${res.status}`);
        const payload = await res.json();
        const recs = Array.isArray(payload.records) ? payload.records : [];
        recs.forEach((raw) => {
          const row = normalizeAdClick(raw);
          if (row) out.push(row);
        });
        const next = payload.nextCursor || payload.next_cursor || "";
        pages += 1;
        if (!next || recs.length === 0) break;
        cursor = next;
      }
      state.adClicks = out;
      state.adsStatus = "ok";
    } catch (err) {
      if (err && err.code === "unauthorized") throw err;
      state.adClicks = [];
      state.adsStatus = "error";
    }
  }

  async function load(range) {
    state.range = RANGES.includes(range) ? range : "30d";
    localStorage.setItem(RANGE_KEY, state.range);
    document.querySelectorAll(".range-btn").forEach((btn) => {
      const on = btn.dataset.range === state.range;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
    if (state.loading) return;
    state.loading = true;
    state.recentPage = 0;
    showStatus(t("loading"), "ok");
    try {
      const analyticsP = fetch(`/api/analytics?range=${encodeURIComponent(state.range)}`, {
        credentials: "same-origin",
        headers: { Accept: "application/json" }
      }).then(async (res) => {
        if (res.status === 401 || res.status === 403) {
          throw Object.assign(new Error("unauthorized"), { code: "unauthorized" });
        }
        if (!res.ok) throw new Error(`http_${res.status}`);
        const data = await res.json();
        if (!data || !data.totals) throw new Error("bad_payload");
        return data;
      });
      const visitsP = fetchVisits();
      const adsP = fetchAdClicks();
      const data = await analyticsP;
      await visitsP;
      await adsP;
      state.data = data;
      renderAll();
      if (state.visitsStatus === "error") showStatus(t("visits_error"), "error");
      else if (state.adsStatus === "error") showStatus(t("ads_error"), "error");
      else showStatus("", "ok");
    } catch (err) {
      const message = err && err.code === "unauthorized" ? t("unauthorized") : t("load_error");
      showStatus(message, "error");
    } finally {
      state.loading = false;
    }
  }

  function init() {
    const savedLang = localStorage.getItem(LANG_KEY);
    const savedTheme = localStorage.getItem(THEME_KEY);
    const savedRange = localStorage.getItem(RANGE_KEY);
    if (savedTheme) setTheme(savedTheme);
    else setTheme(window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.addEventListener("click", () => setLang(btn.dataset.lang));
    });
    document.querySelectorAll(".range-btn").forEach((btn) => {
      btn.addEventListener("click", () => load(btn.dataset.range));
    });
    $("theme-btn").addEventListener("click", () => {
      const cur = document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
      setTheme(cur === "light" ? "dark" : "light");
    });
    $("refresh-btn").addEventListener("click", () => load(state.range));
    $("recent-prev").addEventListener("click", () => { state.recentPage -= 1; renderRecent(); });
    $("recent-next").addEventListener("click", () => { state.recentPage += 1; renderRecent(); });
    const ro = new ResizeObserver(() => {
      if (state.data) drawChart();
    });
    ro.observe($("chart-wrap"));
    setLang(savedLang || "zh");
    load(RANGES.includes(savedRange) ? savedRange : "30d");
  }

  init();
})();
