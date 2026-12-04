// Streaming proxy for typed chat. Deploy with voice-agent/ as the Vercel
// project root. Env XAI_API_KEY stays on the server. The browser sends
// { messages, tools } and this function forwards them to xAI chat completions.
// grok-4.7 accepts text and image input.

import { isAllowedOrigin } from "./token.js";

const UPSTREAM = "https://api.x.ai/v1/chat/completions";
export const CHAT_MODEL = "grok-4.7";
export const MAX_CHAT_PER_HOUR = 30;
export const MAX_BODY_BYTES = 4500000;
const WINDOW_MS = 60 * 60 * 1000;
const hits = new Map();

export function resetChatLimits() {
  hits.clear();
}

function clientIp(request) {
  const forwarded = request.headers.get("x-forwarded-for") || "";
  const first = forwarded.split(",")[0].trim();
  return first || request.headers.get("x-real-ip") || "unknown";
}

function allow(ip, now = Date.now()) {
  const start = now - WINDOW_MS;
  const prev = (hits.get(ip) || []).filter((t) => t > start);
  if (prev.length >= MAX_CHAT_PER_HOUR) {
    hits.set(ip, prev);
    return false;
  }
  prev.push(now);
  hits.set(ip, prev);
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

export async function handleChatRequest(request, deps = {}) {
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
      headers: { ...corsHeaders(origin), "Access-Control-Max-Age": "86400" },
    });
  }

  if (request.method !== "POST") {
    return json({ error: "method" }, 405, origin);
  }

  const apiKey = env && env.XAI_API_KEY;
  if (!apiKey) {
    return json({ error: "unconfigured" }, 503, origin);
  }

  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) {
    return json({ error: "too_large" }, 413, origin);
  }

  let payload;
  try {
    payload = raw ? JSON.parse(raw) : {};
  } catch {
    return json({ error: "bad_json" }, 400, origin);
  }

  if (!payload || !Array.isArray(payload.messages)) {
    return json({ error: "messages" }, 400, origin);
  }

  if (!allow(clientIp(request), now)) {
    return json({ error: "rate_limited" }, 429, origin);
  }

  const body = {
    model: CHAT_MODEL,
    stream: true,
    messages: payload.messages,
  };
  if (Array.isArray(payload.tools)) body.tools = payload.tools;

  let upstream;
  try {
    upstream = await fetchImpl(UPSTREAM, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  } catch {
    return json({ error: "upstream" }, 502, origin);
  }

  if (!upstream.ok || !upstream.body) {
    return json({ error: "upstream" }, 502, origin);
  }

  return new Response(upstream.body, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream",
      ...corsHeaders(origin),
    },
  });
}

export const config = { runtime: "edge" };

export default function handler(request) {
  return handleChatRequest(request);
}
