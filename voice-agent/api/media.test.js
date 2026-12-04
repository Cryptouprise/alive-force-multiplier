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

test("fullscreen controls and the big launcher orb", () => {
  assert.match(talk, /requestFullscreen/);
  assert.match(talk, /webkitRequestFullscreen/);
  assert.match(talk, /pushState/);
  assert.match(talk, /popstate/);
  assert.match(talk, /exitFullscreen/);
  assert.match(talk, /function stopMedia/);
  assert.match(talk, /function showAgain/);
  assert.match(talk, /function toggleMute/);
  assert.match(talk, /function replayMedia/);
  assert.match(talk, /function playNext/);
  assert.match(talk, /talk-scrub/);
  assert.match(talk, /Show again/);
  assert.match(talk, /Talk to my AI/);
  assert.match(talk, /orb-base\.webp/);
  assert.match(talk, /data-count="90"/);
  assert.match(talk, /is-shrunk/);
  assert.match(talk, /is-away/);
  assert.match(talk, /talk-hero/);
  assert.match(talk, /is-parked/);
  assert.match(talk, /Exit full screen/);
  assert.match(css, /width:\s*84px/);
  assert.match(css, /opacity:\s*0\.35/);
  assert.match(css, /min\(300px, 86vw\)/);
  assert.match(css, /min-height:\s*44px/);
  assert.match(css, /safe-area-inset-bottom/);
  assert.match(css, /100dvh/);
  assert.match(talk, /swipeY/);
  assert.match(talk, /Escape/);
  assert.match(talk, /state\.connectWatch = setTimeout\([\s\S]{0,220}12000\)/);
});
