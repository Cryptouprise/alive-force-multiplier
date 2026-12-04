#!/usr/bin/env node
/**
 * Build agent/kb.json from every HTML page in this repo.
 * No dependencies. Run: node scripts/build-kb.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SKIP_HTML = new Set(["talk-chat-test.html"]);
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);
const SECTION_CLASS = /\b(scene|sec|beat|badge|dlv|prop|wib|card|tease|pack-band|group|vcard|hero|section)\b/;
const SECTION_ID = /^(s-|pillar-|close-|proof-|proposal|deliverable|engine|package|how-|after|wib|thanks)/;

function walk(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === "node_modules" || ent.name === ".git" || ent.name.startsWith(".")) continue;
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, out);
    else if (ent.name.endsWith(".html") && !SKIP_HTML.has(ent.name)) out.push(p);
  }
  return out;
}

function decode(s) {
  return String(s || "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function clean(s) {
  return decode(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").replace(/\s+([.,;:!?])/g, "$1").trim();
}

function clip(s, n = 400) {
  const t = clean(s);
  if (t.length <= n) return t;
  const cut = t.slice(0, n);
  const sp = cut.lastIndexOf(" ");
  return (sp > n * 0.6 ? cut.slice(0, sp) : cut).trim();
}

function attrs(raw) {
  const out = {};
  const re = /([:@\w-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = re.exec(raw))) {
    out[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4] ?? "");
  }
  return out;
}

function isCandidate(el) {
  if (!el.id) return false;
  if (el.tag === "button" || el.tag === "svg" || el.tag === "input" || el.tag === "canvas") return false;
  if (el.tag === "section" || el.tag === "article") return true;
  if (SECTION_CLASS.test(el.className || "")) return true;
  if (SECTION_ID.test(el.id)) return true;
  return false;
}

function summarize(text) {
  return clip(text.join(" "));
}

function parseHtml(html) {
  const sections = [];
  const videos = [];
  const images = [];
  const stack = [];
  const re = /<!--[\s\S]*?-->|<!DOCTYPE[^>]*>|<\/?[A-Za-z][^>]*>|[^<]+/g;
  let m;
  let skip = null;

  function top() {
    return stack[stack.length - 1] || null;
  }

  function nearestSection() {
    for (let i = stack.length - 1; i >= 0; i--) if (stack[i].candidate) return stack[i];
    return null;
  }

  while ((m = re.exec(html))) {
    const tok = m[0];
    if (skip) {
      if (tok.startsWith("</") && tok.slice(2, 2 + skip.length).toLowerCase() === skip) skip = null;
      continue;
    }
    if (tok.startsWith("<!--") || tok.startsWith("<!")) continue;
    if (tok[0] !== "<") {
      const frame = top();
      if (frame && frame.capture) frame.capture.push(tok);
      else if (frame) frame.text.push(tok);
      continue;
    }
    const closing = tok[1] === "/";
    const self = /\/>$/.test(tok);
    const name = (tok.match(/^<\/?\s*([A-Za-z0-9]+)/) || [])[1];
    if (!name) continue;
    const tag = name.toLowerCase();

    if (!closing && (tag === "script" || tag === "style")) {
      skip = tag;
      continue;
    }
    if (closing) {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].tag !== tag) continue;
        const frame = stack[i];
        stack.length = i;
        finish(frame);
        break;
      }
      continue;
    }

    const at = attrs(tok.slice(tok.indexOf(name) + name.length, tok.length - (self ? 2 : 1)));
    const frame = {
      tag,
      id: at.id || "",
      className: at.class || "",
      aria: at["aria-label"] || "",
      dataLb: at["data-lb"] || "",
      text: [],
      heading: "",
      headingFromH: false,
      bolds: [],
      altVideos: [],
      caption: "",
      images: [],
      videos: [],
      candidate: false,
      capture: null,
      captureKind: "",
      skipText: /\b(pill|tag|sectnum)\b/.test(at.class || ""),
    };
    frame.candidate = isCandidate(frame);
    const parent = top();

    if (tag === "img" && at.src && !at.src.startsWith("data:")) {
      const img = { src: at.src, alt: at.alt || "", caption: at.alt || "", sectionId: (nearestSection() || {}).id || (parent && parent.id) || "" };
      if (parent) parent.images.push(img);
      images.push(img);
    }
    if ((tag === "video" || tag === "source") && at.src && /\.(mp4|webm|mov)(\?|$)/i.test(at.src)) {
      const vid = { path: at.src, title: "", sectionId: (nearestSection() || {}).id || "" };
      videos.push(vid);
      if (parent) parent.videos.push(vid);
    }
    for (const key of ["data-src", "data-src9", "data-src16"]) {
      const src = at[key];
      if (src && /\.(mp4|webm|mov)(\?|$)/i.test(src)) frame.altVideos.push({ path: src, wide: key === "data-src16" });
    }

    if (VOID.has(tag) || self) continue;
    if (/^h[1-6]$/.test(tag)) {
      frame.capture = [];
      frame.captureKind = "h";
    } else if (tag === "b" || tag === "figcaption") {
      frame.capture = [];
      frame.captureKind = tag === "b" ? "b" : "cap";
    } else if (at.class && /\b(cap|wib-cap)\b/.test(at.class)) {
      frame.capture = [];
      frame.captureKind = "cap";
    }
    stack.push(frame);
  }

  function finish(frame) {
    const parent = top();
    const bit = frame.capture ? clean(frame.capture.join(" ")) : "";
    const give = (bits) => {
      if (!parent || !bits || !bits.length || frame.skipText) return;
      if (parent.capture) parent.capture.push(...bits);
      else parent.text.push(...bits);
    };
    if (frame.captureKind === "h" && bit) {
      const owner = frame.candidate ? frame : nearestSection();
      if (owner && !owner.heading) {
        owner.heading = bit;
        owner.headingFromH = true;
      }
      give([bit]);
    } else if (frame.captureKind === "b" && bit) {
      if (parent) parent.bolds.push(bit);
      give([bit]);
    } else if (frame.captureKind === "cap" && bit) {
      if (parent) {
        parent.caption = parent.caption || bit;
        for (const img of parent.images) if (!img._cap) { img.caption = bit; img._cap = true; }
      }
      give([bit]);
    } else {
      give(frame.text);
    }
    if (parent) parent.bolds.push(...frame.bolds);

    if (frame.candidate) {
      let heading = frame.headingFromH ? frame.heading : "";
      if (!heading && frame.aria) heading = frame.aria;
      if (!heading && /^(pillar-|how-)/.test(frame.id)) heading = (frame.bolds.find((b) => b.length <= 80) || "");
      const summary = summarize(frame.text) || heading;
      if (!heading) heading = clip(summary, 90);
      if (heading || summary.length > 24) {
        sections.push({
          id: frame.id,
          heading: clip(heading, 140),
          summary: clip(summary, 400),
          page: "",
        });
      }
      for (const vid of frame.videos) {
        if (!vid.title) vid.title = frame.headingFromH ? frame.heading : (frame.bolds[0] || heading);
        if (frame.id && !vid.sectionId) vid.sectionId = frame.id;
      }
      const have = new Set(frame.videos.map((v) => v.path));
      for (const alt of frame.altVideos) {
        if (have.has(alt.path)) continue;
        have.add(alt.path);
        const vid = {
          path: alt.path,
          title: (frame.headingFromH ? frame.heading : heading) + (alt.wide ? " (16:9)" : ""),
          sectionId: frame.id || "",
          page: "",
        };
        videos.push(vid);
        frame.videos.push(vid);
      }
    }
    if (frame.dataLb) {
      for (const img of frame.images) if (!img._cap) { img.caption = frame.dataLb; img._cap = true; }
    }
    if (frame.caption) {
      for (const img of frame.images) if (!img._cap) { img.caption = frame.caption; img._cap = true; }
    }
    if (parent) {
      parent.images.push(...frame.images.filter((img) => !parent.images.includes(img)));
      parent.videos.push(...frame.videos.filter((vid) => !parent.videos.includes(vid)));
    }
  }

  return { sections, videos, images };
}

function injectedFlow(html) {
  const fm = html.match(/const F=(\[\[.*?\]\]);/);
  const idm = html.match(/i===0\?'([A-Za-z0-9_-]+)'/);
  if (!fm || !idm) return [];
  const simple = [...fm[1].matchAll(/\["([^"]*)","([^"]*)","([^"]*)","([^"]*)"\]/g)];
  return simple.map((t, i) => ({
    id: i === 0 ? idm[1] : "f" + i,
    heading: t[2],
    summary: clip(`${t[2]}. ${t[3]}. ${t[4]}`, 400),
    page: "",
  }));
}

function priceFrom(html) {
  const start = html.indexOf('id="pay"');
  if (start < 0) return null;
  const end = html.indexOf('id="how-we-work"', start);
  const block = html.slice(start, end > start ? end : start + 2500);
  const months = [...block.matchAll(/<span class="m">([^<]*)<\/span>\s*<div class="a">([^<]*)<\/div>\s*<small>([^<]*)<\/small>/g)].map((m) => ({
    label: clean(m[1]),
    amount: clean(m[2]),
    note: clean(m[3]),
  }));
  const tot = block.match(/<div class="tot"><span>([^<]*)<\/span><b>([^<]*)<\/b>/);
  const afterStart = html.indexOf('id="after90"');
  const afterEnd = html.indexOf('id="close"', afterStart);
  const afterBlock = afterStart >= 0 ? html.slice(afterStart, afterEnd > afterStart ? afterEnd : afterStart + 4000) : "";
  const alsoShown = [...afterBlock.matchAll(/<p>([^<]*\$[^<]*)<\/p>/g)].map((m) => clean(m[1]));
  const total = tot ? clean(tot[2]) : "";
  const totalLabel = tot ? clean(tot[1]) : "";
  const asShown = [
    ...months.map((m) => `${m.label} ${m.amount}`),
    totalLabel && total ? `${totalLabel} ${total}` : "",
  ].filter(Boolean).join(". ");
  return {
    page: "plan.html",
    total,
    totalLabel,
    months,
    asShown,
    afterDay90: alsoShown,
  };
}

function dedupeSections(list) {
  const seen = new Set();
  const out = [];
  for (const s of list) {
    const key = s.page + "\n" + s.id;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(s);
  }
  return out;
}

const pages = walk(root).sort();
const kb = { pages: pages.map((p) => path.relative(root, p).split(path.sep).join("/")), sections: [], videos: [], images: [], price: null };

for (const file of pages) {
  const page = path.relative(root, file).split(path.sep).join("/");
  const html = fs.readFileSync(file, "utf8");
  const parsed = parseHtml(html);
  for (const s of parsed.sections) s.page = page;
  for (const v of parsed.videos) {
    v.page = page;
    if (v.wide && v.title && !/16:9/.test(v.title)) v.title = `${v.title} (16:9)`;
    delete v.wide;
    if (!v.title) v.title = path.basename(v.path, path.extname(v.path));
  }
  for (const img of parsed.images) {
    img.page = page;
    if (!img.caption) img.caption = img.alt || "";
    delete img._cap;
    if (!img.sectionId) delete img.sectionId;
  }
  kb.sections.push(...parsed.sections);
  kb.videos.push(...parsed.videos);
  kb.images.push(...parsed.images);
  if (page === "plan.html") {
    kb.price = priceFrom(html);
    const have = new Set(parsed.sections.map((s) => s.id));
    for (const s of injectedFlow(html)) {
      if (have.has(s.id)) continue;
      s.page = page;
      kb.sections.push(s);
      have.add(s.id);
    }
  }
}

function speakable(value) {
  return value
    .replace(/TUNE \+ HAND OFF/g, "TUNE + RUN WITH HIM")
    .replace(/,?\s*whether that's continuing or handing the system to (?:your|the) team with [^.]*/gi, ". It is built inside his system. We build it, run it, and test it with him the whole time, so he already has the playbook and all the information on the journey")
    .replace(/handing the system to (?:your|the) team with [^.]*/gi, "keeping it in his system, since we build it, run it, and test it with him the whole time, so he already has the playbook")
    .replace(/\bhand(?:ing)? off\b/gi, "run with him")
    .replace(/\bhandover\b/gi, "built in his system")
    .replace(/\bhand over the playbook\b/gi, "he already has the playbook")
    .replace(/\bhand over\b/gi, "keep it with him")
    .replace(/,?\s*playbooks written/gi, ". He already has the playbook")
    .replace(/\b30-day\b/gi, "first stretch")
    .replace(/the first 30 days of real results/gi, "the real results so far")
    .replace(/at least one weekly meeting/gi, "one to two meetings a week")
    .replace(/at least one meeting a week/gi, "one to two meetings a week")
    .replace(/\bone weekly meeting\b/gi, "one to two meetings a week")
    .replace(/\bone meeting a week\b/gi, "one to two meetings a week");
}

function walkSpeak(node) {
  if (typeof node === "string") return speakable(node);
  if (Array.isArray(node)) return node.map(walkSpeak);
  if (node && typeof node === "object") {
    const out = {};
    for (const [key, value] of Object.entries(node)) out[key] = walkSpeak(value);
    return out;
  }
  return node;
}

kb.sections = dedupeSections(kb.sections);
const seenVid = new Set();
kb.videos = kb.videos.filter((v) => {
  const key = v.page + "\n" + v.path + "\n" + (v.sectionId || "");
  if (seenVid.has(key)) return false;
  seenVid.add(key);
  return true;
});

Object.assign(kb, walkSpeak(kb));

const videoNote = "The content and video pillar is optional and Brandon's choice. Scope is open to discuss. He already runs about 10 ads, so he may or may not use videos. If he picks it, month one of the $25,000 partnership includes 20 custom videos plus help boosting his social media with attention systems, analytics, and focus. Blogs and other social content only where he needs them. Chase's normal Revboo offer is $2,000 a month for 10 videos. That does not change the $25,000 price.";
for (const section of kb.sections) {
  if (section.id === "pillar-video") section.summary = videoNote;
}
if (kb.price && Array.isArray(kb.price.afterDay90)) {
  kb.price.afterDay90 = kb.price.afterDay90.map((line) => (
    /\$2,000 a month for 20 fresh video ads/i.test(line)
      ? "Chase's normal Revboo offer is $2,000 a month for 10 videos. The content and video pillar is optional."
      : line
  ));
}
for (const section of kb.sections) {
  if (section.id === "after90" && typeof section.summary === "string") {
    section.summary = section.summary.replace(/From \$2,000 a month\b[^.]*/, "Chase's normal Revboo offer is $2,000 a month for 10 videos");
  }
}
const meetNote = "One to two meetings a week, 30 minutes to an hour each, as needed, with more early on while we get into a flow, plus a weekly scorecard. Chase sends the agenda ahead. Brandon approves the build list.";
kb.results = {
  afterPillarPick: "After the team meeting where Brandon picks a pillar, his AI, inside his own system, produces a pillar report.",
  report: ["the decision", "the steps", "a realistic build timeline", "quick wins", "gold KPIs tied to the one goal of 300 new members"],
  goal: "300 new members. That is the goal the KPIs point at. It is not a promise.",
  honestStart: "The start is build-heavy.",
  emailExample: "Build the email agent, warm up domains, write copy, and make new videos only if needed. Scraping and refining the data takes several days, up to a week. Mailers take about half a week. Looking at current social takes a few hours. This is an example of the build, not a promise for every pillar.",
  quickWins: "Fan whatever flame he already has. Push the one or two things already getting traction.",
  kpis: ["delivered", "replies", "intro classes booked", "first visits", "new members", "cost per new member", "progress to 300"],
  targets: "KPIs are named. Never invent a number. Targets are set after the baseline.",
  board: "Everything shows on one board each week. That board is the weekly scorecard.",
};
for (const section of kb.sections) {
  if (section.id === "how-we-work") {
    section.heading = "One to two meetings a week.";
    section.summary = meetNote;
  }
  if (section.id === "close-meet") {
    section.heading = "How we meet";
    section.summary = meetNote;
  }
}

const outDir = path.join(root, "agent");
fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, "kb.json");
fs.writeFileSync(outFile, JSON.stringify(kb, null, 2) + "\n");

if (!kb.price || kb.price.total !== "$25,000") {
  console.error("price parse failed", kb.price);
  process.exit(1);
}
const ids = new Set(kb.sections.map((s) => s.id));
for (const id of ["pillar-scrape", "pillar-video"]) {
  if (!ids.has(id)) {
    console.error("missing section", id);
    process.exit(1);
  }
}
if (!kb.videos.length || !kb.images.length) {
  console.error("no media parsed");
  process.exit(1);
}
console.log(`wrote ${path.relative(root, outFile)} sections=${kb.sections.length} videos=${kb.videos.length} images=${kb.images.length} price=${kb.price.asShown}`);
