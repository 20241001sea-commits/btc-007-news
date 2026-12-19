/* BTC-007 News — KOL copy-trading monitor (kol-trading channel).
   Binance blocks proxy requests from here.now, so a poller on our own box reads the public
   Binance copy-trading endpoints (~every 2s) and writes one snapshot per KOL into this site's
   here.now Site Data collection `kol_feed`. The page reads it same-origin every 2s while visible.
   To add a trader: add it here and to KOLS in the poller (kol-trading-poller/poller.py).
   Traders with `pinned: true` (熬鹰资本) always render first, ahead of any later profit or
   drawdown sort, so new additions cannot displace them. */
(() => {
  "use strict";

  const KOL_LIST = [
    {
      key: "aoying",
      source: "binance",
      portfolioId: "5075281354358777856",
      name: "熬鹰资本",
      x: "thankUcrypto",
      url: "https://www.binance.com/en/copy-trading/lead-details/5075281354358777856",
      pinned: true
    },
    // Other traders were removed at the owner's request: only 熬鹰资本 is shown and fetched.
  ];

  // Read only the 熬鹰资本 record, so the other traders' snapshots are not downloaded.
  // Id comes from /workspace/kol-trading-poller/state.json (records.aoying).
  const FEED_URL = "./.herenow/data/kol_feed/rec_01M8BVK6GRPJEEQ9E5WBHB27CX";
  const POLL_MS = 2000;
  const STALE_MS = 120000;
  const RATE_BACKOFF_MS = 10000;
  const MAX_BACKOFF_MS = 30000;
  const MAX_ROWS = 60;
  const NEW_MS = 15000;

  const STR = {
    zh: {
      stale: "数据源延迟，上次成功读取币安在 {s} 秒前", not_ready: "数据源尚未就绪",
      title: "熬鹰资本",
      note: "数据来自币安合约公开（Binance Copy Trading）的公开接口，由本站服务器读取。熬鹰资本的订单大约每 2 到 3 秒更新一次，网页每 2 秒刷新。通常比实际下单晚若干秒。仅供参考，不构成投资建议。",
      live: "实时", connecting: "连接中", paused: "已暂停", backoff: "被限流，{s} 秒后重试", error: "暂时取不到数据，正在重试",
      updated: "{s} 秒前更新", updated_min: "{m} 分钟前更新", never: "尚未更新",
      aum: "管理规模", balance: "带单余额", copiers: "跟单人数", share: "分润比例", full: "已满员",
      binance_page: "币安页", positions: "当前持仓", positions_hidden: "交易员未公开当前持仓", positions_empty: "当前无持仓",
      orders: "最新订单", orders_empty: "暂无订单记录", loading: "加载中…", load_failed: "暂时无法加载，稍后自动重试",
      time: "时间", symbol: "合约", action: "方向", price: "成交均价", qty: "数量", notional: "名义价值", pnl: "已实现盈亏",
      open_long: "开多", close_long: "平多", open_short: "开空", close_short: "平空", buy: "买入", sell: "卖出",
      long: "多", short: "空", size: "仓位", entry: "开仓价", mark: "标记价", upnl: "未实现盈亏", lev: "杠杆",
      is_new: "新", times_in: "时间为 {z}", copy_status_paused: "已暂停",
      history_show: "查看历史记录 ({n})", history_hide: "收起",
      positions_summary: "当前持仓：{s}", positions_n: "{n} 笔", pinned: "置顶",
      pinned_cadence: "约每 2 到 3 秒更新",
      others_cadence: "其他交易员大约每分钟更新一次",
      perp: "永续", side_long: "做多", side_short: "做空",
      sentence_open: "以 {price} 的价格开启 {symbol} {perp} 的{side}仓位，数量为 {qty}{base}，总价值为 {value}USDT。",
      sentence_close: "以 {price} 的价格平仓 {symbol} {perp} 的{side}仓位，数量为 {qty}{base}，总价值为 {value}USDT。",
      sentence_pnl: "已实现盈亏为 {pnl}USDT。",
      mdd: "最大回撤", roi: "收益率", lead_pnl: "盈亏", win_rate: "胜率",
      range_days: "{n}天", stat_ranged: "{label}（{range}）"
    },
    en: {
      stale: "Source delayed, last read from Binance {s}s ago", not_ready: "Data source not ready yet",
      title: "熬鹰资本 Copy Trades",
      note: "Data comes from Binance Futures public copy trading pages. Our server polls 熬鹰资本’s orders about every 2 to 3 seconds, and this page refreshes every 2 seconds, so it usually lags by several seconds. For information only, not investment advice.",
      live: "Live", connecting: "Connecting", paused: "Paused", backoff: "Rate limited, retrying in {s}s", error: "Can’t reach the data right now, retrying",
      updated: "Updated {s}s ago", updated_min: "Updated {m} min ago", never: "Not updated yet",
      aum: "AUM", balance: "Lead balance", copiers: "Copiers", share: "Profit share", full: "Full",
      binance_page: "Binance lead page", positions: "Open positions", positions_hidden: "The trader keeps open positions private", positions_empty: "No open positions",
      orders: "Latest orders", orders_empty: "No orders yet", loading: "Loading…", load_failed: "Couldn’t load right now, retrying automatically",
      time: "Time", symbol: "Contract", action: "Side", price: "Avg price", qty: "Qty", notional: "Notional", pnl: "Realized PnL",
      open_long: "Open long", close_long: "Close long", open_short: "Open short", close_short: "Close short", buy: "Buy", sell: "Sell",
      long: "Long", short: "Short", size: "Size", entry: "Entry", mark: "Mark", upnl: "Unrealized PnL", lev: "Leverage",
      is_new: "New", times_in: "Times in {z}", copy_status_paused: "Lead paused",
      history_show: "View history ({n})", history_hide: "Hide",
      positions_summary: "Open positions: {s}", positions_n: "{n}", pinned: "Pinned",
      pinned_cadence: "Updates every ~2–3s",
      others_cadence: "Other traders update about every minute",
      perp: "Perpetual", side_long: "long", side_short: "short",
      sentence_open: "Opened a {side} position on {symbol} {perp} at {price}, quantity {qty} {base}, total value {value}USDT.",
      sentence_close: "Closed a {side} position on {symbol} {perp} at {price}, quantity {qty} {base}, total value {value}USDT.",
      sentence_pnl: "Realized PnL {pnl}USDT.",
      mdd: "Max drawdown", roi: "ROI", lead_pnl: "PnL", win_rate: "Win rate",
      range_days: "{n}D", stat_ranged: "{label} ({range})"
    },
    ko: {
      stale: "데이터 소스 지연, 마지막 바이낸스 조회 {s}초 전", not_ready: "데이터 소스 준비 중",
      title: "熬鹰资本 카피트레이딩",
      note: "데이터는 바이낸스 선물 공개 카피트레이딩 페이지에서 가져옵니다. 서버는 熬鹰资本의 주문을 약 2~3초마다 읽고, 페이지는 2초마다 새로고침하므로 보통 실제 주문보다 수 초 늦습니다. 참고용이며 투자 조언이 아닙니다.",
      live: "실시간", connecting: "연결 중", paused: "일시 중지", backoff: "요청 제한, {s}초 후 재시도", error: "데이터를 가져올 수 없어 재시도 중",
      updated: "{s}초 전 업데이트", updated_min: "{m}분 전 업데이트", never: "아직 업데이트 없음",
      aum: "운용 규모", balance: "리드 잔고", copiers: "카피 인원", share: "수익 배분", full: "정원 마감",
      binance_page: "바이낸스 리드 페이지", positions: "현재 포지션", positions_hidden: "트레이더가 현재 포지션을 비공개로 설정했습니다", positions_empty: "현재 포지션 없음",
      orders: "최신 주문", orders_empty: "주문 기록 없음", loading: "불러오는 중…", load_failed: "지금은 불러올 수 없어 자동으로 재시도합니다",
      time: "시간", symbol: "계약", action: "방향", price: "평균가", qty: "수량", notional: "명목 가치", pnl: "실현 손익",
      open_long: "롱 진입", close_long: "롱 청산", open_short: "숏 진입", close_short: "숏 청산", buy: "매수", sell: "매도",
      long: "롱", short: "숏", size: "규모", entry: "진입가", mark: "마크가", upnl: "미실현 손익", lev: "레버리지",
      is_new: "신규", times_in: "시간대 {z}", copy_status_paused: "리드 일시 중지",
      history_show: "거래 기록 보기 ({n})", history_hide: "접기",
      positions_summary: "현재 포지션: {s}", positions_n: "{n}건", pinned: "고정",
      pinned_cadence: "약 2~3초마다 업데이트",
      others_cadence: "다른 트레이더는 약 1분마다 업데이트됩니다",
      perp: "무기한", side_long: "롱", side_short: "숏",
      sentence_open: "{price}의 가격으로 {symbol} {perp} {side} 포지션을 열었습니다. 수량은 {qty}{base}, 총 가치는 {value}USDT입니다.",
      sentence_close: "{price}의 가격으로 {symbol} {perp} {side} 포지션을 청산했습니다. 수량은 {qty}{base}, 총 가치는 {value}USDT입니다.",
      sentence_pnl: "실현 손익은 {pnl}USDT입니다.",
      mdd: "최대 낙폭", roi: "수익률", lead_pnl: "손익", win_rate: "승률",
      range_days: "{n}일", stat_ranged: "{label} ({range})"
    },
    tr: {
      stale: "Kaynak gecikmeli, Binance'ten son okuma {s} sn önce", not_ready: "Veri kaynağı henüz hazır değil",
      title: "熬鹰资本 İşlemleri",
      note: "Veriler Binance Vadeli herkese açık kopya işlem sayfalarından gelir. Sunucumuz 熬鹰资本 emirlerini yaklaşık 2-3 saniyede bir okur; sayfa 2 saniyede bir yenilenir, bu yüzden genellikle birkaç saniye geride kalır. Yalnızca bilgi amaçlıdır, yatırım tavsiyesi değildir.",
      live: "Canlı", connecting: "Bağlanıyor", paused: "Duraklatıldı", backoff: "Hız sınırı, {s} sn sonra yeniden denenecek", error: "Veriye şu an ulaşılamıyor, yeniden deneniyor",
      updated: "{s} sn önce güncellendi", updated_min: "{m} dk önce güncellendi", never: "Henüz güncellenmedi",
      aum: "Yönetilen varlık", balance: "Lider bakiyesi", copiers: "Kopyalayanlar", share: "Kâr payı", full: "Dolu",
      binance_page: "Binance lider sayfası", positions: "Açık pozisyonlar", positions_hidden: "İşlemci açık pozisyonlarını gizli tutuyor", positions_empty: "Açık pozisyon yok",
      orders: "Son emirler", orders_empty: "Henüz emir yok", loading: "Yükleniyor…", load_failed: "Şu an yüklenemedi, otomatik yeniden denenecek",
      time: "Zaman", symbol: "Kontrat", action: "Yön", price: "Ort. fiyat", qty: "Miktar", notional: "Nominal", pnl: "Gerçekleşen K/Z",
      open_long: "Long aç", close_long: "Long kapat", open_short: "Short aç", close_short: "Short kapat", buy: "Al", sell: "Sat",
      long: "Long", short: "Short", size: "Büyüklük", entry: "Giriş", mark: "İşaret", upnl: "Gerçekleşmemiş K/Z", lev: "Kaldıraç",
      is_new: "Yeni", times_in: "Saatler {z}", copy_status_paused: "Liderlik duraklatıldı",
      history_show: "Geçmişi gör ({n})", history_hide: "Gizle",
      positions_summary: "Açık pozisyonlar: {s}", positions_n: "{n}", pinned: "Sabit",
      pinned_cadence: "Yaklaşık her 2-3 sn güncellenir",
      others_cadence: "Diğer işlemciler yaklaşık her dakika güncellenir",
      perp: "Perpetual", side_long: "long", side_short: "short",
      sentence_open: "{symbol} {perp} {side} pozisyonu {price} fiyatından açıldı, miktar {qty} {base}, toplam değer {value}USDT.",
      sentence_close: "{symbol} {perp} {side} pozisyonu {price} fiyatından kapatıldı, miktar {qty} {base}, toplam değer {value}USDT.",
      sentence_pnl: "Gerçekleşen K/Z {pnl}USDT.",
      mdd: "Maks. düşüş", roi: "ROI", lead_pnl: "K/Z", win_rate: "Kazanma oranı",
      range_days: "{n}g", stat_ranged: "{label} ({range})"
    },
    ru: {
      stale: "Источник задерживается, последнее чтение Binance {s} с назад", not_ready: "Источник данных ещё не готов",
      title: "Сделки 熬鹰资本",
      note: "Данные взяты с публичных страниц копи-трейдинга Binance Futures. Наш сервер обновляет ордера 熬鹰资本 примерно каждые 2–3 секунды; страница обновляется каждые 2 секунды, поэтому обычно отстаёт на несколько секунд. Только для информации, не инвестиционный совет.",
      live: "В эфире", connecting: "Подключение", paused: "Пауза", backoff: "Лимит запросов, повтор через {s} с", error: "Данные сейчас недоступны, повторяем",
      updated: "Обновлено {s} с назад", updated_min: "Обновлено {m} мин назад", never: "Ещё не обновлялось",
      aum: "Под управлением", balance: "Баланс лидера", copiers: "Копировщики", share: "Доля прибыли", full: "Мест нет",
      binance_page: "Страница на Binance", positions: "Открытые позиции", positions_hidden: "Трейдер скрывает открытые позиции", positions_empty: "Открытых позиций нет",
      orders: "Последние ордера", orders_empty: "Ордеров пока нет", loading: "Загрузка…", load_failed: "Сейчас не загрузилось, повторим автоматически",
      time: "Время", symbol: "Контракт", action: "Сторона", price: "Ср. цена", qty: "Кол-во", notional: "Номинал", pnl: "Реализ. PnL",
      open_long: "Открыть лонг", close_long: "Закрыть лонг", open_short: "Открыть шорт", close_short: "Закрыть шорт", buy: "Покупка", sell: "Продажа",
      long: "Лонг", short: "Шорт", size: "Размер", entry: "Вход", mark: "Маркировка", upnl: "Нереализ. PnL", lev: "Плечо",
      is_new: "Новое", times_in: "Время: {z}", copy_status_paused: "Ведение приостановлено",
      history_show: "История ({n})", history_hide: "Скрыть",
      positions_summary: "Открытые позиции: {s}", positions_n: "{n}", pinned: "Закреплён",
      pinned_cadence: "Обновление ~каждые 2–3 с",
      others_cadence: "Остальные трейдеры обновляются примерно раз в минуту",
      perp: "бессрочный", side_long: "лонг", side_short: "шорт",
      sentence_open: "Открыта {side} позиция по {symbol} {perp} по цене {price}, количество {qty} {base}, общая стоимость {value}USDT.",
      sentence_close: "Закрыта {side} позиция по {symbol} {perp} по цене {price}, количество {qty} {base}, общая стоимость {value}USDT.",
      sentence_pnl: "Реализованный PnL {pnl}USDT.",
      mdd: "Макс. просадка", roi: "Доходность", lead_pnl: "PnL", win_rate: "Винрейт",
      range_days: "{n} дн.", stat_ranged: "{label} ({range})"
    }
  };

  const app = () => window.BTC007_APP || null;
  const lang = () => (app() ? app().lang() : "zh");
  const loc = () => (app() ? app().locale() : "zh-Hans");
  function t(key, vars) {
    const d = STR[lang()] || STR.en;
    let s = d[key] != null ? d[key] : (STR.en[key] != null ? STR.en[key] : key);
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
    return s;
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  const num = (v) => {
    if (v == null || v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };
  function fmtNum(v, max = 4) {
    const n = num(v);
    if (n == null) return "—";
    return n.toLocaleString(loc(), { maximumFractionDigits: max });
  }
  function fmtPrice(v) {
    const n = num(v);
    if (n == null) return "—";
    return app() ? app().formatPrice(n) : String(n);
  }
  function fmtUsdt(v, compact) {
    const n = num(v);
    if (n == null) return "—";
    const s = n.toLocaleString(loc(), compact
      ? { notation: "compact", maximumFractionDigits: 2 }
      : { maximumFractionDigits: Math.abs(n) >= 100 ? 0 : 2 });
    return `${s} USDT`;
  }
  function fmtPnl(v) {
    const n = num(v);
    if (n == null) return "—";
    const s = Math.abs(n).toLocaleString(loc(), { maximumFractionDigits: 2, minimumFractionDigits: 2 });
    return `${n > 0 ? "+" : n < 0 ? "−" : ""}${s}`;
  }
  const pnlClass = (v) => {
    const n = num(v);
    if (!n) return "";
    return n > 0 ? "pct-up" : "pct-down";
  };
  function tz() {
    return app() ? app().viewerTimeZone() : undefined;
  }
  function fmtTime(ts) {
    const n = num(ts);
    if (!n) return "—";
    try {
      return new Intl.DateTimeFormat(loc(), {
        timeZone: tz(), month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
      }).format(new Date(n));
    } catch {
      return new Date(n).toISOString();
    }
  }
  function zoneText() {
    try { return (app() && app().zoneLabel(new Date(), "shortOffset")) || tz() || ""; } catch { return ""; }
  }

  function actionOf(o) {
    const side = String(o.side || "").toUpperCase();
    const ps = String(o.positionSide || "").toUpperCase();
    if (ps === "LONG") return side === "BUY" ? "open_long" : "close_long";
    if (ps === "SHORT") return side === "SELL" ? "open_short" : "close_short";
    return side === "BUY" ? "buy" : "sell";
  }
  const isClose = (a) => a === "close_long" || a === "close_short";
  const isLongAction = (a) => a === "open_long" || a === "close_long";
  const orderKey = (o) => [o.orderTime, o.symbol, o.side, o.positionSide, o.executedQty, o.avgPrice].join("|");

  /* Show API digits as given, only adding thousands separators. Do not round or pad. */
  function exactStr(v) {
    if (v == null || v === "") return null;
    if (typeof v === "string") {
      const s = v.trim();
      if (!s || !Number.isFinite(Number(s))) return null;
      return s;
    }
    if (typeof v === "number" && Number.isFinite(v)) {
      let s = String(v);
      if (/[eE]/.test(s)) s = v.toFixed(15).replace(/\.?0+$/, "");
      return s;
    }
    return null;
  }
  function withSep(s) {
    const m = String(s).match(/^([+-]?)(\d+)(?:\.(\d+))?$/);
    if (!m) return String(s);
    return m[1] + m[2].replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (m[3] != null ? "." + m[3] : "");
  }
  function mulExact(a, b) {
    const sa = exactStr(a), sb = exactStr(b);
    if (sa == null || sb == null) return null;
    const sign = (sa[0] === "-" ? -1 : 1) * (sb[0] === "-" ? -1 : 1);
    const na = sa.replace("-", ""), nb = sb.replace("-", "");
    const pa = (na.split(".")[1] || "").length, pb = (nb.split(".")[1] || "").length;
    const ia = BigInt(na.replace(".", "")), ib = BigInt(nb.replace(".", ""));
    let prod = (ia * ib).toString();
    const scale = pa + pb;
    if (scale > 0) {
      prod = prod.padStart(scale + 1, "0");
      prod = prod.slice(0, prod.length - scale) + "." + prod.slice(prod.length - scale);
      prod = prod.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
    }
    prod = prod.replace(/^0+(?=\d)/, "");
    return (sign < 0 ? "-" : "") + prod;
  }
  function baseOf(o) {
    if (typeof o.baseAsset === "string" && o.baseAsset.trim()) return o.baseAsset.trim();
    const sym = String(o.symbol || "");
    const m = sym.match(/^(.*)(USDT|USDC|BUSD|FDUSD|TUSD|USD)$/i);
    return m ? m[1] : "";
  }
  function fmtStamp(ts) {
    const n = num(ts);
    if (!n) return "—";
    try {
      const parts = {};
      for (const p of new Intl.DateTimeFormat("en-US", {
        timeZone: tz(), year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", hourCycle: "h23"
      }).formatToParts(new Date(n))) {
        if (p.type !== "literal") parts[p.type] = p.value;
      }
      return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
    } catch {
      const d = new Date(n);
      const p = (x) => String(x).padStart(2, "0");
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
    }
  }
  function sideClass(a) {
    if (a === "open_long") return "is-open-long";
    if (a === "close_long") return "is-close-long";
    if (a === "open_short") return "is-open-short";
    if (a === "close_short") return "is-close-short";
    return String(a).startsWith("close") || a === "sell" ? "is-close-short" : "is-open-long";
  }
  function flashTone(a) {
    if (a === "open_short" || a === "close_short" || a === "sell") return "down";
    if (a === "open_long" || a === "close_long" || a === "buy") return "up";
    return "";
  }
  function syncRowFlash(el, s, first, now) {
    const main = el && el.querySelector(".kol-row-main");
    if (!main) return;
    const k = first ? orderKey(first) : "";
    const isNew = !!(first && (s.newUntil.get(k) || 0) > now);
    if (isNew && s.flashedKey !== k) {
      s.flashedKey = k;
      main.classList.remove("is-new", "is-new-up", "is-new-down");
      void main.offsetWidth;
      const tone = flashTone(actionOf(first));
      main.classList.add("is-new");
      if (tone) main.classList.add(`is-new-${tone}`);
    } else if (!isNew) {
      main.classList.remove("is-new", "is-new-up", "is-new-down");
    }
  }
  function symbolHref(sym) {
    return `https://www.binance.com/${lang() === "zh" ? "zh-CN" : "en"}/futures/${encodeURIComponent(sym)}`;
  }
  function symbolHtml(sym) {
    const s = String(sym || "").trim() || "—";
    return `<a class="kol-sym" href="${esc(symbolHref(s))}" target="_blank" rel="noopener noreferrer">${esc(s)}</a>`;
  }
  function sentenceHtml(o) {
    const a = actionOf(o);
    const price = exactStr(o.avgPrice);
    const qty = exactStr(o.executedQty);
    const value = price != null && qty != null ? mulExact(price, qty) : null;
    const base = baseOf(o);
    const long = isLongAction(a) || (a !== "open_short" && a !== "close_short" && a !== "sell" && String(o.positionSide || "").toUpperCase() !== "SHORT");
    const closing = isClose(a);
    const vars = {
      price: price != null ? withSep(price) : "—",
      symbol: "\u0001",
      perp: t("perp"),
      side: t(long ? "side_long" : "side_short"),
      qty: qty != null ? withSep(qty) : "—",
      base: base || "",
      value: value != null ? withSep(value) : "—"
    };
    let text = t(closing ? "sentence_close" : "sentence_open", vars);
    const pnl = exactStr(o.totalPnl);
    if (closing && pnl != null) text = text + (/[。！？]$/.test(text) ? "" : " ") + t("sentence_pnl", { pnl: withSep(pnl) });
    return esc(text).replace("\u0001", symbolHtml(o.symbol));
  }
  function orderBlock(s, o, now) {
    const k = orderKey(o);
    const a = actionOf(o);
    const isNew = (s.newUntil.get(k) || 0) > now;
    return `<div class="kol-order-line" data-kol="${esc(s.cfg.key)}" data-key="${esc(k)}">
      <div class="kol-latest-meta">
        <span class="kol-time">${esc(fmtStamp(o.orderTime))}</span>
        <span class="kol-side ${sideClass(a)}">${esc(t(a))}</span>
        ${isNew ? `<span class="kol-new">${esc(t("is_new"))}</span>` : ""}
      </div>
      <p class="kol-sentence">${sentenceHtml(o)}</p>
    </div>`;
  }

  /* Pinned traders always precede everyone else. Optional tieBreak (e.g. profit or
     max drawdown) only runs among unpinned traders, or among pinned ones. */
  function compareKols(a, b, tieBreak) {
    const pa = a && a.pinned ? 0 : 1;
    const pb = b && b.pinned ? 0 : 1;
    if (pa !== pb) return pa - pb;
    return tieBreak ? tieBreak(a, b) : 0;
  }
  function visibleKols() {
    return KOL_LIST.slice().sort((a, b) => compareKols(a, b));
  }

  const kols = new Map(KOL_LIST.map((k) => [k.key, {
    cfg: k,
    orders: [],
    seen: new Set(),
    newUntil: new Map(),
    loaded: false,
    detail: null,
    positions: null,
    stats: null,
    srcOk: 0,
    srcErr: null,
    hasRecord: false
  }]));
  const feed = { status: "connecting", lastTry: 0, backoffUntil: 0, fails: 0, inflight: false, lastOk: 0 };
  const expanded = new Set();

  let active = false;
  let timer = null;
  let built = false;

  const root = () => document.getElementById("kol-view");
  const st = (key) => kols.get(key);

  function applySnap(s, snap) {
    const now = Date.now();
    s.hasRecord = true;
    s.srcOk = num(snap.src_ok_ms) || 0;
    s.srcErr = snap.src_err || null;
    let ordersChanged = false;
    if (Array.isArray(snap.orders)) {
      for (const o of snap.orders) {
        const k = orderKey(o);
        if (s.seen.has(k)) continue;
        s.seen.add(k);
        s.orders.push(o);
        if (s.loaded) s.newUntil.set(k, now + NEW_MS);
        ordersChanged = true;
      }
      s.orders.sort((a, b) => (num(b.orderTime) || 0) - (num(a.orderTime) || 0));
      if (s.orders.length > MAX_ROWS) s.orders.length = MAX_ROWS;
      if (!s.loaded) ordersChanged = true;
      s.loaded = true;
    }
    const detailSig = JSON.stringify(snap.detail || null);
    const posSig = JSON.stringify(snap.positions == null ? null : snap.positions);
    const statsSig = JSON.stringify(snap.stats || null);
    const detailChanged = detailSig !== s._detailSig;
    const posChanged = posSig !== s._posSig || detailChanged;
    const statsChanged = statsSig !== s._statsSig;
    s._detailSig = detailSig;
    s._posSig = posSig;
    s._statsSig = statsSig;
    s.detail = snap.detail || null;
    s.positions = Array.isArray(snap.positions) ? snap.positions : null;
    s.stats = snap.stats && typeof snap.stats === "object" ? snap.stats : null;
    const key = s.cfg.key;
    if (detailChanged || statsChanged) { renderHead(key); renderDetail(key); }
    if (posChanged) renderPositions(key);
    if (ordersChanged) renderOrders(key);
    if (key === "aoying" && built) { klSyncTabs(); klDraw(); klRefresh(false); }
  }

  async function poll() {
    feed.lastTry = Date.now();
    let res;
    try {
      res = await fetch(FEED_URL, { cache: "no-store", signal: AbortSignal.timeout(8000) });
    } catch {
      res = null;
    }
    if (res && (res.status === 429 || res.status === 503)) {
      const ra = num(res.headers.get("Retry-After"));
      feed.status = "backoff";
      feed.backoffUntil = Date.now() + Math.min(60000, Math.max(RATE_BACKOFF_MS, ra ? ra * 1000 : 0));
      renderStatus();
      return;
    }
    let j = null;
    if (res && res.ok) { try { j = await res.json(); } catch { j = null; } }
    // Single-record endpoint returns { record: {...} }; normalize to the list shape.
    if (j && !Array.isArray(j.records) && j.record && typeof j.record === "object") j = { records: [j.record] };
    if (!j || !Array.isArray(j.records)) {
      feed.fails += 1;
      feed.status = "error";
      feed.backoffUntil = Date.now() + Math.min(MAX_BACKOFF_MS, POLL_MS * Math.pow(2, feed.fails - 1));
      for (const k of kols.keys()) {
        if (!st(k).loaded) renderOrders(k);
      }
      renderStatus();
      return;
    }
    feed.fails = 0;
    feed.status = "ok";
    feed.lastOk = Date.now();
    const seen = new Set();
    for (const r of j.records) {
      const d = r && r.data;
      if (!d || typeof d.kol !== "string" || seen.has(d.kol) || !kols.has(d.kol) || !d.snap || typeof d.snap !== "object") continue;
      seen.add(d.kol);
      applySnap(kols.get(d.kol), d.snap);
    }
    renderStatus();
    notifySummary();
  }

  async function tick() {
    renderStatus();
    renderAges();
    if (!active || document.hidden || feed.inflight) return;
    const now = Date.now();
    if (now < feed.backoffUntil || now - feed.lastTry < POLL_MS - 250) return;
    feed.inflight = true;
    try { await poll(); } finally { feed.inflight = false; }
  }

  function feedSrc() {
    let newest = 0;
    let oldest = 0;
    let anyRecord = false;
    let anyOk = false;
    for (const s of kols.values()) {
      if (s.hasRecord) anyRecord = true;
      if (s.srcOk) {
        anyOk = true;
        if (!newest || s.srcOk > newest) newest = s.srcOk;
        if (!oldest || s.srcOk < oldest) oldest = s.srcOk;
      }
    }
    return { newest, oldest, anyRecord, anyOk };
  }

  function statusInfo() {
    if (!active || document.hidden) return { cls: "paused", text: t("paused") };
    if (feed.status === "backoff") return { cls: "backoff", text: t("backoff", { s: Math.max(1, Math.ceil((feed.backoffUntil - Date.now()) / 1000)) }) };
    if (feed.status === "error") return { cls: "error", text: t("error") };
    if (feed.status === "connecting") return { cls: "connecting", text: t("connecting") };
    const src = feedSrc();
    if (!src.anyRecord || !src.anyOk) return { cls: "error", text: t("not_ready") };
    const age = Date.now() - src.oldest;
    if (age > STALE_MS) return { cls: "backoff", text: t("stale", { s: Math.round(age / 1000) }) };
    return { cls: "live", text: t("live") };
  }

  function agoText() {
    const src = feedSrc();
    if (!src.newest) return t("never");
    const sec = Math.max(0, Math.round((Date.now() - src.newest) / 1000));
    return sec < 120 ? t("updated", { s: sec }) : t("updated_min", { m: Math.round(sec / 60) });
  }

  function renderStatus() {
    const box = root();
    if (!box || !built) return;
    const el = box.querySelector("[data-kol-status]");
    if (!el) return;
    const info = statusInfo();
    el.dataset.state = info.cls;
    el.querySelector(".kol-status-text").textContent = info.text;
    el.querySelector(".kol-status-ago").textContent = agoText();
    const zone = box.querySelector("[data-kol-zone]");
    if (zone) zone.textContent = t("times_in", { z: zoneText() });
  }

  function renderAges() {
    const box = root();
    if (!box) return;
    const now = Date.now();
    box.querySelectorAll(".kol-row-main.is-new").forEach((main) => {
      const card = main.closest("[data-kol-card]");
      const key = card && card.getAttribute("data-kol-card");
      const stt = key && st(key);
      const first = stt && stt.orders[0];
      const until = first && stt.newUntil.get(orderKey(first));
      if (!until || until < now) main.classList.remove("is-new", "is-new-up", "is-new-down");
    });
  }

  function bindAvatars(scope) {
    (scope || root() || document).querySelectorAll("img[data-kol-avatar]").forEach((img) => {
      if (img.dataset.bound === "1") return;
      img.dataset.bound = "1";
      const wrap = img.closest(".kol-avatar");
      if (!wrap) return;
      const ok = () => { wrap.classList.add("has-img"); };
      const fail = () => { wrap.classList.remove("has-img"); img.remove(); };
      if (img.complete) {
        if (img.naturalWidth) ok();
        else fail();
        return;
      }
      img.addEventListener("load", ok, { once: true });
      img.addEventListener("error", fail, { once: true });
    });
  }

  function cardEl(key) {
    const box = root();
    return box && box.querySelector(`[data-kol-card="${CSS.escape(key)}"]`);
  }

  function posRows(list) {
    return (list || []).filter((p) => {
      const amt = num(p.positionAmount != null ? p.positionAmount : p.positionAmt);
      return amt != null && amt !== 0;
    });
  }

  function posSummary(s) {
    if (s.positions == null && !s.detail) return t("loading");
    if (s.positions == null) return feed.status === "error" ? t("load_failed") : t("loading");
    const rows = posRows(s.positions);
    if (!rows.length) {
      const hidden = s.detail && s.detail.positionShow === false;
      return hidden ? t("positions_hidden") : t("positions_empty");
    }
    const bits = rows.slice(0, 3).map((p) => {
      const amt = num(p.positionAmount != null ? p.positionAmount : p.positionAmt);
      const ps = String(p.positionSide || "").toUpperCase();
      const long = ps === "LONG" || (ps !== "SHORT" && amt > 0);
      const lev = num(p.leverage);
      return `${p.symbol || "—"} ${t(long ? "long" : "short")}${lev ? ` ${fmtNum(lev, 0)}x` : ""}`;
    });
    const more = rows.length > 3 ? ` · ${t("positions_n", { n: rows.length })}` : (rows.length > 1 ? ` · ${t("positions_n", { n: rows.length })}` : "");
    return bits.join(" · ") + (rows.length > 3 ? more : "");
  }

  function orderRow() { /* replaced by orderBlock */ return ""; }

  function renderHead(key) {
    const el = cardEl(key);
    const head = el && el.querySelector("[data-kol-head]");
    if (!head) return;
    const s = st(key);
    const c = s.cfg;
    const d = s.detail || {};
    const avatar = typeof d.avatarUrl === "string" && /^https:\/\//.test(d.avatarUrl) ? d.avatarUrl : "";
    const initial = (d.nickname || c.name).trim().slice(0, 1) || "?";
    head.innerHTML = `
      <span class="kol-avatar" data-initial="${esc(initial)}">
        <span class="kol-avatar-fallback" aria-hidden="true">${esc(initial)}</span>
        ${avatar ? `<img src="${esc(avatar)}" alt="" width="28" height="28" loading="lazy" referrerpolicy="no-referrer" data-kol-avatar>` : ""}
      </span>
      <span class="kol-name"><span class="kol-name-text">${esc(d.nickname || c.name)}</span>${c.pinned ? `<span class="kol-tag kol-pin-tag">${esc(t("pinned_cadence"))}</span>` : ""}${d.isPaused ? `<span class="kol-tag">${esc(t("copy_status_paused"))}</span>` : ""}</span>`;
    bindAvatars(head);
  }

  function rangeSuffix(stats) {
    const r = stats && typeof stats.timeRange === "string" ? stats.timeRange.trim() : "";
    const m = r.match(/^(\d+)D$/i);
    return m ? t("range_days", { n: m[1] }) : "";
  }
  function rangedLabel(key, stats) {
    const suf = rangeSuffix(stats);
    return suf ? t("stat_ranged", { label: t(key), range: suf }) : t(key);
  }
  function exactPlain(v, suffix) {
    const x = exactStr(v);
    return x == null ? "—" : `${esc(withSep(x))}${suffix}`;
  }
  function exactSigned(v, suffix) {
    const x = exactStr(v);
    if (x == null) return "—";
    const cls = pnlClass(v);
    const body = `${esc(withSep(x))}${suffix}`;
    return cls ? `<span class="${cls}">${body}</span>` : body;
  }

  function renderDetail(key) {
    const el = cardEl(key);
    const box = el && el.querySelector("[data-kol-profile]");
    if (!box) return;
    const s = st(key);
    const c = s.cfg;
    const d = s.detail || {};
    const stt = s.stats || null;
    const cur = num(d.currentCopyCount);
    const max = num(d.maxCopyCount);
    const full = cur != null && max != null && max > 0 && cur >= max;
    const stat = (label, value, extra = "") => `<div class="kol-stat"><span class="k">${esc(label)}</span><span class="v">${value}${extra}</span></div>`;
    const bio = typeof d.description === "string" ? d.description.trim() : "";
    const perf = `
        ${stat(rangedLabel("mdd", stt), exactPlain(stt && stt.mdd, "%"))}
        ${stat(rangedLabel("roi", stt), exactSigned(stt && stt.roi, "%"))}
        ${stat(rangedLabel("lead_pnl", stt), exactSigned(stt && stt.pnl, " USDT"))}
        ${stat(rangedLabel("win_rate", stt), exactPlain(stt && stt.winRate, "%"))}`;
    box.innerHTML = `
      <div class="kol-links">
        <a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">${esc(t("binance_page"))} ↗</a>
        ${c.x ? `<a href="https://x.com/${encodeURIComponent(c.x)}" target="_blank" rel="noopener noreferrer">@${esc(c.x)}</a>` : ""}
      </div>
      ${bio ? `<p class="kol-bio" title="${esc(bio)}">${esc(bio)}</p>` : ""}
      ${s.detail ? `<div class="kol-stats">
        ${stat(t("aum"), esc(fmtUsdt(d.aumAmount, true)))}
        ${stat(t("balance"), esc(fmtUsdt(d.marginBalance, true)))}
        ${stat(t("copiers"), cur != null ? `${esc(fmtNum(cur, 0))}${max != null ? ` / ${esc(fmtNum(max, 0))}` : ""}` : "—", full ? ` <span class="kol-tag">${esc(t("full"))}</span>` : "")}
        ${stat(t("share"), num(d.profitSharingRate) != null ? `${esc(fmtNum(d.profitSharingRate, 2))}%` : "—")}
        ${perf}
      </div>` : `<p class="kol-muted">${esc(feed.status === "error" ? t("load_failed") : t("loading"))}</p>`}`;
  }

  function renderPositions(key) {
    const el = cardEl(key);
    if (!el) return;
    const s = st(key);
    const line = el.querySelector("[data-kol-pos-line]");
    if (line) line.innerHTML = `<p class="kol-pos-line">${esc(t("positions_summary", { s: posSummary(s) }))}</p>`;
    const box = el.querySelector("[data-kol-positions]");
    if (!box) return;
    const rows = s.positions == null ? [] : posRows(s.positions);
    if (!rows.length) {
      box.innerHTML = "";
      box.hidden = true;
      return;
    }
    box.hidden = false;
    box.innerHTML = `<h3 class="kol-sub">${esc(t("positions"))}</h3><div class="kol-positions">${rows.map((p) => {
      const amt = num(p.positionAmount != null ? p.positionAmount : p.positionAmt);
      const ps = String(p.positionSide || "").toUpperCase();
      const long = ps === "LONG" || (ps !== "SHORT" && amt > 0);
      const upnl = p.unrealizedProfit != null ? p.unrealizedProfit : p.unRealizedProfit;
      const lev = num(p.leverage);
      return `<div class="kol-pos">
        <div class="kol-pos-sym"><b>${esc(p.symbol || "—")}</b> <span class="kol-side ${long ? "is-open-long" : "is-open-short"}">${esc(t(long ? "long" : "short"))}${lev ? ` ${esc(fmtNum(lev, 0))}x` : ""}</span></div>
        <div><span class="k">${esc(t("size"))}</span><span class="v">${esc(fmtNum(Math.abs(amt)))}</span></div>
        <div><span class="k">${esc(t("entry"))}</span><span class="v">${esc(fmtPrice(p.entryPrice))}</span></div>
        <div><span class="k">${esc(t("mark"))}</span><span class="v">${esc(fmtPrice(p.markPrice))}</span></div>
        <div><span class="k">${esc(t("upnl"))}</span><span class="v ${pnlClass(upnl)}">${esc(fmtPnl(upnl))}</span></div>
      </div>`;
    }).join("")}</div>`;
  }

  function syncExpand(key) {
    const el = cardEl(key);
    if (!el) return;
    const open = expanded.has(key);
    el.classList.toggle("is-expanded", open);
    const detail = el.querySelector("[data-kol-detail]");
    if (detail) detail.hidden = !open;
    const btn = el.querySelector("[data-kol-expand]");
    if (btn) btn.setAttribute("aria-expanded", open ? "true" : "false");
  }

  function renderOrders(key) {
    const el = cardEl(key);
    if (!el) return;
    const s = st(key);
    const latest = el.querySelector("[data-kol-latest]");
    const histOrders = el.querySelector("[data-kol-hist-orders]");
    if (!latest || !histOrders) return;
    if (!s.loaded) {
      latest.innerHTML = `<p class="kol-muted">${esc(feed.status === "error" ? t("load_failed") : (feed.status === "ok" ? t("not_ready") : t("loading")))}</p>`;
      histOrders.innerHTML = "";
      syncExpand(key);
      return;
    }
    if (!s.orders.length) {
      latest.innerHTML = `<p class="kol-muted">${esc(t("orders_empty"))}</p>`;
      histOrders.innerHTML = "";
      syncExpand(key);
      return;
    }
    const now = Date.now();
    const first = s.orders[0];
    const rest = s.orders.slice(1);
    latest.innerHTML = orderBlock(s, first, now);
    histOrders.innerHTML = rest.length
      ? `<h3 class="kol-sub">${esc(t("orders"))}</h3><div class="kol-history-list">${rest.map((o) => orderBlock(s, o, now)).join("")}</div>`
      : "";
    syncRowFlash(el, s, first, now);
    syncExpand(key);
  }

  function renderKol(key) {
    renderHead(key);
    renderDetail(key);
    renderPositions(key);
    renderOrders(key);
  }

  /* ---------- 开平仓 K 线 (熬鹰资本) ----------
     Candles: CoinW futures first (CORS *), then Gate futures, then Binance futures.
     Binance spot market data (data-api.binance.vision) is not used: ANTUSDT spot
     returns stale 2024 candles and NVDAUSDT spot does not exist.
     Markers come only from the real orders in the kol_feed snapshot. */
  const KL_STRINGS = {
    zh: { kl_title: "开平仓 K 线", kl_1d: "近1天", kl_3d: "近3天", kl_all: "全部", kl_ol: "开多", kl_os: "开空", kl_close: "平仓", kl_none: "该时段无开平仓", kl_fail: "K 线数据暂时无法加载，稍后自动重试" },
    en: { kl_title: "Open / close on K-line", kl_1d: "1D", kl_3d: "3D", kl_all: "All", kl_ol: "Open long", kl_os: "Open short", kl_close: "Close", kl_none: "No trades in this range", kl_fail: "K-line data is unavailable right now; retrying automatically" },
    ko: { kl_title: "진입 / 청산 K선", kl_1d: "1일", kl_3d: "3일", kl_all: "전체", kl_ol: "롱 진입", kl_os: "숏 진입", kl_close: "청산", kl_none: "해당 기간 거래 없음", kl_fail: "K선 데이터를 불러올 수 없습니다. 잠시 후 자동으로 다시 시도합니다" },
    tr: { kl_title: "Açılış / kapanış mum grafiği", kl_1d: "1G", kl_3d: "3G", kl_all: "Tümü", kl_ol: "Long aç", kl_os: "Short aç", kl_close: "Kapat", kl_none: "Bu aralıkta işlem yok", kl_fail: "Mum verisi şu an yüklenemiyor; otomatik olarak yeniden denenecek" },
    ru: { kl_title: "Открытия / закрытия на свечном графике", kl_1d: "1Д", kl_3d: "3Д", kl_all: "Все", kl_ol: "Открыть лонг", kl_os: "Открыть шорт", kl_close: "Закрыть", kl_none: "В этом периоде сделок нет", kl_fail: "Данные свечей сейчас недоступны; повтор автоматически" }
  };
  const KL_MS = 60000;
  const KL_SOURCES = [
    { name: "coinw",
      url: (b) => "https://futuresapi.coinw.com/v1/markets/quotes/swap/" + b + "/candles?granularity=15&limit=1500",
      parse: (j) => { if (!j || j.code !== 0 || !Array.isArray(j.data)) throw new Error("coinw payload"); return j.data.map((k) => ({ t: Number(k[0]), o: Number(k[1]), h: Number(k[2]), l: Number(k[3]), c: Number(k[4]) })); } },
    { name: "gate",
      url: (b) => "https://api.gateio.ws/api/v4/futures/usdt/candlesticks?contract=" + b + "_USDT&interval=15m&limit=1000",
      parse: (j) => { if (!Array.isArray(j)) throw new Error("gate payload"); return j.map((k) => ({ t: Number(k.t) * 1000, o: Number(k.o), h: Number(k.h), l: Number(k.l), c: Number(k.c) })); } },
    { name: "binance-fapi",
      url: (b) => "https://fapi.binance.com/fapi/v1/klines?symbol=" + b + "USDT&interval=15m&limit=1500",
      parse: (j) => { if (!Array.isArray(j)) throw new Error("fapi payload"); return j.map((k) => ({ t: Number(k[0]), o: Number(k[1]), h: Number(k[2]), l: Number(k[3]), c: Number(k[4]) })); } }
  ];
  const kl = { candles: {}, source: {}, failed: {}, range: "1d", sym: null, userSym: false, timer: null, inflight: false, lastLoad: 0, marks: [] };
  const kt = (key) => (KL_STRINGS[lang()] || KL_STRINGS.en)[key] || KL_STRINGS.en[key];

  function klOrders() {
    const s = kols.get("aoying");
    return s && Array.isArray(s.orders) ? s.orders : [];
  }
  function klBase(o) {
    const b = o && (o.baseAsset || String(o.symbol || "").replace(/USDT$|USDC$/, ""));
    return b ? String(b).toUpperCase() : null;
  }
  // Symbols 熬鹰 actually traded, most recently traded first.
  function klSymbols() {
    const latest = new Map();
    for (const o of klOrders()) {
      const b = klBase(o);
      const ts = num(o.orderTime);
      if (!b || ts == null || num(o.avgPrice) == null) continue;
      if (!latest.has(b) || ts > latest.get(b)) latest.set(b, ts);
    }
    return [...latest.entries()].sort((a, b) => b[1] - a[1]).map((e) => e[0]);
  }
  function klCurrentSym() {
    const syms = klSymbols();
    if (!syms.length) return null;
    if (!kl.sym || !syms.includes(kl.sym) || (!kl.userSym && kl.sym !== syms[0])) kl.sym = syms[0];
    return kl.sym;
  }
  function klMarks(sym) {
    const out = [];
    for (const o of klOrders()) {
      if (klBase(o) !== sym) continue;
      const ts = num(o.orderTime);
      const px = num(o.avgPrice);
      if (ts == null || px == null || px <= 0) continue;
      const a = actionOf(o);
      let kind = null;
      if (a === "open_long" || a === "buy") kind = "long";
      else if (a === "open_short" || a === "sell") kind = "short";
      else if (isClose(a)) kind = "close";
      if (!kind) continue;
      out.push({ ts, px, kind, action: a, symbol: o.symbol, qty: o.executedQty });
    }
    return out;
  }

  function klInjectStyle() {
    if (document.getElementById("kol-kline-style")) return;
    const st = document.createElement("style");
    st.id = "kol-kline-style";
    st.textContent = [
      ".kol-kline{margin:6px 0 4px;padding-top:10px;border-top:1px solid #ddd3c5}",
      ".kol-kline-bar{display:flex;justify-content:space-between;align-items:center;gap:6px 12px;flex-wrap:wrap}",
      ".kol-kline-title{margin:0;font-size:15px;font-weight:650;color:#1c1916}",
      ".kol-kline-tools{display:flex;gap:6px 16px;flex-wrap:wrap;align-items:center}",
      ".kol-kline-tabs{display:flex;gap:8px}",
      ".kol-kline-tabs button{background:transparent;border:0;border-bottom:1px solid transparent;color:#8a8076;font:inherit;cursor:pointer;padding:2px 2px 3px}",
      ".kol-kline-tabs button.is-on{color:#8d3b32;border-bottom-color:#8d3b32}",
      ".kol-kline-legend{display:flex;flex-wrap:wrap;gap:4px 14px;margin:4px 0 4px;font-size:12px;color:#5e564e}",
      ".kol-kline-legend .lg-long{color:#1d6b45}.kol-kline-legend .lg-short{color:#b23c2e}",
      ".kol-kline-canvas{width:100%;height:240px;display:block;background:transparent}",
      "@media (max-width:767px){.kol-kline-canvas{height:200px}.kol-kline-title{font-size:14px}}"
    ].join("\n");
    document.head.appendChild(st);
  }

  function klSectionHtml() {
    const syms = klSymbols();
    const cur = klCurrentSym();
    const btn = (attr, val, label, on) => '<button type="button" ' + attr + '="' + esc(val) + '" class="' + (on ? "is-on" : "") + '">' + esc(label) + "</button>";
    return '<section class="kol-kline" data-kol-kline>' +
      '<div class="kol-kline-bar"><h3 class="kol-kline-title">' + esc(kt("kl_title")) + "</h3>" +
      '<div class="kol-kline-tools">' +
      '<div class="kol-kline-tabs" role="tablist">' + btn("data-kl-range", "1d", kt("kl_1d"), kl.range === "1d") + btn("data-kl-range", "3d", kt("kl_3d"), kl.range === "3d") + btn("data-kl-range", "all", kt("kl_all"), kl.range === "all") + "</div>" +
      '<div class="kol-kline-tabs" role="tablist" data-kl-syms>' + syms.map((s) => btn("data-kl-sym", s, s, s === cur)).join("") + "</div>" +
      "</div></div>" +
      '<p class="kol-kline-legend"><span class="lg-long">▲ ' + esc(kt("kl_ol")) + '</span><span class="lg-short">▼ ' + esc(kt("kl_os")) + '</span><span>● ' + esc(kt("kl_close")) + "</span></p>" +
      '<canvas class="kol-kline-canvas" data-kl-canvas width="900" height="240"></canvas></section>';
  }

  function klSyncTabs() {
    const box = root();
    if (!box) return;
    const cur = klCurrentSym();
    const wrap = box.querySelector("[data-kl-syms]");
    if (wrap) {
      const syms = klSymbols();
      const have = [...wrap.querySelectorAll("[data-kl-sym]")].map((b) => b.getAttribute("data-kl-sym")).join(",");
      if (have !== syms.join(",")) {
        wrap.innerHTML = syms.map((s) => '<button type="button" data-kl-sym="' + esc(s) + '">' + esc(s) + "</button>").join("");
      }
      wrap.querySelectorAll("[data-kl-sym]").forEach((b) => b.classList.toggle("is-on", b.getAttribute("data-kl-sym") === cur));
    }
    box.querySelectorAll("[data-kl-range]").forEach((b) => b.classList.toggle("is-on", b.getAttribute("data-kl-range") === kl.range));
  }

  async function klFetchJson(url) {
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 8000) : null;
    try {
      const res = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
      if (!res.ok) throw new Error("kline " + res.status);
      return await res.json();
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  function klClean(list) {
    const out = list.filter((k) => Number.isFinite(k.t) && [k.o, k.h, k.l, k.c].every((v) => Number.isFinite(v) && v > 0)).sort((a, b) => a.t - b.t);
    if (out.length < 2) throw new Error("kline empty");
    if (Date.now() - out[out.length - 1].t > 2 * 24 * 3600 * 1000) throw new Error("kline stale");
    return out;
  }
  async function klLoad(sym) {
    let lastErr = null;
    for (const src of KL_SOURCES) {
      try {
        const list = klClean(src.parse(await klFetchJson(src.url(sym))));
        kl.source[sym] = src.name;
        return list;
      } catch (err) { lastErr = err; }
    }
    throw lastErr || new Error("kline unavailable");
  }
  async function klRefresh(force) {
    if (!active || document.hidden || kl.inflight) return;
    const syms = klSymbols();
    if (!syms.length) return;
    if (!force && Date.now() - kl.lastLoad < KL_MS) return;
    kl.inflight = true;
    kl.lastLoad = Date.now();
    try {
      await Promise.all(syms.map(async (sym) => {
        try {
          kl.candles[sym] = await klLoad(sym);
          kl.failed[sym] = false;
        } catch (err) {
          if (!(kl.candles[sym] || []).length) kl.failed[sym] = true;
        }
      }));
    } finally {
      kl.inflight = false;
    }
    klSyncTabs();
    klDraw();
  }

  function klFit(canvas) {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(160, Math.floor(rect.width || 900));
    const h = Math.max(64, Math.floor(rect.height || 240));
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }
  function klFmtPrice(v) {
    const a = Math.abs(v);
    return a >= 1000 ? v.toFixed(1) : a >= 10 ? v.toFixed(2) : v.toFixed(4);
  }
  function klWhen(ms) {
    const p = {};
    for (const x of new Intl.DateTimeFormat("en-US", { timeZone: tz(), month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(ms))) {
      if (x.type !== "literal") p[x.type] = x.value;
    }
    return p.month + "-" + p.day + " " + p.hour + ":" + p.minute;
  }

  function klDraw() {
    const box = root();
    const canvas = box && box.querySelector("[data-kl-canvas]");
    if (!canvas || !active) return;
    const { ctx, w, h } = klFit(canvas);
    ctx.clearRect(0, 0, w, h);
    kl.marks = [];
    const sym = klCurrentSym();
    const msg = (text) => { ctx.fillStyle = "#8a8076"; ctx.font = "13px sans-serif"; ctx.fillText(text, 12, 24); };
    if (!sym) { msg(t("loading")); return; }
    let ks = kl.candles[sym] || [];
    if (ks.length < 2) { msg(kl.failed[sym] ? kt("kl_fail") : t("loading")); canvas.dataset.klDrawn = "0"; return; }
    const marks = klMarks(sym);
    if (kl.range === "all") {
      if (marks.length) {
        const start = Math.min(...marks.map((m) => m.ts)) - 6 * 3600 * 1000;
        const sliced = ks.filter((k) => k.t >= start);
        if (sliced.length >= 2) ks = sliced;
      }
    } else {
      const span = (kl.range === "1d" ? 1 : 3) * 24 * 3600 * 1000;
      const cut = ks[ks.length - 1].t - span;
      const sliced = ks.filter((k) => k.t >= cut);
      if (sliced.length >= 2) ks = sliced;
    }
    const from = ks[0].t;
    const to = ks[ks.length - 1].t + 15 * 60 * 1000;
    const vis = marks.filter((m) => m.ts >= from && m.ts <= to);
    const pad = { l: 58, r: 12, t: 16, b: 26 };
    let min = Math.min(...ks.map((k) => k.l));
    let max = Math.max(...ks.map((k) => k.h));
    vis.forEach((m) => { min = Math.min(min, m.px); max = Math.max(max, m.px); });
    const span = max - min || 1;
    min -= span * 0.06;
    max += span * 0.06;
    const plotW = w - pad.l - pad.r;
    const plotH = h - pad.t - pad.b;
    const cw = plotW / ks.length;
    const xAt = (time) => {
      if (time <= ks[0].t) return pad.l + cw / 2;
      if (time >= ks[ks.length - 1].t) return pad.l + (ks.length - 0.5) * cw;
      let i = 0;
      while (i < ks.length - 1 && ks[i + 1].t <= time) i += 1;
      const next = ks[i + 1] ? ks[i + 1].t : ks[i].t + 15 * 60 * 1000;
      return pad.l + (i + (time - ks[i].t) / Math.max(1, next - ks[i].t)) * cw + cw / 2;
    };
    const yAt = (p) => pad.t + (1 - (p - min) / (max - min)) * plotH;
    ctx.strokeStyle = "#e6ddd0";
    ctx.fillStyle = "#8a8076";
    ctx.font = "11px sans-serif";
    for (let g = 0; g <= 4; g++) {
      const v = min + (max - min) * (g / 4);
      const yy = yAt(v);
      ctx.beginPath(); ctx.moveTo(pad.l, yy); ctx.lineTo(w - pad.r, yy); ctx.stroke();
      ctx.fillText(klFmtPrice(v), 4, yy + 3);
    }
    ks.forEach((k, i) => {
      const cx = pad.l + i * cw + cw / 2;
      const up = k.c >= k.o;
      ctx.strokeStyle = up ? "#1d6b45" : "#b23c2e";
      ctx.fillStyle = up ? "#1d6b45" : "#b23c2e";
      ctx.beginPath(); ctx.moveTo(cx, yAt(k.h)); ctx.lineTo(cx, yAt(k.l)); ctx.stroke();
      const top = yAt(Math.max(k.o, k.c));
      const bot = yAt(Math.min(k.o, k.c));
      const bw = Math.max(1.2, cw * 0.62);
      ctx.fillRect(cx - bw / 2, top, bw, Math.max(1, bot - top));
    });
    const tri = (x, y, up, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      if (up) { ctx.moveTo(x, y - 7); ctx.lineTo(x - 5, y + 4); ctx.lineTo(x + 5, y + 4); }
      else { ctx.moveTo(x, y + 7); ctx.lineTo(x - 5, y - 4); ctx.lineTo(x + 5, y - 4); }
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#fbf8f3"; ctx.lineWidth = 1; ctx.stroke();
    };
    // Draw markers just off the traded price (short above, long below, close below)
    // so they stay visible on top of same-coloured candles; a thin stem marks the exact price.
    vis.slice().sort((a, b) => (a.kind === "close" ? 0 : 1) - (b.kind === "close" ? 0 : 1)).forEach((m) => {
      const x = xAt(m.ts);
      const py = yAt(m.px);
      const y = m.kind === "short" ? py - 13 : py + 13;
      ctx.strokeStyle = m.kind === "short" ? "#b23c2e" : m.kind === "long" ? "#1d6b45" : "#1c1916";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, py); ctx.lineTo(x, m.kind === "short" ? y + 7 : y - 7); ctx.stroke();
      ctx.beginPath(); ctx.fillStyle = ctx.strokeStyle; ctx.arc(x, py, 1.6, 0, Math.PI * 2); ctx.fill();
      if (m.kind === "close") {
        ctx.beginPath(); ctx.fillStyle = "#1c1916"; ctx.arc(x, y, 4.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#fbf8f3"; ctx.lineWidth = 1.2; ctx.stroke();
      } else {
        tri(x, y, m.kind === "long", m.kind === "long" ? "#1d6b45" : "#b23c2e");
      }
      kl.marks.push({ symbol: m.symbol, action: m.action, kind: m.kind, price: m.px, time: m.ts, x: Math.round(x), y: Math.round(y) });
    });
    if (!vis.length) {
      const label = kt("kl_none");
      ctx.font = "12px sans-serif";
      const tw = ctx.measureText(label).width;
      const cx = pad.l + plotW / 2;
      const cy = pad.t + 14;
      ctx.fillStyle = "rgba(251, 248, 243, 0.85)";
      ctx.fillRect(cx - tw / 2 - 8, cy - 12, tw + 16, 20);
      ctx.fillStyle = "#8a8076";
      ctx.textAlign = "center"; ctx.fillText(label, cx, cy + 3); ctx.textAlign = "start";
    }
    ctx.fillStyle = "#8a8076";
    ctx.font = "11px sans-serif";
    ctx.fillText(klWhen(ks[0].t), pad.l, h - 8);
    const endLabel = klWhen(ks[ks.length - 1].t);
    ctx.fillText(endLabel, w - pad.r - ctx.measureText(endLabel).width, h - 8);
    canvas.dataset.klDrawn = "1";
    canvas.dataset.klSym = sym;
    canvas.dataset.klRange = kl.range;
    canvas.dataset.klSource = kl.source[sym] || "";
    canvas.dataset.klCandles = String(ks.length);
    canvas.dataset.klMarks = String(vis.length);
  }

  function klOnClick(e) {
    const rb = e.target.closest("[data-kl-range]");
    if (rb) { kl.range = rb.getAttribute("data-kl-range"); klSyncTabs(); klDraw(); return true; }
    const sb = e.target.closest("[data-kl-sym]");
    if (sb) { kl.sym = sb.getAttribute("data-kl-sym"); kl.userSym = true; klSyncTabs(); klDraw(); klRefresh(false); return true; }
    return false;
  }
  let klResizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(klResizeTimer);
    klResizeTimer = setTimeout(() => { if (active) klDraw(); }, 150);
  });

  function build() {
    const box = root();
    if (!box) return;
    built = true;
    box.innerHTML = `
      <div class="kol-head">
        <h2 class="kol-title">${esc(t("title"))}</h2>
        <span class="kol-status" data-kol-status data-state="connecting">
          <span class="kol-dot" aria-hidden="true"></span>
          <span class="kol-status-text"></span>
          <span class="kol-status-ago"></span>
        </span>
      </div>
      <p class="kol-zone" data-kol-zone></p>
      <div class="kol-list" data-kol-grid>
        ${visibleKols().map((c) => `<article class="kol-row${c.pinned ? " is-pinned" : ""}" data-kol-card="${esc(c.key)}">
          <div class="kol-row-main" data-kol-expand="${esc(c.key)}" role="button" tabindex="0" aria-expanded="false" aria-controls="kol-detail-${esc(c.key)}">
            <div class="kol-id-line" data-kol-head></div>
            <div data-kol-latest></div>
          </div>
          <div class="kol-detail" id="kol-detail-${esc(c.key)}" data-kol-detail hidden>
            <div data-kol-profile></div>
            <div data-kol-pos-line></div>
            <div data-kol-positions hidden></div>
            <div data-kol-hist-orders></div>
          </div>
        </article>`).join("")}
      </div>
      ${klSectionHtml()}
      <p class="kol-note">${esc(t("note"))}</p>`;
    klInjectStyle();
    if (box.closest && box.closest("#trader-orders-view")) expanded.add("aoying");
    for (const c of visibleKols()) renderKol(c.key);
    renderStatus();
    klSyncTabs();
    klDraw();
    klRefresh(false);
  }

  function onClick(e) {
    if (e.target.closest("a")) return;
    if (klOnClick(e)) return;
    const b = e.target.closest("[data-kol-expand]");
    if (!b) return;
    const k = b.getAttribute("data-kol-expand");
    if (!kols.has(k)) return;
    if (expanded.has(k)) expanded.delete(k);
    else expanded.add(k);
    syncExpand(k);
  }

  function onKey(e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    const b = e.target.closest("[data-kol-expand]");
    if (!b) return;
    e.preventDefault();
    onClick(e);
  }

  function setActive(on) {
    on = !!on;
    if (on && !built) {
      build();
      const box = root();
      if (box) {
        box.addEventListener("click", onClick);
        box.addEventListener("keydown", onKey);
      }
    }
    if (on === active) return;
    active = on;
    if (on) {
      if (!timer) timer = setInterval(tick, 1000);
      if (!kl.timer) kl.timer = setInterval(() => klRefresh(false), 15000);
      tick();
      klDraw();
      klRefresh(false);
    } else if (timer) {
      clearInterval(timer);
      timer = null;
    }
    if (!on && kl.timer) { clearInterval(kl.timer); kl.timer = null; }
  }

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && active) tick();
    else renderStatus();
  });

  const summaryListeners = new Set();
  function notifySummary() {
    for (const fn of summaryListeners) {
      try { fn(); } catch {}
    }
  }
  function getSummary() {
    const s = st("aoying");
    const stt = s && s.stats ? s.stats : null;
    const src = feedSrc();
    let status = "loading";
    let statusText = t("connecting");
    if (feed.status === "error" || feed.status === "backoff") {
      status = "delay";
      statusText = lang() === "zh" ? "延迟" : "Delayed";
    } else if (src.anyRecord && src.anyOk) {
      const age = Date.now() - src.oldest;
      if (age > STALE_MS) {
        status = "delay";
        statusText = lang() === "zh" ? "延迟" : "Delayed";
      } else {
        status = "live";
        statusText = t("live");
      }
    }
    const roiNum = stt ? num(stt.roi) : null;
    const main = roiNum != null ? `${roiNum > 0 ? "+" : ""}${roiNum.toFixed(2)}%` : "—";
    const mainTone = roiNum == null || roiNum === 0 ? "" : (roiNum > 0 ? "is-up" : "is-down");
    const pnlNum = stt ? num(stt.pnl) : null;
    const sub = pnlNum != null
      ? `${t("lead_pnl")} ${pnlNum > 0 ? "+" : ""}${Math.round(pnlNum).toLocaleString("en-US")}`
      : "";
    let summary = t("loading");
    if (s && s.loaded) {
      const rows = s.positions == null ? [] : posRows(s.positions);
      if (rows.length) {
        const p = rows[0];
        const amt = num(p.positionAmount != null ? p.positionAmount : p.positionAmt);
        const ps = String(p.positionSide || "").toUpperCase();
        const isLong = ps === "LONG" || (ps !== "SHORT" && amt > 0);
        const sym = String(p.symbol || "").replace(/USDT$/i, "");
        summary = lang() === "zh"
          ? `持仓 ${rows.length} 笔 · 最新 ${sym} ${t(isLong ? "long" : "short")}`
          : `${rows.length} open · ${sym} ${t(isLong ? "long" : "short")}`;
      } else {
        const hidden = s.detail && s.detail.positionShow === false;
        const prefix = hidden
          ? (lang() === "zh" ? "未公开持仓" : "Positions hidden")
          : (lang() === "zh" ? "当前无持仓" : "No open positions");
        const o = s.orders && s.orders[0];
        if (o) {
          const sym = String(o.symbol || "").replace(/USDT$/i, "");
          const actText = t(actionOf(o));
          summary = lang() === "zh"
            ? `${prefix} · 最新 ${actText} ${sym}`
            : `${prefix} · Latest ${actText} ${sym}`;
        } else {
          summary = prefix;
        }
      }
    } else if (feed.status === "error") {
      summary = t("load_failed");
    }
    const d = s && s.detail ? s.detail : null;
    const orders = s && Array.isArray(s.orders) ? s.orders : [];
    const posList = s && s.positions != null ? posRows(s.positions) : [];
    const bal = d ? num(d.marginBalance) : null;
    const mddRaw = stt ? num(stt.mdd) : null;
    const winRaw = stt ? num(stt.winRate) : null;
    let maxNotional = 0;
    for (const o of orders) {
      const q = num(o.executedQty), p = num(o.avgPrice);
      if (q != null && p != null) maxNotional = Math.max(maxNotional, Math.abs(q * p));
    }
    const levs = [];
    for (const p of posList) {
      const lv = num(p.leverage);
      if (lv != null && lv > 0) levs.push(lv);
      const q = num(p.positionAmount != null ? p.positionAmount : p.positionAmt);
      const mp = num(p.markPrice != null ? p.markPrice : p.entryPrice);
      if (q != null && mp != null) maxNotional = Math.max(maxNotional, Math.abs(q * mp));
    }
    let tradesPerDay = null;
    if (orders.length >= 2) {
      const times = orders.map((o) => num(o.orderTime)).filter((x) => x != null && x > 0);
      if (times.length >= 2) {
        const spanDays = Math.max(0.25, (Math.max(...times) - Math.min(...times)) / 86400000);
        tradesPerDay = orders.length / spanDays;
      }
    }
    const metrics = {
      ready: !!(s && s.loaded && (stt || d || orders.length)),
      roiPct: roiNum,
      pnl: pnlNum,
      monthPnl: null,
      winRatePct: winRaw,
      mddPct: mddRaw != null ? Math.abs(mddRaw) : null,
      avgLeverage: levs.length ? levs.reduce((a, b) => a + b, 0) / levs.length : null,
      maxLeverage: levs.length ? Math.max(...levs) : null,
      positionMultiple: bal != null && bal > 0 && maxNotional > 0 ? maxNotional / bal : null,
      tradesPerDay,
      tradeCount: orders.length,
      liqKnown: false,
      liqCount: 0,
      liqRatePct: null,
      accountValue: bal,
      openCount: posList.length
    };
    return { status, statusText, main, mainTone, sub, summary, metrics };
  }
  async function fetchSummary() {
    if (document.hidden || feed.inflight) return;
    feed.inflight = true;
    try { await poll(); } finally { feed.inflight = false; }
  }

  window.BTC007_KOL = {
    list: KOL_LIST,
    compareKols,
    visibleKols,
    setActive,
    rerender() { if (built) build(); },
    getSummary,
    fetchSummary,
    onUpdate(fn) { if (typeof fn === "function") summaryListeners.add(fn); },
    klineDebug() { return { sym: kl.sym, range: kl.range, source: Object.assign({}, kl.source), marks: kl.marks.slice(), symbols: klSymbols() }; }
  };
})();
