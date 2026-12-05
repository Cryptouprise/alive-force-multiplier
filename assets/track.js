/* ALIVE page view tracker. Vanilla JS, no third parties, no cookies.
   Sends small beacons to the voice-agent origin (/api/track). Fails silently.
   Disable on your own device: add ?notrack=1 to the link once (re-enable: ?notrack=0). */
(function () {
  "use strict";
  try {
    var ENDPOINT = "https://alive-chase-ai.netlify.app/api/track";
    var ls = null, ss = null;
    try { ls = window.localStorage; } catch (e) {}
    try { ss = window.sessionStorage; } catch (e) {}
    var qs = "";
    try { qs = new URLSearchParams(location.search).get("notrack"); } catch (e) {}
    if (qs === "1") { try { ls && ls.setItem("alive_notrack", "1"); } catch (e) {} }
    if (qs === "0") { try { ls && ls.removeItem("alive_notrack"); } catch (e) {} }
    try { if (ls && ls.getItem("alive_notrack") === "1") return; } catch (e) {}
    // Skip the dashboard iframe inside the tour, but never throw (cross-origin top).
    try { if (window.top !== window.self) return; } catch (e) {}
    // Real iPhone Safari / WhatsApp WKWebView must never be treated as a bot.
    // WhatsApp's link-preview fetcher (WhatsApp/2.x, no JS) is not this path.
    (function () {
      var ua = navigator.userAgent || "";
      if (/iPhone|iPad|iPod/.test(ua) && /AppleWebKit/i.test(ua)) return;
      if (navigator.webdriver) throw new Error("skip");
      if (/HeadlessChrome|Googlebot|bingbot|facebookexternalhit|Facebot|Twitterbot|Slackbot|LinkedInBot|\bbot\b|crawl|spider/i.test(ua)) throw new Error("skip");
    })();

    function rid() {
      var a = "";
      try { var u = new Uint8Array(8); crypto.getRandomValues(u); for (var i = 0; i < u.length; i++) a += ("0" + u[i].toString(16)).slice(-2); }
      catch (e) { a = Math.random().toString(16).slice(2, 10) + Date.now().toString(16); }
      return a;
    }
    function store(st, k) { try { if (!st) return null; var v = st.getItem(k); if (!v) { v = rid(); st.setItem(k, v); } return v; } catch (e) { return null; } }
    var vid = store(ls, "alive_vid") || rid();
    var sid = store(ss, "alive_sid") || rid();
    var pv = rid();
    var page = (location.pathname.split("/").pop() || "index.html").replace(/\.html$/, "") || "index";
    var t0 = Date.now();
    var VIS = function () { return document.visibilityState !== "hidden"; };

    /* ---------- state ---------- */
    var activeMs = 0, lastTick = Date.now(), lastInput = Date.now();
    var IDLE_MS = 120000;
    var maxScroll = 0;
    var sections = {};   // label -> ms
    var order = [];      // first-seen order of labels
    var inView = new Map(); // el -> {label, details}
    var details = {};    // label -> opens
    var links = {};      // url -> clicks
    var ev = { pdf: 0, tour: null, ai_open: 0, ai_voice: 0, ai_chat: 0, tour_btn: 0, videos: {} };
    var tour = { clip: null, maxIdx: -1, maxSec: 0, ended: false, plays: 0, sec: 0, shown: [], demo: false };
    var TOUR_ORDER = ["tour-1", "tour-2", "tour-3", "tour-4", "jamie", "tour-5", "tour-6", "tour-7"];
    var dirty = false;

    function bump() { lastInput = Date.now(); }
    ["scroll", "mousemove", "mousedown", "keydown", "touchstart", "touchmove", "wheel", "click"].forEach(function (n) {
      window.addEventListener(n, bump, { passive: true, capture: true });
    });
    function mediaPlaying() { try { var m = document.querySelectorAll("audio,video"); for (var i = 0; i < m.length; i++) if (!m[i].paused && !m[i].ended && m[i].readyState > 2) return true; } catch (e) {} return false; }
    function isActive() { return VIS() && (Date.now() - lastInput < IDLE_MS || mediaPlaying()); }

    /* ---------- labels ---------- */
    function clean(s) { return String(s || "").replace(/([a-z.!?])([A-Z])/g, "$1 $2").replace(/\s+/g, " ").replace(/Made by Infinite AI/gi, "").trim().slice(0, 70); }
    function labelOf(el) {
      var a = el.getAttribute && el.getAttribute("aria-label");
      var h = el.querySelector && el.querySelector("h1,h2,h3,h4,summary");
      var t = (h && clean(h.textContent)) || clean(a) || (el.id ? el.id : el.tagName.toLowerCase());
      return t + (el.id ? " [#" + el.id + "]" : "");
    }

    /* ---------- sections ---------- */
    var skipIds = { talk: 1, cc: 1, "demo-overlay": 1, "demo-camera": 1, "demo-cursor": 1, "demo-ring": 1, thanks: 1, explore: 1 };
    function watchables() {
      var out = [], seen = new Set();
      function add(el) { if (el && !seen.has(el) && !(el.id && skipIds[el.id])) { seen.add(el); out.push(el); } }
      var q = document.querySelectorAll("section, article[id], details, [id^='s-'], #arch, #proposal, #pay, #how-we-work, #scorecard, #you-own, #engine, #pillar-report, #pillar-video, #s-badge, #proofg, #map, #pipe, #feed, #caps, #package");
      for (var i = 0; i < q.length; i++) add(q[i]);
      return out;
    }
    var io = null;
    function setupSections() {
      if (!("IntersectionObserver" in window)) return;
      var thr = []; for (var i = 0; i <= 20; i++) thr.push(i / 20);
      io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          var big = e.intersectionRect.height >= 0.5 * (window.innerHeight || 1);
          var vis = e.isIntersecting && (e.intersectionRatio >= 0.5 || big);
          if (vis) { if (!inView.has(e.target)) inView.set(e.target, { label: labelOf(e.target), det: e.target.tagName === "DETAILS" }); }
          else inView.delete(e.target);
        });
      }, { threshold: thr });
      watchables().forEach(function (el) { try { io.observe(el); } catch (e) {} });
    }

    /* ---------- scroll ---------- */
    function onScroll() {
      var de = document.documentElement, h = Math.max(de.scrollHeight, document.body ? document.body.scrollHeight : 0);
      if (!h) return;
      var pct = Math.min(100, Math.round(((window.pageYOffset || de.scrollTop || 0) + (window.innerHeight || 0)) / h * 100));
      if (pct > maxScroll) { maxScroll = pct; dirty = true; }
    }
    window.addEventListener("scroll", onScroll, { passive: true });

    /* ---------- tick ---------- */
    function tick() {
      var now = Date.now(), dt = now - lastTick; lastTick = now;
      if (dt > 5000) dt = 1000; // timer throttled/suspended: don't credit the gap
      if (!isActive()) return;
      activeMs += dt; dirty = true;
      if (tourPlaying()) {
        tour.sec += dt / 1000;
        inView.forEach(function (v) { if (!v.det && tour.shown.indexOf(v.label) < 0 && tour.shown.length < 30) tour.shown.push(v.label); });
      }
      inView.forEach(function (v, el) {
        if (v.det && !el.open) return;
        if (!(v.label in sections)) { sections[v.label] = 0; order.push(v.label); }
        sections[v.label] += dt;
      });
    }
    setInterval(tick, 1000);

    /* ---------- events ---------- */
    function abs(h) { try { return new URL(h, location.href); } catch (e) { return null; } }
    document.addEventListener("click", function (e) {
      try {
        var t = e.target; if (!t || !t.closest) return;
        var a = t.closest("a[href]");
        if (a) {
          var u = abs(a.getAttribute("href"));
          if (u) {
            if (/\.pdf($|\?)/i.test(u.pathname) || a.hasAttribute("download")) { ev.pdf++; dirty = true; }
            else if (u.origin !== location.origin) { var k = u.href.slice(0, 120); links[k] = (links[k] || 0) + 1; dirty = true; }
            else if (/\.(html?)$/i.test(u.pathname) && u.pathname !== location.pathname) { var k2 = "page: " + u.pathname.split("/").pop() + u.search.slice(0, 30); links[k2] = (links[k2] || 0) + 1; dirty = true; }
          }
        }
        if (t.closest("#talk-dock, #talk-hero")) { ev.ai_open++; dirty = true; }
        var tab = t.closest(".talk-tab");
        if (tab && tab.getAttribute("data-pane") === "talk") { ev.ai_voice_tap = (ev.ai_voice_tap || 0) + 1; dirty = true; }
        if (t.closest("#play, #talk-tour, #explore-replay, #resume-tour")) { ev.tour_btn++; dirty = true; }
        if (t.closest("#talk-chat-pane button[type=submit], #talk-chat-pane form button")) { ev.ai_chat++; dirty = true; }
        var s = t.closest("summary");
        if (s) { setTimeout(function () { var d = s.parentElement; if (d && d.open) { var l = clean(s.textContent); details[l] = (details[l] || 0) + 1; dirty = true; } }, 0); }
      } catch (er) {}
    }, true);
    document.addEventListener("keydown", function (e) {
      try { if (e.key === "Enter" && e.target && e.target.closest && e.target.closest("#talk-chat-pane")) { ev.ai_chat++; dirty = true; } } catch (er) {}
    }, true);

    // voice session started: status text becomes "Listening" while the voice pane is live
    var statusWatched = false;
    function watchStatus() {
      if (statusWatched) return true;
      var el = document.getElementById("talk-status"); if (!el || !window.MutationObserver) return false;
      statusWatched = true;
      new MutationObserver(function () { if (/^\s*Listening/i.test(el.textContent || "")) { if (!ev.ai_voice) { ev.ai_voice = 1; dirty = true; } } })
        .observe(el, { childList: true, characterData: true, subtree: true });
      return true;
    }

    // The tour loads its narration as blob: URLs, so identify each clip by byte size (fallback: unknown clip).
    var SIZES = { 299301: "tour-1", 341515: "tour-2", 520820: "tour-3", 185616: "tour-4", 224905: "jamie", 588529: "tour-5", 369518: "tour-6", 875249: "tour-7" };
    var DEMO = { 150926: 1, 181437: 1, 95755: 1, 158449: 1, 141731: 1, 21358: 1, 80291: 1, 125430: 1, 18851: 1, 88232: 1 };
    var names = {};
    function isTourEl(el) { return el && el.tagName === "AUDIO" && (el.id === "tour-audio" || el.id === "tour-audio-b"); }
    function clipOf(el) {
      var src = el.currentSrc || el.src || "";
      if (!src) return Promise.resolve("");
      if (names[src] !== undefined) return Promise.resolve(names[src]);
      return fetch(src).then(function (r) { return r.blob(); }).then(function (bl) {
        var n = SIZES[bl.size] || (DEMO[bl.size] ? "demo" : "unknown");
        names[src] = n; return n;
      }).catch(function () { names[src] = "unknown"; return "unknown"; });
    }
    document.addEventListener("play", function (e) {
      var el = e.target; if (!el || (el.tagName !== "VIDEO" && el.tagName !== "AUDIO")) return;
      dirty = true;
      if (isTourEl(el)) {
        clipOf(el).then(function (n) {
          if (n === "demo") { tour.demo = true; return; }
          tour.plays++; tour.clip = n;
          var i = TOUR_ORDER.indexOf(n);
          if (i < 0) i = tour.maxIdx >= 0 ? tour.maxIdx : 0; // unknown clip: don't move backwards
          if (i >= tour.maxIdx) { if (i > tour.maxIdx) tour.maxSec = 0; tour.maxIdx = i; }
          dirty = true;
        });
      } else if (el.tagName === "VIDEO" || (el.src && el.id !== "talk-self")) {
        var m = (el.currentSrc || el.src || "").split("?")[0].split("/").pop().slice(0, 50) || "video";
        if (m.indexOf("blob:") !== 0) { ev.videos[m] = (ev.videos[m] || 0) + 1; }
      }
    }, true);
    document.addEventListener("ended", function (e) {
      var el = e.target; if (!isTourEl(el)) return;
      clipOf(el).then(function (n) { if (n === "tour-7") { tour.ended = true; dirty = true; } });
    }, true);
    document.addEventListener("timeupdate", function (e) {
      var el = e.target; if (!isTourEl(el)) return;
      var n = names[el.currentSrc || el.src || ""]; if (!n || n === "demo") return;
      if (TOUR_ORDER.indexOf(n) === tour.maxIdx && el.currentTime > tour.maxSec) { tour.maxSec = Math.round(el.currentTime); dirty = true; }
    }, true);
    function tourPlaying() { try { return ["tour-audio", "tour-audio-b"].some(function (i) { var a = document.getElementById(i); return a && !a.paused && !a.ended; }); } catch (e) { return false; } }

    /* ---------- snapshot + send ---------- */
    function top5() {
      return order.map(function (l) { return [l, Math.round(sections[l] / 1000)]; })
        .filter(function (x) { return x[1] >= 1; })
        .sort(function (a, b) { return b[1] - a[1]; });
    }
    function snap(type) {
      var tr = (tour.maxIdx >= 0 || tour.sec >= 1) ? { clip: tour.clip, furthest_clip: TOUR_ORDER[tour.maxIdx] || "unknown", furthest_index: tour.maxIdx + 1, listened_sec: Math.round(tour.sec), shown: tour.shown, of: TOUR_ORDER.length, sec_in_clip: tour.maxSec, completed: tour.ended, plays: tour.plays } : null;
      return {
        type: type, vid: vid, sid: sid, pv: pv, page: page, path: location.pathname,
        ref: (document.referrer || "").slice(0, 200), ua: (navigator.userAgent || "").slice(0, 200),
        scr: [screen.width, screen.height, window.innerWidth, window.innerHeight, window.devicePixelRatio || 1],
        touch: ("ontouchstart" in window) || navigator.maxTouchPoints > 0, lang: navigator.language,
        tz: (function () { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { return ""; } })(),
        t0: t0, t1: Date.now(), active: Math.round(activeMs / 1000), scroll: maxScroll,
        sections: top5(), details: details, links: links,
        pdf: ev.pdf, tour: tr, tour_btn: ev.tour_btn,
        ai: { opened: ev.ai_open, voice_tapped: ev.ai_voice_tap || 0, voice_started: !!ev.ai_voice, chat_msgs: ev.ai_chat },
        videos: ev.videos
      };
    }
    function send(type) {
      try {
        var body = JSON.stringify(snap(type));
        // text/plain with NO charset: a charset parameter can trigger a CORS
        // preflight, and iOS/WKWebView sendBeacon then returns true but drops the POST.
        var blob = new Blob([body], { type: "text/plain" });
        // Prefer fetch+keepalive for "open" so a false-success sendBeacon cannot
        // swallow the first ping. On hide/pagehide, send both (server is idempotent).
        var hide = type !== "open";
        if (window.fetch) {
          fetch(ENDPOINT, { method: "POST", body: body, headers: { "Content-Type": "text/plain" }, keepalive: true, mode: "cors", credentials: "omit" }).catch(function () {});
        } else if (navigator.sendBeacon) {
          try { navigator.sendBeacon(ENDPOINT, blob); } catch (e) {}
        }
        if (hide && navigator.sendBeacon) { try { navigator.sendBeacon(ENDPOINT, blob); } catch (e) {} }
        dirty = false;
      } catch (e) {}
    }

    // heartbeat snapshot every 15s when something changed (keeps server copy fresh even if the page is killed)
    setInterval(function () { if (dirty && VIS()) send("snap"); }, 15000);
    document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") { tick(); send("snap"); } else { lastTick = Date.now(); } });
    window.addEventListener("pagehide", function () { tick(); send("snap"); });

    function start() {
      try { setupSections(); watchStatus(); onScroll(); } catch (e) {}
      send("open");
      // late-mounted bits (talk panel mounts after load)
      var tries = 0; var iv = setInterval(function () { tries++; if (watchStatus() || tries > 20) clearInterval(iv); }, 1500);
    }
    // Defer scripts run after the document is parsed. Do not wait for window.load:
    // fonts, images or audio hanging (common in WhatsApp's in-app browser) would
    // delay or prevent the open ping forever.
    start();
    if (document.readyState !== "complete") {
      window.addEventListener("load", function () { try { setupSections(); onScroll(); } catch (e) {} });
    }
  } catch (e) { /* never break the page */ }
})();
