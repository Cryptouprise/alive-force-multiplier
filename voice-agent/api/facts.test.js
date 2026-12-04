import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const facts = readFileSync(join(root, "agent/facts.md"), "utf8");
const talk = readFileSync(join(root, "assets/talk.js"), "utf8");
const chat = readFileSync(join(root, "assets/talk-chat.js"), "utf8");

test("facts keep the firm price and the smaller job as a different offer", () => {
  assert.match(facts, /\$10,000, then \$10,000, then \$5,000/);
  assert.match(facts, /\$25,000 over 3 months/);
  assert.match(facts, /Do not discount/);
  assert.match(facts, /around \$5,000 a month/);
  assert.match(facts, /none of the system/);
  assert.match(facts, /CAISO/);
  assert.match(facts, /No lead left behind/);
  assert.match(facts, /co-captain with Brandon/);
  assert.match(facts, /inside Brandon's own system/);
  assert.match(facts, /Never say hand off/);
  assert.match(facts, /Never say 30-day/);
  assert.doesNotMatch(facts, /tune and hand off/i);
  assert.doesNotMatch(facts, /30-day build/i);
  assert.match(facts, /content and video pillar is optional/);
  assert.match(facts, /Brandon's choice/);
  assert.match(facts, /20 custom videos/);
  assert.match(facts, /about 10 ads/);
  assert.match(facts, /\$2,000 a month for 10 videos/);
  assert.match(facts, /20 videos are \$4,000 of video/);
  assert.doesNotMatch(facts, /\$2,000 a month for 20/);
  assert.doesNotMatch(facts, /\$2,000 for 20 videos/);
  assert.match(facts, /one to two a week, 30 minutes to an hour each/);
  assert.match(facts, /more early on while we get into a flow/);
  assert.match(facts, /A weekly scorecard/);
  assert.match(facts, /Never say "one weekly meeting" or "one meeting a week\."/);
  const factsSpoken = facts.replace(/Never say "one weekly meeting" or "one meeting a week\."/g, "");
  assert.doesNotMatch(factsSpoken, /one weekly meeting/i);
  assert.doesNotMatch(factsSpoken, /one meeting a week/i);
});

test("facts include the scale proof and forbid the private lines", () => {
  assert.match(facts, /over 4 million people/);
  assert.match(facts, /50,000 people for about \$700/);
  assert.match(facts, /85 appointments/);
  assert.match(facts, /\$26 million/);
  assert.match(facts, /14 countries/);
  assert.match(facts, /breakyoursolarcontract\.com/);
  assert.match(facts, /revboo\.video/);
  assert.match(facts, /217 businesses/);
  assert.match(facts, /Never say that Chase's goal is to lock in 3 months of income/);
  assert.match(facts, /\$1,000 a month just for ad management/);
  assert.equal(facts.includes("2 million"), false);
});

test("the page points at the tunnel and sends the persona with every chat call", () => {
  assert.match(talk, /const API_BASE = "https:\/\/disks-poll-sir-celebration\.trycloudflare\.com"/);
  assert.match(talk, /data\.value/);
  assert.match(talk, /client_secret\.value/);
  assert.match(talk, /data\.token/);
  assert.match(talk, /TalkShared\.systemPrompt \|\| RULES_IF_FACTS_MISSING/);
  assert.match(talk, /image\/jpeg/);
  assert.match(chat, /shared\.systemPrompt/);
  assert.match(chat, /type: "image_url"/);
  assert.match(chat, /The agent is offline/);
  assert.match(chat, /chase@myinfinite\.ai/);
});

test("the real knowledge file price matches the firm 10/10/5 build", () => {
  const kb = JSON.parse(readFileSync(join(root, "agent/kb.json"), "utf8"));
  const num = (v) => Number(String(v == null ? "" : v).replace(/[^0-9.]/g, ""));
  const months = Array.isArray(kb.price.months) ? kb.price.months.map((x) => num(x && x.amount)) : [];
  assert.equal(months.length, 3);
  assert.equal(months[0], 10000);
  assert.equal(months[1], 10000);
  assert.equal(months[2], 5000);
  assert.equal(num(kb.price.total), 25000);
  assert.match(talk, /price\.months/);
  assert.doesNotMatch(talk, /price\.month1/);
  assert.match(talk, /co-captain with Brandon/);
  assert.match(talk, /Never say hand off/);
  assert.match(talk, /Never say 30-day/);
  assert.match(talk, /content and video pillar is optional/);
  assert.match(talk, /\$2,000 a month for 10 videos/);
  assert.match(talk, /around \$5,000 a month/);
  assert.match(talk, /one to two a week, 30 minutes to an hour each/);
  assert.match(talk, /Never say \\"one weekly meeting\\"/);
  const raw = JSON.stringify(kb);
  assert.match(raw, /one to two meetings a week, 30 minutes to an hour each/i);
  assert.doesNotMatch(raw, /one weekly meeting/i);
  assert.doesNotMatch(raw, /one meeting a week/i);
  assert.match(raw, /\$2,000 a month for 10 videos/);
  assert.match(raw, /pillar is optional/);
  assert.doesNotMatch(raw, /\$2,000 a month for 20 fresh video ads/);
  assert.doesNotMatch(raw, /HAND OFF|handover|hand over|30-day/i);
  assert.match(raw, /RUN WITH HIM/);
});
