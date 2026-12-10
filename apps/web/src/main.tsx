import "./index.css";

async function loadRuntimeConfig(): Promise<void> {
  try {
    const response = await fetch("/runtime-config.json", { cache: "no-store" });
    if (!response.ok) return;
    const config = (await response.json()) as {
      firebase?: Record<string, string>;
      apiBaseUrl?: string;
    };
    if (config && typeof config === "object") {
      window.__AI_ENGINE_RUNTIME__ = config;
    }
  } catch {
    // The app falls back to the VITE_* build variables.
  }
}

async function boot(): Promise<void> {
  await loadRuntimeConfig();
  await import("./bootstrap");
}

void boot();
