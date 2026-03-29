// ============================================================
// Scratch WakaTime — Content Script
// Runs inside scratch.mit.edu / turbowarp.org
// Detects activity and relays heartbeats to background
// ============================================================

(function () {
  "use strict";

  // Prevent double-injection
  if (window.__scratchWakaTimeInjected) return;
  window.__scratchWakaTimeInjected = true;

  // ── Project ID extraction ──────────────────────────────────

  function getProjectId() {
    // scratch.mit.edu/projects/12345678/
    const match = location.pathname.match(/\/projects\/(\d+)/);
    if (match) return match[1];

    // TurboWarp: ?project_id=12345678 or #12345678
    const urlParams = new URLSearchParams(location.search);
    if (urlParams.get("project_id")) return urlParams.get("project_id");
    if (location.hash.match(/^#\d+$/)) return location.hash.slice(1);

    return null;
  }

  // ── Project title fetching ─────────────────────────────────

  const titleCache = new Map();

  async function fetchProjectTitle(projectId) {
    if (!projectId) return null;
    if (titleCache.has(projectId)) return titleCache.get(projectId);

    // Try page title first (fastest)
    const pageTitle = document.title
      .replace("on Scratch", "")
      .replace("- Scratch", "")
      .trim();
    if (pageTitle && pageTitle !== "Scratch") {
      titleCache.set(projectId, pageTitle);
      return pageTitle;
    }

    // Fetch from Scratch API
    try {
      const res = await fetch(
        `https://api.scratch.mit.edu/projects/${projectId}`
      );
      if (res.ok) {
        const data = await res.json();
        const title = data.title || `Scratch Project ${projectId}`;
        titleCache.set(projectId, title);
        return title;
      }
    } catch (_) {}

    return `Scratch Project ${projectId}`;
  }

  // ── Block count estimation ─────────────────────────────────

  function estimateBlockCount() {
    // Count SVG block elements in the workspace
    const blocks = document.querySelectorAll(
      ".blocklyBlockCanvas g.blocklyDraggable, [class*='block_block']"
    );
    return blocks.length || undefined;
  }

  // ── Heartbeat sender ───────────────────────────────────────

  let lastSentProjectId = null;
  let activityBuffer = null;
  let sendTimeout = null;

  async function sendHeartbeat(isWrite = false) {
    const projectId = getProjectId();

    const projectTitle = await fetchProjectTitle(projectId);
    const blockCount = estimateBlockCount();

    const payload = {
      projectId,
      projectTitle,
      isWrite,
      blockCount,
    };

    chrome.runtime.sendMessage(
      { type: "SCRATCH_ACTIVITY", data: payload },
      (response) => {
        if (chrome.runtime.lastError) {
          // Extension context may have reloaded
          console.warn("[Scratch WakaTime] Message error:", chrome.runtime.lastError.message);
        }
      }
    );
  }

  // ── Debounced activity sender ─────────────────────────────

  function scheduleHeartbeat(isWrite = false, delay = 2000) {
    if (sendTimeout) clearTimeout(sendTimeout);
    sendTimeout = setTimeout(() => {
      sendHeartbeat(isWrite);
      sendTimeout = null;
    }, delay);
  }

  // ── Scratch VM hooking via injected script ─────────────────

  function injectVMHook() {
    const script = document.createElement("script");
    script.src = chrome.runtime.getURL("src/scratchHook.js");
    script.onload = () => script.remove();
    (document.head || document.documentElement).appendChild(script);
  }

  // Listen for events from the injected page script
  window.addEventListener("message", (event) => {
    if (event.source !== window) return;
    if (!event.data || event.data.source !== "scratch-wakatime-hook") return;

    const { action } = event.data;

    switch (action) {
      case "block_change":
      case "block_move":
      case "block_create":
      case "block_delete":
      case "variable_change":
        scheduleHeartbeat(false);
        break;

      case "project_save":
      case "project_save_local":
        scheduleHeartbeat(true, 0); // Immediate on save
        break;

      case "project_loaded":
        // New project loaded — send immediately
        setTimeout(() => sendHeartbeat(false), 1000);
        break;
    }
  });

  // ── DOM mutation fallback (catches React re-renders) ──────

  let mutationCount = 0;
  let mutationTimer = null;

  const observer = new MutationObserver((mutations) => {
    // Filter for meaningful mutations (block workspace changes)
    const relevant = mutations.some((m) => {
      const target = m.target;
      return (
        target.closest &&
        (target.closest(".blocklyBlockCanvas") ||
          target.closest("[class*='workspace']") ||
          target.closest("[class*='stage']"))
      );
    });

    if (relevant) {
      mutationCount++;
      if (mutationTimer) clearTimeout(mutationTimer);
      mutationTimer = setTimeout(() => {
        if (mutationCount > 0) {
          scheduleHeartbeat(false);
          mutationCount = 0;
        }
      }, 3000);
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: false,
    characterData: false,
  });

  // ── Keyboard activity fallback ────────────────────────────

  document.addEventListener(
    "keydown",
    (e) => {
      // Track meaningful keystrokes (not navigation)
      if (["Tab", "F5", "F12"].includes(e.key)) return;
      scheduleHeartbeat(false, 5000);
    },
    { passive: true, capture: true }
  );

  // ── Mouse click in workspace ──────────────────────────────

  document.addEventListener(
    "mouseup",
    (e) => {
      const target = e.target;
      if (
        target.closest &&
        (target.closest(".blocklyBlockCanvas") ||
          target.closest("[class*='block']") ||
          target.closest("[class*='workspace']"))
      ) {
        scheduleHeartbeat(false, 5000);
      }
    },
    { passive: true }
  );

  // ── Page visibility change ────────────────────────────────

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      const projectId = getProjectId();
      if (projectId) sendHeartbeat(false);
    }
  });

  // ── URL change detection (SPA navigation) ────────────────

  let lastUrl = location.href;
  const urlObserver = new MutationObserver(() => {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      const projectId = getProjectId();
      if (projectId) {
        setTimeout(() => sendHeartbeat(false), 1500);
      }
    }
  });
  urlObserver.observe(document.querySelector("head") || document.body, {
    childList: true,
    subtree: true,
  });

  // ── Initial heartbeat ─────────────────────────────────────

  const projectId = getProjectId();
  if (projectId) {
    setTimeout(() => sendHeartbeat(false), 2000);
  }

  // ── Inject Scratch VM hook ────────────────────────────────

  injectVMHook();

  console.log(
    "%c[Scratch WakaTime] Content script active",
    "color: #ff6b35; font-weight: bold;"
  );
})();
