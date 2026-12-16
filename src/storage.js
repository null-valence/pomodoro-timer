(function initStorageModule(global) {
  const Pomodoro = (global.Pomodoro = global.Pomodoro || {});

  const KEYS = {
    SESSIONS: "pomodoro_sessions_v1",
    THEME: "pomodoro_theme_v1",
  };

  function safeGetItem(key) {
    try {
      return global.localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function safeSetItem(key, value) {
    try {
      global.localStorage.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  }

  function clampNumber(val, min, max, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, Math.round(n)));
  }

  function sanitizeSession(item) {
    if (!item || typeof item !== "object") return null;
    if (
      typeof item.id !== "string" ||
      !item.id.trim() ||
      typeof item.task !== "string" ||
      typeof item.category !== "string" ||
      typeof item.durationMinutes !== "number" ||
      !Number.isFinite(item.durationMinutes) ||
      item.durationMinutes <= 0 ||
      typeof item.completedAt !== "string"
    ) {
      return null;
    }
    const dt = new Date(item.completedAt);
    if (Number.isNaN(dt.getTime())) return null;

    return {
      id: item.id,
      task: item.task.trim().slice(0, 120) || "Untitled session",
      category: item.category.trim().slice(0, 24) || "Other",
      durationMinutes: clampNumber(item.durationMinutes, 1, 480, 25),
      completedAt: dt.toISOString(),
    };
  }

  function loadSessions() {
    try {
      const raw = safeGetItem(KEYS.SESSIONS);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.map(sanitizeSession).filter(Boolean);
    } catch {
      return [];
    }
  }

  function saveSessions(sessions) {
    return safeSetItem(KEYS.SESSIONS, JSON.stringify(sessions));
  }

  function loadTheme() {
    const saved = safeGetItem(KEYS.THEME);
    return saved === "light" || saved === "dark" ? saved : "dark";
  }

  function saveTheme(theme) {
    return safeSetItem(KEYS.THEME, theme === "light" ? "light" : "dark");
  }

  Pomodoro.Storage = {
    KEYS,
    clampNumber,
    sanitizeSession,
    loadSessions,
    saveSessions,
    loadTheme,
    saveTheme,
  };
})(window);
