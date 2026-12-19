/* BTC-007 News — Christmas Day slim bar (review mock only; not on the live site)
   Production rule: show only when the visitor's LOCAL date is 25 December.
   Review override (mock only): ?xmas=1 in the URL or window.__XMAS_EGG_FORCE__ = true. */
(function () {
  var COPY = {
    zh: { label: "圣诞问候", lead: "圣诞快乐", rest: ["Merry Christmas", "愿这一日安静、明亮"] },
    en: { label: "Christmas greeting", lead: "Merry Christmas", rest: ["圣诞快乐", "A quiet, bright day"] }
  };

  var BAUBLE =
    '<svg class="xmas-bar-bauble" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">' +
    '<path d="M8 1.35a1.15 1.15 0 0 1 1.15 1.15" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round"/>' +
    '<rect x="6.15" y="2.35" width="3.7" height="1.55" rx="0.35" fill="currentColor"/>' +
    '<circle cx="8" cy="9.15" r="5.05" fill="currentColor"/>' +
    /* white snow cap resting on the bauble */
    '<path d="M3.1 8.1c.45-2.2 2.35-3.8 4.9-3.8s4.45 1.6 4.9 3.8c-.8.7-1.55-.3-2.35.25s-1.55-.35-2.45.25-1.6-.35-2.4.2-1.6-.3-2.6-.7z" fill="#ffffff"/>' +
    /* white highlight and white band */
    '<ellipse cx="6.05" cy="9.7" rx="1.35" ry="1.95" transform="rotate(22 6.05 9.7)" fill="#ffffff"/>' +
    '<path d="M3.25 11.1c2.9 1.15 6.6 1.15 9.5 0" fill="none" stroke="#ffffff" stroke-width="1.3" stroke-linecap="round"/>' +
    '</svg>';

  function snow(size) {
    var arms = "";
    for (var k = 0; k < 6; k++) {
      arms += '<g transform="rotate(' + (k * 60) + ' 12 12)">' +
        '<rect x="10.75" y="1.6" width="2.5" height="10.6" rx="1.25"/>' +
        '<path d="M12 6.6L8.5 3.9M12 6.6l3.5-2.7" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>' +
        '</g>';
    }
    return '<svg class="xmas-bar-snow xmas-bar-snow-' + size + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
      '<g fill="currentColor">' + arms + '<circle cx="12" cy="12" r="2.3"/></g></svg>';
  }
  var SNOWS_L = '<span class="xmas-bar-snows xmas-bar-snows-l" aria-hidden="true">' + snow("sm") + snow("md") + snow("lg") + "</span>";
  var SNOWS_R = '<span class="xmas-bar-snows xmas-bar-snows-r" aria-hidden="true">' + snow("sm") + snow("md") + snow("lg") + "</span>";

  function query() {
    try { return new URLSearchParams(location.search); } catch (e) { return new URLSearchParams(""); }
  }

  function forced() {
    var q = query().get("xmas");
    return window.__XMAS_EGG_FORCE__ === true || q === "1";
  }

  function isChristmasLocal(now) {
    var d = now || new Date();
    return d.getMonth() === 11 && d.getDate() === 25;
  }

  function pageLang() {
    var htmlLang = (document.documentElement.lang || "").toLowerCase();
    if (htmlLang) return htmlLang.indexOf("zh") === 0 ? "zh" : "other";
    var pressed = document.querySelector(".lang-btn[aria-pressed='true']");
    if (pressed) return pressed.getAttribute("data-lang") === "zh" ? "zh" : "other";
    return "other";
  }

  function copyFor() {
    return pageLang() === "zh" ? COPY.zh : COPY.en;
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  function fill(bar) {
    var c = copyFor();
    bar.setAttribute("aria-label", c.label);
    var parts = ['<span class="xmas-bar-lead">' + esc(c.lead) + "</span>"];
    c.rest.forEach(function (r) {
      parts.push('<span class="xmas-bar-seg"><span class="xmas-bar-dot" aria-hidden="true">·</span> <span class="xmas-bar-rest">' + esc(r) + "</span></span>");
    });
    bar.querySelector(".xmas-bar-text").innerHTML = parts.join("");
  }

  function mount() {
    if (!forced() && !isChristmasLocal()) return;
    if (document.querySelector("[data-xmas-bar]")) return;
    var header = document.getElementById("site-header") || document.querySelector(".site-header");
    if (!header || !header.parentNode) return;

    var bar = document.createElement("div");
    bar.className = "xmas-bar";
    bar.setAttribute("data-xmas-bar", "");
    bar.setAttribute("role", "note");
    bar.innerHTML = SNOWS_L + '<div class="xmas-bar-inner">' + BAUBLE + '<p class="xmas-bar-text"></p></div>' + SNOWS_R;
    fill(bar);
    // Directly after the header, before the price ticker — normal flow.
    header.parentNode.insertBefore(bar, header.nextSibling);

    // Follow language switches.
    var root = document.documentElement;
    if (window.MutationObserver) {
      new MutationObserver(function () { fill(bar); }).observe(root, { attributes: true, attributeFilter: ["lang"] });
    }
    var sw = document.getElementById("lang-switch");
    if (sw) sw.addEventListener("click", function () { setTimeout(function () { fill(bar); }, 0); });

    // If the page stays open past local midnight of the 25th, remove the bar (unless forced for review).
    if (!forced()) {
      var n = new Date();
      var midnight = new Date(n.getFullYear(), 11, 26, 0, 0, 2).getTime();
      setTimeout(function () { if (bar.parentNode) bar.parentNode.removeChild(bar); }, Math.max(0, midnight - n.getTime()));
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();
