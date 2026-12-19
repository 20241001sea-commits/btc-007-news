/* BTC-007 News — 交易员开单（整合 熬鹰资本 / 凉兮 / 麻吉大兄弟 三张概览卡 + AI 表现评估 + 下方详情切换） */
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
    zh: {
      current: "当前", live: "实时", delay: "延迟", loading: "连接中", loadingSummary: "正在读取数据…",
      aiTitle: "AI 表现评估", aiLoading: "正在基于实时交易数据生成评估…",
      disclaimer: "仅供参考，不构成投资建议",
      dimProfit: "盈利能力", dimRisk: "风控水平", dimLev: "杠杆与仓位", dimStab: "交易稳定性",
      tagHighLev: "高杠杆", tagLiq: "有爆仓", tagHighMdd: "高回撤", tagHeavy: "重仓",
      tagHighFreq: "高频", tagBigSwing: "大仓位波动", tagHighWin: "高胜率", tagLowWin: "低胜率",
      tagSteady: "盈利稳健", tagLowFreq: "低频稳健", tagMidFreq: "中频交易", tagTrend: "高波动博弈"
    },
    en: {
      current: "Active", live: "Live", delay: "Delayed", loading: "Loading", loadingSummary: "Loading live data…",
      aiTitle: "AI Performance Rating", aiLoading: "Computing rating from live trading data…",
      disclaimer: "For reference only, not investment advice",
      dimProfit: "Profitability", dimRisk: "Risk Control", dimLev: "Leverage & Size", dimStab: "Stability",
      tagHighLev: "High Leverage", tagLiq: "Liquidated", tagHighMdd: "High Drawdown", tagHeavy: "Heavy Size",
      tagHighFreq: "High Freq", tagBigSwing: "Large Swings", tagHighWin: "High Win Rate", tagLowWin: "Low Win Rate",
      tagSteady: "Steady Profit", tagLowFreq: "Low Freq", tagMidFreq: "Active", tagTrend: "High Volatility"
    },
    ko: {
      current: "선택", live: "실시간", delay: "지연", loading: "연결 중", loadingSummary: "데이터 불러오는 중…",
      aiTitle: "AI 성과 평가", aiLoading: "실시간 거래 데이터로 평가 계산 중…",
      disclaimer: "참고용이며 투자 조언이 아닙니다",
      dimProfit: "수익성", dimRisk: "리스크 관리", dimLev: "레버리지·비중", dimStab: "거래 안정성",
      tagHighLev: "고레버리지", tagLiq: "청산 이력", tagHighMdd: "큰 낙폭", tagHeavy: "고비중",
      tagHighFreq: "고빈도", tagBigSwing: "대형 변동", tagHighWin: "고승률", tagLowWin: "저승률",
      tagSteady: "안정 수익", tagLowFreq: "저빈도", tagMidFreq: "중빈도", tagTrend: "고변동성"
    },
    tr: {
      current: "Aktif", live: "Canlı", delay: "Gecikmeli", loading: "Yükleniyor", loadingSummary: "Veri yükleniyor…",
      aiTitle: "AI Performans Puanı", aiLoading: "Canlı işlem verileri değerlendiriliyor…",
      disclaimer: "Yalnızca bilgi amaçlıdır, yatırım tavsiyesi değildir",
      dimProfit: "Kârlılık", dimRisk: "Risk Yönetimi", dimLev: "Kaldıraç & Boyut", dimStab: "İstikrar",
      tagHighLev: "Yüksek Kaldıraç", tagLiq: "Likidasyon Var", tagHighMdd: "Yüksek Düşüş", tagHeavy: "Ağır Pozisyon",
      tagHighFreq: "Yüksek Frekans", tagBigSwing: "Büyük Dalgalanma", tagHighWin: "Yüksek Kazanma", tagLowWin: "Düşük Kazanma",
      tagSteady: "İstikrarlı Kâr", tagLowFreq: "Düşük Frekans", tagMidFreq: "Orta Frekans", tagTrend: "Yüksek Volatilite"
    },
    ru: {
      current: "Активно", live: "Онлайн", delay: "Задержка", loading: "Загрузка", loadingSummary: "Загрузка данных…",
      aiTitle: "AI-оценка трейдера", aiLoading: "Расчёт оценки по реальным данным…",
      disclaimer: "Только для справки, не инвестсовет",
      dimProfit: "Доходность", dimRisk: "Риск-контроль", dimLev: "Плечо и объём", dimStab: "Стабильность",
      tagHighLev: "Высокое плечо", tagLiq: "Были ликвидации", tagHighMdd: "Глубокая просадка", tagHeavy: "Крупный объём",
      tagHighFreq: "Высокая частота", tagBigSwing: "Сильные колебания", tagHighWin: "Высокий винрейт", tagLowWin: "Низкий винрейт",
      tagSteady: "Стабильный плюс", tagLowFreq: "Низкая частота", tagMidFreq: "Активная торговля", tagTrend: "Высокая волатильность"
    }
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
  const aiPanelBox = () => {
    const r = root();
    return r ? r.querySelector("[data-to-ai]") : null;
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
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const fin = (v) => typeof v === "number" && Number.isFinite(v);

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
    return { status: "loading", statusText: t("loading"), main: "—", mainTone: "", sub: "", summary: t("loadingSummary"), metrics: null };
  }

  function tierOf(score) {
    if (!fin(score)) return "is-na";
    if (score >= 75) return "is-good";
    if (score >= 50) return "is-mid";
    return "is-risk";
  }

  function fmtMoneyShort(v, isZh) {
    if (!fin(v)) return "";
    const abs = Math.abs(v);
    const sign = v > 0 ? "+" : (v < 0 ? "-" : "");
    if (abs >= 1e6) return `${sign}${(abs / 1e6).toFixed(2)}M`;
    if (abs >= 1e4 && isZh) return `${sign}${(abs / 1e4).toFixed(1)}万`;
    if (abs >= 1e3) return `${sign}${(abs / 1e3).toFixed(1)}K`;
    return `${sign}${Math.round(abs)}`;
  }

  function buildSummarySentence(m, overall, tags, l) {
    const isZh = l === "zh";
    const parts = [];

    if (isZh) {
      if (fin(m.maxLeverage) && m.maxLeverage >= 15) {
        parts.push(`实测杠杆高达 ${Math.round(m.maxLeverage)}x${fin(m.avgLeverage) ? `（均 ${Math.round(m.avgLeverage)}x）` : ""}`);
      } else if (fin(m.positionMultiple) && m.positionMultiple >= 4) {
        parts.push(`单笔仓位约达余额 ${m.positionMultiple.toFixed(1)} 倍、重仓博弈特征明显`);
      }

      if (m.liqKnown && m.liqCount > 0) {
        parts.push(`历史记录含 ${m.liqCount} 次强平/爆仓${fin(m.liqRatePct) ? `（占比 ${m.liqRatePct.toFixed(0)}%）` : ""}`);
      } else if (fin(m.mddPct) && m.mddPct >= 40) {
        parts.push(`最大回撤达 ${m.mddPct.toFixed(1)}%，回撤控制承压`);
      }

      if (fin(m.winRatePct)) {
        if (m.winRatePct >= 60 && ((fin(m.roiPct) && m.roiPct < 0) || (fin(m.pnl) && m.pnl < 0))) {
          parts.push(`虽有 ${m.winRatePct.toFixed(1)}% 胜率，但单次亏损幅度较大`);
        } else if (m.winRatePct >= 60) {
          parts.push(`胜率维持在 ${m.winRatePct.toFixed(1)}%`);
        } else if (m.winRatePct < 45) {
          parts.push(`胜率偏低（${m.winRatePct.toFixed(1)}%）`);
        }
      }

      if (fin(m.tradesPerDay) && m.tradesPerDay >= 3) {
        parts.push(`日均约 ${m.tradesPerDay.toFixed(1)} 笔高频操作`);
      }

      if (fin(m.roiPct)) {
        parts.push(`当前收益率 ${m.roiPct > 0 ? "+" : ""}${m.roiPct.toFixed(1)}%`);
      } else if (fin(m.pnl)) {
        const wipe = fin(m.accountValue) && m.accountValue < 100 && m.pnl < -10000;
        parts.push(wipe
          ? `累计盈亏 ${fmtMoneyShort(m.pnl, true)} 且账户权益接近归零`
          : `累计盈亏 ${fmtMoneyShort(m.pnl, true)}`);
      }

      const verdict = overall >= 75
        ? "整体攻守相对均衡，风控纪律较好。"
        : (overall >= 50 ? "收益与波动并存，需关注仓位与回撤节奏。" : "属于高风险激进型风格，仓位与回撤风险突出。");
      return (parts.length ? parts.slice(0, 3).join("，") + "；" : "") + verdict;
    }

    // English / other locales concise factual sentence
    if (fin(m.maxLeverage) && m.maxLeverage >= 15) {
      parts.push(`up to ${Math.round(m.maxLeverage)}x leverage${fin(m.avgLeverage) ? ` (avg ${Math.round(m.avgLeverage)}x)` : ""}`);
    } else if (fin(m.positionMultiple) && m.positionMultiple >= 4) {
      parts.push(`heavy sizing at ~${m.positionMultiple.toFixed(1)}x balance`);
    }
    if (m.liqKnown && m.liqCount > 0) {
      parts.push(`${m.liqCount} liquidations recorded${fin(m.liqRatePct) ? ` (${m.liqRatePct.toFixed(0)}%)` : ""}`);
    } else if (fin(m.mddPct) && m.mddPct >= 40) {
      parts.push(`${m.mddPct.toFixed(1)}% max drawdown`);
    }
    if (fin(m.winRatePct)) {
      parts.push(`${m.winRatePct.toFixed(1)}% win rate`);
    }
    if (fin(m.roiPct)) {
      parts.push(`${m.roiPct > 0 ? "+" : ""}${m.roiPct.toFixed(1)}% ROI`);
    } else if (fin(m.pnl)) {
      parts.push(`${fmtMoneyShort(m.pnl, false)} cumulative PnL`);
    }
    const verdict = overall >= 75
      ? "Balanced performance with disciplined risk control."
      : (overall >= 50 ? "Mixed returns and volatility; watch sizing and drawdowns." : "Aggressive high-risk profile with elevated drawdown and sizing risk.");
    return (parts.length ? parts.slice(0, 3).join(", ") + ". " : "") + verdict;
  }

  function evaluateTrader(s) {
    const m = s && s.metrics;
    if (!m || !m.ready) {
      return { ready: false, overall: null, dims: null, tags: [], summary: t("aiLoading") };
    }

    // 1. 盈利能力 (Profitability, 0-100)
    let profit = 50;
    if (fin(m.roiPct)) {
      const r = m.roiPct;
      if (r >= 0) profit = 55 + Math.min(42, Math.sqrt(r) * 4.2);
      else profit = 55 - Math.min(48, Math.pow(Math.abs(r), 0.88) * 0.9);
    } else if (fin(m.pnl)) {
      const p = m.pnl;
      if (p > 0) profit = 58 + Math.min(36, Math.log10(1 + p / 1000) * 14);
      else if (p < 0) profit = 50 - Math.min(42, Math.log10(1 + Math.abs(p) / 1000) * 11.5);
      if (fin(m.monthPnl)) {
        if (m.monthPnl > 0) profit += 5;
        else if (m.monthPnl < -100000) profit -= 5;
      }
    }
    if (fin(m.winRatePct)) {
      profit = profit * 0.82 + clamp(m.winRatePct, 10, 95) * 0.18;
    }
    profit = Math.round(clamp(profit, 5, 98));

    // 2. 风控水平 (Risk Control, 0-100)
    let risk = 74;
    if (fin(m.mddPct)) {
      risk = 96 - m.mddPct * 0.96;
    } else if (fin(m.roiPct) && m.roiPct < 0) {
      risk = 72 - Math.min(40, Math.abs(m.roiPct) * 0.75);
    }
    if (m.liqKnown && m.liqCount > 0) {
      const liqPen = 16 + Math.min(36, (fin(m.liqRatePct) ? m.liqRatePct * 1.45 : m.liqCount * 5));
      risk -= liqPen;
    }
    if (fin(m.accountValue) && m.accountValue < 100 && fin(m.pnl) && m.pnl < -10000) {
      risk = Math.min(risk, 12);
    }
    risk = Math.round(clamp(risk, 5, 98));

    // 3. 杠杆与仓位 (Leverage & Sizing, 0-100)
    let lev = 64;
    if (fin(m.avgLeverage) || fin(m.maxLeverage)) {
      const eff = fin(m.avgLeverage) && fin(m.maxLeverage)
        ? m.avgLeverage * 0.65 + m.maxLeverage * 0.35
        : (fin(m.avgLeverage) ? m.avgLeverage : m.maxLeverage);
      if (eff <= 3) lev = 90 - eff * 2;
      else if (eff <= 10) lev = 84 - (eff - 3) * 4;
      else if (eff <= 25) lev = 56 - (eff - 10) * 1.6;
      else lev = 32 - Math.min(24, (eff - 25) * 0.45);
    } else if (fin(m.positionMultiple)) {
      const pm = m.positionMultiple;
      if (pm <= 2) lev = 86 - pm * 4;
      else if (pm <= 6) lev = 78 - (pm - 2) * 7;
      else lev = 50 - Math.min(38, (pm - 6) * 4);
    } else {
      // Degrade cleanly from observed drawdown / liquidations
      lev = fin(m.mddPct) ? 84 - m.mddPct * 0.72 : 58;
      if (m.liqKnown && m.liqCount > 0) lev -= 18;
    }
    if (fin(m.pnl) && Math.abs(m.pnl) >= 1e6 && fin(m.accountValue) && m.accountValue < 100) {
      lev = Math.min(lev, 18);
    }
    lev = Math.round(clamp(lev, 5, 98));

    // 4. 交易稳定性 (Stability, 0-100)
    let stab = 62;
    if (fin(m.winRatePct)) {
      stab = 22 + m.winRatePct * 0.78;
    }
    if (fin(m.mddPct)) {
      stab -= Math.min(34, m.mddPct * 0.38);
    }
    if (m.liqKnown && m.liqCount > 0) {
      stab -= Math.min(28, 10 + (fin(m.liqRatePct) ? m.liqRatePct * 0.9 : m.liqCount * 3));
    }
    if (fin(m.tradesPerDay) && m.tradesPerDay >= 4) {
      stab -= (profit < 50 ? 12 : 5);
    }
    stab = Math.round(clamp(stab, 5, 98));

    const overall = Math.round(profit * 0.30 + risk * 0.30 + lev * 0.20 + stab * 0.20);

    // Style tags (strictly from real thresholds, priority ordered)
    const tags = [];
    const pushTag = (key, isRisk) => {
      if (tags.length >= 3) return;
      if (tags.some((x) => x.key === key)) return;
      tags.push({ key, label: t(key), risk: !!isRisk });
    };

    if ((fin(m.maxLeverage) && m.maxLeverage >= 20) || (fin(m.avgLeverage) && m.avgLeverage >= 15)) {
      pushTag("tagHighLev", true);
    }
    if (m.liqKnown && m.liqCount > 0) {
      pushTag("tagLiq", true);
    }
    if (fin(m.mddPct) && m.mddPct >= 40) {
      pushTag("tagHighMdd", true);
    }
    if (fin(m.positionMultiple) && m.positionMultiple >= 4.5) {
      pushTag("tagHeavy", true);
    }
    if (fin(m.tradesPerDay) && m.tradesPerDay >= 3) {
      pushTag("tagHighFreq", profit < 50);
    }
    if ((fin(m.pnl) && Math.abs(m.pnl) >= 200000) || (fin(m.positionMultiple) && m.positionMultiple >= 8)) {
      pushTag("tagBigSwing", true);
    }
    if (fin(m.winRatePct) && m.winRatePct >= 60) {
      pushTag("tagHighWin", false);
    } else if (fin(m.winRatePct) && m.winRatePct < 45) {
      pushTag("tagLowWin", true);
    }
    if (fin(m.roiPct) && m.roiPct >= 20 && (!fin(m.mddPct) || m.mddPct < 25)) {
      pushTag("tagSteady", false);
    }
    if (tags.length < 2) {
      if (fin(m.tradesPerDay) && m.tradesPerDay < 1 && overall >= 70) pushTag("tagLowFreq", false);
      else if (fin(m.tradesPerDay) && m.tradesPerDay >= 1) pushTag("tagMidFreq", false);
      else pushTag("tagTrend", overall < 50);
    }

    const dims = [
      { key: "profit", label: t("dimProfit"), val: profit },
      { key: "risk", label: t("dimRisk"), val: risk },
      { key: "lev", label: t("dimLev"), val: lev },
      { key: "stab", label: t("dimStab"), val: stab }
    ];

    return {
      ready: true,
      overall,
      dims,
      tags,
      summary: buildSummarySentence(m, overall, tags, lang())
    };
  }

  function renderCards() {
    const box = cardsBox();
    if (!box) return;
    const l = lang();
    const curLabel = t("current");
    box.innerHTML = TRADERS.map((item) => {
      const isSel = item.key === selected;
      const s = getSummary(item);
      const ev = evaluateTrader(s);
      const st = s.status === "live" ? "live" : (s.status === "delay" ? "delay" : "loading");
      const stText = s.statusText || t(st);
      const toneCls = s.mainTone === "is-up" || s.mainTone === "up" ? " is-up"
        : (s.mainTone === "is-down" || s.mainTone === "down" ? " is-down" : "");
      const aiTier = tierOf(ev.overall);
      const aiBadgeText = ev.ready ? `AI ${ev.overall}` : "AI --";
      const cardTags = ev.ready
        ? ev.tags.slice(0, 2).map((tg) => `<span class="to-tag${tg.risk ? " is-risk" : ""}">${esc(tg.label)}</span>`).join("")
        : "";
      return `<button type="button" class="to-card${isSel ? " is-active" : ""}" data-to-trader="${esc(item.key)}" role="tab" aria-selected="${isSel ? "true" : "false"}" aria-controls="${esc(item.viewId)}">
        <span class="to-id">
          <span class="to-name">${esc(item.name[l] || item.name.zh)}</span>
          <span class="to-plat">${esc(item.platform[l] || item.platform.zh)}</span>
        </span>
        <span class="to-meta">
          <span class="to-dot" data-state="${esc(st)}" aria-hidden="true"></span>
          <span class="to-st">${esc(stText)}</span>
          <span class="to-cur">${esc(curLabel)}</span>
          <span class="to-ai-pill to-ai-pill-m ${aiTier}">${esc(aiBadgeText)}</span>
        </span>
        <span class="to-metrics">
          <span class="to-main${toneCls}">${esc(s.main || "—")}</span>
          ${s.sub ? `<span class="to-sub">${esc(s.sub)}</span>` : ""}
        </span>
        <span class="to-summary">${esc(s.summary || t("loadingSummary"))}</span>
        <span class="to-ai-row">
          <span class="to-ai-pill ${aiTier}">${esc(aiBadgeText)}</span>
          ${cardTags}
        </span>
      </button>`;
    }).join("");
  }

  function renderAiPanel() {
    const panel = aiPanelBox();
    if (!panel) return;
    const cur = TRADERS.find((x) => x.key === selected) || TRADERS[0];
    const s = getSummary(cur);
    const ev = evaluateTrader(s);
    const aiTier = tierOf(ev.overall);
    const scoreTxt = ev.ready ? String(ev.overall) : "--";
    const tagsHtml = ev.ready
      ? ev.tags.slice(0, 3).map((tg) => `<span class="to-tag${tg.risk ? " is-risk" : ""}">${esc(tg.label)}</span>`).join("")
      : "";
    const dims = ev.ready && ev.dims ? ev.dims : [
      { label: t("dimProfit"), val: null },
      { label: t("dimRisk"), val: null },
      { label: t("dimLev"), val: null },
      { label: t("dimStab"), val: null }
    ];
    const dimsHtml = dims.map((d) => {
      const dt = tierOf(d.val);
      const w = fin(d.val) ? clamp(d.val, 0, 100) : 0;
      const vTxt = fin(d.val) ? String(d.val) : "--";
      return `<div class="to-ai-dim">
        <div class="to-ai-dim-top">
          <span class="to-ai-dim-label">${esc(d.label)}</span>
          <span class="to-ai-dim-val ${dt}">${esc(vTxt)}</span>
        </div>
        <div class="to-ai-bar" role="progressbar" aria-valuenow="${w}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(d.label)}">
          <div class="to-ai-bar-fill ${dt}" style="width:${w}%"></div>
        </div>
      </div>`;
    }).join("");

    panel.innerHTML = `
      <div class="to-ai-head">
        <div class="to-ai-head-left">
          <span class="to-ai-title">${esc(t("aiTitle"))}</span>
          <span class="to-ai-score-wrap">
            <span class="to-ai-score ${aiTier}">${esc(scoreTxt)}</span>
            <span class="to-ai-denom">/100</span>
          </span>
        </div>
        <div class="to-ai-tags">${tagsHtml}</div>
      </div>
      <div class="to-ai-dims">${dimsHtml}</div>
      <p class="to-ai-foot">${esc(ev.summary)}<span class="to-ai-note">${esc(t("disclaimer"))}</span></p>
    `;
  }

  function renderAll() {
    renderCards();
    renderAiPanel();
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
          if (active) renderAll();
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
      renderAll();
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
      renderAll();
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
    renderAll();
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
    rerender,
    evaluate(key) {
      const item = TRADERS.find((x) => x.key === (key || selected));
      return item ? evaluateTrader(getSummary(item)) : null;
    }
  };
})();
