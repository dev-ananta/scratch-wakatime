// ============================================================
// Scratch WakaTime — Background Service Worker (MV3)
// Handles heartbeat API calls and state management
// ============================================================

const WAKATIME_API = "https://wakatime.com/api/v1";
const HACKATIME_API = "https://waka.hackclub.com/api/v1";
const HEARTBEAT_INTERVAL = 120; // seconds — WakaTime standard
const PLUGIN_VERSION = "scratch-wakatime/1.0.0";

// ── Storage helpers ──────────────────────────────────────────

async function getSettings() {
  return new Promise((resolve) => {
    chrome.storage.sync.get(
      {
        apiKey: "",
        apiEndpoint: "wakatime", // "wakatime" | "hackatime" | "custom"
        customEndpoint: "",
        trackingEnabled: true,
        debugMode: false,
        lastHeartbeat: 0,
        totalHeartbeats: 0,
        lastProject: "",
        lastStatus: "idle",
        lastStatusMessage: "",
      },
      resolve
    );
  });
}

async function saveSettings(updates) {
  return new Promise((resolve) => {
    chrome.storage.sync.set(updates, resolve);
  });
}

// ── API endpoint resolver ────────────────────────────────────

function resolveEndpoint(settings) {
  if (settings.apiEndpoint === "hackatime") return HACKATIME_API;
  if (settings.apiEndpoint === "custom" && settings.customEndpoint) {
    return settings.customEndpoint.replace(/\/$/, "");
  }
  return WAKATIME_API;
}

// ── Log helper ───────────────────────────────────────────────

async function debugLog(msg, data = null) {
  const settings = await getSettings();
  if (settings.debugMode) {
    console.log(`[Scratch WakaTime] ${msg}`, data || "");
  }
  // Store last 50 log entries in local storage
  const logs = await new Promise((r) =>
    chrome.storage.local.get({ logs: [] }, r)
  );
  const entry = {
    ts: Date.now(),
    msg,
    data: data ? JSON.stringify(data) : null,
  };
  const newLogs = [entry, ...logs.logs].slice(0, 50);
  chrome.storage.local.set({ logs: newLogs });
}

// ── Core heartbeat sender ────────────────────────────────────

async function sendHeartbeat(payload) {
  const settings = await getSettings();

  if (!settings.apiKey) {
    await debugLog("No API key configured — heartbeat skipped");
    await saveSettings({ lastStatus: "error", lastStatusMessage: "No API key" });
    return { success: false, reason: "no_api_key" };
  }

  if (!settings.trackingEnabled) {
    await debugLog("Tracking disabled — heartbeat skipped");
    return { success: false, reason: "disabled" };
  }

  const baseEndpoint = resolveEndpoint(settings);
  const url = `${baseEndpoint}/users/current/heartbeats`;

  const heartbeat = {
    entity: payload.entity,
    type: "app",
    category: "coding",
    time: Date.now() / 1000,
    project: payload.project || "Scratch Project",
    language: "Scratch",
    is_write: payload.isWrite || false,
    plugin: PLUGIN_VERSION,
    editor: "Scratch",
    operating_system: navigator.platform || "Unknown",
    machine: "browser",
    user_agent: navigator.userAgent,
    // Extra Scratch-specific metadata
    branch: payload.projectId ? `project-${payload.projectId}` : undefined,
    dependencies: [],
    lines: payload.blockCount || undefined,
  };

  // Remove undefined keys
  Object.keys(heartbeat).forEach(
    (k) => heartbeat[k] === undefined && delete heartbeat[k]
  );

  await debugLog("Sending heartbeat", heartbeat);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${btoa(settings.apiKey)}`,
        "X-Machine-Name": "browser-extension",
      },
      body: JSON.stringify(heartbeat),
    });

    if (response.ok || response.status === 201 || response.status === 202) {
      const total = (settings.totalHeartbeats || 0) + 1;
      await saveSettings({
        lastHeartbeat: Date.now(),
        lastProject: payload.project || "Scratch Project",
        totalHeartbeats: total,
        lastStatus: "active",
        lastStatusMessage: `Last beat: ${new Date().toLocaleTimeString()}`,
      });
      await debugLog("Heartbeat accepted", { status: response.status });
      return { success: true };
    } else {
      const body = await response.text();
      await debugLog("Heartbeat rejected", { status: response.status, body });
      await saveSettings({
        lastStatus: "error",
        lastStatusMessage: `API error ${response.status}`,
      });
      return { success: false, reason: `http_${response.status}`, body };
    }
  } catch (err) {
    await debugLog("Network error sending heartbeat", err.message);
    await saveSettings({
      lastStatus: "error",
      lastStatusMessage: `Network error: ${err.message}`,
    });
    return { success: false, reason: "network_error", error: err.message };
  }
}

// ── Throttle check ───────────────────────────────────────────

async function shouldSendHeartbeat(projectId, isWrite) {
  const settings = await getSettings();
  const now = Date.now();
  const elapsed = (now - (settings.lastHeartbeat || 0)) / 1000;

  // Always send on project change
  if (projectId && settings.lastProject !== `scratch-${projectId}`) {
    await debugLog("Project changed — sending heartbeat immediately");
    return true;
  }

  // Always send on write/save
  if (isWrite) {
    await debugLog("Save detected — sending heartbeat immediately");
    return true;
  }

  // Throttle to one heartbeat per 2 minutes
  if (elapsed >= HEARTBEAT_INTERVAL) {
    await debugLog(`${elapsed.toFixed(0)}s elapsed — sending heartbeat`);
    return true;
  }

  await debugLog(`Throttled — only ${elapsed.toFixed(0)}s since last beat`);
  return false;
}

// ── Message listener (from content script) ──────────────────

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "SCRATCH_ACTIVITY") {
    handleActivity(message.data, sender).then(sendResponse);
    return true; // keep channel open for async
  }

  if (message.type === "GET_STATUS") {
    getSettings().then((s) => {
      sendResponse({
        status: s.lastStatus,
        message: s.lastStatusMessage,
        project: s.lastProject,
        totalHeartbeats: s.totalHeartbeats,
        lastHeartbeat: s.lastHeartbeat,
        trackingEnabled: s.trackingEnabled,
        hasApiKey: !!s.apiKey,
      });
    });
    return true;
  }

  if (message.type === "TEST_CONNECTION") {
    testConnection(message.data).then(sendResponse);
    return true;
  }
});

// ── Activity handler ─────────────────────────────────────────

async function handleActivity(data, sender) {
  const { projectId, projectTitle, isWrite, blockCount } = data;

  const projectKey = `scratch-${projectId}`;
  const should = await shouldSendHeartbeat(projectId, isWrite);

  if (!should) return { sent: false };

  const entity = projectId
    ? `https://scratch.mit.edu/projects/${projectId}/`
    : sender.url || "https://scratch.mit.edu/";

  const result = await sendHeartbeat({
    entity,
    project: projectTitle || projectKey,
    projectId,
    isWrite: isWrite || false,
    blockCount,
  });

  if (result.success) {
    // Update lastProject after successful send
    await saveSettings({ lastProject: projectKey });
  }

  return result;
}

// ── Connection test ──────────────────────────────────────────

async function testConnection({ apiKey, endpoint, customEndpoint }) {
  const baseEndpoint =
    endpoint === "hackatime"
      ? HACKATIME_API
      : endpoint === "custom" && customEndpoint
      ? customEndpoint.replace(/\/$/, "")
      : WAKATIME_API;

  try {
    const response = await fetch(`${baseEndpoint}/users/current`, {
      headers: {
        Authorization: `Basic ${btoa(apiKey)}`,
      },
    });

    if (response.ok) {
      const data = await response.json();
      return {
        success: true,
        username: data.data?.username || data.data?.display_name || "Unknown",
      };
    } else {
      return { success: false, status: response.status };
    }
  } catch (err) {
    return { success: false, error: err.message };
  }
}

// ── Alarm for periodic status check ─────────────────────────

chrome.alarms.create("heartbeatCheck", { periodInMinutes: 3 });

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === "heartbeatCheck") {
    // Check if tracking has gone idle too long (>10 min), update status
    const settings = await getSettings();
    const idleMs = Date.now() - (settings.lastHeartbeat || 0);
    if (idleMs > 10 * 60 * 1000 && settings.lastStatus === "active") {
      await saveSettings({
        lastStatus: "idle",
        lastStatusMessage: "No activity detected",
      });
    }
  }
});

debugLog("Background service worker initialized", { version: PLUGIN_VERSION });
