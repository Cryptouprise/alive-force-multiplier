import assert from "node:assert/strict";
import test from "node:test";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const media = JSON.parse(readFileSync(join(root, "assets/agent-media.json"), "utf8"));
const talk = readFileSync(join(root, "assets/talk.js"), "utf8");
const chat = readFileSync(join(root, "assets/talk-chat.js"), "utf8");
const css = readFileSync(join(root, "assets/talk.css"), "utf8");

test("the media manifest points at real files and the plan sections", () => {
  const items = media.items;
  assert.ok(items.length >= 20);
  const ids = new Set();
  items.forEach((item) => {
    assert.equal(ids.has(item.id), false);
    ids.add(item.id);
    assert.ok(item.title);
    assert.ok(item.when);
    assert.ok(["video", "image", "section"].includes(item.type));
    if (item.type === "section") {
      assert.match(item.src, /^#[a-z0-9-]+$/);
      return;
    }
    assert.equal(existsSync(join(root, item.src)), true, item.src);
    if (item.poster) assert.equal(existsSync(join(root, item.poster)), true, item.poster);
    if (item.type === "video") assert.equal(item.sound, true);
  });
  assert.ok(ids.has("ad-a"));
  assert.ok(ids.has("shot-kpis"));
  assert.ok(ids.has("pricing"));
  assert.ok(ids.has("pillars"));
});

test("the panel does not black out the page and the phone audio path stays", () => {
  assert.match(css, /height:\s*45dvh/);
  assert.doesNotMatch(css, /html\.talk-open/);
  assert.match(css, /pointer-events:\s*none/);
  assert.match(talk, /outAnalyser\.connect\(state\.ctx\.destination\)/);
  assert.match(talk, /input_audio_buffer\.append/);
  assert.match(talk, /Do not scroll/);
  assert.match(talk, /show_media/);
  assert.match(talk, /show_infographic/);
  assert.match(talk, /mediaHold/);
  assert.match(chat, /Those numbers are not in the knowledge/);
  assert.match(chat, /show_media/);
  assert.match(chat, /Stay put/);
  assert.match(chat, /lookUsed/);
});
