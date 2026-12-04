/* Chat mode for the ALIVE pitch. Voice code mounts this with TalkChat.mount.
   Standalone: if TalkShared is missing, a stub is created so tools and chat still run. */
(function () {
  const TOOL_NAMES = ["show_section", "play_video", "open_page", "list_items", "show_media", "show_infographic", "start_tour"];
  const OFFLINE = "The agent is offline. Text Chase at chase@myinfinite.ai.";
  const scriptSrc = document.currentScript && document.currentScript.src;

  let kb = null;
  let mediaItems = [];
  let mountApi = "";
  let ui = null;
  let busy = false;

  function ensureShared() {
    if (!window.TalkShared) {
      window.TalkShared = { apiBase: "", history: [], systemPrompt: "", tools: [], handlers: {} };
    }
    const shared = window.TalkShared;
    if (!Array.isArray(shared.history)) shared.history = [];
    if (!Array.isArray(shared.tools)) shared.tools = [];
    if (!shared.handlers || typeof shared.handlers !== "object") shared.handlers = {};
    return shared;
  }

  function currentPage() {
    const name = (location.pathname || "").split("/").pop();
    return name || "index.html";
  }

  function allowMove() {
    const shared = window.TalkShared;
    if (!shared || shared.look !== true || shared.lookUsed) return false;
    shared.lookUsed = true;
    return true;
  }

  function showSection(args) {
    if (!allowMove()) {
      return { ok: false, error: "Stay put. The visitor did not just ask to see one thing." };
    }
    const id = String((args && args.id) || "").replace(/^#/, "");
    const el = id && document.getElementById(id);
    if (el) {
      const top = el.getBoundingClientRect().top + window.scrollY - 72;
      window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
      const token = String(Date.now());
      el.dataset.talkGlow = token;
      el.classList.add("talk-glow");
      setTimeout(function () {
        if (el.dataset.talkGlow === token) {
          el.classList.remove("talk-glow");
          delete el.dataset.talkGlow;
        }
      }, 2000);
      return { ok: true, id: id, page: currentPage() };
    }
    const hit = kb && kb.sections && kb.sections.find(function (s) { return s.id === id; });
    if (hit && hit.page && currentPage() !== hit.page) {
      return { ok: false, error: "That section is on another page. Describe it in words instead." };
    }
    return { ok: false, error: "Unknown section", id: id };
  }

  function closeLightbox() {
    const lb = document.getElementById("talk-lb");
    if (!lb) return;
    const video = lb.querySelector("video");
    if (video) {
      video.pause();
      video.removeAttribute("src");
      video.load();
    }
    lb.remove();
  }

  function playVideo(args) {
    if (!allowMove()) {
      return { ok: false, error: "Stay put. The visitor did not just ask to see a video." };
    }
    const path = String((args && args.path) || "");
    const item = mediaItems.find(function (entry) { return entry && (entry.src === path || entry.id === path); });
    if (item && window.TalkShared && typeof window.TalkShared.presentMedia === "function") {
      return window.TalkShared.presentMedia(item);
    }
    closeLightbox();
    const lb = document.createElement("div");
    lb.id = "talk-lb";
    lb.className = "talk-lb";
    lb.setAttribute("role", "dialog");
    lb.setAttribute("aria-modal", "true");
    lb.setAttribute("aria-label", "Video");
    const close = document.createElement("button");
    close.type = "button";
    close.className = "talk-lb-x";
    close.setAttribute("aria-label", "Close");
    close.textContent = "×";
    const video = document.createElement("video");
    video.controls = true;
    video.playsInline = true;
    video.setAttribute("controls", "");
    video.setAttribute("playsinline", "");
    video.src = path;
    lb.appendChild(close);
    lb.appendChild(video);
    close.addEventListener("click", closeLightbox);
    lb.addEventListener("click", function (e) { if (e.target === lb) closeLightbox(); });
    document.body.appendChild(lb);
    video.play().catch(function () {});
    return { ok: true, path: path };
  }

  function openPage(args) {
    const page = args && (args.page === "index.html" || args.page === "plan.html") ? args.page : "";
    if (!page) return { ok: false, error: "page must be index.html or plan.html" };
    return { ok: false, error: "Stay on this page. Describe it in words. Do not scroll." };
  }

  function numberTokens(text) {
    const found = String(text || "").match(/\d[\d,]*(?:\.\d+)?/g) || [];
    return found.map(function (n) { return n.replace(/,/g, ""); });
  }

  function allowedNumbers() {
    const shared = window.TalkShared || {};
    const corpus = String(shared.corpus || "") + "\n" + JSON.stringify(kb || {});
    const set = {};
    numberTokens(corpus).forEach(function (n) { set[n] = true; });
    return set;
  }

  function showMedia(args) {
    if (!allowMove()) {
      return { ok: false, error: "Stay put. The visitor did not just ask to see one thing." };
    }
    const id = String((args && args.id) || "");
    const item = mediaItems.find(function (entry) { return entry && entry.id === id; });
    if (!item) return { ok: false, error: "Unknown media id. Use an id from the media list." };
    const present = window.TalkShared && window.TalkShared.presentMedia;
    if (typeof present !== "function") return { ok: false, error: "The media slot is not ready." };
    return present(item);
  }

  function showInfographic(args) {
    if (!allowMove()) {
      return { ok: false, error: "Stay put. The visitor did not just ask to see one thing." };
    }
    const title = String((args && args.title) || "").replace(/<[^>]+>/g, "").trim();
    const raw = Array.isArray(args && args.items) ? args.items : [];
    const items = raw.map(function (item) {
      return {
        label: String(item && item.label || "").replace(/<[^>]+>/g, "").trim().slice(0, 80),
        detail: String(item && item.detail || "").replace(/<[^>]+>/g, "").trim().slice(0, 160),
      };
    }).filter(function (item) { return item.label && item.detail; }).slice(0, 6);
    if (!title || items.length < 3) {
      return { ok: false, error: "Need a title and 3 to 6 items that already appear in the knowledge." };
    }
    const blob = [title ].concat(items.map(function (item) { return item.label + " " + item.detail; })).join(" ");
    const allowed = allowedNumbers();
    const bad = numberTokens(blob).filter(function (n) { return !allowed[n]; });
    if (bad.length) {
      return { ok: false, error: "Those numbers are not in the knowledge: " + bad.join(", ") + ". Leave them out. Do not invent a figure." };
    }
    const present = window.TalkShared && window.TalkShared.presentInfographic;
    if (typeof present !== "function") return { ok: false, error: "The card slot is not ready." };
    return present({ title: title.slice(0, 80), items: items });
  }

  function startTour() {
    if (!allowMove()) {
      return { ok: false, error: "Stay put. The visitor did not just ask for the walkthrough." };
    }
    const start = window.TalkShared && window.TalkShared.startTour;
    if (typeof start !== "function") return { ok: false, error: "The walkthrough is not on this page." };
    start();
    return { ok: true, quiet: true };
  }

  function listItems(args) {
    const type = args && args.type;
    if (!kb) return { ok: false, error: "Knowledge base is still loading" };
    const items = type === "sections" ? kb.sections : type === "videos" ? kb.videos : type === "images" ? kb.images : null;
    if (!items) return { ok: false, error: "type must be sections, videos, or images" };
    return { ok: true, type: type, items: items };
  }

  function toolDefs() {
    const page = currentPage();
    const ids = kb && kb.sections ? Array.from(new Set(kb.sections.filter(function (s) { return s.page === page; }).map(function (s) { return s.id; }))) : [];
    const paths = kb && kb.videos ? Array.from(new Set(kb.videos.map(function (v) { return v.path; }))) : [];
    const mediaIds = mediaItems.map(function (item) { return item.id; }).filter(Boolean);
    const idProp = { type: "string", description: "Section id from the pitch knowledge base" };
    const pathProp = { type: "string", description: "Video path from the pitch knowledge base" };
    if (ids.length) idProp.enum = ids;
    if (paths.length) pathProp.enum = paths;
    return [
      {
        type: "function",
        function: {
          name: "show_section",
          description: "Scroll once, smoothly, to one section on THIS page, and only when the visitor just asked to see it. Do not call this because you mentioned the section. Do not use an id from another page. Valid ids on this page: " + ids.join(", "),
          parameters: { type: "object", properties: { id: idProp }, required: ["id"] }
        }
      },
      {
        type: "function",
        function: {
          name: "play_video",
          description: "Open a lightbox and play a pitch video with controls and playsinline. Valid paths: " + paths.join(", "),
          parameters: { type: "object", properties: { path: pathProp }, required: ["path"] }
        }
      },
      {
        type: "function",
        function: {
          name: "open_page",
          description: "Stay on this page. Scroll to the top if the page argument is the current page. Never navigate away. If they ask for the other page, describe it in words.",
          parameters: {
            type: "object",
            properties: { page: { type: "string", description: "index.html or plan.html", enum: ["index.html", "plan.html"] } },
            required: ["page"]
          }
        }
      },
      {
        type: "function",
        function: {
          name: "show_media",
          description: "Pull up one real asset in the panel, or scroll when the id is a section. Only when he just asked to see it. Ad request uses ad-a unless he names another ad. Dashboard uses shot-kpis. Pricing uses pricing. Pillars uses pillars. Ids: " + mediaIds.join(", "),
          parameters: {
            type: "object",
            properties: { id: { type: "string", description: "Media id", enum: mediaIds.length ? mediaIds : undefined } },
            required: ["id"]
          }
        }
      },
      {
        type: "function",
        function: {
          name: "show_infographic",
          description: "Draw a branded card in the panel from knowledge you already have. Title plus 3 to 6 items. Every number must already be in the knowledge. Never invent a count, price, or date. Month one of the partnership is build the system. Never write map and scaffold, or scaffold.",
          parameters: {
            type: "object",
            properties: {
              title: { type: "string" },
              items: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    label: { type: "string" },
                    detail: { type: "string" }
                  },
                  required: ["label", "detail"]
                }
              }
            },
            required: ["title", "items"]
          }
        }
      },
      {
        type: "function",
        function: {
          name: "start_tour",
          description: "Start the page walkthrough and stop talking. Only when the visitor just asked to be walked through it, or to play the walkthrough.",
          parameters: { type: "object", properties: {} }
        }
      },
      {
        type: "function",
        function: {
          name: "list_items",
          description: "Return sections, videos, or images from the pitch knowledge base.",
          parameters: {
            type: "object",
            properties: { type: { type: "string", description: "sections, videos, or images", enum: ["sections", "videos", "images"] } },
            required: ["type"]
          }
        }
      }
    ];
  }

  function attach() {
    const shared = ensureShared();
    shared.handlers.show_section = showSection;
    shared.handlers.play_video = playVideo;
    shared.handlers.open_page = openPage;
    shared.handlers.list_items = listItems;
    shared.handlers.show_media = showMedia;
    shared.handlers.show_infographic = showInfographic;
    shared.handlers.start_tour = startTour;
    if (!kb) return;
    const names = new Set(TOOL_NAMES);
    const keep = shared.tools.filter(function (t) { return !t || !t.function || !names.has(t.function.name); });
    shared.tools = keep.concat(toolDefs());
  }

  function loadKb() {
    const kbUrl = scriptSrc ? new URL("../agent/kb.json", scriptSrc).href : "agent/kb.json";
    const mediaUrl = scriptSrc ? new URL("agent-media.json", scriptSrc).href : "assets/agent-media.json";
    const kbP = fetch(kbUrl).then(function (res) {
      if (!res.ok) throw new Error("kb " + res.status);
      return res.json();
    }).then(function (data) { kb = data; }).catch(function () {});
    const mediaP = fetch(mediaUrl).then(function (res) {
      if (!res.ok) throw new Error("media " + res.status);
      return res.json();
    }).then(function (data) {
      mediaItems = Array.isArray(data.items) ? data.items : [];
      if (window.TalkShared) window.TalkShared.mediaItems = mediaItems;
    }).catch(function () {});
    return Promise.all([kbP, mediaP]).then(function () { attach(); });
  }

  function endpoint() {
    const shared = ensureShared();
    const base = String(mountApi || shared.apiBase || "").replace(/\/$/, "");
    return base + "/api/chat";
  }

  function outbound() {
    const shared = ensureShared();
    const msgs = shared.history.filter(function (m) { return m && m.role; });
    if (shared.systemPrompt && !msgs.some(function (m) { return m.role === "system"; })) {
      return [{ role: "system", content: shared.systemPrompt }].concat(msgs);
    }
    return msgs.slice();
  }

  function downscale(file) {
    return new Promise(function (resolve, reject) {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = function () {
        const scale = Math.min(1, 1280 / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height, 1));
        const w = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
        const h = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error("image"));
      };
      img.src = url;
    });
  }

  function readSSE(res, onEvent) {
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    function pump() {
      return reader.read().then(function (packet) {
        if (packet.done) return;
        buf += dec.decode(packet.value, { stream: true });
        buf = buf.replace(/\r\n/g, "\n");
        let idx;
        while ((idx = buf.indexOf("\n\n")) >= 0) {
          const raw = buf.slice(0, idx);
          buf = buf.slice(idx + 2);
          const data = raw.split("\n").filter(function (line) { return line.indexOf("data:") === 0; }).map(function (line) { return line.slice(5).trim(); }).join("\n");
          if (!data) continue;
          if (data === "[DONE]") return;
          try { onEvent(JSON.parse(data)); } catch (e) { /* keepalive */ }
        }
        return pump();
      });
    }
    return pump();
  }

  function mergeTools(list, deltas) {
    deltas.forEach(function (delta) {
      const i = delta.index || 0;
      if (!list[i]) list[i] = { id: "", name: "", arguments: "" };
      if (delta.id) list[i].id += delta.id;
      if (delta.function && delta.function.name) list[i].name += delta.function.name;
      if (delta.function && delta.function.arguments) list[i].arguments += delta.function.arguments;
    });
  }

  function runTool(call) {
    attach();
    let args = {};
    try { args = JSON.parse(call.function.arguments || "{}"); } catch (e) { args = {}; }
    const fn = ensureShared().handlers[call.function.name];
    if (!fn) return Promise.resolve({ ok: false, error: "Unknown tool" });
    try {
      return Promise.resolve(fn(args)).then(function (result) { return result == null ? { ok: true } : result; }, function (err) {
        return { ok: false, error: String(err && err.message || err) };
      });
    } catch (err) {
      return Promise.resolve({ ok: false, error: String(err && err.message || err) });
    }
  }

  function userParts(message) {
    if (!message) return { text: "", images: [] };
    if (typeof message.content === "string") return { text: message.content, images: [] };
    const parts = Array.isArray(message.content) ? message.content : [];
    const text = parts.filter(function (p) { return p && p.type === "text" && p.text; }).map(function (p) { return p.text; }).join("\n");
    const images = parts.filter(function (p) { return p && p.type === "image_url" && p.image_url && p.image_url.url; }).map(function (p) { return p.image_url.url; });
    return { text: text, images: images };
  }

  function mount(el, opts) {
    if (!el) return;
    opts = opts || {};
    const shared = ensureShared();
    if (opts.sharedHistory) shared.history = opts.sharedHistory;
    if (opts.apiBase != null) mountApi = opts.apiBase;
    attach();

    el.classList.add("talk-chat");
    el.textContent = "";
    const log = document.createElement("div");
    log.className = "talk-log";
    const form = document.createElement("form");
    form.className = "talk-compose";
    form.setAttribute("autocomplete", "off");
    const shots = document.createElement("div");
    shots.className = "talk-shots";
    shots.hidden = true;
    const input = document.createElement("textarea");
    input.className = "talk-input";
    input.rows = 1;
    input.placeholder = "Ask about the plan";
    input.setAttribute("aria-label", "Message");
    const fileBtn = document.createElement("button");
    fileBtn.type = "button";
    fileBtn.className = "talk-icon";
    fileBtn.setAttribute("aria-label", "Camera or attach photo");
    fileBtn.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M9 4.2L10.3 3h3.4L15 4.2H19a2 2 0 012 2V18a2 2 0 01-2 2H5a2 2 0 01-2-2V6.2a2 2 0 012-2h4zm3 3.3a4.2 4.2 0 100 8.4 4.2 4.2 0 000-8.4z"/></svg>';
    const send = document.createElement("button");
    send.type = "submit";
    send.className = "talk-send";
    send.textContent = "Send";
    const file = document.createElement("input");
    file.className = "talk-file";
    file.type = "file";
    file.accept = "image/*";
    file.setAttribute("capture", "");
    file.setAttribute("aria-label", "Choose a photo");
    form.appendChild(shots);
    form.appendChild(input);
    form.appendChild(fileBtn);
    form.appendChild(send);
    form.appendChild(file);
    el.appendChild(log);
    el.appendChild(form);

    const pending = [];
    ui = { el: el, log: log, input: input, send: send, shots: shots, pending: pending };

    function scrollLog() { log.scrollTop = log.scrollHeight; }

    function showEmpty() {
      if (log.childElementCount) return;
      const empty = document.createElement("div");
      empty.className = "talk-empty";
      empty.textContent = "Ask about the price, a section, or a video.";
      log.appendChild(empty);
    }

    function clearEmpty() {
      const empty = log.querySelector(".talk-empty");
      if (empty) empty.remove();
    }

    function addRow(className, text) {
      clearEmpty();
      const row = document.createElement("div");
      row.className = "talk-row " + className;
      row.textContent = text || "";
      log.appendChild(row);
      scrollLog();
      return row;
    }

    function addImages(row, urls) {
      urls.forEach(function (url) {
        const img = document.createElement("img");
        img.alt = "Attached photo";
        img.src = url;
        row.appendChild(img);
      });
    }

    function renderAll() {
      log.textContent = "";
      const history = ensureShared().history;
      history.forEach(function (message) {
        if (!message || message.role === "system" || message.role === "tool") return;
        if (message.role === "user") {
          const parts = userParts(message);
          const row = addRow("user", parts.text);
          addImages(row, parts.images);
        } else if (message.role === "assistant" && message.content) {
          addRow("assistant", message.content);
        }
      });
      showEmpty();
      scrollLog();
    }

    function renderShots() {
      shots.textContent = "";
      shots.hidden = pending.length === 0;
      pending.forEach(function (url, index) {
        const wrap = document.createElement("div");
        wrap.className = "talk-shot";
        const img = document.createElement("img");
        img.alt = "Photo to send";
        img.src = url;
        const remove = document.createElement("button");
        remove.type = "button";
        remove.setAttribute("aria-label", "Remove photo");
        remove.textContent = "×";
        remove.addEventListener("click", function () {
          pending.splice(index, 1);
          renderShots();
        });
        wrap.appendChild(img);
        wrap.appendChild(remove);
        shots.appendChild(wrap);
      });
    }

    function pinComposer() {
      const vv = window.visualViewport;
      if (!vv) return;
      form.style.transform = "";
      const overflow = form.getBoundingClientRect().bottom - (vv.offsetTop + vv.height);
      const lift = overflow > 1 ? Math.ceil(overflow) : 0;
      form.style.transform = lift ? "translateY(-" + lift + "px)" : "";
      log.style.paddingBottom = lift ? lift + "px" : "";
    }

    function fail() {
      addRow("error", OFFLINE);
    }

    function noteTool(call) {
      clearEmpty();
      const line = document.createElement("div");
      line.className = "talk-tool";
      let args = {};
      try { args = JSON.parse(call.function.arguments || "{}"); } catch (e) { args = {}; }
      const name = call.function.name;
      line.textContent = name === "show_section" ? "Showing " + (args.id || "section")
        : name === "play_video" ? "Playing " + (args.path || "video")
        : name === "show_media" ? "Pulling up " + (args.id || "media")
        : name === "show_infographic" ? "Drawing " + (args.title || "a card")
        : name === "open_page" ? "Opening " + (args.page || "page")
        : name === "start_tour" ? "Starting the walkthrough"
        : name === "list_items" ? "Looking up " + (args.type || "items")
        : name;
      log.appendChild(line);
      scrollLog();
    }

    function round(shared) {
      attach();
      return fetch(endpoint(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: outbound(), tools: shared.tools || [] })
      }).then(function (res) {
        if (!res.ok || !res.body) throw new Error("status " + res.status);
        const acc = { content: "", tools: [] };
        let bubble = null;
        return readSSE(res, function (evt) {
          const choice = evt.choices && evt.choices[0];
          const delta = choice && choice.delta;
          if (!delta) return;
          if (delta.content) {
            acc.content += delta.content;
            if (!bubble) bubble = addRow("assistant", "");
            bubble.textContent = acc.content;
            scrollLog();
          }
          if (delta.tool_calls) mergeTools(acc.tools, delta.tool_calls);
        }).then(function () {
          const calls = acc.tools.filter(function (tool) { return tool && tool.name; });
          if (!acc.content && !calls.length) return false;
          const message = { role: "assistant", content: acc.content || null };
          if (calls.length) {
            message.tool_calls = calls.map(function (tool) {
              return {
                id: tool.id || ("call_" + Math.random().toString(36).slice(2, 10)),
                type: "function",
                function: { name: tool.name, arguments: tool.arguments || "{}" }
              };
            });
          }
          shared.history.push(message);
          if (!calls.length) {
            if (shared.voiceDown && acc.content && typeof shared.speak === "function") shared.speak(acc.content);
            return false;
          }
          let chain = Promise.resolve();
          message.tool_calls.forEach(function (call) {
            chain = chain.then(function () {
              noteTool(call);
              return runTool(call).then(function (result) {
                shared.history.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
              });
            });
          });
          return chain.then(function () {
            const quiet = message.tool_calls.some(function (call) { return call.function && call.function.name === "start_tour"; });
            return !quiet;
          });
        });
      });
    }

    function ask() {
      const shared = ensureShared();
      const text = input.value.trim();
      if (!text && !pending.length) return;
      if (window.TalkShared) {
        window.TalkShared.look = /\b(show me|show the|show an|show a|pull up|scroll to|take me|let me see|want to see|play the|play that|play an|play it|where(?:'s| is) the|open the|infographic|walk me through|walk through|start the (?:tour|walkthrough)|play the walkthrough)\b/i.test(text);
        window.TalkShared.lookUsed = false;
      }
      if (/^(exit|stop|bye|goodbye)(\s|$)/i.test(text) && !pending.length) {
        input.value = "";
        if (typeof shared.endCall === "function") shared.endCall();
        return;
      }
      if (busy) return;
      busy = true;
      send.disabled = true;
      const images = pending.slice();
      pending.length = 0;
      renderShots();
      input.value = "";
      let content = text;
      if (images.length) {
        content = [];
        if (text) content.push({ type: "text", text: text });
        images.forEach(function (url) { content.push({ type: "image_url", image_url: { url: url } }); });
      }
      shared.history.push({ role: "user", content: content });
      const row = addRow("user", text);
      addImages(row, images);
      let hops = 0;
      function step() {
        hops += 1;
        if (hops > 8) return;
        return round(shared).then(function (again) { if (again) return step(); });
      }
      step().catch(function () { fail(); }).then(function () {
        busy = false;
        send.disabled = false;
        seen = ensureShared().history.length;
        pinComposer();
      });
    }

    fileBtn.addEventListener("click", function () { file.click(); });
    file.addEventListener("change", function () {
      const chosen = Array.prototype.slice.call(file.files || []);
      file.value = "";
      let chain = Promise.resolve();
      chosen.slice(0, 3).forEach(function (item) {
        chain = chain.then(function () { return downscale(item); }).then(function (url) {
          pending.push(url);
          renderShots();
        });
      });
      chain.catch(function () { fail(); });
    });
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        ask();
      }
    });
    input.addEventListener("focus", pinComposer);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      ask();
    });
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", pinComposer);
      window.visualViewport.addEventListener("scroll", pinComposer);
    }
    window.addEventListener("resize", pinComposer);

    renderAll();
    let seen = shared.history.length;
    setInterval(function () {
      if (busy || !ui || ui.el !== el) return;
      const live = ensureShared();
      if (live.history.length !== seen) {
        seen = live.history.length;
        renderAll();
      }
    }, 1000);
  }

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeLightbox();
  });

  window.TalkChat = { mount: mount };
  ensureShared();
  attach();
  loadKb();
  function remount() {
    if (window.TalkShared && typeof window.TalkShared.remountChat === "function") window.TalkShared.remountChat();
  }
  remount();
  setTimeout(attach, 0);
  setTimeout(function () { attach(); remount(); }, 400);
  document.addEventListener("DOMContentLoaded", function () { attach(); remount(); });
})();
