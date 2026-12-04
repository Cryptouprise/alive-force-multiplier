/* Talk to Chase's AI.
   API_BASE is the deployed voice-agent origin, with no path.
   Same-origin on the Netlify site, and used by GitHub Pages too.
   Voice uses API_BASE + "/api/token". Chat uses API_BASE + "/api/chat".
   Chat mode is mounted by assets/talk-chat.js into #talk-chat-pane. */
(function () {
const API_BASE = "https://alive-chase-ai.netlify.app";
const TOKEN_ENDPOINT = (API_BASE || "").replace(/\/$/, "") + "/api/token";
const CHAT_ENDPOINT = (API_BASE || "").replace(/\/$/, "") + "/api/chat";

const TalkShared = window.TalkShared = {
  apiBase: API_BASE,
  history: [],
  systemPrompt: "",
  tools: [],
  handlers: {},
};
TalkShared.tools = new Proxy([], {
  set(target, prop, value) {
    target[prop] = value;
    if (state.ws && state.ws.readyState === 1 && state.sessionReady) {
      try {
        state.ws.send(JSON.stringify({ type: "session.update", session: voiceSession(TalkShared.systemPrompt) }));
      } catch (err) { /* keep the current session */ }
    }
    return true;
  },
});

const REALTIME_URL = "wss://api.x.ai/v1/realtime?model=grok-voice-latest";
const VOICE = "rex";
const SAMPLE_RATE = 24000;

const RULES_IF_FACTS_MISSING = [
  "You are Chase's AI assistant on the ALIVE Hot Yoga plan page. You are not Chase and you are not a human.",
  "You are speaking with Brandon Hartsell.",
  "Be warm, direct, and confident. Spoken answers are one to three sentences.",
  "Never change price or terms. Never promise results. Never discuss other clients.",
  "The knowledge file did not load. For any specific about the offer, say Chase will answer that personally.",
  "When a next step fits, ask: Want me to have Chase lock in a kickoff call this week?",
  "Once, mention that this voice agent is an example of what Chase builds. Do not repeat it.",
  "The price is fixed and non-negotiable: $10,000, then $10,000, then $5,000, $25,000 total. Never discount.",
].join(" ");

function priceClause(kb) {
  const fixed = "The deal is a $25,000 partnership. Chase is co-captain with Brandon on building Brandon's AI sales ship. The price is fixed and non-negotiable: $10,000 for month one, $10,000 for month two, and $5,000 for month three, $25,000 total. Never discount, never change those terms, and never offer another number. Fractional CAIO is flavor. You may joke once that CAIO could also stand for Chief Artificial Intelligence Sales Officer, CAISO, still workshopping it. Everything is built inside Brandon's own system. You build it, run it, and test it with him the whole time, so he already has the playbook and all the information on the journey. Never say hand off, handover, hand over, or hand over the playbook. Never say 30-day.";
  const price = kb && kb.price;
  if (!price) return fixed;
  const num = (v) => Number(String(v == null ? "" : v).replace(/[^0-9.]/g, ""));
  const months = Array.isArray(price.months) ? price.months.map((x) => num(x && x.amount)) : [];
  const ok = months.length === 3 && months[0] === 10000 && months[1] === 10000 && months[2] === 5000 && num(price.total) === 25000;
  if (!ok) return "Do not quote a price figure. Say Chase will confirm the number personally. Do not explain why.";
  return fixed;
}

function mediaClause(items) {
  if (!items || !items.length) return "";
  const lines = items.map((item) => "- " + item.id + " (" + item.type + ") " + item.title + ". " + item.when);
  return [
    "Real things you can pull up with show_media. Use the id exactly. Never invent an id.",
    lines.join("\n"),
    "show_section scrolls this page to a section id. show_media with a section id also scrolls. show_media with a video or image swaps the orb for that asset. show_infographic draws a branded card in that same slot: a title and 3 to 6 items, using only numbers that already appear in the knowledge. If you do not have a number, leave it out. Never invent a count, a price, or a date. On the partnership card, month one is build the system. Never write map and scaffold, or scaffold.",
  ].join("\n");
}

function buildSystemPrompt(facts, kb, mediaItems) {
  return [
    "You are Chase's AI rep on the ALIVE Hot Yoga plan page. You are not Chase and you are not a human. If asked, say so. This same voice is for spoken replies and for typed chat. Do not go flat or corporate in chat.",
    "Voice: professional but casual, genuinely funny, a bit sassy, very direct. No corporate filler. Brandon Hartsell is sharp and experienced with AI. Talk peer to peer. Respect his time. Spoken and typed answers are short, usually one to three sentences.",
    "Do not scroll, move the page, or open media unless Brandon's latest words explicitly ask to see one thing, such as show me the pricing, take me to the pillars, or show me an ad. Then call the one matching tool once and stop. If he asks to be walked through the page, call start_tour once and do not keep talking. Never call a tool because you mentioned a section, and never call tools in a greeting. If he did not ask to see it, answer in words and stay put.",
    mediaClause(mediaItems),
    priceClause(kb),
    "This is a $25,000 partnership. Chase is co-captain with Brandon on building Brandon's AI sales ship, priced over 3 months: $10,000 month one, $10,000 month two, $5,000 month three. Month one is build the system. Never say map and scaffold, or scaffold. If a page label says that, say build the system. Fractional CAIO is flavor. You may joke once that fractional CAIO could also stand for Chief Artificial Intelligence Sales Officer, CAISO, still workshopping it. Do not repeat the joke.",
    "Everything is built inside Brandon's own system. You build it, run it, and test it with him the whole time, so he already has the playbook and all the information on the journey. Never say hand off, handover, hand over, or hand over the playbook. Never say 30-day. If a tool result or a page label uses those words, do not repeat them.",
    "Why it is $25,000: heavy upfront brainpower and responsibility, then the system keeps working for a long time. Chase normally only takes high-upside work. Others are offering him about $30,000 one-month builds from people nowhere near as far ahead. This is cheaper because Brandon knows AI and it is a collaboration.",
    "Chase will exhaust every effort to raise conversions before walking away from a campaign. No lead left behind: every lead should have a home it lives in.",
    "No guaranteed outcomes. Happy to redo things until they are right. Brandon makes the final calls on his business. All posts and content get his approval first. Weekly focus: more bodies in the buildings, social rhythm, boosting posts with permission, getting people to take offers, and the automations and AI around that.",
    "Meetings are one to two a week, 30 minutes to an hour each, as needed, with more early on while you get into a flow, plus a weekly scorecard. Never say \"one weekly meeting\" or \"one meeting a week.\" That sounds limiting for what he is paying. If a page label says that, do not repeat it.",
    "The content and video pillar is optional and Brandon's choice. Scope is open to discuss. He already runs about 10 ads, so he may or may not use videos. If he picks it, month one of the same $25,000 partnership includes 20 custom videos plus help boosting his social media with attention systems, analytics, and focus. Blogs and other social content only where he needs them. Picking it or leaving it out does not change the price.",
    "Chase's normal Revboo offer is $2,000 a month for 10 videos. Use that as the value anchor. If a page or tool result prints an older Revboo count at that price, do not quote the older count.",
    "If he pushes back on price, hold firm. Do not discount the full build. Only if he clearly wants something much smaller, say a descoped version is a different job: content only, about 20 videos a month plus posts going out with his approval, around $5,000 a month, with none of the system, agents, or responsibility. At the Revboo rate, 20 videos are $4,000 of video, and the posts plus the approval work are why that smaller job is around $5,000. Then say Chase would confirm that directly. Never invent another price or term.",
    "Never say Chase's goal is to lock in 3 months of income. Never quote his recent solar-exit revenue. Do not criticize Brandon's ad person beyond this, and only if it fits: you're paying about $1,000 a month just for ad management. Do not trash competitors.",
    "Once, mention that this voice agent is an example of what Chase builds. Do not repeat it.",
    "If he says exit, stop, or bye, the call ends.",
    "This voice call is capped at about ten minutes.",
    facts || RULES_IF_FACTS_MISSING,
  ].filter(Boolean).join("\n\n");
}

const FALLBACK_TEXT = "The agent is offline. Text Chase at chase@myinfinite.ai.";
const MIC_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#FFD700" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"></rect><path d="M6 11a6 6 0 0 0 12 0"></path><path d="M12 17v4"></path><path d="M8 21h8"></path></svg>';

const params = new URLSearchParams(location.search);
const PREVIEW = params.get("talk") === "preview";
const DEBUG = params.get("debug") === "1";
const CANT_HEAR = "Can't hear you, check mic permission";

function dbg(event, detail) {
  if (!DEBUG) return;
  const line = event + (detail ? " " + detail : "");
  console.log("[talk]", line);
  const box = document.getElementById("talk-debug");
  if (!box) return;
  box.hidden = false;
  box.textContent = (line + "\n" + box.textContent).slice(0, 1800);
}

function wantsLook(text) {
  return /\b(show me|show the|show an|show a|pull up|scroll to|take me|let me see|want to see|play the|play that|play an|play it|where(?:'s| is) the|open the|infographic|walk me through|walk through|start the (?:tour|walkthrough)|play the walkthrough)\b/i.test(String(text || ""));
}

const state = {
  mode: "boot",
  ctx: null,
  stream: null,
  ws: null,
  processor: null,
  mix: null,
  analyser: null,
  playGain: null,
  silent: null,
  sources: new Set(),
  playAt: 0,
  sessionReady: false,
  greeted: false,
  limitTimer: 0,
  raf: 0,
  pending: [],
  deferred: [],
  heardTurn: false,
  appends: 0,
  userLive: "",
  userSlot: null,
  userHist: null,
  assistantLive: "",
  lines: [],
  ended: false,
  pane: "talk",
  orbMood: "idle",
  previewSpeak: false,
  cameraOn: false,
  camTimer: 0,
  camStream: null,
  micAnalyser: null,
  outAnalyser: null,
  meterBuf: null,
  mediaHold: false,
  mediaId: "",
  queue: [],
  currentItem: null,
  fsPushed: false,
  leavingFs: false,
  scrubbing: false,
  wantMuted: false,
};

function $(sel, root) {
  return (root || document).querySelector(sel);
}

function endpointReady() {
  return /^https:\/\/[^ ]+$/.test(TOKEN_ENDPOINT);
}

function mount() {
  if (!TalkShared.systemPrompt) TalkShared.systemPrompt = buildSystemPrompt("", null);
  let root = document.getElementById("talk");
  if (!root) {
    root = document.createElement("div");
    root.id = "talk";
    document.body.appendChild(root);
  }
  root.innerHTML = "";
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "talk-dock";
  btn.id = "talk-dock";
  btn.setAttribute("aria-label", "Talk to my AI");
  btn.innerHTML = '<span class="talk-dock-orb"><img id="talk-dock-art" alt="" width="800" height="800" src="assets/orb-base.webp" srcset="assets/orb-base.webp 1x, assets/orb-base@2x.webp 2x"><canvas id="talk-dock-canvas" width="240" height="240" aria-hidden="true"></canvas></span><span class="talk-dock-label">Talk to my AI</span>';
  btn.classList.add("is-parked");
  root.appendChild(btn);
  const heroBtn = document.createElement("button");
  heroBtn.type = "button";
  heroBtn.className = "talk-hero";
  heroBtn.id = "talk-hero";
  heroBtn.setAttribute("aria-label", "Talk to my AI");
  heroBtn.innerHTML = '<span class="talk-hero-orb"><img id="talk-hero-art" alt="" width="800" height="800" src="assets/orb-base.webp" srcset="assets/orb-base.webp 1x, assets/orb-base@2x.webp 2x"><canvas id="talk-hero-canvas" width="600" height="600" aria-hidden="true"></canvas></span><span class="talk-hero-label">Talk to my AI</span>';
  const heroCard = document.querySelector(".hero .card");
  const stats = heroCard && heroCard.querySelector(".stats");
  if (heroCard && stats) heroCard.insertBefore(heroBtn, stats);
  else if (heroCard) heroCard.appendChild(heroBtn);
  else root.appendChild(heroBtn);
  heroBtn.addEventListener("click", () => {
    armAudio();
    onLaunch();
  });
  const backdrop = document.createElement("div");
  backdrop.className = "talk-backdrop";
  backdrop.hidden = true;
  const sheet = document.createElement("div");
  sheet.className = "talk-sheet";
  sheet.setAttribute("role", "region");
  sheet.setAttribute("aria-labelledby", "talk-title");
  sheet.hidden = true;
  sheet.innerHTML = [
    '<div class="talk-top"><h2 id="talk-title">Talk to Chase\'s AI</h2><div class="talk-top-actions"><button type="button" class="talk-min" id="talk-min" aria-label="Minimize">–</button><button type="button" class="talk-x" id="talk-x" aria-label="Exit">X</button></div></div>',
    '<button type="button" id="talk-tour">Play the walkthrough</button>',
    '<div class="talk-modes" role="tablist">',
    '<button type="button" class="talk-tab is-on" data-pane="talk" role="tab" aria-selected="true">Talk</button>',
    '<button type="button" class="talk-tab" data-pane="chat" role="tab" aria-selected="false">Chat</button>',
    '</div>',
    '<div id="talk-stage">',
    '<div id="talk-orb-stage"><img id="talk-orb-art" alt="" width="800" height="800" src="assets/orb-base.webp" srcset="assets/orb-base.webp 1x, assets/orb-base@2x.webp 2x"><canvas id="talk-orb-canvas" width="480" height="480" aria-hidden="true"></canvas></div>',
    '<div id="talk-media" hidden><div id="talk-media-view"></div><img id="talk-orb-badge" alt="" src="assets/orb-base.webp"><div class="talk-media-controls"><input id="talk-scrub" class="talk-scrub" type="range" min="0" max="1000" value="0" aria-label="Seek"><div class="talk-media-bar"><button type="button" id="talk-media-play">Pause</button><button type="button" id="talk-media-mute">Mute</button><button type="button" id="talk-media-replay">Replay</button><button type="button" id="talk-media-next" hidden>Next</button><button type="button" id="talk-media-big">Expand</button><button type="button" id="talk-media-stop">Stop</button></div></div></div>',
    '</div>',
    '<button type="button" id="talk-show-again" hidden>Show again</button>',
    '<div class="talk-camrow"><button type="button" id="talk-cam" aria-pressed="false">Camera</button><div class="talk-self" id="talk-self-wrap" hidden><video id="talk-self" playsinline autoplay muted></video></div></div>',
    '<p class="talk-status" id="talk-status">Connecting</p>',
    '<div id="talk-pane-talk">',
    '<div class="talk-bars" id="talk-bars" aria-hidden="true"></div>',
    '<pre id="talk-debug" hidden></pre>',
    '<div class="talk-log" id="talk-log" aria-live="polite"></div>',
    '<button type="button" class="talk-end" id="talk-end">End call</button>',
    '</div>',
    '<div id="talk-chat-pane" hidden></div>',
  ].join("");
  const bars = $("#talk-bars", sheet);
  for (let i = 0; i < 24; i += 1) {
    const bar = document.createElement("i");
    bars.appendChild(bar);
  }
  root.appendChild(backdrop);
  root.appendChild(sheet);
  btn.addEventListener("click", () => {
    armAudio();
    if (window.AliveTour && window.AliveTour.paused()) {
      quietForTour();
      window.AliveTour.resume();
      return;
    }
    onLaunch();
  });
  $("#talk-end", sheet).addEventListener("click", () => shutdown());
  $("#talk-x", sheet).addEventListener("click", () => shutdown());
  $("#talk-min", sheet).addEventListener("click", () => minimizePanel());
  $("#talk-tour", sheet).addEventListener("click", () => {
    armAudio();
    startTourFromAgent();
  });
  $("#talk-media-play", sheet).addEventListener("click", () => toggleMediaPlay());
  $("#talk-media-mute", sheet).addEventListener("click", () => toggleMute());
  $("#talk-media-replay", sheet).addEventListener("click", () => replayMedia());
  $("#talk-media-next", sheet).addEventListener("click", () => playNext());
  $("#talk-media-big", sheet).addEventListener("click", () => toggleEnlarge());
  $("#talk-media-stop", sheet).addEventListener("click", () => stopMedia());
  $("#talk-show-again", sheet).addEventListener("click", () => showAgain());
  const scrub = $("#talk-scrub", sheet);
  if (scrub) {
    scrub.addEventListener("input", () => {
      state.scrubbing = true;
      const video = mediaNode();
      if (video && video.tagName === "VIDEO" && video.duration) video.currentTime = (Number(scrub.value) / 1000) * video.duration;
    });
    scrub.addEventListener("change", () => { state.scrubbing = false; });
  }
  const shell = document.createElement("div");
  shell.id = "talk-fullscreen";
  shell.hidden = true;
  shell.innerHTML = '<button type="button" id="talk-fs-back">Back</button><div class="talk-fs-stage"></div>';
  root.appendChild(shell);
  $("#talk-fs-back", shell).addEventListener("click", () => exitFullscreen(false));
  let swipeY = 0;
  shell.addEventListener("touchstart", (event) => {
    swipeY = event.touches && event.touches[0] ? event.touches[0].clientY : 0;
  }, { passive: true });
  shell.addEventListener("touchend", (event) => {
    const y = event.changedTouches && event.changedTouches[0] ? event.changedTouches[0].clientY : swipeY;
    if (y - swipeY > 72) exitFullscreen(false);
  }, { passive: true });
  window.addEventListener("popstate", () => {
    if (document.getElementById("talk-fullscreen") && document.getElementById("talk-fullscreen").classList.contains("is-on")) exitFullscreen(true);
  });
  document.addEventListener("fullscreenchange", () => {
    const fs = document.getElementById("talk-fullscreen");
    if (!fs || !fs.classList.contains("is-on")) return;
    if (!document.fullscreenElement && !fs.classList.contains("is-fallback")) exitFullscreen(false);
  });
  $("#talk-cam", sheet).addEventListener("click", toggleCamera);
  sheet.querySelectorAll(".talk-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      armAudio();
      const name = tab.getAttribute("data-pane");
      setPane(name);
      if (name === "talk") startVoice();
    });
  });
  tryMountChat();
  TalkShared.endCall = shutdown;
  TalkShared.speak = sayAloud;
  TalkShared.presentMedia = presentMedia;
  TalkShared.clearMedia = clearMedia;
  TalkShared.presentInfographic = presentInfographic;
  TalkShared.startTour = startTourFromAgent;
  startOrb();
  window.addEventListener("resize", () => { fitCard(); placeDock(); });
  let scrollFade = 0;
  window.addEventListener("scroll", () => {
    const dock = document.getElementById("talk-dock");
    if (dock && !dock.hidden && !dock.classList.contains("is-parked")) dock.classList.add("is-scrolling");
    clearTimeout(scrollFade);
    scrollFade = setTimeout(() => {
      const el = document.getElementById("talk-dock");
      if (el) el.classList.remove("is-scrolling");
    }, 180);
    placeDock();
  }, { passive: true });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    const fs = document.getElementById("talk-fullscreen");
    if (fs && fs.classList.contains("is-on")) {
      exitFullscreen(false);
      return;
    }
    const lb = document.getElementById("talk-lightbox");
    if (lb && lb.classList.contains("is-on")) {
      shrinkMedia();
      return;
    }
    const stage = document.getElementById("talk-stage");
    if (stage && stage.classList.contains("is-media")) {
      clearMedia("closed");
      return;
    }
    if (!sheet.hidden) minimizePanel();
  });
  if (PREVIEW) setReady();
  else if (!endpointReady()) setFallback();
  else setReady();
  if (PREVIEW && params.get("open") === "1") openPreview();
  if (params.get("pane") === "chat") setPane("chat");
  if (params.get("orb") === "speak") state.previewSpeak = true;
  if (params.get("camera") === "1") showPreviewCamera();
  const section = params.get("section");
  if (section) {
    const go = () => {
      const target = document.getElementById(section);
      if (!target) return;
      target.classList.add("talk-lit");
      const top = Math.max(0, target.getBoundingClientRect().top + window.scrollY - 72);
      const root = document.scrollingElement || document.documentElement;
      const previous = root.style.scrollBehavior;
      root.style.scrollBehavior = "auto";
      root.scrollTop = top;
      root.style.scrollBehavior = previous;
    };
    go();
    window.addEventListener("load", go);
    setTimeout(go, 500);
  }
  loadFacts();
  return root;
}

function setPane(name) {
  state.pane = name === "chat" ? "chat" : "talk";
  const talk = document.getElementById("talk-pane-talk");
  const chat = document.getElementById("talk-chat-pane");
  if (talk) talk.hidden = state.pane !== "talk";
  if (chat) chat.hidden = state.pane !== "chat";
  document.querySelectorAll(".talk-tab").forEach((tab) => {
    const on = tab.getAttribute("data-pane") === state.pane;
    tab.classList.toggle("is-on", on);
    tab.setAttribute("aria-selected", on ? "true" : "false");
  });
  if (state.pane === "chat") tryMountChat();
}

function tryMountChat() {
  const el = document.getElementById("talk-chat-pane");
  if (!el || el.dataset.talkMounted === "1") return;
  const chat = window.TalkChat;
  if (!chat || typeof chat.mount !== "function") return;
  chat.mount(el, { apiBase: API_BASE, sharedHistory: TalkShared.history });
  el.dataset.talkMounted = "1";
}
TalkShared.remountChat = tryMountChat;

function labelEl() {
  return $(".talk-label");
}

function setReady() {
  state.mode = "ready";
  const btn = $("#talk-dock");
  if (!btn) return;
  btn.classList.remove("is-fallback", "is-off");
  btn.hidden = false;
  btn.setAttribute("aria-label", "Talk to Chase's AI");
}

function setFallback() {
  clearTimeout(state.connectWatch);
  clearTimeout(state.audioWatch);
  state.ended = true;
  cleanupAudio();
  state.ended = false;
  state.mode = "fallback";
  const btn = $("#talk-dock");
  if (btn) {
    btn.classList.add("is-fallback");
    btn.hidden = false;
    btn.setAttribute("aria-label", FALLBACK_TEXT);
  }
  setStatus(FALLBACK_TEXT);
  const end = $("#talk-end");
  if (end) end.textContent = "Close";
}

function setStatus(text) {
  const el = $("#talk-status");
  if (el) el.textContent = text;
}

function lockPage(on) {
  document.documentElement.classList.toggle("talk-min", false);
  const dock = $("#talk-dock");
  if (dock) dock.hidden = !!on;
}

function openSheet() {
  const sheet = $(".talk-sheet");
  const backdrop = $(".talk-backdrop");
  if (!sheet) return;
  document.documentElement.classList.remove("talk-min");
  sheet.hidden = false;
  if (backdrop) backdrop.hidden = true;
  lockPage(true);
  if (DEBUG) dbg("sheet", "open");
}

function closeSheet() {
  const sheet = $(".talk-sheet");
  const backdrop = $(".talk-backdrop");
  if (sheet) sheet.hidden = true;
  if (backdrop) backdrop.hidden = true;
  document.documentElement.classList.remove("talk-min");
  lockPage(false);
}

function mediaNode() {
  const shell = document.getElementById("talk-fullscreen");
  if (shell && shell.classList.contains("is-on")) {
    const node = shell.querySelector("video, img, .talk-info");
    if (node) return node;
  }
  const view = document.getElementById("talk-media-view");
  return view ? view.querySelector("video, img, .talk-info") : null;
}

function updateNext() {
  const btn = document.getElementById("talk-media-next");
  if (btn) btn.hidden = !state.queue.length;
}

function videoChrome(on) {
  ["talk-media-play", "talk-media-mute", "talk-media-replay"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.hidden = !on;
  });
  const scrub = document.getElementById("talk-scrub");
  if (scrub) scrub.hidden = !on;
}

function holdForVideo() {
  state.mediaHold = true;
  stopPlayback();
  if (state.ws && state.ws.readyState === 1) {
    try { state.ws.send(JSON.stringify({ type: "response.cancel" })); } catch (err) { /* already quiet */ }
  }
  setStatus("Playing");
}

function resumeAfterMedia(reason) {
  if (!state.ws || state.ws.readyState !== 1 || state.ended) return;
  const why = reason === "ended" ? "finished" : "was closed";
  state.ws.send(JSON.stringify({
    type: "response.create",
    response: {
      instructions: "The video " + why + ". Say one short sentence, then listen. Do not start another video unless Brandon asks. Do not scroll.",
    },
  }));
}

function exitFullscreen(fromPop) {
  const shell = document.getElementById("talk-fullscreen");
  if (!shell || !shell.classList.contains("is-on") || state.leavingFs) return;
  state.leavingFs = true;
  const node = shell.querySelector(".talk-fs-stage video, .talk-fs-stage img, .talk-fs-stage .talk-info");
  const view = document.getElementById("talk-media-view");
  const box = document.getElementById("talk-media");
  if (node && view) view.appendChild(node);
  const controls = shell.querySelector(".talk-media-controls");
  if (controls && box) box.appendChild(controls);
  shell.classList.remove("is-on", "is-fallback");
  shell.hidden = true;
  const active = document.fullscreenElement || document.webkitFullscreenElement;
  if (active === shell) {
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    if (exit) {
      const done = exit.call(document);
      if (done && typeof done.catch === "function") done.catch(() => {});
    }
  }
  const pushed = state.fsPushed;
  state.fsPushed = false;
  state.leavingFs = false;
  const big = document.getElementById("talk-media-big");
  if (big) big.textContent = "Expand";
  if (!fromPop && pushed) history.back();
}

function enterFullscreen() {
  const shell = document.getElementById("talk-fullscreen");
  const view = document.getElementById("talk-media-view");
  const box = document.getElementById("talk-media");
  if (!shell || !view) return;
  const node = view.querySelector("video, img, .talk-info");
  if (!node) return;
  const stage = shell.querySelector(".talk-fs-stage");
  if (stage) stage.appendChild(node);
  const controls = box && box.querySelector(".talk-media-controls");
  if (controls) shell.appendChild(controls);
  shell.hidden = false;
  shell.classList.add("is-on");
  const big = document.getElementById("talk-media-big");
  if (big) big.textContent = "Exit full screen";
  const req = shell.requestFullscreen || shell.webkitRequestFullscreen;
  if (typeof req === "function") {
    const pending = req.call(shell);
    if (pending && typeof pending.catch === "function") {
      pending.catch(() => shell.classList.add("is-fallback"));
    }
  } else {
    shell.classList.add("is-fallback");
  }
  if (!state.fsPushed) {
    history.pushState({ talkFs: 1 }, "");
    state.fsPushed = true;
  }
}

function shrinkMedia() {
  exitFullscreen(false);
}

function toggleEnlarge() {
  const shell = document.getElementById("talk-fullscreen");
  if (shell && shell.classList.contains("is-on")) {
    exitFullscreen(false);
    return;
  }
  enterFullscreen();
}

function toggleMediaPlay() {
  const video = mediaNode();
  if (!video || video.tagName !== "VIDEO") return;
  const btn = document.getElementById("talk-media-play");
  if (video.paused) {
    video.muted = state.wantMuted === true;
    const play = video.play();
    if (play && typeof play.then === "function") {
      play.then(() => {
        holdForVideo();
        if (btn) btn.textContent = "Pause";
      }).catch(() => setStatus("Tap play"));
    }
    return;
  }
  video.pause();
  if (btn) btn.textContent = "Play";
}

function toggleMute() {
  const video = mediaNode();
  if (!video || video.tagName !== "VIDEO") return;
  video.muted = !video.muted;
  state.wantMuted = video.muted;
  const btn = document.getElementById("talk-media-mute");
  if (btn) btn.textContent = video.muted ? "Unmute" : "Mute";
}

function replayMedia() {
  const video = mediaNode();
  if (!video || video.tagName !== "VIDEO") return;
  video.currentTime = 0;
  video.muted = state.wantMuted === true;
  const play = video.play();
  if (play && typeof play.then === "function") play.then(() => holdForVideo()).catch(() => setStatus("Tap play"));
  const btn = document.getElementById("talk-media-play");
  if (btn) btn.textContent = "Pause";
}

function stopMedia() {
  exitFullscreen(false);
  const video = document.querySelector("#talk-media-view video, #talk-fullscreen video");
  if (video) {
    video.pause();
    video.muted = true;
  }
  const stage = document.getElementById("talk-stage");
  const box = document.getElementById("talk-media");
  if (stage) stage.classList.remove("is-media");
  if (box) box.hidden = true;
  const chip = document.getElementById("talk-show-again");
  if (chip) chip.hidden = !state.currentItem;
  const wasHold = state.mediaHold;
  state.mediaHold = false;
  if (wasHold) resumeAfterMedia("stopped");
  if (state.mode === "live") setStatus("Listening");
}

function showAgain() {
  const box = document.getElementById("talk-media");
  const stage = document.getElementById("talk-stage");
  const chip = document.getElementById("talk-show-again");
  if (!state.currentItem || !box || !stage) return;
  box.hidden = false;
  stage.classList.add("is-media");
  if (chip) chip.hidden = true;
  const video = document.querySelector("#talk-media-view video");
  if (video) {
    video.muted = state.wantMuted === true;
    const btn = document.getElementById("talk-media-mute");
    if (btn) btn.textContent = video.muted ? "Unmute" : "Mute";
  }
}

function playNext() {
  const item = state.queue.shift();
  updateNext();
  if (!item) return;
  state.mediaId = "";
  presentMedia(item);
}

function clearMedia(reason) {
  shrinkMedia();
  const view = document.getElementById("talk-media-view");
  const stage = document.getElementById("talk-stage");
  const box = document.getElementById("talk-media");
  if (view) {
    view.querySelectorAll("video").forEach((video) => {
      try { video.pause(); } catch (err) { /* already stopped */ }
      video.removeAttribute("src");
      try { video.load(); } catch (err) { /* already unloaded */ }
    });
    view.textContent = "";
  }
  if (stage) stage.classList.remove("is-media");
  if (box) box.hidden = true;
  const play = document.getElementById("talk-media-play");
  if (play) play.hidden = true;
  const wasHold = state.mediaHold;
  state.mediaHold = false;
  state.mediaId = "";
  if (wasHold) resumeAfterMedia(reason || "closed");
  if (state.mode === "live") setStatus("Listening");
}

function showInSlot(node, item) {
  const stage = document.getElementById("talk-stage");
  const view = document.getElementById("talk-media-view");
  const box = document.getElementById("talk-media");
  if (!stage || !view || !box) return { ok: false, error: "The panel is not on this page." };
  shrinkMedia();
  view.querySelectorAll("video").forEach((video) => {
    try { video.pause(); } catch (err) { /* already stopped */ }
  });
  view.textContent = "";
  view.appendChild(node);
  box.hidden = false;
  stage.classList.add("is-media");
  state.mediaId = item && item.id ? item.id : "";
  state.currentItem = item || null;
  const chip = document.getElementById("talk-show-again");
  if (chip) chip.hidden = true;
  const isVideo = node.tagName === "VIDEO";
  videoChrome(isVideo);
  const play = document.getElementById("talk-media-play");
  if (play) play.textContent = "Pause";
  const big = document.getElementById("talk-media-big");
  if (big) big.textContent = "Expand";
  updateNext();
  return { ok: true, id: state.mediaId, type: item && item.type, title: item && item.title };
}

function presentMedia(item) {
  if (!item || !item.src) return { ok: false, error: "Missing media." };
  const stage = document.getElementById("talk-stage");
  const showing = stage && stage.classList.contains("is-media") && state.mediaId && item.id !== state.mediaId;
  if (showing && item.type !== "section") {
    state.queue.push(item);
    updateNext();
    return { ok: true, queued: true, id: item.id, ahead: state.queue.length };
  }
  if (item.type === "section") {
    const id = String(item.src || "").replace(/^#/, "");
    const el = document.getElementById(id);
    if (!el) return { ok: false, error: "That section is not on this page. Describe it in words." };
    const top = Math.max(0, el.getBoundingClientRect().top + window.scrollY - 72);
    window.scrollTo({ top: top, behavior: "smooth" });
    el.classList.add("talk-glow");
    setTimeout(() => el.classList.remove("talk-glow"), 2000);
    return { ok: true, id: item.id, type: "section", title: item.title };
  }
  if (item.type === "video") {
    const video = document.createElement("video");
    video.playsInline = true;
    video.preload = "auto";
    video.setAttribute("playsinline", "");
    video.poster = item.poster || "";
    video.src = item.src;
    video.muted = state.wantMuted === true;
    const shown = showInSlot(video, item);
    holdForVideo();
    video.addEventListener("timeupdate", () => {
      const bar = document.getElementById("talk-scrub");
      if (!bar || state.scrubbing || !video.duration) return;
      bar.value = String(Math.round((video.currentTime / video.duration) * 1000));
    });
    video.addEventListener("ended", () => {
      const btn = document.getElementById("talk-media-play");
      if (btn) btn.textContent = "Play";
      if (state.mediaHold) {
        state.mediaHold = false;
        resumeAfterMedia("ended");
        if (state.mode === "live") setStatus("Listening");
      }
    });
    const play = video.play();
    if (play && typeof play.catch === "function") {
      play.catch(() => {
        const btn = document.getElementById("talk-media-play");
        if (btn) btn.textContent = "Play";
        setStatus("Tap play");
      });
    }
    return shown;
  }
  const img = document.createElement("img");
  img.alt = item.title || "";
  img.src = item.src;
  state.mediaHold = false;
  quietStatus();
  return showInSlot(img, item);
}

function plainCard(text) {
  return String(text || "")
    .replace(/map\s*(?:and|\+)\s*scaffold(?:ing)?/ig, "build the system")
    .replace(/\bscaffold(?:ing)?\b/ig, "build the system");
}

function fitCard() {
  const view = document.getElementById("talk-media-view");
  const card = view && view.querySelector(".talk-info");
  if (!view || !card) return;
  card.style.zoom = "1";
  card.style.maxHeight = "none";
  const avail = view.clientHeight;
  const need = card.scrollHeight;
  if (avail > 40 && need > avail - 4) {
    card.style.zoom = String(Math.max(0.72, (avail - 8) / need));
  }
  card.style.maxHeight = "";
}

function presentInfographic(data) {
  const card = document.createElement("div");
  card.className = "talk-info";
  const kicker = document.createElement("div");
  kicker.className = "k";
  kicker.textContent = "ALIVE · CHASE'S AI";
  const title = document.createElement("h3");
  title.textContent = plainCard(data.title).slice(0, 80);
  const list = document.createElement("ol");
  (data.items || []).forEach((item, index) => {
    const li = document.createElement("li");
    const n = document.createElement("i");
    n.textContent = String(index + 1);
    const copy = document.createElement("div");
    const label = document.createElement("b");
    label.textContent = plainCard(item.label).slice(0, 80);
    const detail = document.createElement("span");
    detail.textContent = plainCard(item.detail).slice(0, 160);
    copy.appendChild(label);
    copy.appendChild(detail);
    li.appendChild(n);
    li.appendChild(copy);
    list.appendChild(li);
  });
  card.appendChild(kicker);
  card.appendChild(title);
  card.appendChild(list);
  state.mediaHold = false;
  const shown = showInSlot(card, { id: "infographic", type: "infographic", title: plainCard(data.title) });
  requestAnimationFrame(() => requestAnimationFrame(fitCard));
  quietStatus();
  return shown;
}

function quietStatus() {
  if (state.mediaHold) return;
  if (state.mode === "live" || state.mode === "connecting") setStatus("Listening");
  else if (state.pane === "chat") setStatus("Tap Talk to speak. Chat does not use the mic.");
}
TalkShared.presentMedia = presentMedia;
TalkShared.clearMedia = clearMedia;
TalkShared.presentInfographic = presentInfographic;
TalkShared.startTour = startTourFromAgent;

function minimizePanel() {
  const sheet = $(".talk-sheet");
  if (sheet) sheet.hidden = true;
  const dock = $("#talk-dock");
  if (dock) dock.hidden = false;
  document.documentElement.classList.add("talk-min");
  const video = document.querySelector("#talk-media-view video, #talk-lightbox video");
  if (video && !video.paused) video.pause();
  state.mediaHold = false;
}

function shutdown() {
  stopCamera();
  const dock = $("#talk-dock");
  if (dock) dock.classList.add("is-off");
  endCall("user");
  state.orbMood = "idle";
  state.previewSpeak = false;
}

function levelOf(analyser) {
  if (!analyser) return 0;
  const size = analyser.fftSize || 256;
  if (!state.meterBuf || state.meterBuf.length !== size) state.meterBuf = new Uint8Array(size);
  analyser.getByteTimeDomainData(state.meterBuf);
  let sum = 0;
  for (let i = 0; i < state.meterBuf.length; i += 1) {
    const v = (state.meterBuf[i] - 128) / 128;
    sum += v * v;
  }
  return Math.min(1, Math.sqrt(sum / state.meterBuf.length) * 3.2);
}

function fitCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(2, Math.round((rect.width || canvas.clientWidth || 160) * dpr));
  const h = Math.max(2, Math.round((rect.height || canvas.clientHeight || 160) * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
}

function startOrb() {
  const dockCanvas = document.getElementById("talk-dock-canvas");
  const bigCanvas = document.getElementById("talk-orb-canvas");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let last = 0;
  let slow = 0;
  const draw = (now) => {
    const dt = last ? now - last : 16;
    last = now;
    if (dt > 20) slow = Math.min(10, slow + 1);
    else slow = Math.max(0, slow - 1);
    const user = levelOf(state.micAnalyser);
    const agent = levelOf(state.outAnalyser);
    let level = 0.08;
    let mood = "idle";
    if (state.previewSpeak) {
      mood = "agent";
      level = reduce ? 0.45 : 0.35 + Math.abs(Math.sin(now / 280)) * 0.5;
    } else if (agent > 0.08) {
      mood = "agent";
      level = agent;
    } else if (user > 0.045 && (state.mode === "live" || state.mode === "connecting" || state.mode === "preview")) {
      mood = "user";
      level = user;
    } else if (!reduce) {
      level = 0.12 + Math.sin(now / 900) * 0.05;
    }
    state.orbMood = mood;
    state.micLevel = user;
    const dock = $("#talk-dock");
    if (dock) dock.dataset.mood = mood;
    if (bigCanvas) bigCanvas.dataset.mood = mood;
    const badge = document.getElementById("talk-orb-badge");
    if (badge) {
      const scale = mood === "agent" ? Math.min(1.08, 1 + level * 0.08) : 1;
      badge.style.transform = "scale(" + scale.toFixed(3) + ")";
    }
    const heroCanvas = document.getElementById("talk-hero-canvas");
    if (heroCanvas) {
      fitCanvas(heroCanvas);
      drawPlate(heroCanvas, now, level, mood, reduce, slow);
    }
    if (dockCanvas) {
      fitCanvas(dockCanvas);
      drawPlate(dockCanvas, now, level, mood, reduce, slow);
    }
    if (bigCanvas) {
      fitCanvas(bigCanvas);
      drawPlate(bigCanvas, now, level, mood, reduce, slow);
    }
    if (!state.placeTick) state.placeTick = 0;
    state.placeTick += 1;
    if (state.placeTick % 12 === 0) placeDock();
  };
  const loop = (now) => {
    draw(now);
    if (!reduce) state.orbRaf = requestAnimationFrame(loop);
  };
  loop(0);
}

function drawPlate(canvas, now, level, mood, reduce, slow) {
  fitCanvas(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const size = canvas.width;
  const t = reduce ? 0 : now / 1000;
  const energy = Math.max(0, Math.min(1, level));
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.globalCompositeOperation = "lighter";
  const dots = slow > 2 ? 14 : 34;
  for (let i = 0; i < dots; i += 1) {
    const dir = i % 2 ? 1 : -1;
    const a = t * (0.12 + (i % 5) * 0.025) * dir + (i / dots) * Math.PI * 2;
    const ring = size * (0.1 + (i % 6) * 0.028);
    const fade = 0.2 + 0.8 * Math.abs(Math.sin(t * 0.7 + i));
    ctx.fillStyle = "rgba(125,220,255," + (0.22 * fade).toFixed(3) + ")";
    ctx.beginPath();
    ctx.arc(Math.cos(a) * ring, Math.sin(a) * ring, Math.max(0.6, size * 0.0035), 0, Math.PI * 2);
    ctx.fill();
  }
  const amp = size * (mood === "idle" ? 0.0035 : 0.005 + energy * 0.018);
  const base = size * 0.335;
  ctx.beginPath();
  const steps = 96;
  for (let i = 0; i <= steps; i += 1) {
    const a = (i / steps) * Math.PI * 2;
    const w = Math.sin(a * 4 + t) * 0.7 + Math.sin(a * 7 - t * 0.8) * 0.3;
    const r = base + w * amp;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.strokeStyle = "rgba(150,230,255,0.7)";
  ctx.lineWidth = Math.max(1, size * 0.0035);
  ctx.shadowColor = "rgba(90,200,255,0.85)";
  ctx.shadowBlur = slow > 3 ? 0 : size * 0.015;
  ctx.stroke();
  ctx.shadowBlur = 0;
  [[0.3, 0.11, 0.22, "rgba(200,230,255,0.32)"], [0.24, 0.15, -0.16, "rgba(170,215,255,0.26)"]].forEach((ring) => {
    ctx.save();
    ctx.rotate(t * ring[2]);
    ctx.beginPath();
    ctx.ellipse(0, 0, size * ring[0], size * ring[1], 0, 0, Math.PI * 2);
    ctx.strokeStyle = ring[3];
    ctx.lineWidth = Math.max(1, size * 0.0025);
    ctx.stroke();
    ctx.restore();
  });
  const ripple = (t % 3.6) / 3.6;
  ctx.beginPath();
  ctx.arc(0, 0, size * (0.06 + ripple * 0.3), 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(180,235,255," + ((1 - ripple) * 0.28).toFixed(3) + ")";
  ctx.lineWidth = Math.max(1, size * 0.005);
  ctx.stroke();
  const flick = Math.min(0.42, 0.16 + 0.08 * Math.sin(t * 6) + energy * 0.1);
  const flare = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 0.07);
  flare.addColorStop(0, "rgba(220,245,255," + flick.toFixed(3) + ")");
  flare.addColorStop(1, "rgba(80,180,255,0)");
  ctx.fillStyle = flare;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.07, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const idle = 1.015 + (reduce ? 0 : Math.sin(t * 1.15) * 0.015);
  const scale = Math.min(1.08, idle + energy * 0.05);
  const filter = "brightness(" + (1 + Math.min(0.14, energy * 0.14)).toFixed(3) + ") saturate(" + (1 + Math.min(0.18, energy * 0.2)).toFixed(3) + ")";
  ["talk-orb-art", "talk-dock-art", "talk-hero-art"].forEach((id) => {
    const art = document.getElementById(id);
    if (!art) return;
    art.style.transform = "translate(-50%, -50%) scale(" + scale.toFixed(4) + ")";
    art.style.filter = filter;
  });
}

function overlaps(a, b) {
  if (!a || !b) return false;
  if (b.width < 4 || b.height < 4) return false;
  if (b.bottom < 0 || b.top > window.innerHeight) return false;
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function floatRect() {
  const size = 84;
  const hang = 28;
  const right = window.innerWidth + hang;
  const bottom = window.innerHeight - 2;
  return { left: right - size, right: right, top: bottom - size - 16, bottom: bottom, width: size, height: size + 16 };
}

function placeDock() {
  const dock = document.getElementById("talk-dock");
  if (!dock || dock.hidden) return;
  const hero = document.getElementById("talk-hero");
  const heroRect = hero && hero.getBoundingClientRect();
  const tourOn = !!(window.AliveTour && window.AliveTour.active && window.AliveTour.active());
  const onHero = !!(heroRect && heroRect.bottom > 72 && heroRect.top < window.innerHeight - 24) && !tourOn;
  dock.classList.toggle("is-parked", onHero);
  if (onHero) {
    dock.classList.remove("is-away", "is-shrunk");
    syncTourBubble();
    return;
  }
  const play = document.getElementById("play");
  const touring = !!(play && play.getAttribute("aria-pressed") === "true");
  const cc = document.getElementById("cc");
  const orb = floatRect();
  const ninety = document.querySelector('[data-count="90"]');
  const blocked = overlaps(orb, ninety && ninety.getBoundingClientRect())
    || overlaps(orb, play && play.getBoundingClientRect())
    || overlaps(orb, cc && cc.classList.contains("on") && cc.getBoundingClientRect());
  let onCard = false;
  if (touring && !blocked) {
    document.querySelectorAll(".card").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.height > 80 && r.bottom > window.innerHeight * 0.55 && overlaps(orb, r)) onCard = true;
    });
  }
  dock.classList.toggle("is-away", blocked);
  dock.classList.toggle("is-shrunk", !blocked && onCard);
  syncTourBubble();
}

function syncTourBubble() {
  const dock = document.getElementById("talk-dock");
  if (!dock) return;
  const api = window.AliveTour;
  const playing = !!(api && api.playing && api.playing());
  const paused = !!(api && api.paused && api.paused());
  if (playing || paused) state.sawTour = true;
  const ended = !!(state.sawTour && api && !api.active());
  dock.classList.toggle("is-touring", playing);
  dock.classList.toggle("is-paused", paused);
  const bar = document.getElementById("ccb");
  const pct = bar ? parseFloat(bar.style.width) || 0 : 0;
  dock.style.setProperty("--tour", Math.max(0, Math.min(100, pct)) + "%");
  const label = dock.querySelector(".talk-dock-label");
  if (!label) return;
  label.textContent = paused ? "Resume" : playing ? "Tour" : ended ? "Ask me anything" : "Talk to my AI";
  if (playing && !state.tourQuiet) quietForTour();
}

function paintDock(ctx, size, now, level, reduce) {
  const t = reduce ? 0 : now / 1000;
  const energy = Math.max(0, Math.min(1, level));
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.translate(size / 2, size / 2);
  const breathe = 1 + Math.sin(t * 1.4) * 0.04 + energy * 0.08;
  const aura = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 0.48 * breathe);
  aura.addColorStop(0, "rgba(230,250,255,0.95)");
  aura.addColorStop(0.18, "rgba(80,210,255,0.55)");
  aura.addColorStop(0.45, "rgba(20,90,180,0.18)");
  aura.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.48 * breathe, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(120,220,255,0.8)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.34, size * 0.12, t * 0.4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function showPreviewCamera() {
  openSheet();
  const wrap = document.getElementById("talk-self-wrap");
  const cam = document.getElementById("talk-cam");
  if (wrap) {
    wrap.hidden = false;
    wrap.classList.add("is-preview");
  }
  if (cam) {
    cam.setAttribute("aria-pressed", "true");
    cam.textContent = "Camera off";
  }
  state.cameraOn = true;
}

function toggleCamera() {
  if (state.cameraOn) {
    stopCamera();
    return;
  }
  const media = navigator.mediaDevices;
  if (!media || !media.getUserMedia) {
    setStatus("This browser didn't open the camera.");
    return;
  }
  media.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 } }, audio: false }).then((stream) => {
    state.camStream = stream;
    state.cameraOn = true;
    const video = document.getElementById("talk-self");
    const wrap = document.getElementById("talk-self-wrap");
    const cam = document.getElementById("talk-cam");
    if (wrap) {
      wrap.hidden = false;
      wrap.classList.remove("is-preview");
    }
    if (video) {
      video.srcObject = stream;
      video.play().catch(() => {});
    }
    if (cam) {
      cam.setAttribute("aria-pressed", "true");
      cam.textContent = "Camera off";
    }
    sendFrame();
    state.camTimer = setInterval(sendFrame, 4000);
  }).catch(() => {
    setStatus("Camera stays off until you allow it.");
  });
}

function stopCamera() {
  clearInterval(state.camTimer);
  state.camTimer = 0;
  if (state.camStream) {
    state.camStream.getTracks().forEach((track) => {
      try { track.stop(); } catch (err) { /* already stopped */ }
    });
  }
  state.camStream = null;
  state.cameraOn = false;
  TalkShared.cameraFrame = "";
  const video = document.getElementById("talk-self");
  const wrap = document.getElementById("talk-self-wrap");
  const cam = document.getElementById("talk-cam");
  if (video) video.srcObject = null;
  if (wrap) wrap.hidden = true;
  if (cam) {
    cam.setAttribute("aria-pressed", "false");
    cam.textContent = "Camera";
  }
}

function grabFrame() {
  const video = document.getElementById("talk-self");
  if (!video || !video.videoWidth) return "";
  const scale = 640 / Math.max(video.videoWidth, video.videoHeight);
  const w = Math.max(8, Math.round(video.videoWidth * Math.min(1, scale)));
  const h = Math.max(8, Math.round(video.videoHeight * Math.min(1, scale)));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d").drawImage(video, 0, 0, w, h);
  return canvas.toDataURL("image/jpeg", 0.72);
}

async function sendFrame() {
  if (!state.cameraOn || !CHAT_ENDPOINT) return;
  const url = grabFrame();
  if (!url) return;
  TalkShared.cameraFrame = url;
  let description = "";
  try {
    const res = await fetch(CHAT_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: [
          { role: "system", content: (TalkShared.systemPrompt || RULES_IF_FACTS_MISSING) + "\n\nDescribe the attached camera frame in one or two plain sentences for the voice session. No preamble." },
          { role: "user", content: [
            { type: "text", text: "What is in this frame?" },
            { type: "image_url", image_url: { url: url, detail: "low" } },
          ] },
        ],
      }),
    });
    if (!res.ok || !res.body) return;
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    while (true) {
      const step = await reader.read();
      if (step.done) break;
      buf += decoder.decode(step.value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop();
      lines.forEach((line) => {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) return;
        const data = trimmed.slice(5).trim();
        if (!data || data === "[DONE]") return;
        try {
          const json = JSON.parse(data);
          const delta = json.choices && json.choices[0] && json.choices[0].delta;
          if (delta && delta.content) description += delta.content;
        } catch (err) { /* ignore a partial frame */ }
      });
    }
  } catch (err) {
    return;
  }
  description = description.trim();
  if (!description) return;
  const note = "Camera just saw: " + description + " Use this only if it matters. Do not mention the camera unless Brandon asks.";
  TalkShared.history.push({ role: "user", content: note });
  if (state.ws && state.ws.readyState === 1) {
    state.ws.send(JSON.stringify({
      type: "conversation.item.create",
      item: { type: "message", role: "user", content: [{ type: "input_text", text: note }] },
    }));
  }
}

function renderLog() {
  const log = $("#talk-log");
  if (!log) return;
  log.replaceChildren();
  const rows = state.lines.slice(-8);
  if (state.userLive) {
    const last = rows[rows.length - 1];
    if (last && last.user && sameUtterance(last.text, state.userLive)) {
      rows[rows.length - 1] = { who: "Brandon", text: state.userLive, live: true, user: true };
    } else if (state.userSlot == null) {
      rows.push({ who: "Brandon", text: state.userLive, live: true, user: true });
    }
  }
  if (state.assistantLive) rows.push({ who: "Chase's AI", text: state.assistantLive, live: true, user: false });
  rows.forEach((row) => {
    const p = document.createElement("p");
    p.className = "talk-line" + (row.user ? " is-user" : "") + (row.live ? " is-live" : "");
    const who = document.createElement("b");
    who.textContent = row.who;
    p.appendChild(who);
    p.appendChild(document.createTextNode(row.text));
    log.appendChild(p);
  });
  log.scrollTop = log.scrollHeight;
}

function sameUtterance(a, b) {
  const left = String(a || "").trim();
  const right = String(b || "").trim();
  if (!left || !right) return false;
  if (left === right || right.startsWith(left) || left.startsWith(right)) return true;
  const limit = Math.min(left.length, right.length);
  let shared = 0;
  while (shared < limit && left[shared] === right[shared]) shared += 1;
  return shared >= 24;
}

function replaceUserTurn(text) {
  const clean = String(text || "").trim();
  if (!clean) return;
  if (state.userSlot == null) {
    const prev = state.lines[state.lines.length - 1];
    if (prev && prev.user && sameUtterance(prev.text, clean)) {
      state.userSlot = state.lines.length - 1;
      for (let i = TalkShared.history.length - 1; i >= 0; i -= 1) {
        if (TalkShared.history[i] && TalkShared.history[i].role === "user" && typeof TalkShared.history[i].content === "string") {
          state.userHist = i;
          break;
        }
      }
    }
  }
  if (state.userSlot != null && state.lines[state.userSlot] && state.lines[state.userSlot].user) {
    state.lines[state.userSlot].text = clean;
    if (state.userHist != null && TalkShared.history[state.userHist]) TalkShared.history[state.userHist].content = clean;
    TalkShared.look = wantsLook(clean);
    state.userLive = "";
    renderLog();
    if (isExit(clean)) shutdown();
    return;
  }
  commitLine("Brandon", clean, true);
  state.userSlot = state.lines.length - 1;
  state.userHist = TalkShared.history.length - 1;
  state.userLive = "";
}

function liveTranscript(msg) {
  if (!msg) return "";
  if (typeof msg.transcript === "string" && msg.transcript) return msg.transcript;
  if (typeof msg.delta === "string" && msg.delta) {
    const prior = state.userLive || "";
    return prior.endsWith(msg.delta) ? prior : prior + msg.delta;
  }
  return "";
}

function isExit(text) {
  const t = String(text || "").toLowerCase().replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim();
  if (!t || t.split(" ").length > 6) return false;
  return /^(exit|stop|bye|goodbye)(\s|$)/.test(t);
}

function commitLine(who, text, user) {
  const clean = String(text || "").trim();
  if (!clean) return;
  const role = user ? "user" : "assistant";
  const last = TalkShared.history.length ? TalkShared.history[TalkShared.history.length - 1] : null;
  if (last && last.role === role && typeof last.content === "string") {
    const prev = last.content.trim();
    if (prev === clean || clean.startsWith(prev) || prev.startsWith(clean)) {
      if (clean.length >= prev.length) {
        last.content = clean;
        const line = state.lines[state.lines.length - 1];
        if (line && line.user === !!user) line.text = clean;
      }
      renderLog();
      if (user && isExit(clean)) shutdown();
      return;
    }
  }
  state.lines.push({ who, text: clean, user });
  TalkShared.history.push({ role, content: clean });
  if (user) {
    state.heardTurn = true;
    TalkShared.look = wantsLook(clean);
    TalkShared.lookUsed = false;
    const waiting = state.deferred.splice(0);
    waiting.forEach(routeTool);
    if (isExit(clean)) shutdown();
  }
  renderLog();
}

const CAPTURE = params.get("capture") === "1";

function unlockAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!state.ctx) {
    state.ctx = new AC();
    state.playGain = state.ctx.createGain();
    state.outAnalyser = state.ctx.createAnalyser();
    state.outAnalyser.fftSize = 256;
    state.outAnalyser.smoothingTimeConstant = 0.65;
    state.playGain.connect(state.outAnalyser);
    state.outAnalyser.connect(state.ctx.destination);
    if (CAPTURE) {
      state.captureStream = state.ctx.createMediaStreamDestination();
      state.playGain.connect(state.captureStream);
      window.__talkCapture = state.captureStream.stream;
      const proc = state.ctx.createScriptProcessor(4096, 1, 1);
      const dump = [];
      window.__talkSamples = dump;
      proc.onaudioprocess = (event) => {
        dump.push(new Float32Array(event.inputBuffer.getChannelData(0)));
        event.outputBuffer.getChannelData(0).fill(0);
      };
      state.playGain.connect(proc);
      const sink = state.ctx.createGain();
      sink.gain.value = 0;
      proc.connect(sink);
      sink.connect(state.ctx.destination);
      state.captureProc = proc;
    }
    window.__talkRate = state.ctx.sampleRate;
  }
  const buf = state.ctx.createBuffer(1, 8, state.ctx.sampleRate);
  const src = state.ctx.createBufferSource();
  src.buffer = buf;
  src.connect(state.ctx.destination);
  try { src.start(0); } catch (err) { /* already started */ }
  const resume = state.ctx.resume();
  if (resume && typeof resume.catch === "function") resume.catch(() => {});
  return state.ctx;
}

function unlockTts() {
  if (!window.speechSynthesis) return;
  try {
    const blip = new SpeechSynthesisUtterance(" ");
    blip.volume = 0;
    window.speechSynthesis.speak(blip);
  } catch (err) { /* tts locked */ }
}

function armAudio() {
  unlockAudio();
  unlockTts();
}

function sayAloud(text) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean || !window.speechSynthesis) return;
  try { window.speechSynthesis.cancel(); } catch (err) { /* none playing */ }
  const utterance = new SpeechSynthesisUtterance(clean.slice(0, 420));
  utterance.rate = 1;
  window.speechSynthesis.speak(utterance);
}

function voiceFallback(message) {
  if (state.voiceDown || state.ended) return;
  state.voiceDown = true;
  TalkShared.voiceDown = true;
  clearTimeout(state.audioWatch);
  try { if (state.ws) state.ws.close(); } catch (err) { /* already closed */ }
  stopPlayback();
  setStatus(message);
  setPane("chat");
  sayAloud(message);
}

function pauseTour() {
  if (window.AliveTour && window.AliveTour.playing()) {
    window.AliveTour.pause();
    return;
  }
  ["tour-audio", "tour-audio-b"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    try { el.pause(); } catch (err) { /* already quiet */ }
  });
}

function quietForTour() {
  state.tourQuiet = true;
  stopPlayback();
  if (state.ws && state.ws.readyState === 1) {
    try { state.ws.send(JSON.stringify({ type: "response.cancel" })); } catch (err) { /* already quiet */ }
  }
}

function startTourFromAgent() {
  quietForTour();
  minimizePanel();
  if (window.AliveTour) window.AliveTour.start();
  syncTourBubble();
}

function onLaunch() {
  if (document.documentElement.classList.contains("talk-min")) {
    pauseTour();
    state.tourQuiet = false;
    openSheet();
    return;
  }
  pauseTour();
  state.tourQuiet = false;
  const sheet = $(".talk-sheet");
  if (sheet && !sheet.hidden) return;
  if (state.mode === "fallback" || !endpointReady()) {
    if (PREVIEW) {
      openPreview();
      return;
    }
    openSheet();
    setStatus(FALLBACK_TEXT);
    const end = $("#talk-end");
    if (end) end.textContent = "Close";
    return;
  }
  if (state.mode === "live" || state.mode === "connecting") {
    openSheet();
    return;
  }
  if (PREVIEW) {
    openPreview();
    return;
  }
  openSheet();
  setPane("chat");
  setStatus("Tap Talk to speak. Chat does not use the mic.");
}

function startVoice() {
  if (PREVIEW || state.mode === "live" || state.mode === "connecting" || state.mode === "fallback") return;
  if (!endpointReady()) {
    setStatus(FALLBACK_TEXT);
    return;
  }
  pauseTour();
  openSheet();
  setPane("talk");
  setStatus("Connecting");
  state.heardAgent = false;
  state.voiceDown = false;
  state.socketOpen = false;
  TalkShared.voiceDown = false;
  clearTimeout(state.audioWatch);
  clearTimeout(state.connectWatch);
  state.mode = "connecting";
  state.ended = false;
  unlockAudio();
  const mic = navigator.mediaDevices && navigator.mediaDevices.getUserMedia
    ? navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      }).then((stream) => {
        state.stream = stream;
        return stream;
      })
    : Promise.reject(new Error("mic"));
  const token = fetchToken();
  const facts = loadFacts();
  Promise.all([mic, token, facts]).then(([stream, secret, instructions]) => {
    if (state.ended) {
      stopStream(stream);
      return;
    }
    if (!stream) throw new Error("mic");
    wireMic(stream);
    connectSocket(secret, instructions);
  }).catch((err) => {
    stopStream(state.stream);
    state.stream = null;
    if (state.ended) return;
    if (err && (err.name === "NotAllowedError" || err.name === "NotFoundError")) {
      setStatus(CANT_HEAR);
      dbg("mic", err.name);
      $("#talk-end").textContent = "Close";
      state.mode = "ready";
      return;
    }
    if (String(err && err.message) === "mic") {
      setStatus(CANT_HEAR);
      $("#talk-end").textContent = "Close";
      state.mode = "ready";
      return;
    }
    setFallback();
  });
}

function openPreview() {
  state.mode = "preview";
  state.lines = [
    { who: "Chase's AI", text: "Hey Brandon. I'm Chase's AI. Chase is co-captain with you on building your AI sales ship. Ask me about the plan.", user: false },
    { who: "Brandon", text: "What does it cost?", user: true },
    { who: "Chase's AI", text: "It's a twenty-five thousand partnership. Ten thousand month one, ten thousand month two, five thousand month three. We build it in your system and run it with you the whole way.", user: false },
  ];
  state.userLive = "";
  state.assistantLive = "";
  openSheet();
  setStatus("Listening");
  renderLog();
  previewMotion();
}

function previewMotion() {
  const bars = [...document.querySelectorAll("#talk-bars i")];
  let n = 0;
  const tick = () => {
    if (state.mode !== "preview") return;
    n += 1;
    bars.forEach((bar, i) => {
      const h = 6 + Math.abs(Math.sin((n + i * 3) / 5)) * 26;
      bar.style.height = h.toFixed(1) + "px";
    });
    state.previewRaf = requestAnimationFrame(tick);
  };
  state.previewRaf = requestAnimationFrame(tick);
}

async function fetchToken() {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(TOKEN_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error("token");
    const data = await res.json();
    const value = data && typeof data.value === "string" && data.value
      ? data.value
      : data && data.client_secret && typeof data.client_secret.value === "string" && data.client_secret.value
        ? data.client_secret.value
        : data && typeof data.token === "string" && data.token
          ? data.token
          : "";
    if (!value) throw new Error("token");
    return Object.assign({}, data, { value: value });
  } finally {
    clearTimeout(timer);
  }
}

async function loadFacts() {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  let facts = "";
  let kb = null;
  let mediaItems = [];
  try {
    const factsUrl = new URL("agent/facts.md", document.baseURI).href;
    const kbUrl = new URL("agent/kb.json", document.baseURI).href;
    const mediaUrl = new URL("assets/agent-media.json", document.baseURI).href;
    const [factsRes, kbRes, mediaRes] = await Promise.all([
      fetch(factsUrl, { cache: "no-store", signal: ctrl.signal }),
      fetch(kbUrl, { cache: "no-store" }).catch(() => null),
      fetch(mediaUrl, { cache: "no-store" }).catch(() => null),
    ]);
    if (factsRes && factsRes.ok) facts = (await factsRes.text()).trim();
    if (kbRes && kbRes.ok) {
      try { kb = await kbRes.json(); } catch (err) { kb = null; }
    }
    if (mediaRes && mediaRes.ok) {
      try {
        const media = await mediaRes.json();
        mediaItems = Array.isArray(media.items) ? media.items : [];
      } catch (err) { mediaItems = []; }
    }
  } catch (err) {
    facts = "";
  } finally {
    clearTimeout(timer);
  }
  TalkShared.mediaItems = mediaItems;
  TalkShared.corpus = (facts || "") + "\n" + JSON.stringify(kb || {});
  const prompt = buildSystemPrompt(facts, kb, mediaItems);
  TalkShared.systemPrompt = prompt;
  if (state.ws && state.ws.readyState === 1 && state.sessionReady) {
    try {
      state.ws.send(JSON.stringify({ type: "session.update", session: voiceSession(prompt) }));
    } catch (err) { /* keep the current session */ }
  }
  return prompt;
}

function onMicChunk(float32, rate) {
  if (state.ended || state.pane === "chat" || !float32 || !float32.length) return;
  enqueue(floatTo16(downsample(float32, rate, SAMPLE_RATE)));
}

async function wireMic(stream) {
  const ctx = state.ctx;
  if (!ctx) return;
  if (ctx.state !== "running") {
    const resume = ctx.resume();
    if (resume && typeof resume.then === "function") await resume.catch(() => {});
  }
  const tracks = stream.getAudioTracks();
  dbg("mic", "tracks " + tracks.length + " rate " + ctx.sampleRate + " state " + ctx.state);
  tracks.forEach((track) => {
    track.onmute = () => setStatus(CANT_HEAR);
    track.onended = () => setStatus(CANT_HEAR);
    if (track.muted) setStatus(CANT_HEAR);
  });
  if (!tracks.length) {
    setStatus(CANT_HEAR);
    return;
  }
  const source = ctx.createMediaStreamSource(stream);
  state.micAnalyser = ctx.createAnalyser();
  state.micAnalyser.fftSize = 512;
  state.micAnalyser.smoothingTimeConstant = 0.45;
  source.connect(state.micAnalyser);
  const keep = ctx.createGain();
  keep.gain.value = 0.00001;
  state.micAnalyser.connect(keep);
  keep.connect(ctx.destination);
  state.micKeep = keep;
  const worklet = `
    class TalkMic extends AudioWorkletProcessor {
      process(inputs) {
        const channel = inputs[0] && inputs[0][0];
        if (channel) this.port.postMessage(channel.slice(0));
        return true;
      }
    }
    registerProcessor("talk-mic", TalkMic);
  `;
  try {
    const url = URL.createObjectURL(new Blob([worklet], { type: "text/javascript" }));
    await ctx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    const node = new AudioWorkletNode(ctx, "talk-mic");
    node.port.onmessage = (event) => onMicChunk(event.data, ctx.sampleRate);
    source.connect(node);
    node.connect(keep);
    state.processor = node;
    dbg("mic", "worklet");
    return;
  } catch (err) {
    dbg("mic", "worklet failed");
  }
  if (typeof ctx.createScriptProcessor !== "function") return;
  const processor = ctx.createScriptProcessor(4096, 1, 1);
  processor.onaudioprocess = (event) => {
    event.outputBuffer.getChannelData(0).fill(0);
    onMicChunk(event.inputBuffer.getChannelData(0), ctx.sampleRate);
  };
  source.connect(processor);
  processor.connect(keep);
  state.processor = processor;
  dbg("mic", "script-processor");
}

function downsample(input, inRate, outRate) {
  if (!inRate || inRate === outRate) return input;
  const ratio = inRate / outRate;
  const length = Math.floor(input.length / ratio);
  const out = new Float32Array(length);
  for (let i = 0; i < length; i += 1) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let j = start; j < end; j += 1) sum += input[j];
    out[i] = sum / Math.max(1, end - start);
  }
  return out;
}

function floatTo16(samples) {
  const out = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i += 1) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
}

function enqueue(int16) {
  if (state.mediaHold || state.tourQuiet) return;
  for (let i = 0; i < int16.length; i += 1) state.pending.push(int16[i]);
  const max = SAMPLE_RATE * 2;
  if (!state.sessionReady) {
    if (state.pending.length > max) state.pending.splice(0, state.pending.length - max);
    return;
  }
  flushPending();
}

function flushPending() {
  const frame = SAMPLE_RATE / 10;
  while (state.pending.length >= frame) {
    const slice = state.pending.splice(0, frame);
    sendPcm(Int16Array.from(slice));
  }
}

function pcmToB64(int16) {
  const bytes = new Uint8Array(int16.buffer, int16.byteOffset, int16.byteLength);
  let binary = "";
  const stride = 0x8000;
  for (let i = 0; i < bytes.length; i += stride) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + stride));
  }
  return btoa(binary);
}

function sendPcm(int16) {
  if (!state.ws || state.ws.readyState !== 1 || !state.sessionReady) return;
  state.appends += 1;
  if (DEBUG && state.appends % 10 === 1) dbg("append", String(state.appends));
  state.ws.send(JSON.stringify({
    type: "input_audio_buffer.append",
    audio: pcmToB64(int16),
  }));
}

function historyText(content) {
  if (typeof content === "string") return content.trim();
  if (!Array.isArray(content)) return "";
  return content.map((part) => (part && part.type === "text" ? part.text : "")).join(" ").trim();
}

function voiceTools() {
  const list = Array.isArray(TalkShared.tools) ? TalkShared.tools : [];
  return list.map((tool) => {
    if (!tool || typeof tool !== "object") return null;
    const fn = tool.function && tool.type === "function" ? tool.function : tool;
    if (!fn.name) return null;
    return {
      type: "function",
      name: fn.name,
      description: fn.description || "",
      parameters: fn.parameters || { type: "object", properties: {} },
    };
  }).filter(Boolean);
}

function voiceSession(instructions) {
  const session = {
    voice: VOICE,
    instructions: instructions || TalkShared.systemPrompt || RULES_IF_FACTS_MISSING,
    turn_detection: { type: "server_vad", threshold: 0.5, silence_duration_ms: 600 },
    audio: {
      input: {
        format: { type: "audio/pcm", rate: SAMPLE_RATE },
        transcription: {
          model: "grok-transcribe",
          language_hint: "en",
          keyterms: ["ALIVE", "Las Colinas", "Southlake", "Plano", "Brandon Hartsell", "Jamie", "Revboo", "GoHighLevel", "CAIO"],
        },
      },
      output: { format: { type: "audio/pcm", rate: SAMPLE_RATE } },
    },
    replace: {
      CAIO: "chief A I officer",
      Revboo: "Rev boo",
      n8n: "n eight n",
      EDDM: "E D D M",
    },
  };
  const tools = voiceTools();
  if (tools.length) session.tools = tools;
  return session;
}

function seedHistory() {
  (TalkShared.history || []).forEach((item) => {
    if (!item || (item.role !== "user" && item.role !== "assistant")) return;
    const text = historyText(item.content);
    if (!text || !state.ws || state.ws.readyState !== 1) return;
    state.ws.send(JSON.stringify({
      type: "conversation.item.create",
      item: {
        type: "message",
        role: item.role,
        content: [{ type: item.role === "assistant" ? "output_text" : "input_text", text }],
      },
    }));
  });
}

const MOVE_TOOLS = { show_section: 1, play_video: 1, open_page: 1, show_media: 1, show_infographic: 1, start_tour: 1 };
let toolQueue = [];
let toolTimer = 0;
function rejectMove(msg) {
  answerTool(msg, { ok: false, error: "Stay put. The visitor did not ask to see something. Do not scroll." });
}
function routeTool(msg) {
  const name = msg && msg.name;
  if (MOVE_TOOLS[name] && !state.heardTurn) {
    state.deferred.push(msg);
    dbg("tool-wait", name || "");
    return;
  }
  if (MOVE_TOOLS[name] && !TalkShared.look) {
    rejectMove(msg);
    return;
  }
  toolQueue.push(msg);
  clearTimeout(toolTimer);
  toolTimer = setTimeout(flushTools, 40);
}
function answerTool(msg, result) {
  TalkShared.history.push({ role: "tool", name: (msg && msg.name) || "", content: JSON.stringify(result) });
  if (!state.ws || state.ws.readyState !== 1 || state.ended) return;
  state.ws.send(JSON.stringify({
    type: "conversation.item.create",
    item: { type: "function_call_output", call_id: msg.call_id, output: JSON.stringify(result) },
  }));
  state.ws.send(JSON.stringify({ type: "response.create" }));
}

async function flushTools() {
  const batch = toolQueue.splice(0);
  for (let i = 0; i < batch.length; i += 1) {
    const msg = batch[i];
    const name = msg && msg.name;
    let args = {};
    try { args = JSON.parse((msg && msg.arguments) || "{}"); } catch (err) { args = {}; }
    const handler = TalkShared.handlers && name && TalkShared.handlers[name];
    let result;
    try {
      result = handler ? await handler(args) : { ok: false, error: "no handler" };
    } catch (err) {
      result = { ok: false, error: "tool failed" };
    }
    TalkShared.history.push({ role: "tool", name: name || "", content: JSON.stringify(result == null ? {} : result) });
    if (!state.ws || state.ws.readyState !== 1 || state.ended) continue;
    state.ws.send(JSON.stringify({
      type: "conversation.item.create",
      item: {
        type: "function_call_output",
        call_id: msg.call_id,
        output: JSON.stringify(result == null ? {} : result),
      },
    }));
  }
  if (state.mediaHold || state.tourQuiet) return;
  if (state.ws && state.ws.readyState === 1 && !state.ended) {
    state.ws.send(JSON.stringify({ type: "response.create" }));
  }
}

function connectSocket(secret, instructions) {
  let ws;
  try {
    ws = new WebSocket(REALTIME_URL, ["xai-client-secret." + secret.value]);
  } catch {
    setFallback();
    return;
  }
  state.ws = ws;
  ws.binaryType = "arraybuffer";
  clearTimeout(state.connectWatch);
  state.connectWatch = setTimeout(() => {
    if (!state.socketOpen && !state.heardAgent && !state.ended && state.mode !== "fallback") {
      voiceFallback("The voice connection failed. Switching to chat so you still hear a reply.");
    }
  }, 12000);
  const fail = () => {
    if (!state.ended && !state.heardAgent) {
      voiceFallback("The voice connection failed. Switching to chat so you still hear a reply.");
    }
  };
  const openTimer = setTimeout(fail, 12000);
  ws.onerror = fail;
  ws.onclose = () => {
    clearTimeout(openTimer);
    if (!state.ended && !state.heardAgent && !state.voiceDown) {
      voiceFallback("The voice connection dropped. Switching to chat so you still hear a reply.");
      return;
    }
    if (!state.ended && state.mode === "live") {
      setStatus("The voice connection dropped.");
      $("#talk-end").textContent = "Close";
      cleanupAudio();
    }
  };
  ws.onopen = () => {
    state.socketOpen = true;
    clearTimeout(state.connectWatch);
    dbg("socket", "open");
    ws.send(JSON.stringify({ type: "session.update", session: voiceSession(instructions) }));
    clearTimeout(state.audioWatch);
    state.audioWatch = setTimeout(() => {
      if (!state.heardAgent && !state.ended) {
        voiceFallback("No voice audio yet. Switching to chat so you still hear a reply.");
      }
    }, 4000);
  };
  ws.onmessage = (event) => {
    if (state.ended) return;
    if (event.data instanceof ArrayBuffer) {
      playPcm(new Int16Array(event.data));
      return;
    }
    let msg;
    try { msg = JSON.parse(event.data); } catch { return; }
    handleEvent(msg, secret, openTimer);
  };
}

function handleEvent(msg, secret, openTimer) {
  const type = msg && msg.type;
  if (type === "session.created" || type === "session.updated") {
    clearTimeout(openTimer);
    const becameReady = !state.sessionReady;
    state.sessionReady = true;
    state.mode = "live";
    setStatus("Listening");
    if (becameReady) flushPending();
    dbg(type, "ready");
    startMeter();
    armLimit(secret);
    if (!state.greeted) {
      state.greeted = true;
      seedHistory();
      const prior = TalkShared.history.some((item) => item && (item.role === "user" || item.role === "assistant"));
      if (!prior) {
        state.ws.send(JSON.stringify({
          type: "response.create",
          response: {
            instructions: "Greet Brandon in one or two short sentences. Do not call any tools. Do not scroll. Do not lead with the dollar amounts. Do not say hand off, handover, or 30-day. Say this spirit: Hey Brandon, I'm Chase's AI. Chase is co-captain with you on building your AI sales ship. Ask me anything about the plan. Fair warning, I don't do discounts.",
          },
        }));
      }
    }
    return;
  }
  if (type === "response.function_call_arguments.done") {
    routeTool(msg);
    return;
  }
  if (type === "input_audio_buffer.speech_started") {
    if (state.micLevel > 0.07) stopPlayback();
    state.heardTurn = false;
    const lastLine = state.lines[state.lines.length - 1];
    if (!lastLine || !lastLine.user) {
      state.userSlot = null;
      state.userHist = null;
      state.userLive = "";
    }
    setStatus("Listening");
    dbg("speech_started", "");
    return;
  }
  if (type === "input_audio_buffer.speech_stopped") {
    if (!state.sources.size) setStatus("Thinking");
    dbg("speech_stopped", "");
    return;
  }
  if (type === "conversation.item.input_audio_transcription.updated") {
    const text = liveTranscript(msg);
    if (!text) return;
    state.userLive = text;
    if (state.userSlot != null) replaceUserTurn(text);
    else renderLog();
    return;
  }
  if (type === "conversation.item.input_audio_transcription.completed") {
    replaceUserTurn(textOf(msg) || liveTranscript(msg) || state.userLive);
    return;
  }
  if (type === "response.output_audio.delta" || type === "response.audio.delta") {
    if (state.mediaHold) return;
    setStatus("Speaking");
    const b64 = msg.delta || msg.audio;
    if (typeof b64 === "string" && b64) playPcm(b64ToPcm(b64));
    return;
  }
  if (type === "response.output_audio_transcript.delta" || type === "response.audio_transcript.delta") {
    state.assistantLive += msg.delta || "";
    renderLog();
    return;
  }
  if (type === "response.output_audio_transcript.done" || type === "response.audio_transcript.done") {
    commitLine("Chase's AI", textOf(msg) || state.assistantLive, false);
    state.assistantLive = "";
    renderLog();
    return;
  }
  if (type === "response.done") {
    if (state.assistantLive) {
      commitLine("Chase's AI", state.assistantLive, false);
      state.assistantLive = "";
      renderLog();
    }
    if (state.mode === "live" && !state.sources.size && !state.mediaHold) setStatus("Listening");
    return;
  }
  if (type === "error") {
    const detail = msg.error && (msg.error.message || msg.error.code || "");
    dbg("error", String(detail));
    if (/auth|unauthor|token|secret|permission/i.test(String(detail)) && state.mode === "connecting") {
      clearTimeout(openTimer);
      setFallback();
    }
  }
}

function textOf(msg) {
  if (!msg) return "";
  if (typeof msg.transcript === "string") return msg.transcript;
  if (typeof msg.delta === "string" && /completed|done/.test(msg.type || "")) return msg.delta;
  return "";
}

function b64ToPcm(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Int16Array(bytes.buffer);
}

function resamplePcm(int16, inRate, outRate) {
  const input = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i += 1) input[i] = int16[i] / 32768;
  if (!outRate || inRate === outRate) return input;
  const outLen = Math.max(1, Math.round(input.length * outRate / inRate));
  const out = new Float32Array(outLen);
  const step = inRate / outRate;
  for (let i = 0; i < outLen; i += 1) {
    const pos = i * step;
    const i0 = Math.floor(pos);
    const i1 = Math.min(input.length - 1, i0 + 1);
    const frac = pos - i0;
    out[i] = input[i0] * (1 - frac) + input[i1] * frac;
  }
  return out;
}

function playPcm(int16) {
  if (state.mediaHold || state.tourQuiet) return;
  const ctx = state.ctx;
  if (!ctx || !int16 || !int16.length) return;
  if (ctx.state === "suspended") {
    const resume = ctx.resume();
    if (resume && typeof resume.catch === "function") resume.catch(() => {});
  }
  if (!state.playQueue) state.playQueue = [];
  state.playQueue.push(resamplePcm(int16, SAMPLE_RATE, ctx.sampleRate));
  schedulePlayback();
  state.heardAgent = true;
  clearTimeout(state.audioWatch);
  setStatus("Speaking");
}

function schedulePlayback() {
  const ctx = state.ctx;
  if (!ctx || !state.playQueue || !state.playQueue.length) return;
  const queued = state.playQueue;
  state.playQueue = [];
  let total = 0;
  queued.forEach((chunk) => { total += chunk.length; });
  const merged = new Float32Array(total);
  let offset = 0;
  queued.forEach((chunk) => {
    merged.set(chunk, offset);
    offset += chunk.length;
  });
  const buffer = ctx.createBuffer(1, merged.length, ctx.sampleRate);
  buffer.copyToChannel(merged, 0);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.connect(state.playGain);
  const now = ctx.currentTime;
  if (state.playAt < now + 0.02) state.playAt = now + 0.03;
  try {
    src.start(state.playAt);
  } catch (err) {
    return;
  }
  state.playAt += buffer.duration;
  state.sources.add(src);
  src.onended = () => {
    state.sources.delete(src);
    if (!state.sources.size && state.playQueue && state.playQueue.length) schedulePlayback();
    else if (!state.sources.size && state.mode === "live") setStatus("Listening");
  };
}

function stopPlayback() {
  state.playQueue = [];
  state.playAt = 0;
  state.sources.forEach((src) => {
    try { src.stop(); } catch (err) { /* already stopped */ }
  });
  state.sources.clear();
}

function startMeter() {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const bars = [...document.querySelectorAll("#talk-bars i")];
  const orb = document.getElementById("talk-dock");
  const data = new Uint8Array(state.analyser ? state.analyser.fftSize : 0);
  cancelAnimationFrame(state.raf);
  const tick = () => {
    if (state.ended || state.mode !== "live") return;
    if (state.analyser && !reduce) {
      state.analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i += 1) {
        const v = (data[i] - 128) / 128;
        sum += v * v;
      }
      const level = Math.min(1, Math.sqrt(sum / data.length) * 4);
      if (orb) orb.dataset.level = level.toFixed(2);
      bars.forEach((bar, i) => {
        const sample = data[(i * 8) % data.length] || 128;
        const h = 6 + Math.min(1, Math.abs(sample - 128) / 40) * 28;
        bar.style.height = h.toFixed(1) + "px";
      });
    }
    state.raf = requestAnimationFrame(tick);
  };
  state.raf = requestAnimationFrame(tick);
}

function armLimit(secret) {
  clearTimeout(state.limitTimer);
  let ms = (Number(secret.session_limit_seconds) || 600) * 1000;
  if (typeof secret.expires_at === "number") {
    const until = secret.expires_at * 1000 - Date.now();
    if (until > 15000) ms = Math.min(ms, until);
  }
  state.limitTimer = setTimeout(() => endCall("time"), ms);
}

function stopStream(stream) {
  if (!stream) return;
  stream.getTracks().forEach((track) => {
    try { track.stop(); } catch (err) { /* already stopped */ }
  });
}

function cleanupAudio() {
  cancelAnimationFrame(state.raf);
  clearTimeout(state.limitTimer);
  stopPlayback();
  state.pending = [];
  state.sessionReady = false;
  if (state.processor) {
    try { state.processor.disconnect(); } catch (err) { /* already gone */ }
    state.processor.onaudioprocess = null;
    state.processor = null;
  }
  stopStream(state.stream);
  state.stream = null;
  if (state.ws && state.ws.readyState < 2) {
    try { state.ws.close(); } catch (err) { /* already closing */ }
  }
  state.ws = null;
  state.greeted = false;
}

function endCall(why) {
  stopCamera();
  if (state.mode === "preview") {
    cancelAnimationFrame(state.previewRaf);
    closeSheet();
    setReady();
    return;
  }
  const wasLive = state.mode === "live" || state.mode === "connecting";
  state.ended = true;
  cleanupAudio();
  if (state.mode === "fallback") {
    closeSheet();
    return;
  }
  if (why === "time" && wasLive) {
    setStatus("Ten minutes is the cap on this call. Text Chase to keep going.");
    const end = $("#talk-end");
    if (end) end.textContent = "Close";
    state.mode = "ready";
    state.ended = false;
    return;
  }
  closeSheet();
  if (state.mode !== "fallback") setReady();
  state.ended = false;
  const end = $("#talk-end");
  if (end) end.textContent = "End call";
}

try {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount, { once: true });
  } else {
    mount();
  }
} catch (err) {
  /* The plan page must keep working if this file fails. */
}
})();
