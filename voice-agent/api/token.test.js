import assert from "node:assert/strict";
import test from "node:test";
import {
  ALLOW_ORIGIN,
  ALLOW_ORIGINS,
  NETLIFY_ORIGIN,
  isAllowedOrigin,
  handleTokenRequest,
  resetRateLimits,
  MAX_TOKENS_PER_HOUR,
  TOKEN_TTL_SECONDS,
} from "./token.js";

const ORIGIN = "https://cryptouprise.github.io";
const KEY = "xai-test-key-should-never-leak";

function call(method, { origin = ORIGIN, ip = "203.0.113.8", fetchImpl, env } = {}) {
  const headers = new Headers();
  if (origin) headers.set("origin", origin);
  if (ip) headers.set("x-forwarded-for", ip);
  return handleTokenRequest(new Request("https://token.test/api/token", { method, headers }), {
    fetchImpl,
    env: env === undefined ? { XAI_API_KEY: KEY } : env,
  });
}

function upstreamOk(value = "ephemeral-abc") {
  const seen = [];
  const fetchImpl = async (url, opts) => {
    seen.push({ url, opts });
    return new Response(JSON.stringify({ value, expires_at: 1893456000, extra: KEY }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetchImpl, seen };
}

test.beforeEach(() => {
  resetRateLimits();
});

test("mints a token with the documented body and hides the API key", async () => {
  const { fetchImpl, seen } = upstreamOk();
  const res = await call("POST", { fetchImpl });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("access-control-allow-origin"), ORIGIN);
  assert.equal(res.headers.get("cache-control"), "no-store");
  const body = await res.json();
  assert.deepEqual(body, {
    value: "ephemeral-abc",
    expires_at: 1893456000,
    session_limit_seconds: TOKEN_TTL_SECONDS,
  });
  assert.equal(TOKEN_TTL_SECONDS, 600);
  assert.equal(seen.length, 1);
  assert.equal(seen[0].url, "https://api.x.ai/v1/realtime/client_secrets");
  assert.equal(seen[0].opts.method, "POST");
  assert.equal(seen[0].opts.headers.Authorization, `Bearer ${KEY}`);
  assert.deepEqual(JSON.parse(seen[0].opts.body), { expires_after: { seconds: 600 } });
  assert.equal(JSON.stringify(body).includes(KEY), false);
  assert.equal(JSON.stringify(body).includes("extra"), false);
});

test("allows a request with no Origin and does not open CORS", async () => {
  const { fetchImpl } = upstreamOk("server-side");
  const res = await call("POST", { origin: null, fetchImpl });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("access-control-allow-origin"), null);
  const body = await res.json();
  assert.equal(body.value, "server-side");
});

test("rejects a browser origin that is not the GitHub Pages site", async () => {
  let called = 0;
  const fetchImpl = async () => {
    called += 1;
    return new Response("no");
  };
  const res = await call("POST", { origin: "https://evil.example", fetchImpl });
  assert.equal(res.status, 403);
  assert.equal(res.headers.get("access-control-allow-origin"), null);
  assert.equal(called, 0);
  const body = await res.json();
  assert.equal(body.error, "origin");
  assert.equal(JSON.stringify(body).includes(KEY), false);
});

test("returns 503 when XAI_API_KEY is missing and does not call upstream", async () => {
  let called = 0;
  const fetchImpl = async () => {
    called += 1;
    return new Response("no");
  };
  const res = await call("POST", { fetchImpl, env: {} });
  assert.equal(res.status, 503);
  assert.equal((await res.json()).error, "unconfigured");
  assert.equal(called, 0);
});

test("returns 502 when upstream fails", async () => {
  const fetchImpl = async () => new Response("nope", { status: 401 });
  const res = await call("POST", { fetchImpl });
  assert.equal(res.status, 502);
  const body = await res.json();
  assert.equal(body.error, "upstream");
  assert.equal(JSON.stringify(body).includes(KEY), false);
  assert.equal(JSON.stringify(body).includes("nope"), false);
});

test("returns 502 when upstream throws", async () => {
  const fetchImpl = async () => {
    throw new Error("network");
  };
  const res = await call("POST", { fetchImpl });
  assert.equal(res.status, 502);
});

test("returns 502 when the secret value is missing", async () => {
  const fetchImpl = async () =>
    new Response(JSON.stringify({ expires_at: 1 }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  const res = await call("POST", { fetchImpl });
  assert.equal(res.status, 502);
});

test("rejects methods other than POST", async () => {
  const res = await call("GET");
  assert.equal(res.status, 405);
});

test("answers the allowed preflight and refuses another origin", async () => {
  const ok = await call("OPTIONS");
  assert.equal(ok.status, 204);
  assert.equal(ok.headers.get("access-control-allow-origin"), ORIGIN);
  assert.match(ok.headers.get("access-control-allow-methods"), /POST/);
  const blocked = await call("OPTIONS", { origin: "https://example.com" });
  assert.equal(blocked.status, 403);
});

test("rate-limits one address and still serves another", async () => {
  const { fetchImpl, seen } = upstreamOk();
  for (let i = 0; i < MAX_TOKENS_PER_HOUR; i += 1) {
    const res = await call("POST", { fetchImpl, ip: "198.51.100.4" });
    assert.equal(res.status, 200);
  }
  const limited = await call("POST", { fetchImpl, ip: "198.51.100.4" });
  assert.equal(limited.status, 429);
  assert.equal((await limited.json()).error, "rate_limited");
  const other = await call("POST", { fetchImpl, ip: "198.51.100.5" });
  assert.equal(other.status, 200);
  assert.equal(seen.length, MAX_TOKENS_PER_HOUR + 1);
});

test("CORS origin stays the GitHub Pages site", () => {
  assert.equal(ALLOW_ORIGIN, ORIGIN);
  assert.equal(NETLIFY_ORIGIN, "https://alive-chase-ai.netlify.app");
  assert.deepEqual(ALLOW_ORIGINS, [ORIGIN, NETLIFY_ORIGIN]);
});

test("allows thirty tokens an hour from one phone", () => {
  assert.equal(MAX_TOKENS_PER_HOUR, 30);
});

test("allows the Netlify site origin", async () => {
  const fetchImpl = async () => new Response(JSON.stringify({ value: "tok", expires_at: 1 }), { status: 200 });
  const res = await call("POST", { origin: NETLIFY_ORIGIN, fetchImpl, env: { XAI_API_KEY: "test-key" } });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("access-control-allow-origin"), NETLIFY_ORIGIN);
});

test("allows a Netlify deploy preview and rejects a lookalike host", async () => {
  const fetchImpl = async () => new Response(JSON.stringify({ value: "tok", expires_at: 1 }), { status: 200 });
  const preview = "https://agent-r2--alive-chase-ai.netlify.app";
  const ok = await call("POST", { origin: preview, fetchImpl, env: { XAI_API_KEY: "test-key" } });
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get("access-control-allow-origin"), preview);
  assert.equal(isAllowedOrigin("https://alive-chase-ai.netlify.app"), true);
  assert.equal(isAllowedOrigin("https://cryptouprise.github.io"), true);
  const lookalike = await call("POST", { origin: "https://alive-chase-ai.netlify.app.evil.example", fetchImpl });
  assert.equal(lookalike.status, 403);
  const httpPreview = await call("POST", { origin: "http://agent-r2--alive-chase-ai.netlify.app", fetchImpl });
  assert.equal(httpPreview.status, 403);
});
