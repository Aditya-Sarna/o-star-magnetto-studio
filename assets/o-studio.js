(function () {
  "use strict";

  var STORAGE_KEY = "o_star_backend_url";
  var TOKEN_KEY = "o_star_session_token";
  var DEFAULT_BACKEND = "http://localhost:8001";
  var OPEN_CLASS = "o-studio-open";
  var READY_ATTR = "data-o-studio-ready";

  function safeStorageGet(key) {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      return "";
    }
  }

  function safeStorageSet(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (e) {}
  }

  function safeStorageRemove(key) {
    try {
      localStorage.removeItem(key);
    } catch (e) {}
  }

  function readBackendUrl() {
    var fromWindow = window.O_BACKEND_URL;
    if (typeof fromWindow === "string" && fromWindow.trim()) return fromWindow.trim();
    var fromStorage = safeStorageGet(STORAGE_KEY);
    if (fromStorage && fromStorage.trim()) return fromStorage.trim();
    return DEFAULT_BACKEND;
  }

  function readToken() {
    return safeStorageGet(TOKEN_KEY) || "";
  }

  function saveToken(token) {
    if (token) safeStorageSet(TOKEN_KEY, token);
    else safeStorageRemove(TOKEN_KEY);
  }

  function normalizeProject(project) {
    return {
      id: project.project_id || "",
      title: project.title || "Untitled",
      status: project.status || "unknown",
      voice: project.voice_name || "not selected",
      updated: project.updated_at || project.created_at || "",
    };
  }

  async function api(path, options) {
    var backend = readBackendUrl().replace(/\/+$/, "");
    var token = readToken();
    var headers = (options && options.headers) || {};
    if (token) headers.Authorization = "Bearer " + token;
    var response = await fetch(backend + "/api" + path, {
      method: (options && options.method) || "GET",
      body: options && options.body,
      credentials: "include",
      headers: headers,
    });
    var contentType = response.headers.get("content-type") || "";
    var data = contentType.includes("application/json") ? await response.json() : null;
    if (!response.ok) {
      var message = (data && (data.detail || data.message)) || ("Request failed (" + response.status + ")");
      throw new Error(message);
    }
    return data;
  }

  function replaceBranding(root) {
    try {
      var walker = document.createTreeWalker(root || document.body, NodeFilter.SHOW_TEXT);
      var node;
      while ((node = walker.nextNode())) {
        if (!node.nodeValue) continue;
        if (/magnetto/i.test(node.nodeValue)) {
          node.nodeValue = node.nodeValue.replace(/magnetto/gi, "O*");
        }
        if (/MAGNETTO/g.test(node.nodeValue)) {
          node.nodeValue = node.nodeValue.replace(/MAGNETTO/g, "O*");
        }
      }
    } catch (e) {}
    if (document.title && /magnetto/i.test(document.title)) {
      document.title = document.title.replace(/magnetto/gi, "O*");
    }
  }

  function setMeta(name, content, attr) {
    var selector = attr === "property" ? 'meta[property="' + name + '"]' : 'meta[name="' + name + '"]';
    var el = document.querySelector(selector);
    if (el) el.setAttribute("content", content);
  }

  function patchMeta() {
    setMeta("description", "O* is an AI voiceover studio for turning silent footage into narrated video.");
    setMeta("og:title", "O* - AI Voiceover Studio", "property");
    setMeta("og:description", "Turn silent footage into narrated stories with O*.", "property");
    setMeta("twitter:title", "O* - AI Voiceover Studio");
    setMeta("twitter:description", "Turn silent footage into narrated stories with O*.");
  }

  function makeUi() {
    var style = document.createElement("style");
    style.textContent =
      ".o-studio-launch{position:fixed;right:22px;bottom:22px;z-index:2147483000;border:1px solid rgba(255,255,255,.25);" +
      "background:rgba(22,22,22,.9);color:#fff;padding:10px 14px;border-radius:999px;font:500 11px/1 Inter,Arial,sans-serif;" +
      "letter-spacing:.14em;text-transform:uppercase;cursor:pointer;backdrop-filter:blur(10px)}" +
      ".o-studio-launch:hover{background:#fff;color:#000}" +
      ".o-studio-launch-top{top:22px;bottom:auto}" +
      ".o-studio-panel{position:fixed;inset:0;z-index:2147483001;display:none;background:rgba(0,0,0,.72);backdrop-filter:blur(4px)}" +
      ".o-studio-open .o-studio-panel{display:flex;align-items:center;justify-content:center;padding:24px}" +
      ".o-studio-card{width:min(960px,100%);max-height:86vh;overflow:auto;background:#0f0f0f;color:#fff;border:1px solid rgba(255,255,255,.1);" +
      "border-radius:24px;padding:24px 24px 18px;font-family:Inter,Arial,sans-serif}" +
      ".o-studio-top{display:flex;gap:12px;align-items:center;justify-content:space-between;margin-bottom:16px}" +
      ".o-studio-title{font:600 22px/1.1 Inter,Arial,sans-serif;letter-spacing:-.02em}" +
      ".o-studio-sub{color:#a7a7a7;font-size:12px}" +
      ".o-studio-close{border:1px solid rgba(255,255,255,.2);background:transparent;color:#fff;border-radius:999px;padding:8px 12px;cursor:pointer}" +
      ".o-studio-grid{display:grid;grid-template-columns:1.3fr .7fr;gap:16px}" +
      ".o-studio-box{border:1px solid rgba(255,255,255,.08);background:#151515;border-radius:16px;padding:14px}" +
      ".o-row{display:flex;gap:8px;align-items:center}" +
      ".o-col{display:flex;flex-direction:column;gap:10px}" +
      ".o-input,.o-text{width:100%;background:#0f0f0f;color:#fff;border:1px solid rgba(255,255,255,.16);border-radius:12px;padding:10px 12px;font-size:13px}" +
      ".o-text{min-height:72px;resize:vertical}" +
      ".o-btn{background:#fff;color:#000;border:0;border-radius:999px;padding:10px 14px;font:600 11px/1 Inter,Arial,sans-serif;letter-spacing:.14em;text-transform:uppercase;cursor:pointer}" +
      ".o-btn.alt{background:transparent;color:#fff;border:1px solid rgba(255,255,255,.2)}" +
      ".o-list{display:grid;gap:8px;margin-top:10px}" +
      ".o-item{border:1px solid rgba(255,255,255,.12);background:#111;border-radius:12px;padding:10px}" +
      ".o-muted{color:#9f9f9f;font-size:12px}" +
      ".o-status{font-size:11px;text-transform:uppercase;letter-spacing:.1em;color:#d7d7d7}" +
      ".o-log{font-size:12px;color:#cfcfcf;min-height:18px}" +
      "@media (max-width:920px){.o-studio-grid{grid-template-columns:1fr}}";
    document.head.appendChild(style);

    var launch = document.createElement("button");
    launch.className = "o-studio-launch";
    launch.textContent = "Open O* Studio";
    document.body.appendChild(launch);
    var launchTop = document.createElement("button");
    launchTop.className = "o-studio-launch o-studio-launch-top";
    launchTop.textContent = "Studio";
    document.body.appendChild(launchTop);

    var panel = document.createElement("div");
    panel.className = "o-studio-panel";
    panel.innerHTML =
      '<div class="o-studio-card">' +
      '<div class="o-studio-top"><div><div class="o-studio-title">O* Studio</div><div class="o-studio-sub">Magnetto layout preserved. Backend connected.</div></div>' +
      '<button class="o-studio-close" type="button">Close</button></div>' +
      '<div class="o-studio-grid">' +
      '<section class="o-studio-box o-col">' +
      '<div class="o-row"><input class="o-input" id="o-backend" placeholder="Backend URL" /><button class="o-btn alt" id="o-save-backend" type="button">Save</button></div>' +
      '<div class="o-row"><input class="o-input" id="o-token" placeholder="Session token (optional, if cookie auth unavailable)" /><button class="o-btn alt" id="o-save-token" type="button">Set</button></div>' +
      '<div class="o-col"><input class="o-input" id="o-title" placeholder="Project title" /><input class="o-input" id="o-youtube" placeholder="YouTube URL (optional)" />' +
      '<textarea class="o-text" id="o-script" placeholder="Optional script override while rendering"></textarea></div>' +
      '<div class="o-row"><input class="o-input" type="file" id="o-file" accept="video/*" /><button class="o-btn" id="o-upload" type="button">Upload</button>' +
      '<button class="o-btn alt" id="o-upload-yt" type="button">Import YouTube</button></div>' +
      '<div class="o-log" id="o-log"></div></section>' +
      '<section class="o-studio-box o-col"><div class="o-row"><button class="o-btn alt" id="o-refresh" type="button">Refresh</button>' +
      '<select class="o-input" id="o-voice" style="max-width:180px"></select><button class="o-btn" id="o-render" type="button">Render Voice</button></div>' +
      '<div class="o-list" id="o-projects"></div></section></div></div>';
    document.body.appendChild(panel);

    var selectedProjectId = "";
    var voices = [];

    function setLog(message, isError) {
      var log = panel.querySelector("#o-log");
      log.style.color = isError ? "#ff8f8f" : "#cfcfcf";
      log.textContent = message || "";
    }

    function projectHtml(p) {
      return (
        '<div class="o-item" data-project="' + p.id + '">' +
        '<div style="display:flex;justify-content:space-between;gap:8px"><strong style="font-size:13px">' + p.title +
        '</strong><span class="o-status">' + p.status + "</span></div>" +
        '<div class="o-muted" style="margin-top:6px">Voice: ' + p.voice + "</div>" +
        '<div class="o-muted" style="margin-top:3px">' + (p.updated ? new Date(p.updated).toLocaleString() : "") + "</div>" +
        "</div>"
      );
    }

    async function loadVoices() {
      var data = await api("/voices");
      voices = (data && data.voices) || [];
      var voiceSel = panel.querySelector("#o-voice");
      voiceSel.innerHTML = "";
      voices.forEach(function (v) {
        var opt = document.createElement("option");
        opt.value = v.id;
        opt.textContent = v.name + " - " + v.style;
        voiceSel.appendChild(opt);
      });
    }

    async function loadProjects() {
      var list = panel.querySelector("#o-projects");
      list.innerHTML = '<div class="o-muted">Loading projects...</div>';
      try {
        var data = await api("/projects");
        if (!Array.isArray(data) || data.length === 0) {
          list.innerHTML = '<div class="o-muted">No projects yet.</div>';
          return;
        }
        list.innerHTML = data.map(normalizeProject).map(projectHtml).join("");
        list.querySelectorAll("[data-project]").forEach(function (item) {
          item.addEventListener("click", function () {
            selectedProjectId = item.getAttribute("data-project");
            list.querySelectorAll("[data-project]").forEach(function (n) { n.style.outline = "none"; });
            item.style.outline = "1px solid rgba(255,255,255,.45)";
            setLog("Selected " + selectedProjectId);
          });
        });
      } catch (err) {
        list.innerHTML = '<div class="o-muted">Unable to load projects.</div>';
        setLog(err.message, true);
      }
    }

    async function uploadFile() {
      var fileEl = panel.querySelector("#o-file");
      var titleEl = panel.querySelector("#o-title");
      if (!titleEl.value.trim()) throw new Error("Project title is required.");
      if (!fileEl.files || !fileEl.files[0]) throw new Error("Pick a video file first.");
      var form = new FormData();
      form.append("title", titleEl.value.trim());
      form.append("video", fileEl.files[0]);
      await api("/projects/upload", { method: "POST", body: form });
      setLog("Upload started. O* is analyzing now.");
      await loadProjects();
    }

    async function uploadYoutube() {
      var title = panel.querySelector("#o-title").value.trim();
      var url = panel.querySelector("#o-youtube").value.trim();
      if (!title) throw new Error("Project title is required.");
      if (!url) throw new Error("YouTube URL is required.");
      await api("/projects/upload-youtube", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title, url: url }),
      });
      setLog("YouTube import started.");
      await loadProjects();
    }

    async function renderSelected() {
      if (!selectedProjectId) throw new Error("Select a project first.");
      var voiceId = panel.querySelector("#o-voice").value;
      var script = panel.querySelector("#o-script").value;
      await api("/projects/" + selectedProjectId + "/generate-voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ voice_id: voiceId, script: script || undefined }),
      });
      setLog("Rendering started for " + selectedProjectId);
      await loadProjects();
    }

    launch.addEventListener("click", function () {
      document.documentElement.classList.add(OPEN_CLASS);
    });
    launchTop.addEventListener("click", function () {
      document.documentElement.classList.add(OPEN_CLASS);
    });
    panel.querySelector(".o-studio-close").addEventListener("click", function () {
      document.documentElement.classList.remove(OPEN_CLASS);
    });
    panel.addEventListener("click", function (e) {
      if (e.target === panel) document.documentElement.classList.remove(OPEN_CLASS);
    });

    panel.querySelector("#o-backend").value = readBackendUrl();
    panel.querySelector("#o-token").value = readToken();

    panel.querySelector("#o-save-backend").addEventListener("click", function () {
      var backendUrl = panel.querySelector("#o-backend").value.trim();
      if (!backendUrl) return setLog("Backend URL cannot be empty.", true);
      safeStorageSet(STORAGE_KEY, backendUrl);
      setLog("Backend URL saved.");
    });
    panel.querySelector("#o-save-token").addEventListener("click", function () {
      saveToken(panel.querySelector("#o-token").value.trim());
      setLog("Session token updated.");
    });
    panel.querySelector("#o-refresh").addEventListener("click", function () {
      Promise.all([loadVoices(), loadProjects()]).then(function () { setLog("Refreshed."); }).catch(function (err) {
        setLog(err.message, true);
      });
    });

    panel.querySelector("#o-upload").addEventListener("click", function () {
      uploadFile().catch(function (err) { setLog(err.message, true); });
    });
    panel.querySelector("#o-upload-yt").addEventListener("click", function () {
      uploadYoutube().catch(function (err) { setLog(err.message, true); });
    });
    panel.querySelector("#o-render").addEventListener("click", function () {
      renderSelected().catch(function (err) { setLog(err.message, true); });
    });

    Promise.all([loadVoices(), loadProjects()]).catch(function (err) {
      setLog(err.message, true);
    });
  }

  function openStudio() {
    document.documentElement.classList.add(OPEN_CLASS);
  }

  function injectMenuStudioLink() {
    try {
      if (document.querySelector("[data-o-studio-menu='1']")) return;

      // Try to find a visible top navigation link, then clone its visual language.
      var navAnchors = Array.prototype.slice.call(document.querySelectorAll("a[href]")).filter(function (a) {
        var txt = (a.textContent || "").trim().toLowerCase();
        if (!txt) return false;
        return txt === "home" || txt === "about" || txt === "projects" || txt === "journal" || txt === "contact" || txt === "contact us";
      });

      var ref = navAnchors[0];
      if (!ref) return;

      var studio = document.createElement("a");
      studio.href = "#studio";
      studio.textContent = "Studio";
      studio.setAttribute("data-o-studio-menu", "1");
      studio.style.cursor = "pointer";

      if (ref.className) studio.className = ref.className;
      if (ref.getAttribute("style")) studio.setAttribute("style", ref.getAttribute("style"));

      studio.addEventListener("click", function (e) {
        e.preventDefault();
        openStudio();
      });

      var container = ref.parentElement;
      if (!container) return;

      // If container is just a wrapper, prefer appending near sibling links.
      if (container.tagName === "LI" && container.parentElement) {
        var li = document.createElement("li");
        if (container.className) li.className = container.className;
        li.appendChild(studio);
        container.parentElement.appendChild(li);
      } else {
        container.appendChild(studio);
      }
    } catch (e) {}
  }

  function boot() {
    try {
      replaceBranding();
      patchMeta();
      var mo = new MutationObserver(function () {
        replaceBranding();
        injectMenuStudioLink();
      });
      mo.observe(document.documentElement, { childList: true, subtree: true });
      makeUi();
      injectMenuStudioLink();
      setTimeout(injectMenuStudioLink, 700);
      setTimeout(injectMenuStudioLink, 1800);
      document.documentElement.setAttribute(READY_ATTR, "1");
    } catch (err) {
      document.documentElement.setAttribute(READY_ATTR, "0");
      console.error("O* studio boot failed", err);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
