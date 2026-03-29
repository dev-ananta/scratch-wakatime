// ============================================================
// Scratch WakaTime — Popup Script
// ============================================================

"use strict";

// ── Tab switching ─────────────────────────────────────────

document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
    document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));
    tab.classList.add("active");
    document.getElementById(`panel-${tab.dataset.tab}`).classList.add("active");

    if (tab.dataset.tab === "debug") loadLogs();
  });
});

// ── Toast notifications ───────────────────────────────────

function showToast(msg, duration = 2000) {
  const toast = document.getElementById("toast");
  toast.textContent = msg;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), duration);
}

// ── Status update ─────────────────────────────────────────

function updateStatus(data) {
  const dot = document.getElementById("statusDot");
  const statusText = document.getElementById("statusText");
  const beatCount = document.getElementById("beatCount");
  const totalBeats = document.getElementById("totalBeats");
  const sessionTime = document.getElementById("sessionTime");
  const noKeyAlert = document.getElementById("noKeyAlert");
  const currentProject = document.getElementById("currentProject");
  const noProjectState = document.getElementById("noProjectState");
  const projectName = document.getElementById("projectName");
  const projectUrl = document.getElementById("projectUrl");
  const trackingToggle = document.getElementById("trackingToggle");

  // Status dot
  dot.className = "status-dot";
  if (!data.hasApiKey) {
    dot.classList.add("idle");
  } else if (data.status === "active") {
    dot.classList.add("active");
  } else if (data.status === "error") {
    dot.classList.add("error");
  } else {
    dot.classList.add("idle");
  }

  // No API key alert
  noKeyAlert.style.display = data.hasApiKey ? "none" : "flex";

  // Status text
  if (!data.hasApiKey) {
    statusText.innerHTML = "⚠️ <strong>API key required</strong>";
  } else if (!data.trackingEnabled) {
    statusText.innerHTML = "⏸️ <strong>Tracking paused</strong>";
  } else if (data.status === "active") {
    statusText.innerHTML = `✅ <strong>Active</strong> — ${data.message || ""}`;
  } else if (data.status === "error") {
    statusText.innerHTML = `❌ <strong>Error:</strong> ${data.message || "Unknown"}`;
  } else {
    statusText.innerHTML = "⏳ <strong>Waiting</strong> for Scratch activity...";
  }

  // Beat count
  const beats = data.totalHeartbeats || 0;
  beatCount.textContent = `${beats} ♥`;
  totalBeats.textContent = beats;

  // Session time
  if (data.lastHeartbeat && data.lastHeartbeat > 0) {
    const ago = Math.floor((Date.now() - data.lastHeartbeat) / 1000);
    if (ago < 60) sessionTime.textContent = `${ago}s ago`;
    else if (ago < 3600) sessionTime.textContent = `${Math.floor(ago / 60)}m ago`;
    else sessionTime.textContent = `${Math.floor(ago / 3600)}h ago`;
  } else {
    sessionTime.textContent = "—";
  }

  // Current project
  if (data.lastProject && data.lastProject !== "") {
    const id = data.lastProject.replace("scratch-", "");
    projectName.textContent = data.lastProject.replace(/^scratch-/, "Scratch Project ");
    projectUrl.textContent = `scratch.mit.edu/projects/${id}`;
    currentProject.style.display = "flex";
    noProjectState.style.display = "none";
  } else {
    currentProject.style.display = "none";
    noProjectState.style.display = "block";
  }

  // Tracking toggle
  trackingToggle.checked = data.trackingEnabled !== false;
}

// ── Load status from background ───────────────────────────

function loadStatus() {
  chrome.runtime.sendMessage({ type: "GET_STATUS" }, (response) => {
    if (chrome.runtime.lastError) return;
    if (response) updateStatus(response);
  });
}

// ── Load settings into form ───────────────────────────────

function loadSettings() {
  chrome.storage.sync.get(
    { apiKey: "", apiEndpoint: "wakatime", customEndpoint: "", debugMode: false, trackingEnabled: true },
    (settings) => {
      document.getElementById("apiKey").value = settings.apiKey || "";
      document.getElementById("apiEndpoint").value = settings.apiEndpoint || "wakatime";
      document.getElementById("customEndpoint").value = settings.customEndpoint || "";
      document.getElementById("debugToggle").checked = settings.debugMode || false;

      toggleCustomEndpointField(settings.apiEndpoint);
    }
  );
}

// ── Custom endpoint field toggle ──────────────────────────

function toggleCustomEndpointField(value) {
  const field = document.getElementById("customEndpointField");
  field.style.display = value === "custom" ? "block" : "none";
}

document.getElementById("apiEndpoint").addEventListener("change", (e) => {
  toggleCustomEndpointField(e.target.value);
});

// ── API key visibility toggle ─────────────────────────────

let keyVisible = false;
document.getElementById("toggleKeyVisibility").addEventListener("click", () => {
  keyVisible = !keyVisible;
  const input = document.getElementById("apiKey");
  input.type = keyVisible ? "text" : "password";
  document.getElementById("toggleKeyVisibility").textContent = keyVisible ? "🙈" : "👁️";
});

// ── Save settings ─────────────────────────────────────────

document.getElementById("saveBtn").addEventListener("click", () => {
  const apiKey = document.getElementById("apiKey").value.trim();
  const apiEndpoint = document.getElementById("apiEndpoint").value;
  const customEndpoint = document.getElementById("customEndpoint").value.trim();
  const debugMode = document.getElementById("debugToggle").checked;

  chrome.storage.sync.set({ apiKey, apiEndpoint, customEndpoint, debugMode }, () => {
    showToast("✅ Settings saved!");
    loadStatus();
  });
});

// ── Test connection ───────────────────────────────────────

document.getElementById("testBtn").addEventListener("click", () => {
  const apiKey = document.getElementById("apiKey").value.trim();
  const apiEndpoint = document.getElementById("apiEndpoint").value;
  const customEndpoint = document.getElementById("customEndpoint").value.trim();

  if (!apiKey) {
    showAlert("testResult", "error", "⚠️ Please enter an API key first.");
    return;
  }

  const btn = document.getElementById("testBtn");
  btn.innerHTML = '<span class="spinner"></span> Testing...';
  btn.disabled = true;

  document.getElementById("testResult").style.display = "none";

  chrome.runtime.sendMessage(
    { type: "TEST_CONNECTION", data: { apiKey, endpoint: apiEndpoint, customEndpoint } },
    (response) => {
      btn.innerHTML = "🔌 Test Connection";
      btn.disabled = false;

      if (!response) {
        showAlert("testResult", "error", "❌ No response from extension.");
        return;
      }

      if (response.success) {
        showAlert("testResult", "success", `✅ Connected! Hello, <strong>${response.username}</strong>!`);
      } else {
        const reason =
          response.status === 401
            ? "Invalid API key — please check and try again."
            : response.error || `HTTP ${response.status || "error"}`;
        showAlert("testResult", "error", `❌ Failed: ${reason}`);
      }
    }
  );
});

function showAlert(id, type, html) {
  const el = document.getElementById(id);
  el.className = `alert alert-${type}`;
  el.innerHTML = `<span class="alert-icon">${type === "success" ? "✅" : "❌"}</span><span>${html}</span>`;
  el.style.display = "flex";
}

// ── Tracking toggle ───────────────────────────────────────

document.getElementById("trackingToggle").addEventListener("change", (e) => {
  chrome.storage.sync.set({ trackingEnabled: e.target.checked }, () => {
    showToast(e.target.checked ? "▶️ Tracking resumed" : "⏸️ Tracking paused");
    loadStatus();
  });
});

// ── Load logs ─────────────────────────────────────────────

function loadLogs() {
  chrome.storage.local.get({ logs: [] }, (data) => {
    const container = document.getElementById("logContainer");

    if (!data.logs || data.logs.length === 0) {
      container.innerHTML = '<div style="padding:4px;color:var(--text-dim)">No logs yet. Enable Debug Mode in Settings.</div>';
      return;
    }

    container.innerHTML = data.logs
      .slice(0, 50)
      .map((log) => {
        const time = new Date(log.ts).toLocaleTimeString();
        return `<div class="log-entry">
          <span class="log-time">[${time}]</span>
          <span class="log-msg"> ${log.msg}${log.data ? " → " + log.data.slice(0, 60) : ""}</span>
        </div>`;
      })
      .join("");
  });

  // Debug info panel
  chrome.storage.sync.get(null, (settings) => {
    const info = document.getElementById("debugInfo");
    const apiEndpoint =
      settings.apiEndpoint === "hackatime"
        ? "Hackatime"
        : settings.apiEndpoint === "custom"
        ? settings.customEndpoint || "Custom"
        : "WakaTime";

    info.innerHTML = `
      API: ${apiEndpoint}<br/>
      Key: ${settings.apiKey ? settings.apiKey.slice(0, 8) + "…" : "not set"}<br/>
      Tracking: ${settings.trackingEnabled !== false ? "enabled" : "paused"}<br/>
      Debug: ${settings.debugMode ? "on" : "off"}<br/>
      Heartbeats: ${settings.totalHeartbeats || 0}<br/>
      Last beat: ${settings.lastHeartbeat ? new Date(settings.lastHeartbeat).toLocaleTimeString() : "never"}
    `.trim();
  });
}

// ── Clear logs ────────────────────────────────────────────

document.getElementById("clearLogs").addEventListener("click", () => {
  chrome.storage.local.set({ logs: [] }, () => {
    loadLogs();
    showToast("🗑️ Logs cleared");
  });
});

document.getElementById("refreshLogs").addEventListener("click", loadLogs);

// ── Reset stats ───────────────────────────────────────────

document.getElementById("resetStats").addEventListener("click", () => {
  if (!confirm("Reset all statistics? This cannot be undone.")) return;
  chrome.storage.sync.set(
    { totalHeartbeats: 0, lastHeartbeat: 0, lastProject: "", lastStatus: "idle", lastStatusMessage: "" },
    () => {
      chrome.storage.local.set({ logs: [] }, () => {
        showToast("🔄 Statistics reset");
        loadStatus();
        loadLogs();
      });
    }
  );
});

// ── Debug toggle ──────────────────────────────────────────

document.getElementById("debugToggle").addEventListener("change", (e) => {
  chrome.storage.sync.set({ debugMode: e.target.checked });
});

// ── Init ──────────────────────────────────────────────────

loadStatus();
loadSettings();

// Refresh status every 5 seconds
setInterval(loadStatus, 5000);
