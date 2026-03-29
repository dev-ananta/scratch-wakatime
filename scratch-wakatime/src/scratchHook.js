// ============================================================
// Scratch WakaTime — Scratch VM Hook (injected into page)
// Runs in page context to access Scratch's internal VM
// ============================================================

(function () {
  "use strict";

  const POST = (action, data = {}) => {
    window.postMessage(
      { source: "scratch-wakatime-hook", action, ...data },
      "*"
    );
  };

  // ── Find Scratch VM ───────────────────────────────────────

  function findScratchVM() {
    // Method 1: React fiber root
    const appElement =
      document.querySelector('[class^="gui_gui"]') ||
      document.querySelector(".App") ||
      document.getElementById("app");

    if (appElement) {
      const fiberKey = Object.keys(appElement).find(
        (k) => k.startsWith("__reactFiber") || k.startsWith("__reactInternalInstance")
      );
      if (fiberKey) {
        let fiber = appElement[fiberKey];
        let attempts = 0;
        while (fiber && attempts < 500) {
          attempts++;
          const props = fiber.memoizedProps || fiber.pendingProps || {};
          if (props.vm) return props.vm;
          if (props.children?.props?.vm) return props.children.props.vm;
          fiber = fiber.return || fiber.child || fiber.sibling;
        }
      }
    }

    // Method 2: Global scratch-vm on window
    if (window.vm && window.vm.runtime) return window.vm;
    if (window.scratchVM && window.scratchVM.runtime) return window.scratchVM;

    // Method 3: TurboWarp exposes vm
    if (window.TurboWarp?.vm) return window.TurboWarp.vm;

    return null;
  }

  // ── Hook VM events ────────────────────────────────────────

  function hookVM(vm) {
    if (!vm || vm.__wakatimeHooked) return;
    vm.__wakatimeHooked = true;

    const runtime = vm.runtime;
    if (!runtime) return;

    // Block changes
    const blockEvents = [
      "BLOCKS_NEED_UPDATE",
      "SCRIPT_GLOW_ON",
      "blocks.change",
      "blocks.move",
      "blocks.create",
      "blocks.delete",
    ];

    blockEvents.forEach((event) => {
      try {
        runtime.on(event, () => POST("block_change"));
      } catch (_) {}
    });

    // Variable / list changes
    try {
      runtime.on("VARIABLE_CREATED", () => POST("variable_change"));
      runtime.on("VARIABLE_DELETED", () => POST("variable_change"));
    } catch (_) {}

    // Project save
    const originalSave = vm.saveProjectSb3?.bind(vm);
    if (originalSave) {
      vm.saveProjectSb3 = async function (...args) {
        POST("project_save");
        return originalSave(...args);
      };
    }

    // Project load
    try {
      vm.on("PROJECT_LOADED", () => POST("project_loaded"));
    } catch (_) {}

    // Workspace change via Blockly
    hookBlockly();

    console.log(
      "%c[Scratch WakaTime] VM hooked successfully",
      "color: #ff6b35; font-weight: bold;"
    );
  }

  // ── Hook Blockly workspace ────────────────────────────────

  function hookBlockly() {
    if (!window.Blockly?.mainWorkspace) return;

    const workspace = window.Blockly.mainWorkspace;

    // Blockly change listener
    workspace.addChangeListener((event) => {
      const editEvents = [
        window.Blockly.Events.BLOCK_CHANGE,
        window.Blockly.Events.BLOCK_MOVE,
        window.Blockly.Events.BLOCK_CREATE,
        window.Blockly.Events.BLOCK_DELETE,
        window.Blockly.Events.VAR_RENAME,
        window.Blockly.Events.VAR_CREATE,
        window.Blockly.Events.VAR_DELETE,
        // String fallbacks
        "change", "move", "create", "delete",
      ];

      if (editEvents.includes(event.type)) {
        POST("block_change");
      }
    });
  }

  // ── Retry until VM is available ───────────────────────────

  let attempts = 0;
  const MAX_ATTEMPTS = 60; // 30 seconds

  function tryHook() {
    const vm = findScratchVM();
    if (vm) {
      hookVM(vm);
      return;
    }

    attempts++;
    if (attempts < MAX_ATTEMPTS) {
      setTimeout(tryHook, 500);
    } else {
      console.warn(
        "[Scratch WakaTime] Could not find Scratch VM — falling back to DOM observation"
      );
    }
  }

  // ── Keyboard shortcut for manual save (Ctrl+S) ───────────

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "s") {
      POST("project_save");
    }
  });

  // ── Start hooking ─────────────────────────────────────────

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", tryHook);
  } else {
    tryHook();
  }

  // Also try after dynamic content loads
  setTimeout(tryHook, 2000);
  setTimeout(tryHook, 5000);
})();
