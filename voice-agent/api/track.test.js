import assert from "node:assert/strict";
import test from "node:test";
import { handleTrackRequest, sweep, buildSummary, geoFrom, MIN_SUMMARY_GAP_MS } from "./track.js";

function memStore() {
  const m = new Map();
  return {
    m,
    async get(k) { return m.has(k) ? JSON.parse(m.get(k)) : null; },
    async setJSON(k, v) { m.set(k, JSON.stringify(v)); },
    async delete(k) { m.delete(k); },
    async list({ prefix }) { return { blobs: [...m.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })) }; },
  };
}
const ORIGIN = "https://cryptouprise.github.io";
const body = (o) => JSON.stringify({ type: "snap", vid: "aaaaaaaa11", sid: "bbbbbbbb22", pv: "cccccccc33", page: "plan", t0: 1000, t1: 2000, active: 40, scroll: 70, ua: "Mozilla/5.0 (iPhone) WhatsApp", scr: [390, 844, 390, 700, 3], sections: [["Pricing [#pay]", 20], ["Hero", 10]], details: { Compliance: 1 }, links: {}, pdf: 1, tour: { furthest_clip: "tour-3", furthest_index: 3, of: 8, sec_in_clip: 12, completed: false, plays: 1 }, ai: { opened: 1, voice_started: true }, ...o });
const req = (b, origin = ORIGIN, method = "POST") => new Request("https://x.test/api/track", { method, headers: { origin, "content-type": "text/plain" }, body: method === "POST" ? b : undefined });

test("rejects bad origin, answers CORS preflight", async () => {
  const s = memStore();
  assert.equal((await handleTrackRequest(req(body({}), "https://evil.test"), { store: s })).status, 403);
  const pre = await handleTrackRequest(req(null, ORIGIN, "OPTIONS"), { store: s });
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get("access-control-allow-origin"), ORIGIN);
});

test("open sends one webhook with bearer secret; summary is quiet-gated, once per 10 min", async () => {
  const s = memStore();
  const calls = [];
  const fetchImpl = async (url, init) => { calls.push({ url, init }); return new Response("{}", { status: 200 }); };
  let t = 1_000_000;
  const deps = { store: s, fetchImpl, secret: "s3cret", now: () => t, context: { geo: { city: "Dallas", subdivision: { name: "Texas" }, country: { code: "US" } } } };
  assert.equal((await handleTrackRequest(req(body({ type: "open" })), deps)).status, 204);
  await handleTrackRequest(req(body({ active: 50 })), deps);
  assert.equal(calls.length, 1);
  assert.equal(JSON.parse(calls[0].init.body).event, "open");
  assert.equal(calls[0].init.headers.Authorization, "Bearer s3cret");
  assert.match(JSON.parse(calls[0].init.body).text, /Dallas, Texas, US/);
  t += 60_000; // not quiet yet
  assert.equal((await sweep(deps)).sent, 0);
  t += 120_000;
  assert.equal((await sweep(deps)).sent, 1);
  const sum = JSON.parse(calls[1].init.body);
  assert.equal(sum.event, "session_summary");
  assert.equal(sum.total_active_seconds, 50);
  assert.equal(sum.sections[0].label, "plan: Pricing [#pay]");
  assert.equal(sum.tour.furthest_index, 3);
  assert.equal(sum.ai_talk.voice_started, true);
  // he comes back: new snapshot, but within 10 min of the last summary -> held
  await handleTrackRequest(req(body({ active: 90 })), { ...deps, now: () => t });
  t += 180_000;
  assert.equal((await sweep(deps)).sent, 0);
  t += MIN_SUMMARY_GAP_MS;
  assert.equal((await sweep(deps)).sent, 1);
  assert.equal(calls.length, 3);
});

test("summaries under 5 active seconds are skipped; test:true never sends a webhook", async () => {
  const s = memStore();
  const calls = [];
  const fetchImpl = async (u, i) => { calls.push(i); return new Response("{}", { status: 200 }); };
  let t = 5_000_000;
  const deps = { store: s, fetchImpl, secret: "k", now: () => t };
  await handleTrackRequest(req(body({ sid: "dddddddd44", active: 3 })), deps);
  await handleTrackRequest(req(body({ sid: "eeeeeeee55", active: 99, test: true })), deps);
  t += 400_000;
  assert.equal((await sweep(deps)).sent, 0);
  assert.equal(calls.length, 1); // only the non-test short session's open; test session is silent
});

test("accepts a missing or null Origin when Referer is the GitHub Pages site", async () => {
  const s = memStore();
  const calls = [];
  const fetchImpl = async (u, i) => { calls.push(i); return new Response("{}", { status: 200 }); };
  const deps = { store: s, fetchImpl, secret: "k", now: () => 8_000_000 };
  const make = (headers) => new Request("https://x.test/api/track", { method: "POST", headers, body: body({ sid: "ffffffff66" }) });
  const noOrigin = await handleTrackRequest(make({ "content-type": "text/plain", referer: "https://cryptouprise.github.io/alive-force-multiplier/plan.html" }), deps);
  assert.equal(noOrigin.status, 204);
  const nul = await handleTrackRequest(make({ "content-type": "text/plain", origin: "null", referer: "https://cryptouprise.github.io/alive-force-multiplier/plan.html", }), { ...deps, store: memStore() });
  assert.equal(nul.status, 204);
  const blocked = await handleTrackRequest(make({ "content-type": "text/plain", referer: "https://evil.test/" }), { ...deps, store: memStore() });
  assert.equal(blocked.status, 403);
});

test("geo falls back to x-nf-geo header; summary never contains the secret", () => {
  const h = new Headers({ "x-nf-geo": Buffer.from(JSON.stringify({ city: "Provo", country: { code: "US" } })).toString("base64") });
  assert.equal(geoFrom(null, h).city, "Provo");
  const p = buildSummary({ start: 1, geo: {}, device: "d", n: 1, page_first: "plan", vid: "v", sid: "s" }, []);
  assert.equal(JSON.stringify(p).includes("Bearer"), false);
});
