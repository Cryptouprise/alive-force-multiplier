// Page view tracking for the ALIVE proposal pages.
// POST /api/track (text/plain JSON body from navigator.sendBeacon):
//   type "open"  -> first load of a browser-tab session: stores it, sends ONE "open" webhook.
//   type "snap"  -> cumulative snapshot of one page view: stored only. A scheduled sweeper
//                   (track-sweep) sends ONE "session_summary" webhook after 2 min of quiet,
//                   at most once per session per 10 min, and never for < 5 active seconds.
// Storage: Netlify Blobs store "alive-views". No IPs are stored. Webhook auth secret is the env var
// ALIVE_VIEW_WEBHOOK_SECRET (never logged, never returned).
import { isAllowedOrigin } from "./token.js";

export const STORE_NAME = "alive-views";
export const WEBHOOK_URL = "https://api2.cursor.sh/automations/webhook/7317c7c4-1382-57f5-90f1-460874fe6cdc";
export const QUIET_MS = 2 * 60 * 1000;
export const MIN_SUMMARY_GAP_MS = 10 * 60 * 1000;
export const MIN_ACTIVE_S = 5;
const MAX_BODY = 20000;

function cors(origin) {
  const h = { Vary: "Origin", "Cache-Control": "no-store" };
  if (origin && isAllowedOrigin(origin)) {
    h["Access-Control-Allow-Origin"] = origin;
    h["Access-Control-Allow-Methods"] = "POST, OPTIONS";
    h["Access-Control-Allow-Headers"] = "Content-Type";
  }
  return h;
}

/** Browser Origin, or Referer origin when Origin is missing / "null" (some iOS sendBeacon / in-app cases). */
export function allowedRequestOrigin(request) {
  const raw = request.headers.get("origin");
  if (raw && raw !== "null" && isAllowedOrigin(raw)) return raw;
  const referer = request.headers.get("referer") || request.headers.get("referrer") || "";
  try {
    const inferred = new URL(referer).origin;
    if (isAllowedOrigin(inferred)) return inferred;
  } catch (e) { /* no usable referer */ }
  return "";
}

const id = (v) => (typeof v === "string" && /^[a-f0-9]{8,40}$/.test(v) ? v : "");
const num = (v, max = 1e9) => (Number.isFinite(+v) ? Math.max(0, Math.min(max, +v)) : 0);
const str = (v, n) => (typeof v === "string" ? v.slice(0, n) : "");

export function geoFrom(context, headers) {
  let g = context && context.geo;
  if (!g || (!g.city && !g.country)) {
    try {
      const raw = headers.get("x-nf-geo");
      if (raw) g = JSON.parse(Buffer.from(raw, "base64").toString("utf8"));
    } catch (e) { g = null; }
  }
  g = g || {};
  return {
    city: str(g.city, 60),
    region: str((g.subdivision && (g.subdivision.name || g.subdivision.code)) || "", 60),
    country: str((g.country && (g.country.code || g.country.name)) || "", 30),
    tz: str(g.timezone, 40),
  };
}

export function deviceFrom(ua, snap) {
  ua = String(ua || "");
  const os = /iPhone|iPad|iPod/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X|Macintosh/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "Unknown OS";
  let br = /WhatsApp/i.test(ua) ? "WhatsApp in-app" : /FBAN|FBAV|Instagram/i.test(ua) ? "Meta in-app" : /EdgA?\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Chrome|CriOS/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : /Firefox|FxiOS/.test(ua) ? "Firefox" : "Browser";
  const w = snap && snap.scr && snap.scr[2];
  const kind = /iPhone|Android.*Mobile|Mobile/.test(ua) || (w && w < 700) ? "phone" : /iPad|Tablet/.test(ua) ? "tablet" : "desktop";
  return `${kind} · ${os} · ${br}` + (snap && snap.scr ? ` · ${snap.scr[2]}x${snap.scr[3]}` : "");
}

function cleanSnap(b) {
  const sections = Array.isArray(b.sections)
    ? b.sections.slice(0, 80).map((x) => [str(x && x[0], 90), num(x && x[1], 86400)]).filter((x) => x[0])
    : [];
  const mapObj = (o, cap) => {
    const out = {};
    if (o && typeof o === "object") for (const k of Object.keys(o).slice(0, cap)) out[str(k, 120)] = num(o[k], 1e6);
    return out;
  };
  const t = b.tour && typeof b.tour === "object" ? {
    clip: str(b.tour.clip, 30), furthest_clip: str(b.tour.furthest_clip, 30), furthest_index: num(b.tour.furthest_index, 20),
    of: num(b.tour.of, 20), listened_sec: num(b.tour.listened_sec, 86400), shown: Array.isArray(b.tour.shown) ? b.tour.shown.slice(0, 30).map((x) => str(x, 90)) : [], sec_in_clip: num(b.tour.sec_in_clip, 3600), completed: !!b.tour.completed, plays: num(b.tour.plays, 1000),
  } : null;
  const ai = b.ai || {};
  return {
    pv: id(b.pv), page: str(b.page, 40), t0: num(b.t0, 4e12), t1: num(b.t1, 4e12), active: num(b.active, 86400), scroll: num(b.scroll, 100),
    sections, details: mapObj(b.details, 40), links: mapObj(b.links, 40), videos: mapObj(b.videos, 20),
    pdf: num(b.pdf, 1000), tour: t, tour_btn: num(b.tour_btn, 1000),
    ai: { opened: num(ai.opened, 1000), voice_tapped: num(ai.voice_tapped, 1000), voice_started: !!ai.voice_started, chat_msgs: num(ai.chat_msgs, 1000) },
    ua: str(b.ua, 300), touch: b.touch === true, scr: Array.isArray(b.scr) ? b.scr.slice(0, 5).map((n) => num(n, 20000)) : [],
  };
}

export async function sendWebhook(payload, deps = {}) {
  const secret = deps.secret !== undefined ? deps.secret : readSecret();
  if (!secret) return { ok: false, status: 0, why: "no-secret" };
  try {
    const res = await (deps.fetchImpl || fetch)(WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${secret}` },
      body: JSON.stringify(payload),
    });
    return { ok: res.status >= 200 && res.status < 300, status: res.status };
  } catch (e) {
    return { ok: false, status: 0, why: "network" };
  }
}

export function readSecret() {
  try {
    if (typeof Netlify !== "undefined" && Netlify.env && Netlify.env.get) {
      const v = Netlify.env.get("ALIVE_VIEW_WEBHOOK_SECRET");
      if (v) return v;
    }
  } catch (e) { /* no Netlify global */ }
  return (typeof process !== "undefined" && process.env && process.env.ALIVE_VIEW_WEBHOOK_SECRET) || "";
}

const hm = (ms, tz) => {
  try { return new Date(ms).toLocaleString("en-US", { timeZone: tz || "America/Denver", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", hour12: true }); }
  catch (e) { return new Date(ms).toISOString(); }
};
const dur = (s) => (s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`);
const place = (g) => [g.city, g.region, g.country].filter(Boolean).join(", ") || "unknown location";

/** 'skip' = definite fetcher UA (safe to drop). 'label' = Linux/Chrome ~980px no-touch fingerprint, do not drop. */
export function previewBotHint(meta = {}, snap = {}) {
  const ua = String(meta.ua || snap.ua || "");
  if (/HeadlessChrome|Google-PageRenderer|Chrome-Lighthouse|PhantomJS|prerender/i.test(ua)) return "skip";
  const scr = meta.scr || snap.scr || [];
  const w = +scr[2] || 0;
  const linuxChrome = /Linux/i.test(ua) && /Chrome\//i.test(ua) && !/Android|Mobile|iPhone|iPad/i.test(ua);
  const width980 = w >= 960 && w <= 1024;
  const noTouch = meta.touch !== true && snap.touch !== true;
  if (linuxChrome && width980 && noTouch) return "label";
  return "";
}

/** Atomically claim the one open webhook for this session. onlyIfNew returns modified:false if we lost the race. */
export async function claimOpen(store, sid, now) {
  const key = `o/${sid}`;
  if (typeof store.setJSON === "function") {
    const result = await store.setJSON(key, { at: now }, { onlyIfNew: true });
    if (result && typeof result === "object" && result.modified === false) return false;
  } else if (typeof store.set === "function") {
    const result = await store.set(key, JSON.stringify({ at: now }), { onlyIfNew: true });
    if (result && typeof result === "object" && result.modified === false) return false;
  }
  return true;
}

export function openPayload(meta, event = "open") {
  let text = `👀 ${meta.page_first} opened — ${place(meta.geo)} · ${meta.device} · visit #${meta.n} from this visitor · ${hm(meta.start)} MT`
    + (meta.ref ? ` · from ${meta.ref}` : "");
  if (meta.previewHint === "label") text += " · possible preview bot";
  return { event, text, visitor_id: meta.vid, session_id: meta.sid, session_number: meta.n, page: meta.page_first, start: new Date(meta.start).toISOString(), device: meta.device, geo: meta.geo, referrer: meta.ref || "", preview_bot: meta.previewHint === "label" };
}

export function buildSummary(meta, pvs, extra = {}) {
  const secMap = {}; let active = 0, scroll = 0, pdf = 0, tourBtn = 0, end = meta.start;
  const details = {}, links = {}, videos = {}; let tour = null;
  const ai = { opened: 0, voice_tapped: 0, voice_started: false, chat_msgs: 0 };
  const pages = [];
  for (const p of pvs) {
    active += p.active; scroll = Math.max(scroll, p.scroll); pdf += p.pdf; tourBtn += p.tour_btn; end = Math.max(end, p.t1);
    pages.push(`${p.page} (${dur(p.active)}, ${p.scroll}% scrolled)`);
    for (const [l, s] of p.sections) secMap[`${p.page}: ${l}`] = (secMap[`${p.page}: ${l}`] || 0) + s;
    for (const [k, v] of Object.entries(p.details)) details[k] = (details[k] || 0) + v;
    for (const [k, v] of Object.entries(p.links)) links[k] = (links[k] || 0) + v;
    for (const [k, v] of Object.entries(p.videos)) videos[k] = (videos[k] || 0) + v;
    if (p.tour && (!tour || p.tour.listened_sec > tour.listened_sec || p.tour.furthest_index > tour.furthest_index || (p.tour.completed && !tour.completed))) tour = p.tour;
    ai.opened += p.ai.opened; ai.voice_tapped += p.ai.voice_tapped; ai.chat_msgs += p.ai.chat_msgs; ai.voice_started = ai.voice_started || p.ai.voice_started;
  }
  const sections = Object.entries(secMap).sort((a, b) => b[1] - a[1]).map(([label, seconds]) => ({ label, seconds })).filter((x) => x.seconds >= 1);
  const top5 = sections.slice(0, 5);
  const lines = [];
  lines.push(`📊 ${meta.page_first} session — ${dur(active)} active · ${scroll}% scrolled · ${place(meta.geo)} · ${meta.device} · visit #${meta.n}`);
  lines.push(`${hm(meta.start)} → ${hm(end)} MT` + (pages.length ? ` · pages: ${pages.join("; ")}` : ""));
  if (top5.length) lines.push("Most time on: " + top5.map((x) => `${x.label} ${dur(x.seconds)}`).join(" | "));
  lines.push(tour
    ? `Tour: listened ${dur(tour.listened_sec || 0)}, reached part ${tour.furthest_index}/${tour.of} (${tour.furthest_clip}, ${tour.sec_in_clip}s in)${tour.completed ? ", FINISHED" : ", not finished"}`
    : tourBtn ? "Tour: tapped play but no audio started" : "Tour: not played");
  lines.push(`PDF: ${pdf ? `clicked ${pdf}x` : "not clicked"} · Talk to my AI: ${ai.voice_started ? "voice session started" : ai.opened ? "opened (no voice)" : "not opened"}${ai.chat_msgs ? `, chat msgs ${ai.chat_msgs}` : ""}`);
  if (tour && tour.shown && tour.shown.length) lines.push("Tour showed: " + tour.shown.join(" → "));
  const dk = Object.keys(details); if (dk.length) lines.push("Opened: " + dk.join(", "));
  const lk = Object.keys(links); if (lk.length) lines.push("Links clicked: " + lk.join(", "));
  const vk = Object.keys(videos); if (vk.length) lines.push("Videos played: " + vk.join(", "));
  if (meta.previewHint === "label") lines.push("Note: possible preview bot (Linux Chrome ~980px, no touch) — may not be a real phone visit.");
  if (extra.update) lines.push("(updated summary — he came back)");
  return {
    event: "session_summary", text: lines.join("\n"), visitor_id: meta.vid, session_id: meta.sid, session_number: meta.n,
    total_active_seconds: active, scroll_depth_pct: scroll, sections, top5_sections: top5, details_opened: Object.keys(details), details,
    tour, tour_button_taps: tourBtn, pdf_clicks: pdf, ai_talk: ai, links_clicked: links, videos_played: videos, pages,
    device: meta.device, geo: meta.geo, start: new Date(meta.start).toISOString(), end: new Date(end).toISOString(),
  };
}

export async function handleTrackRequest(request, deps = {}) {
  const origin = allowedRequestOrigin(request);
  const store = deps.store;
  const now = deps.now ? deps.now() : Date.now();
  if (!origin) return new Response(null, { status: 403, headers: { "Cache-Control": "no-store" } });
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...cors(origin), "Access-Control-Max-Age": "86400" } });
  if (request.method !== "POST") return new Response(null, { status: 405, headers: cors(origin) });
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY) return new Response(null, { status: 413, headers: cors(origin) });
    const b = JSON.parse(raw);
    const sid = id(b.sid), vid = id(b.vid), pv = id(b.pv);
    if (!sid || !vid || !pv) return new Response(null, { status: 400, headers: cors(origin) });
    const snap = cleanSnap(b);
    const isTest = b.test === true;

    const read = { type: "json", consistency: "strong" };
    let meta = await store.get(`s/${sid}`, read);
    if (!meta) {
      const v = (await store.get(`v/${vid}`, read)) || { count: 0, first: now };
      const next = { count: (v.count || 0) + 1, first: v.first || now, last: now };
      meta = {
        sid, vid, n: next.count, start: snap.t0 || now, geo: geoFrom(deps.context, request.headers),
        device: deviceFrom(str(b.ua, 300), b), ref: str(b.ref, 200), page_first: snap.page || "page", lang: str(b.lang, 20),
        test: isTest, ua: str(b.ua, 300), touch: b.touch === true, scr: snap.scr || [],
      };
      meta.previewHint = previewBotHint(meta, b);
      const created = await store.setJSON(`s/${sid}`, meta, { onlyIfNew: true });
      if (created && created.modified === false) {
        meta = (await store.get(`s/${sid}`, read)) || meta;
      } else {
        await store.setJSON(`v/${vid}`, next);
      }
    }
    if (!meta.previewHint) meta.previewHint = previewBotHint(meta, b);
    snap.t1 = snap.t1 || now;
    await store.setJSON(`pv/${sid}/${pv}`, snap);
    await store.setJSON(`p/${sid}`, { ts: now });

    // Open webhook is claimed atomically, independent of whether we just created meta
    // (a later snap can miss an eventually-consistent s/ write and must still not ping).
    if (meta.previewHint === "skip") {
      await store.setJSON(`m/${sid}`, { openSent: false, openStatus: 0, skipped: "fetcher", ts: now });
    } else if (isTest) {
      await claimOpen(store, sid, now);
      await store.setJSON(`m/${sid}`, { openSent: false, openStatus: 0, skipped: "test", ts: now });
    } else {
      const claimed = await claimOpen(store, sid, now);
      if (claimed) {
        const r = await sendWebhook(openPayload(meta, "open"), deps);
        await store.setJSON(`m/${sid}`, { openSent: r.ok, openStatus: r.status, ts: now });
      }
    }
    return new Response(null, { status: 204, headers: cors(origin) });
  } catch (e) {
    return new Response(null, { status: 204, headers: cors(origin) }); // fail silently for the beacon
  }
}

/** Sweeper: for every pending session that's been quiet >= 2 min, send one summary (<= 1 per 10 min). */
export async function sweep(deps = {}) {
  const store = deps.store;
  const now = deps.now ? deps.now() : Date.now();
  const out = { checked: 0, sent: 0, skipped: 0 };
  const { blobs } = await store.list({ prefix: "p/" });
  for (const { key } of blobs) {
    out.checked++;
    const sid = key.slice(2);
    const pend = await store.get(key, { type: "json" });
    if (!pend || now - pend.ts < QUIET_MS) continue;
    const meta = await store.get(`s/${sid}`, { type: "json" });
    if (!meta) { await store.delete(key); continue; }
    const m = (await store.get(`m/${sid}`, { type: "json" })) || {};
    if (m.summaryAt && now - m.summaryAt < MIN_SUMMARY_GAP_MS) { out.skipped++; continue; }
    const { blobs: pvk } = await store.list({ prefix: `pv/${sid}/` });
    const pvs = [];
    for (const x of pvk) { const p = await store.get(x.key, { type: "json" }); if (p) pvs.push(p); }
    pvs.sort((a, b) => a.t0 - b.t0);
    const active = pvs.reduce((s, p) => s + p.active, 0);
    if (active < MIN_ACTIVE_S) { await store.delete(key); out.skipped++; continue; }
    if (meta.test && !deps.sendTests) { await store.delete(key); out.skipped++; continue; }
    const payload = buildSummary(meta, pvs, { update: !!m.summaryAt });
    if (meta.test) payload.event = "session_summary_TEST";
    const r = await sendWebhook(payload, deps);
    if (r.ok) {
      await store.setJSON(`m/${sid}`, { ...m, summaryAt: now, summaryStatus: r.status });
      const again = await store.get(key, { type: "json" });
      if (again && again.ts === pend.ts) await store.delete(key);
      out.sent++;
    } else {
      out.skipped++; // keep pending, retry next run
    }
  }
  return out;
}
