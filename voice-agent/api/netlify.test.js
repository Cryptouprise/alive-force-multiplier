import assert from "node:assert/strict";
import test from "node:test";
import tokenHandler, { config as tokenConfig, readKey } from "../netlify/functions/token.mjs";
import chatHandler, { config as chatConfig } from "../netlify/functions/chat.mjs";

test("Netlify functions serve /api/token and /api/chat", () => {
  assert.equal(tokenConfig.path, "/api/token");
  assert.equal(chatConfig.path, "/api/chat");
  assert.equal(typeof tokenHandler, "function");
  assert.equal(typeof chatHandler, "function");
});

test("the key is read from Netlify.env and never returned", async () => {
  const previousNetlify = globalThis.Netlify;
  const envKey = process.env.XAI_API_KEY;
  try {
    delete process.env.XAI_API_KEY;
    globalThis.Netlify = { env: { get: (name) => (name === "XAI_API_KEY" ? "netlify-secret-value" : "") } };
    assert.equal(readKey(), "netlify-secret-value");

    process.env.XAI_API_KEY = "xai-real-looking-value";
    assert.equal(readKey(), "xai-real-looking-value");

    globalThis.Netlify = previousNetlify;
    delete process.env.XAI_API_KEY;
    process.env.XAI_API_KEY = "env-secret-value";
    assert.equal(readKey(), "env-secret-value");
    delete process.env.XAI_API_KEY;

    const res = await tokenHandler(new Request("https://example.test/api/token", {
      method: "POST",
      headers: { origin: "https://cryptouprise.github.io" },
    }));
    const text = await res.text();
    assert.equal(text.includes("netlify-secret-value"), false);
    assert.equal(text.includes("env-secret-value"), false);
    assert.equal(text.includes("xai-real-looking-value"), false);
    assert.equal(res.status, 503);
  } finally {
    globalThis.Netlify = previousNetlify;
    if (envKey === undefined) delete process.env.XAI_API_KEY;
    else process.env.XAI_API_KEY = envKey;
  }
});
