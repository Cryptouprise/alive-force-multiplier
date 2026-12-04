// Tiny Vercel edge function. Deploy this voice-agent/ folder as its own
// project. Set env XAI_API_KEY in Vercel. Never put that key in the repo
// or in the browser. The browser only receives a short-lived client secret.

export const ALLOW_ORIGIN = "https://cryptouprise.github.io";
export const NETLIFY_ORIGIN = "https://alive-chase-ai.netlify.app";
export const ALLOW_ORIGINS = [ALLOW_ORIGIN, NETLIFY_ORIGIN];
const UPSTREAM = "https://api.x.ai/v1/realtime/client_secrets";

export function isAllowedOrigin(origin) {
  if (!origin) return true;
  if (ALLOW_ORIGINS.includes(origin)) return true;
  try {
    const url = new URL(origin);
    if (url.protocol !== "https:") return false;
    const host = url.hostname;
    return host === "alive-chase-ai.netlify.app" || host.endsWith("--alive-chase-ai.netlify.app");
  } catch (err) {
    return false;
  }
}

/** Matches the in-page session cap of about 10 minutes. */
export const TOKEN_TTL_SECONDS = 600;

/** Light cap so a refreshed phone cannot mint tokens without limit. */
export const MAX_TOKENS_PER_HOUR = 30;
const WINDOW_MS = 60 * 60 * 1000;

const hits = new Map();

export function resetRateLimits() {
  hits.clear();
}

export function clientIp(request) {
  const forwarded = request.headers.get("x-forwarded-for") || "";
  const first = forwarded.split(",")[0].trim();
  return first || request.headers.get("x-real-ip") || "unknown";
}

export function allowRequest(ip, now = Date.now()) {
  const start = now - WINDOW_MS;
  const prev = (hits.get(ip) || []).filter((t) => t > start);
  if (prev.length >= MAX_TOKENS_PER_HOUR) {
    hits.set(ip, prev);
    return false;
  }
  prev.push(now);
  hits.set(ip, prev);
  if (hits.size > 5000) {
    const oldest = hits.keys().next().value;
    hits.delete(oldest);
  }
  return true;
}

function corsHeaders(origin) {
  const headers = { Vary: "Origin", "Cache-Control": "no-store" };
  if (origin && isAllowedOrigin(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Methods"] = "POST, OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Content-Type";
  }
  return headers;
}

function json(body, status, origin) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders(origin) },
  });
}

export async function handleTokenRequest(request, deps = {}) {
  const fetchImpl = deps.fetchImpl || fetch;
  const env = deps.env || process.env;
  const now = deps.now;
  const origin = request.headers.get("origin");

  if (origin && !isAllowedOrigin(origin)) {
    return json({ error: "origin" }, 403, null);
  }

  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        ...corsHeaders(origin),
        "Access-Control-Max-Age": "86400",
      },
    });
  }

  if (request.method !== "POST") {
    return json({ error: "method" }, 405, origin);
  }

  const apiKey = env && env.XAI_API_KEY;
  if (!apiKey) {
    return json({ error: "unconfigured" }, 503, origin);
  }

  if (!allowRequest(clientIp(request), now)) {
    return json({ error: "rate_limited" }, 429, origin);
  }

  let upstream;
  try {
    upstream = await fetchImpl(UPSTREAM, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ expires_after: { seconds: TOKEN_TTL_SECONDS } }),
    });
  } catch {
    return json({ error: "upstream" }, 502, origin);
  }

  if (!upstream.ok) {
    return json({ error: "upstream" }, 502, origin);
  }

  let data;
  try {
    data = await upstream.json();
  } catch {
    return json({ error: "upstream" }, 502, origin);
  }

  if (!data || typeof data.value !== "string" || !data.value) {
    return json({ error: "upstream" }, 502, origin);
  }

  return json(
    {
      value: data.value,
      expires_at: data.expires_at,
      session_limit_seconds: TOKEN_TTL_SECONDS,
    },
    200,
    origin
  );
}

export const config = { runtime: "edge" };

export default function handler(request) {
  return handleTokenRequest(request);
}
