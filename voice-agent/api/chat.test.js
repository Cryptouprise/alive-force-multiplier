import assert from "node:assert/strict";
import test from "node:test";
import { handleChatRequest, resetChatLimits, CHAT_MODEL, MAX_CHAT_PER_HOUR } from "./chat.js";

const ORIGIN = "https://cryptouprise.github.io";
const KEY = "xai-test-key-should-never-leak";

function call(body, { origin = ORIGIN, ip = "203.0.113.9", fetchImpl, env, method = "POST" } = {}) {
  const headers = new Headers({ "content-type": "application/json" });
  if (origin) headers.set("origin", origin);
  if (ip) headers.set("x-forwarded-for", ip);
  return handleChatRequest(new Request("https://token.test/api/chat", {
    method,
    headers,
    body: method === "POST" ? JSON.stringify(body) : undefined,
  }), {
    fetchImpl,
    env: env === undefined ? { XAI_API_KEY: KEY } : env,
  });
}

function streamOf(text) {
  return new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(text));
      controller.close();
    },
  });
}

test.beforeEach(() => resetChatLimits());

test("streams a vision chat completion and passes tools through", async () => {
  const seen = [];
  const tools = [{
    type: "function",
    function: { name: "show_section", parameters: { type: "object", properties: { id: { type: "string" } } } },
  }];
  const messages = [{
    role: "user",
    content: [
      { type: "text", text: "What is in this ad?" },
      { type: "image_url", image_url: { url: "data:image/jpeg;base64,abc", detail: "high" } },
    ],
  }];
  const fetchImpl = async (url, opts) => {
    seen.push({ url, opts });
    return new Response(streamOf('data: {"choices":[{"delta":{"content":"A postcard."}}]}\n\n'), {
      status: 200,
      headers: { "Content-Type": "text/event-stream" },
    });
  };
  const res = await call({ messages, tools, model: "grok-other" }, { fetchImpl });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("content-type"), "text/event-stream");
  assert.equal(res.headers.get("access-control-allow-origin"), ORIGIN);
  const text = await res.text();
  assert.match(text, /A postcard/);
  assert.equal(text.includes(KEY), false);
  assert.equal(seen.length, 1);
  assert.equal(seen[0].url, "https://api.x.ai/v1/chat/completions");
  assert.equal(seen[0].opts.headers.Authorization, `Bearer ${KEY}`);
  const sent = JSON.parse(seen[0].opts.body);
  assert.equal(sent.model, CHAT_MODEL);
  assert.equal(CHAT_MODEL, "grok-4.7");
  assert.equal(sent.stream, true);
  assert.deepEqual(sent.messages, messages);
  assert.deepEqual(sent.tools, tools);
  assert.equal(sent.model === "grok-other", false);
});

test("omits tools when the client does not send them", async () => {
  let sent;
  const fetchImpl = async (url, opts) => {
    sent = JSON.parse(opts.body);
    return new Response(streamOf("data: [DONE]\n\n"), { status: 200 });
  };
  const res = await call({ messages: [{ role: "user", content: "Hello" }] }, { fetchImpl });
  assert.equal(res.status, 200);
  assert.equal(Object.prototype.hasOwnProperty.call(sent, "tools"), false);
});

test("rejects another browser origin before calling upstream", async () => {
  let called = 0;
  const fetchImpl = async () => { called += 1; return new Response("no"); };
  const res = await call({ messages: [] }, { origin: "https://evil.example", fetchImpl });
  assert.equal(res.status, 403);
  assert.equal(called, 0);
  assert.equal((await res.text()).includes(KEY), false);
});

test("returns 503 when the API key is missing", async () => {
  let called = 0;
  const fetchImpl = async () => { called += 1; return new Response("no"); };
  const res = await call({ messages: [{ role: "user", content: "Hi" }] }, { fetchImpl, env: {} });
  assert.equal(res.status, 503);
  assert.equal(called, 0);
});

test("returns 400 without a messages array and 502 when upstream fails", async () => {
  const bad = await call({ tools: [] });
  assert.equal(bad.status, 400);
  const fetchImpl = async () => new Response("nope", { status: 500 });
  const res = await call({ messages: [{ role: "user", content: "Hi" }] }, { fetchImpl });
  assert.equal(res.status, 502);
  const text = await res.text();
  assert.equal(text.includes(KEY), false);
  assert.equal(text.includes("nope"), false);
});

test("rate-limits one address", async () => {
  const fetchImpl = async () => new Response(streamOf("data: [DONE]\n\n"), { status: 200 });
  for (let i = 0; i < MAX_CHAT_PER_HOUR; i += 1) {
    const res = await call({ messages: [{ role: "user", content: "Hi" }] }, { fetchImpl, ip: "198.51.100.20" });
    assert.equal(res.status, 200);
  }
  const limited = await call({ messages: [{ role: "user", content: "Hi" }] }, { fetchImpl, ip: "198.51.100.20" });
  assert.equal(limited.status, 429);
});
