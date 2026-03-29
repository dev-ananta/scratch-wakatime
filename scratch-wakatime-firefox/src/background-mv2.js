// ============================================================
// Scratch WakaTime — Background Script (MV2 / Firefox)
// Identical logic to MV3 background but using browser APIs
// ============================================================

// Re-export same logic — Firefox uses 'browser' namespace
// but also supports 'chrome' namespace via polyfill layer.
// This file imports the same logic with event page support.

// Copy of background.js adapted for MV2 / Firefox
const WAKATIME_API = "https://wakatime.com/api/v1";
const HACKATIME_API = "https://waka.hackclub.com/api/v1";
const HEARTBEAT_INTERVAL = 120;
const PLUGIN_VERSION = "scratch-wakatime/1.0.0";

function getSettings() {
  return new Promise((resolve) => {
    chrome.storage.sync.get(
      {
        apiKey: "",
        apiEndpoint: "wakatime",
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

function saveSettings(updates) {
  return new Promise((resolve) => chrome.storage.sync.set(updates, resolve));
}

function resolveEndpoint(settings) {
  if (settings.apiEndpoint === "hackatime") return HACKATIME_API;
  if (settings.apiEndpoint === "custom" && settings.customEndpoint)
    return settings.customEndpoint.replace(/\/$/, "");
  return WAKATIME_API;
}

async function debugLog(msg, data = null) {
  const settings = await getSettings();
  if (settings.debugMode) console.log(`[Scratch WakaTime] ${msg}`, data || "");
  const stored = await new Promise((r) =>
    chrome.storage.local.get({ logs: [] }, r)
  );
  const newLogs = [
    { ts: Date.now(), msg, data: data ? JSON.stringify(data) : null },
    ...stored.logs,
  ].slice(0, 50);
  chrome.storage.local.set({ logs: newLogs });
}

async function sendHeartbeat(payload) {
  const settings = await getSettings();
  if (!settings.apiKey) {
    await saveSettings({ lastStatus: "error", lastStatusMessage: "No API key" });
    return { success: false, reason: "no_api_key" };
  }
  if (!settings.trackingEnabled) return { success: false, reason: "disabled" };

  const url = `${resolveEndpoint(settings)}/users/current/heartbeats`;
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
    lines: payload.blockCount || undefined,
  };
  Object.keys(heartbeat).forEach(
    (k) => heartbeat[k] === undefined && delete heartbeat[k]
  );

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${btoa(settings.apiKey)}`,
      },
      body: JSON.stringify(heartbeat),
    });

    if ([200, 201, 202].includes(response.status)) {
      const total = (settings.totalHeartbeats || 0) + 1;
      await saveSettings({
        lastHeartbeat: Date.now(),
        lastProject: payload.project || "Scratch Project",
        totalHeartbeats: total,
        lastStatus: "active",
        lastStatusMessage: `Last beat: ${new Date().toLocaleTimeString()}`,
      });
      return { success: true };
    } else {
      await saveSettings({
        lastStatus: "error",
        lastStatusMessage: `API error ${response.status}`,
      });
      return { success: false, reason: `http_${response.status}` };
    }
  } catch (err) {
    await saveSettings({
      lastStatus: "error",
      lastStatusMessage: `Network error: ${err.message}`,
    });
    return { success: false, reason: "network_error" };
  }
}

async function shouldSendHeartbeat(projectId, isWrite) {
  const settings = await getSettings();
  const elapsed = (Date.now() - (settings.lastHeartbeat || 0)) / 1000;
  if (projectId && settings.lastProject !== `scratch-${projectId}`) return true;
  if (isWrite) return true;
  if (elapsed >= HEARTBEAT_INTERVAL) return true;
  return false;
}

async function handleActivity(data, sender) {
  const { projectId, projectTitle, isWrite, blockCount } = data;
  const should = await shouldSendHeartbeat(projectId, isWrite);
  if (!should) return { sent: false };

  const entity = projectId
    ? `https://scratch.mit.edu/projects/${projectId}/`
    : sender.url || "https://scratch.mit.edu/";

  const result = await sendHeartbeat({
    entity,
    project: projectTitle || `scratch-${projectId}`,
    projectId,
    isWrite: isWrite || false,
    blockCount,
  });

  if (result.success) await saveSettings({ lastProject: `scratch-${projectId}` });
  return result;
}

async function testConnection({ apiKey, endpoint, customEndpoint }) {
  const base =
    endpoint === "hackatime"
      ? HACKATIME_API
      : endpoint === "custom" && customEndpoint
      ? customEndpoint.replace(/\/$/, "")
      : WAKATIME_API;
  try {
    const res = await fetch(`${base}/users/current`, {
      headers: { Authorization: `Basic ${btoa(apiKey)}` },
    });
    if (res.ok) {
      const data = await res.json();
      return {
        success: true,
        username: data.data?.username || data.data?.display_name || "Unknown",
      };
    }
    return { success: false, status: res.status };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "SCRATCH_ACTIVITY") {
    handleActivity(message.data, sender).then(sendResponse);
    return true;
  }
  if (message.type === "GET_STATUS") {
    getSettings().then((s) =>
      sendResponse({
        status: s.lastStatus,
        message: s.lastStatusMessage,
        project: s.lastProject,
        totalHeartbeats: s.totalHeartbeats,
        lastHeartbeat: s.lastHeartbeat,
        trackingEnabled: s.trackingEnabled,
        hasApiKey: !!s.apiKey,
      })
    );
    return true;
  }
  if (message.type === "TEST_CONNECTION") {
    testConnection(message.data).then(sendResponse);
    return true;
  }
});

chrome.alarms.create("heartbeatCheck", { periodInMinutes: 3 });
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === "heartbeatCheck") {
    const settings = await getSettings();
    const idleMs = Date.now() - (settings.lastHeartbeat || 0);
    if (idleMs > 10 * 60 * 1000 && settings.lastStatus === "active") {
      await saveSettings({ lastStatus: "idle", lastStatusMessage: "No activity" });
    }
  }
});
