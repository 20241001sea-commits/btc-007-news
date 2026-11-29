(() => {
  const RANGES = ["24h", "7d", "30d", "90d", "all"];
  const HK_TZ = "Asia/Hong_Kong";
  const LANG_KEY = "btc007-admin-lang";
  const THEME_KEY = "btc007-admin-theme";
  const RANGE_KEY = "btc007-admin-range";

  const state = {
    lang: "zh",
    range: "30d",
    data: null,
    loading: false
  };

  const $ = (id) => document.getElementById(id);

  function t(key) {
    const pack = I18N[state.lang] || I18N.zh;
    return pack[key] || I18N.en[key] || key;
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
    if (state.data) render(state.data);
    else renderMeta(null);
  }

  function setTheme(theme) {
    const next = theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem(THEME_KEY, next);
  }

  function formatInt(n) {
    const value = Number(n);
    if (!Number.isFinite(value)) return "—";
    return new Intl.NumberFormat(state.lang === "zh" ? "zh-CN" : "en-US").format(value);
  }

  function formatHk(iso) {
    if (!iso) return "—";
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "—";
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
    return `${formatted} (Hong Kong)`;
  }

  function countryName(code) {
    if (!code || code === "Unknown") return t("unknown");
    try {
      const names = new Intl.DisplayNames([state.lang === "zh" ? "zh-CN" : "en"], { type: "region" });
      return `${code} · ${names.of(code) || code}`;
    } catch {
      return code;
    }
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

  function renderMeta(data) {
    const parts = [];
    if (data && data.analyticsStartedAt) {
      parts.push(`${t("started")} ${formatHk(data.analyticsStartedAt)}`);
    }
    if (data && data.lastEventAt) {
      parts.push(`${t("last_event")} ${formatHk(data.lastEventAt)}`);
    } else if (data) {
      parts.push(t("no_events"));
    }
    if (data && data.range) parts.push(`${t("range_label")} ${data.range}`);
    $("meta-line").textContent = parts.join("  ·  ");
  }

  function renderKpis(data) {
    const totals = (data && data.totals) || {};
    $("kpi-all-time").textContent = formatInt(totals.allTimeViews);
    $("kpi-range-views").textContent = formatInt(totals.rangeViews);
    $("kpi-range-visitors").textContent = formatInt(totals.rangeVisitors);
  }

  function emptyRow(cols) {
    return `<p class="empty">${t("empty")}</p>`;
  }

  function barWidth(value, max) {
    if (!max) return "0%";
    return `${Math.max(4, Math.round((value / max) * 100))}%`;
  }

  function renderTable(targetId, rows, columns, getMax) {
    const el = $(targetId);
    if (!rows || !rows.length) {
      el.innerHTML = emptyRow();
      return;
    }
    const max = getMax ? getMax(rows) : Math.max(...rows.map((r) => r._bar || 0), 1);
    const head = columns.map((c) => `<th class="${c.cls || ""}">${c.label}</th>`).join("");
    const body = rows.map((row) => {
      const cells = columns.map((c) => `<td class="${c.cls || ""}">${c.render(row)}</td>`).join("");
      return `<tr>${cells}</tr>`;
    }).join("");
    el.innerHTML = `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
    void max;
  }

  function withBar(labelHtml, value, max) {
    return `${labelHtml}<span class="bar" style="width:${barWidth(value, max)}"></span>`;
  }

  function renderTables(data) {
    const paths = data.topPaths || [];
    const pathMax = Math.max(...paths.map((r) => r.views), 1);
    renderTable("table-paths", paths, [
      { label: t("col_path"), cls: "path", render: (r) => withBar(escapeHtml(r.path || "/"), r.views, pathMax) },
      { label: t("col_views"), cls: "num", render: (r) => formatInt(r.views) }
    ]);

    const refs = data.topReferrers || [];
    const refMax = Math.max(...refs.map((r) => r.views), 1);
    renderTable("table-referrers", refs, [
      { label: t("col_referrer"), cls: "path", render: (r) => withBar(escapeHtml(r.referrer || t("unknown")), r.views, refMax) },
      { label: t("col_views"), cls: "num", render: (r) => formatInt(r.views) }
    ]);

    const countries = data.topCountries || [];
    const countryMax = Math.max(...countries.map((r) => r.views), 1);
    renderTable("table-countries", countries, [
      { label: t("col_country"), render: (r) => withBar(escapeHtml(countryName(r.country)), r.views, countryMax) },
      { label: t("col_views"), cls: "num", render: (r) => formatInt(r.views) }
    ]);

    const crawlers = data.topCrawlers || [];
    const crawlerMax = Math.max(...crawlers.map((r) => r.hits), 1);
    renderTable("table-crawlers", crawlers, [
      { label: t("col_crawler"), cls: "path", render: (r) => withBar(escapeHtml(r.crawler || t("unknown")), r.hits, crawlerMax) },
      { label: t("col_hits"), cls: "num", render: (r) => formatInt(r.hits) }
    ]);

    const missing = data.top404Paths || [];
    const missMax = Math.max(...missing.map((r) => r.hits), 1);
    renderTable("table-404", missing, [
      { label: t("col_path"), cls: "path", render: (r) => withBar(escapeHtml(r.path || "/"), r.hits, missMax) },
      { label: t("col_referrer"), cls: "path", render: (r) => escapeHtml(r.referrer || "—") },
      { label: t("col_hits"), cls: "num", render: (r) => formatInt(r.hits) }
    ]);
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderChart(series) {
    const svg = $("chart");
    const empty = $("chart-empty");
    const tooltip = $("chart-tooltip");
    svg.innerHTML = "";
    if (!series || !series.length) {
      empty.hidden = false;
      svg.setAttribute("aria-hidden", "true");
      return;
    }
    empty.hidden = true;
    svg.removeAttribute("aria-hidden");

    const w = 800, h = 280;
    const pad = { t: 18, r: 16, b: 36, l: 44 };
    const innerW = w - pad.l - pad.r;
    const innerH = h - pad.t - pad.b;
    const maxVal = Math.max(1, ...series.flatMap((p) => [p.views || 0, p.visitors || 0]));
    const niceMax = niceCeil(maxVal);
    const x = (i) => pad.l + (series.length === 1 ? innerW / 2 : (i * innerW) / (series.length - 1));
    const y = (v) => pad.t + innerH - (v / niceMax) * innerH;

    const grid = [0, 0.25, 0.5, 0.75, 1].map((f) => {
      const val = Math.round(niceMax * f);
      const yy = y(val);
      return `<line class="chart-grid" x1="${pad.l}" x2="${w - pad.r}" y1="${yy}" y2="${yy}" />` +
        `<text class="chart-axis" x="${pad.l - 8}" y="${yy + 3}" text-anchor="end">${val}</text>`;
    }).join("");

    const labelStep = Math.max(1, Math.ceil(series.length / 8));
    const labels = series.map((p, i) => {
      if (i % labelStep !== 0 && i !== series.length - 1) return "";
      return `<text class="chart-axis" x="${x(i)}" y="${h - 12}" text-anchor="middle">${escapeHtml(p.bucket.slice(5))}</text>`;
    }).join("");

    const viewPts = series.map((p, i) => `${x(i)},${y(p.views || 0)}`).join(" ");
    const visPts = series.map((p, i) => `${x(i)},${y(p.visitors || 0)}`).join(" ");
    const area = series.length === 1
      ? ""
      : `<polygon class="area-views" points="${pad.l},${y(0)} ${viewPts} ${w - pad.r},${y(0)}" />`;
    const viewLine = `<polyline class="line-views" points="${viewPts}" />`;
    const visLine = `<polyline class="line-visitors" points="${visPts}" />`;
    const dots = series.map((p, i) => {
      return `<circle class="dot-views hit" data-i="${i}" cx="${x(i)}" cy="${y(p.views || 0)}" r="3.5" />` +
        `<circle class="dot-visitors hit" data-i="${i}" cx="${x(i)}" cy="${y(p.visitors || 0)}" r="3.5" />` +
        `<rect class="hit" data-i="${i}" x="${x(i) - 12}" y="${pad.t}" width="24" height="${innerH}" fill="transparent" />`;
    }).join("");

    svg.innerHTML = `${grid}${area}${viewLine}${visLine}${dots}${labels}`;
    svg.setAttribute("aria-label", t("daily_series"));

    svg.onmousemove = (ev) => {
      const hit = ev.target.closest("[data-i]");
      if (!hit) { tooltip.hidden = true; return; }
      const i = Number(hit.dataset.i);
      const p = series[i];
      if (!p) return;
      tooltip.hidden = false;
      tooltip.innerHTML = `<strong>${escapeHtml(p.bucket)} UTC</strong><br>${t("views")} ${formatInt(p.views)} · ${t("visitors")} ${formatInt(p.visitors)}`;
      tooltip.style.left = `${ev.clientX + 12}px`;
      tooltip.style.top = `${ev.clientY + 12}px`;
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

  function render(data) {
    renderMeta(data);
    renderKpis(data);
    renderChart(data.series || []);
    renderTables(data);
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
    showStatus(t("loading"), "ok");
    try {
      const res = await fetch(`/api/analytics?range=${encodeURIComponent(state.range)}`, {
        credentials: "same-origin",
        headers: { Accept: "application/json" }
      });
      if (res.status === 401 || res.status === 403) {
        throw Object.assign(new Error("unauthorized"), { code: "unauthorized" });
      }
      if (!res.ok) {
        throw new Error(`http_${res.status}`);
      }
      const data = await res.json();
      if (!data || !data.totals) throw new Error("bad_payload");
      state.data = data;
      render(data);
      showStatus("", "ok");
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
    setLang(savedLang || "zh");
    load(RANGES.includes(savedRange) ? savedRange : "30d");
  }

  init();
})();
