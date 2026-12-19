/* BTC-007 News — 交易员开单（整合 熬鹰资本 / 凉兮 / 麻吉大兄弟 三张概览卡 + 下方详情切换） */
(() => {
  "use strict";

  const TRADERS = [
    {
      key: "aoying",
      viewId: "kol-view",
      apiName: "BTC007_KOL",
      name: { zh: "熬鹰资本", en: "熬鹰资本", ko: "熬鹰资本", tr: "熬鹰资本", ru: "熬鹰资本" },
      platform: { zh: "币安", en: "Binance", ko: "바이낸스", tr: "Binance", ru: "Binance" }
    },
    {
      key: "liangxi",
      viewId: "liangxi-view",
      apiName: "BTC007_LIANGXI",
      name: { zh: "凉兮", en: "Liangxi", ko: "량시", tr: "Liangxi", ru: "Лянси" },
      platform: { zh: "币赢", en: "CoinW", ko: "CoinW", tr: "CoinW", ru: "CoinW" }
    },
    {
      key: "maji",
      viewId: "maji-view",
      apiName: "BTC007_MAJI",
      name: { zh: "麻吉大兄弟", en: "麻吉大兄弟", ko: "麻吉大兄弟", tr: "麻吉大兄弟", ru: "麻吉大兄弟" },
      platform: { zh: "Hyperliquid", en: "Hyperliquid", ko: "Hyperliquid", tr: "Hyperliquid", ru: "Hyperliquid" }
    }
  ];

  const STR = {
    zh: { current: "当前", live: "实时", delay: "延迟", loading: "连接中", loadingSummary: "正在读取数据…" },
    en: { current: "Active", live: "Live", delay: "Delayed", loading: "Loading", loadingSummary: "Loading live data…" },
    ko: { current: "선택", live: "실시간", delay: "지연", loading: "연결 중", loadingSummary: "데이터 불러오는 중…" },
    tr: { current: "Aktif", live: "Canlı", delay: "Gecikmeli", loading: "Yükleniyor", loadingSummary: "Veri yükleniyor…" },
    ru: { current: "Активно", live: "Онлайн", delay: "Задержка", loading: "Загрузка", loadingSummary: "Загрузка данных…" }
  };

  let active = false;
  let built = false;
  let selected = "aoying";
  let summaryTimer = null;
  let boundUpdates = false;

  const root = () => document.getElementById("trader-orders-view");
  const cardsBox = () => {
    const r = root();
    return r ? r.querySelector("[data-to-cards]") : null;
  };
  const lang = () => {
    const l = (document.documentElement.lang || "zh").toLowerCase();
    if (l.startsWith("en")) return "en";
    if (l.startsWith("ko")) return "ko";
    if (l.startsWith("tr")) return "tr";
    if (l.startsWith("ru")) return "ru";
    return "zh";
  };
  const t = (k) => (STR[lang()] || STR.zh)[k] || STR.zh[k] || k;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));

  function validKey(k) {
    return TRADERS.some((x) => x.key === k) ? k : "aoying";
  }

  function apiOf(item) {
    return window[item.apiName] || null;
  }

  function getSummary(item) {
    const api = apiOf(item);
    if (api && typeof api.getSummary === "function") {
      try {
        const s = api.getSummary();
        if (s && typeof s === "object") return s;
      } catch {}
    }
    return { status: "loading", statusText: t("loading"), main: "—", mainTone: "", sub: "", summary: t("loadingSummary") };
  }

  function renderCards() {
    const box = cardsBox();
    if (!box) return;
    const l = lang();
    const curLabel = t("current");
    box.innerHTML = TRADERS.map((item) => {
      const isSel = item.key === selected;
      const s = getSummary(item);
      const st = s.status === "live" ? "live" : (s.status === "delay" ? "delay" : "loading");
      const stText = s.statusText || t(st);
      const toneCls = s.mainTone === "is-up" || s.mainTone === "up" ? " is-up"
        : (s.mainTone === "is-down" || s.mainTone === "down" ? " is-down" : "");
      return `<button type="button" class="to-card${isSel ? " is-active" : ""}" data-to-trader="${esc(item.key)}" role="tab" aria-selected="${isSel ? "true" : "false"}" aria-controls="${esc(item.viewId)}">
        <span class="to-id">
          <span class="to-name">${esc(item.name[l] || item.name.zh)}</span>
          <span class="to-plat">${esc(item.platform[l] || item.platform.zh)}</span>
        </span>
        <span class="to-meta">
          <span class="to-dot" data-state="${esc(st)}" aria-hidden="true"></span>
          <span class="to-st">${esc(stText)}</span>
          <span class="to-cur">${esc(curLabel)}</span>
        </span>
        <span class="to-metrics">
          <span class="to-main${toneCls}">${esc(s.main || "—")}</span>
          ${s.sub ? `<span class="to-sub">${esc(s.sub)}</span>` : ""}
        </span>
        <span class="to-summary">${esc(s.summary || t("loadingSummary"))}</span>
      </button>`;
    }).join("");
  }

  function syncDetail() {
    for (const item of TRADERS) {
      const isSel = active && item.key === selected;
      const el = document.getElementById(item.viewId);
      if (el) el.hidden = !isSel;
      const api = apiOf(item);
      if (api && typeof api.setActive === "function") {
        api.setActive(isSel);
        if (isSel && typeof api.rerender === "function") {
          requestAnimationFrame(() => {
            if (active && selected === item.key) api.rerender();
          });
        }
      }
    }
  }

  function refreshInactiveSummaries() {
    if (!active || document.hidden) return;
    for (const item of TRADERS) {
      if (item.key === selected) continue;
      const api = apiOf(item);
      if (api && typeof api.fetchSummary === "function") {
        api.fetchSummary();
      }
    }
  }

  function bindSubUpdates() {
    if (boundUpdates) return;
    let allFound = true;
    for (const item of TRADERS) {
      const api = apiOf(item);
      if (api && typeof api.onUpdate === "function") {
        api.onUpdate(() => {
          if (active) renderCards();
        });
      } else {
        allFound = false;
      }
    }
    if (allFound) boundUpdates = true;
  }

  function build() {
    const box = cardsBox();
    if (!box || built) return;
    built = true;
    box.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-to-trader]");
      if (!btn) return;
      const k = btn.getAttribute("data-to-trader");
      if (k) select(k, { notifyApp: true });
    });
  }

  function select(key, { notifyApp = false } = {}) {
    const next = validKey(key);
    const changed = next !== selected;
    selected = next;
    if (active) {
      renderCards();
      syncDetail();
      if (changed) refreshInactiveSummaries();
    }
    if (notifyApp) {
      window.dispatchEvent(new CustomEvent("btc007:trader-order-select", { detail: { trader: selected } }));
    }
  }

  function setActive(on, traderKey) {
    on = !!on;
    if (traderKey) selected = validKey(traderKey);
    if (on) {
      build();
      bindSubUpdates();
    }
    active = on;
    const box = root();
    if (box) box.hidden = !on;
    if (on) {
      renderCards();
      syncDetail();
      refreshInactiveSummaries();
      if (!summaryTimer) summaryTimer = setInterval(refreshInactiveSummaries, 30000);
    } else {
      if (summaryTimer) {
        clearInterval(summaryTimer);
        summaryTimer = null;
      }
      syncDetail();
    }
  }

  function rerender() {
    if (!active) return;
    renderCards();
    const cur = TRADERS.find((x) => x.key === selected);
    const api = cur && apiOf(cur);
    if (api && typeof api.rerender === "function") api.rerender();
  }

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && active) refreshInactiveSummaries();
  });

  window.BTC007_TRADER_ORDERS = {
    setActive,
    select,
    getSelected: () => selected,
    rerender
  };
})();
