/* BTC-007 News — GAEA Watch (top of the homepage).
   A box-side poller (/workspace/gaea-monitor-poller/poller.py) reads the two GAEA GitHub Pages repos
   (latest commits on the Pages source branch, Pages deployment and build status) and the two live
   sites, then writes one record into Site Data collection `gaea_feed` (key `gaea`) and a static copy
   at ./data/gaea-feed.json. The page reads Site Data first, then the static copy. Nothing is invented:
   a missing value shows "—". Strings live here (zh / en / ko / tr / ru), like traders.js. */
(() => {
  "use strict";

  const FEED_URL = "./.herenow/data/gaea_feed?limit=5";
  const FEED_FALLBACK = "./data/gaea-feed.json";
  const POLL_MS = 60000;
  const STALE_MS = 30 * 60 * 1000;
  const NEW_MS = 24 * 3600 * 1000;
  const HK_TZ = "Asia/Hong_Kong";
  const SHOW_EVENTS = 4;

  const STR = {
    zh: {
      expand: "展开详情", collapse: "收起详情", hot_issue: "需关注", activity: "变化", deploy_at: "部署于 {t}",
      title: "GAEA 监控", kicker: "项目监控", sites_airdrop: "空投站", sites_app: "官网应用",
      commit: "最新提交", deploy: "部署", latest_deploy: "最新部署于", page: "线上页面", branch: "分支", files: "{n} 个文件",
      st_success: "成功", st_failed: "失败", st_building: "构建中", st_unknown: "—",
      page_up: "在线", page_down: "异常", page_unknown: "—", page_changed: "内容更新于 {t}", page_nochange: "尚无内容更新记录",
      is_new: "新", recent: "近期变化", recent_empty: "暂无变化记录", no_data: "暂无数据", loading: "加载中…",
      ev_commit: "新提交", ev_deploy_ok: "部署成功", ev_deploy_failed: "部署失败", ev_deploy: "部署中",
      ev_site_changed: "页面内容变化", ev_site_down: "页面异常", ev_site_up: "页面恢复", ev_release: "新版本",
      checked: "{r} 检查", stale: "数据延迟，上次检查 {r}", limited: "GitHub 限流中，显示上次数据",
      source: "来源：GitHub 公开仓库与官方域名，约每 2 分钟检查一次，时间为香港时间（HKT）。这不是投资建议。",
      just_now: "刚刚", m_ago: "{n} 分钟前", h_ago: "{n} 小时前", d_ago: "{n} 天前", mo_ago: "{n} 个月前", y_ago: "{n} 年前",
      open_repo: "在 GitHub 打开仓库", open_site: "打开官网", aria: "GAEA 项目监控"
    },
    en: {
      expand: "Show details", collapse: "Hide details", hot_issue: "Attention", activity: "Change", deploy_at: "Deployed {t}",
      title: "GAEA Watch", kicker: "Project watch", sites_airdrop: "Airdrop site", sites_app: "Official app",
      commit: "Latest commit", deploy: "Deploy", latest_deploy: "Latest deployed", page: "Live page", branch: "Branch", files: "{n} files",
      st_success: "Success", st_failed: "Failed", st_building: "Building", st_unknown: "—",
      page_up: "Online", page_down: "Down", page_unknown: "—", page_changed: "Content changed {t}", page_nochange: "No content change recorded",
      is_new: "New", recent: "Recent changes", recent_empty: "No changes recorded", no_data: "No data yet", loading: "Loading…",
      ev_commit: "New commit", ev_deploy_ok: "Deploy succeeded", ev_deploy_failed: "Deploy failed", ev_deploy: "Deploying",
      ev_site_changed: "Page content changed", ev_site_down: "Page down", ev_site_up: "Page back up", ev_release: "New release",
      checked: "Checked {r}", stale: "Data is delayed, last checked {r}", limited: "GitHub is rate limiting; showing the last data",
      source: "Source: public GitHub repositories and the official domains, checked about every 2 minutes. Times are Hong Kong time (HKT). Not investment advice.",
      just_now: "just now", m_ago: "{n} min ago", h_ago: "{n} h ago", d_ago: "{n} d ago", mo_ago: "{n} mo ago", y_ago: "{n} y ago",
      open_repo: "Open repository on GitHub", open_site: "Open site", aria: "GAEA project watch"
    },
    ko: {
      expand: "자세히 보기", collapse: "접기", hot_issue: "확인 필요", activity: "변경", deploy_at: "배포 {t}",
      title: "GAEA 모니터", kicker: "프로젝트 모니터", sites_airdrop: "에어드롭 사이트", sites_app: "공식 앱",
      commit: "최신 커밋", deploy: "배포", latest_deploy: "최근 배포", page: "라이브 페이지", branch: "브랜치", files: "파일 {n}개",
      st_success: "성공", st_failed: "실패", st_building: "빌드 중", st_unknown: "—",
      page_up: "정상", page_down: "이상", page_unknown: "—", page_changed: "내용 변경 {t}", page_nochange: "내용 변경 기록 없음",
      is_new: "신규", recent: "최근 변경", recent_empty: "변경 기록 없음", no_data: "데이터 없음", loading: "불러오는 중…",
      ev_commit: "새 커밋", ev_deploy_ok: "배포 성공", ev_deploy_failed: "배포 실패", ev_deploy: "배포 중",
      ev_site_changed: "페이지 내용 변경", ev_site_down: "페이지 이상", ev_site_up: "페이지 복구", ev_release: "새 릴리스",
      checked: "{r} 확인", stale: "데이터 지연, 마지막 확인 {r}", limited: "GitHub 요청 제한 중, 마지막 데이터를 표시합니다",
      source: "출처: GitHub 공개 저장소와 공식 도메인, 약 2분마다 확인합니다. 시간은 홍콩 시간(HKT)입니다. 투자 조언이 아닙니다.",
      just_now: "방금", m_ago: "{n}분 전", h_ago: "{n}시간 전", d_ago: "{n}일 전", mo_ago: "{n}개월 전", y_ago: "{n}년 전",
      open_repo: "GitHub에서 저장소 열기", open_site: "사이트 열기", aria: "GAEA 프로젝트 모니터"
    },
    tr: {
      expand: "Ayrıntıları göster", collapse: "Ayrıntıları gizle", hot_issue: "Dikkat", activity: "Değişiklik", deploy_at: "Dağıtım {t}",
      title: "GAEA İzleme", kicker: "Proje izleme", sites_airdrop: "Airdrop sitesi", sites_app: "Resmi uygulama",
      commit: "Son commit", deploy: "Dağıtım", latest_deploy: "Son dağıtım", page: "Canlı sayfa", branch: "Dal", files: "{n} dosya",
      st_success: "Başarılı", st_failed: "Başarısız", st_building: "Derleniyor", st_unknown: "—",
      page_up: "Çevrimiçi", page_down: "Sorunlu", page_unknown: "—", page_changed: "İçerik değişti {t}", page_nochange: "İçerik değişikliği kaydı yok",
      is_new: "Yeni", recent: "Son değişiklikler", recent_empty: "Kayıtlı değişiklik yok", no_data: "Henüz veri yok", loading: "Yükleniyor…",
      ev_commit: "Yeni commit", ev_deploy_ok: "Dağıtım başarılı", ev_deploy_failed: "Dağıtım başarısız", ev_deploy: "Dağıtılıyor",
      ev_site_changed: "Sayfa içeriği değişti", ev_site_down: "Sayfa sorunlu", ev_site_up: "Sayfa düzeldi", ev_release: "Yeni sürüm",
      checked: "{r} kontrol edildi", stale: "Veri gecikmeli, son kontrol {r}", limited: "GitHub hız sınırı uyguluyor; son veriler gösteriliyor",
      source: "Kaynak: herkese açık GitHub depoları ve resmi alan adları, yaklaşık 2 dakikada bir kontrol edilir. Saatler Hong Kong saatidir (HKT). Yatırım tavsiyesi değildir.",
      just_now: "az önce", m_ago: "{n} dk önce", h_ago: "{n} sa önce", d_ago: "{n} gün önce", mo_ago: "{n} ay önce", y_ago: "{n} yıl önce",
      open_repo: "Depoyu GitHub’da aç", open_site: "Siteyi aç", aria: "GAEA proje izleme"
    },
    ru: {
      expand: "Показать подробности", collapse: "Скрыть подробности", hot_issue: "Внимание", activity: "Изменение", deploy_at: "Деплой {t}",
      title: "Мониторинг GAEA", kicker: "Мониторинг проекта", sites_airdrop: "Сайт airdrop", sites_app: "Официальное приложение",
      commit: "Последний коммит", deploy: "Деплой", latest_deploy: "Последний деплой", page: "Живая страница", branch: "Ветка", files: "файлов: {n}",
      st_success: "Успешно", st_failed: "Ошибка", st_building: "Сборка", st_unknown: "—",
      page_up: "Доступна", page_down: "Сбой", page_unknown: "—", page_changed: "Контент изменён {t}", page_nochange: "Изменений контента не зафиксировано",
      is_new: "Новое", recent: "Недавние изменения", recent_empty: "Изменений пока нет", no_data: "Данных пока нет", loading: "Загрузка…",
      ev_commit: "Новый коммит", ev_deploy_ok: "Деплой успешен", ev_deploy_failed: "Деплой не удался", ev_deploy: "Идёт деплой",
      ev_site_changed: "Контент страницы изменился", ev_site_down: "Страница недоступна", ev_site_up: "Страница восстановлена", ev_release: "Новый релиз",
      checked: "Проверено {r}", stale: "Данные запаздывают, последняя проверка {r}", limited: "GitHub ограничивает запросы; показаны последние данные",
      source: "Источник: публичные репозитории GitHub и официальные домены, проверка примерно раз в 2 минуты. Время гонконгское (HKT). Не является инвестиционной рекомендацией.",
      just_now: "только что", m_ago: "{n} мин назад", h_ago: "{n} ч назад", d_ago: "{n} дн назад", mo_ago: "{n} мес назад", y_ago: "{n} г назад",
      open_repo: "Открыть репозиторий на GitHub", open_site: "Открыть сайт", aria: "Мониторинг проекта GAEA"
    }
  };

  const app = () => window.BTC007_APP || null;
  function lang() {
    let l = null;
    try { l = app() ? app().lang() : localStorage.getItem("bitxsea-news-lang"); } catch (_) { l = null; }
    return STR[l] ? l : (l ? "en" : "zh");
  }
  function t(key, vars) {
    const d = STR[lang()] || STR.en;
    let s = d[key] != null ? d[key] : (STR.en[key] != null ? STR.en[key] : key);
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
    return s;
  }
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = (v) => { const n = Number(v); return v == null || v === "" || !Number.isFinite(n) ? null : n; };

  const fmtParts = new Intl.DateTimeFormat("en-GB", {
    timeZone: HK_TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  });
  function hkt(ms) {
    const n = num(ms);
    if (n == null) return "—";
    const p = {};
    for (const x of fmtParts.formatToParts(new Date(n))) p[x.type] = x.value;
    const thisYear = fmtParts.formatToParts(new Date()).find((x) => x.type === "year").value;
    const date = p.year === thisYear ? `${p.month}-${p.day}` : `${p.year}-${p.month}-${p.day}`;
    return `${date} ${p.hour}:${p.minute} HKT`;
  }
  function rel(ms, now) {
    const n = num(ms);
    if (n == null) return "—";
    const s = Math.max(0, ((now || Date.now()) - n) / 1000);
    if (s < 90) return t("just_now");
    if (s < 3600) return t("m_ago", { n: Math.round(s / 60) });
    if (s < 86400) return t("h_ago", { n: Math.floor(s / 3600) });
    if (s < 86400 * 60) return t("d_ago", { n: Math.floor(s / 86400) });
    if (s < 86400 * 365) return t("mo_ago", { n: Math.floor(s / (86400 * 30)) });
    return t("y_ago", { n: Math.floor(s / (86400 * 365)) });
  }

  const REPO_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
  const DOMAIN_RE = /^[a-z0-9.-]+\.[a-z]{2,}$/i;
  const SHA_RE = /^[0-9a-f]{7,40}$/i;

  const state = { snap: null, status: "loading", timer: null, lastGood: 0 };

  function parseFeed(data) {
    const ok = (s) => s && s.ok === true && Array.isArray(s.repos);
    if (ok(data)) return data;
    const records = data && Array.isArray(data.records) ? data.records : [];
    for (const rec of records) {
      const payload = rec && rec.data;
      if (!payload) continue;
      if (payload.key && payload.key !== "gaea") continue;
      if (ok(payload.snap)) return payload.snap;
    }
    return null;
  }
  async function load(url) {
    const res = await fetch(`${url}${url.includes("?") ? "&" : "?"}t=${Date.now()}`, { cache: "no-cache" });
    if (!res.ok) throw new Error("http");
    const snap = parseFeed(await res.json());
    if (!snap) throw new Error("shape");
    return snap;
  }
  async function refresh() {
    try {
      let snap;
      try { snap = await load(FEED_URL); } catch (_) { snap = await load(FEED_FALLBACK); }
      state.snap = snap;
      state.status = "ok";
    } catch (_) {
      state.status = state.snap ? "ok" : "error";
    }
    render();
  }

  function statusChip(st) {
    const k = ["success", "failed", "building"].includes(st) ? st : "unknown";
    return `<span class="gaea-chip is-${k}"><i aria-hidden="true"></i>${esc(t("st_" + k))}</span>`;
  }
  function pageChip(site) {
    if (!site || (site.ok == null && !site.status)) return `<span class="gaea-chip is-unknown"><i aria-hidden="true"></i>${esc(t("page_unknown"))}</span>`;
    return site.ok
      ? `<span class="gaea-chip is-success"><i aria-hidden="true"></i>${esc(t("page_up"))}</span>`
      : `<span class="gaea-chip is-failed"><i aria-hidden="true"></i>${esc(t("page_down"))}</span>`;
  }

  function isNew(repo, events, now) {
    const site = repo.site || {};
    if (num(site.changed) != null && now - site.changed < NEW_MS) return true;
    return (events || []).some((e) => e.id === repo.id && num(e.t) != null && now - e.t >= 0 && now - e.t < NEW_MS);
  }

  // "Hot" = worth showing open: a new commit / deploy / release / page-content change within 24 h,
  // a failed or running deploy, or the live page being down.
  function hotInfo(repo, events, now) {
    let change = false;
    let issue = false;
    const c = (repo.commits || [])[0];
    if (c && num(c.t) != null && now - c.t >= 0 && now - c.t < NEW_MS) change = true;
    const dep = repo.deploy;
    if (dep && num(dep.t) != null && now - dep.t >= 0 && now - dep.t < NEW_MS) change = true;
    const site = repo.site || {};
    if (num(site.changed) != null && now - site.changed >= 0 && now - site.changed < NEW_MS) change = true;
    for (const e of events || []) {
      if (e.id !== repo.id || num(e.t) == null || now - e.t < 0 || now - e.t >= NEW_MS) continue;
      if (e.k === "commit" || e.k === "deploy_ok" || e.k === "release" || e.k === "site_changed") change = true;
    }
    const st = repo.status || (dep && dep.state);
    if (st === "failed" || st === "building") issue = true;
    if (site.ok === false) issue = true;
    return { hot: change || issue, change, issue };
  }

  function lastChangeMs(repo, events) {
    const ts = [];
    const c = (repo.commits || [])[0];
    if (c && num(c.t) != null) ts.push(c.t);
    if (repo.deploy && num(repo.deploy.t) != null) ts.push(repo.deploy.t);
    const site = repo.site || {};
    if (num(site.changed) != null) ts.push(site.changed);
    for (const e of events || []) if (e.id === repo.id && num(e.t) != null) ts.push(e.t);
    return ts.length ? Math.max(...ts) : null;
  }

  const manual = {}; // repo id -> true/false once the reader clicks/taps

  function repoRow(repo, events, now) {
    const slug = repo.id === "app" ? "sites_app" : "sites_airdrop";
    const domain = DOMAIN_RE.test(repo.domain || "") ? repo.domain : "";
    const gh = REPO_RE.test(repo.repo || "") ? repo.repo : "";
    const c = (repo.commits || [])[0];
    const site = repo.site || {};
    const dep = repo.deploy || null;
    const stateKey = repo.status || (dep && dep.state) || "unknown";
    const hot = hotInfo(repo, events, now);
    const last = lastChangeMs(repo, events);
    const depMs = repo.deploy && num(repo.deploy.t) != null ? repo.deploy.t : last;
    const open = manual[repo.id] === true; // collapsed by default, even when the row is hot
    const id = "gaea-d-" + repo.id;

    const sha = c && SHA_RE.test(c.sha || "") ? c.sha.slice(0, 7) : "";
    const shaHtml = sha
      ? (gh ? `<a class="gaea-sha" href="https://github.com/${esc(gh)}/commit/${esc(sha)}" target="_blank" rel="noopener noreferrer">${esc(sha)}</a>` : `<span class="gaea-sha">${esc(sha)}</span>`)
      : `<span class="gaea-sha">—</span>`;
    const files = c && num(c.f) != null ? ` · ${esc(t("files", { n: c.f }))}` : "";
    const commitHtml = c
      ? `${shaHtml}<span class="gaea-msg" title="${esc(c.m || "")}">${esc(c.m || "—")}</span>
         <time class="gaea-when" title="${esc(hkt(c.t))}">${esc(rel(c.t, now))} · ${esc(hkt(c.t))}${files}</time>`
      : `<span class="gaea-msg is-empty">${esc(t("no_data"))}</span>`;
    const changed = num(site.changed) != null ? t("page_changed", { t: hkt(site.changed) }) : t("page_nochange");
    const branch = repo.branch ? `<span class="gaea-meta">${esc(t("branch"))} <b>${esc(repo.branch)}</b></span>` : "";
    const badge = hot.issue
      ? `<span class="gaea-new is-issue">${esc(t("hot_issue"))}</span>`
      : (hot.change ? `<span class="gaea-new">${esc(t("is_new"))}</span>` : "");
    const depTime = dep && num(dep.t) != null ? `<span class="gaea-sub">${esc(t("deploy_at", { t: rel(dep.t, now) }))}</span>` : "";
    const mine = (events || []).filter((e) => e && e.id === repo.id && num(e.t) != null);

    return `<li class="gaea-row${repo.stale ? " is-stale" : ""}${hot.hot ? " is-hot" : ""}${open ? " is-open" : ""}" data-gaea-row="${esc(repo.id)}">
      <button type="button" class="gaea-rowbtn" data-gaea-toggle="${esc(repo.id)}" aria-expanded="${open ? "true" : "false"}" aria-controls="${id}" aria-label="${esc(t(slug) + " · " + (open ? t("collapse") : t("expand")))}">
        <span class="gaea-id">
          <span class="gaea-caret" aria-hidden="true"></span>
          <span class="gaea-name">${esc(t(slug))}</span>
          ${badge}
          ${domain ? `<span class="gaea-domain" title="${esc(domain)}">${esc(domain)}</span>` : ""}
        </span>
        ${stateKey === "success" ? "" : `<span class="gaea-st"><span class="sr-only">${esc(t("deploy"))} </span>${statusChip(stateKey)}</span>`}
        ${site.ok === true ? "" : `<span class="gaea-st"><span class="sr-only">${esc(t("page"))} </span>${pageChip(site)}</span>`}
        <span class="gaea-ago" title="${esc(depMs != null ? t("deploy_at", { t: hkt(depMs) }) + " · " + rel(depMs, now) : "")}"><span class="gaea-agolbl">${esc(t("latest_deploy"))} </span>${esc(depMs != null ? hkt(depMs).replace(/ HKT$/, "") : "—")}</span>
      </button>
      <span class="gaea-ghwrap">${gh ? `<a class="gaea-gh" href="https://github.com/${esc(gh)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(t("open_repo"))}" title="${esc(t("open_repo"))}"><span class="gaea-ghtxt">GitHub</span><svg viewBox="0 0 12 12" width="9" height="9" aria-hidden="true"><path d="M3.5 1.5h7v7M10.5 1.5l-8.5 8.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg></a>` : ""}</span>
      <div class="gaea-detail" id="${id}"${open ? "" : " hidden"}>
        <div class="gaea-commit"><span class="gaea-k">${esc(t("commit"))}</span>${commitHtml}${branch}${depTime}</div>
        <div class="gaea-recent"><h3 class="gaea-sec">${esc(t("recent"))}</h3>${eventsHtml({ events: mine }, now, false)}</div>
        <p class="gaea-source">${esc(t("source"))}</p>
      </div>
    </li>`;
  }

  function eventsHtml(snap, now, withSite) {
    const names = { airdrop: t("sites_airdrop"), app: t("sites_app") };
    // site_up / site_down are checker reachability flaps, not project changes.
    const evs = (snap.events || []).filter((e) => e && num(e.t) != null && e.k !== "site_up" && e.k !== "site_down").slice(0, SHOW_EVENTS);
    if (!evs.length) return `<p class="gaea-empty">${esc(t("recent_empty"))}</p>`;
    return `<ol class="gaea-events">${evs.map((e) => {
      const label = t("ev_" + e.k);
      const detail = e.k === "commit" && e.m ? e.m : (e.sha && SHA_RE.test(e.sha) ? e.sha : (e.k === "release" ? e.m : ""));
      return `<li><time title="${esc(hkt(e.t))}">${esc(rel(e.t, now))}</time>${withSite ? `<span class="gaea-ev-site">${esc(names[e.id] || e.id || "")}</span>` : ""}<span class="gaea-ev-k">${esc(label)}</span>${detail ? `<span class="gaea-ev-d">${esc(detail)}</span>` : ""}</li>`;
    }).join("")}</ol>`;
  }

  function render() {
    const root = document.getElementById("gaea-watch");
    if (!root) return;
    const now = Date.now();
    root.setAttribute("aria-label", t("aria"));
    const snap = state.snap;
    let body;
    let foot = "";
    const active = document.activeElement;
    const focusId = active && root.contains(active) && active.getAttribute("data-gaea-toggle");
    if (!snap) {
      body = `<p class="gaea-empty gaea-nodata">${esc(state.status === "error" ? t("no_data") : t("loading"))}</p>`;
    } else {
      const repos = (snap.repos || []).slice().sort((a, b) => (a.id === "airdrop" ? -1 : 0) - (b.id === "airdrop" ? -1 : 0));
      body = `<ul class="gaea-rows">${repos.map((r) => repoRow(r, snap.events, now)).join("")}</ul>`;
      const checked = num(snap.checked_ms);
      const stale = checked == null || now - checked > STALE_MS;
      foot = snap.rate_limited ? t("limited") : (stale ? t("stale", { r: rel(checked, now) }) : t("checked", { r: rel(checked, now) }));
      root.dataset.stale = stale ? "1" : "0";
    }
    root.innerHTML = `<div class="gaea-card">
      <header class="gaea-top">
        <p class="gaea-kicker">${esc(t("kicker"))}</p><span class="gaea-dotsep" aria-hidden="true">·</span>
        <h2 class="gaea-title">${esc(t("title"))}</h2>
        <span class="gaea-checked">${esc(foot)}</span>
      </header>
      ${body}
    </div>`;
    if (focusId) {
      const el = root.querySelector(`[data-gaea-toggle="${CSS.escape(focusId)}"]`);
      if (el) el.focus({ preventScroll: true });
    }
  }

  function bind() {
    const root = document.getElementById("gaea-watch");
    if (!root || root.dataset.bound) return;
    root.dataset.bound = "1";
    root.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-gaea-toggle]");
      if (!btn) return;
      const id = btn.getAttribute("data-gaea-toggle");
      manual[id] = btn.getAttribute("aria-expanded") !== "true";
      render();
    });
  }

  function start() {
    bind();
    render();
    refresh();
    if (!state.timer) {
      state.timer = setInterval(() => { if (!document.hidden) refresh(); }, POLL_MS);
    }
    try {
      new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    } catch (_) { /* older browsers: language switch still re-renders on next poll */ }
  }

  window.BTC007_GAEA = { rerender: render, refresh };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
