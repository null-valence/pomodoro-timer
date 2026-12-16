(function initStorageModule(global) {
  const Pomodoro = (global.Pomodoro = global.Pomodoro || {});

  const KEYS = {
    SESSIONS: "pomodoro_sessions_v1",
    THEME: "pomodoro_theme_v1",
    TASKS: "pomodoro_tasks_v1",
    CATEGORIES: "pomodoro_categories_v1",
    SETTINGS: "pomodoro_settings_v1",
    TIMER_STATE: "pomodoro_timer_state_v1",
  };

  const DEFAULT_CATEGORIES = ["DSA", "Project", "Coursework", "Other"];

  const DEFAULT_SETTINGS = {
    durationsMinutes: {
      focus: 25,
      shortBreak: 5,
      longBreak: 15,
    },
    autoCycle: true,
    sound: true,
    notify: true,
    dailyGoalMinutes: 120,
    ambientSound: "off",
    ambientVolume: 35,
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

    const clean = {
      id: item.id,
      task: item.task.trim().slice(0, 120) || "Untitled session",
      category: item.category.trim().slice(0, 24) || "Other",
      durationMinutes: clampNumber(item.durationMinutes, 1, 480, 25),
      completedAt: dt.toISOString(),
    };
    if (typeof item.taskId === "string" && item.taskId) {
      clean.taskId = item.taskId;
    }
    if (item.source === "manual" || item.source === "timer") {
      clean.source = item.source;
    }
    return clean;
  }

  function sanitizeTask(item) {
    if (!item || typeof item !== "object") return null;
    if (typeof item.id !== "string" || !item.id.trim() || typeof item.title !== "string") {
      return null;
    }
    const title = item.title.trim().slice(0, 120);
    if (!title) return null;

    return {
      id: item.id,
      title,
      category:
        typeof item.category === "string" && item.category.trim()
          ? item.category.trim().slice(0, 24)
          : "Other",
      estPomodoros: clampNumber(item.estPomodoros, 1, 20, 1),
      completedPomodoros: clampNumber(item.completedPomodoros, 0, 99, 0),
      done: Boolean(item.done),
      createdAt:
        typeof item.createdAt === "string" && !Number.isNaN(new Date(item.createdAt).getTime())
          ? item.createdAt
          : new Date().toISOString(),
    };
  }

  function sanitizeCategories(rawList) {
    const result = [];
    const seen = new Set();
    const list = Array.isArray(rawList) ? rawList : DEFAULT_CATEGORIES;
    for (const item of list) {
      if (typeof item !== "string") continue;
      const trimmed = item.trim().slice(0, 24);
      if (!trimmed) continue;
      const lower = trimmed.toLowerCase();
      if (seen.has(lower)) continue;
      seen.add(lower);
      result.push(trimmed);
    }
    if (!seen.has("other")) {
      result.push("Other");
    }
    return result.length > 0 ? result : [...DEFAULT_CATEGORIES];
  }

  function sanitizeSettings(raw) {
    if (!raw || typeof raw !== "object") {
      return {
        ...DEFAULT_SETTINGS,
        durationsMinutes: { ...DEFAULT_SETTINGS.durationsMinutes },
      };
    }
    const rawDur = raw.durationsMinutes || {};
    const validAmbient = ["off", "white", "brown", "rain"].includes(raw.ambientSound)
      ? raw.ambientSound
      : DEFAULT_SETTINGS.ambientSound;

    return {
      durationsMinutes: {
        focus: clampNumber(rawDur.focus, 1, 120, DEFAULT_SETTINGS.durationsMinutes.focus),
        shortBreak: clampNumber(
          rawDur.shortBreak,
          1,
          60,
          DEFAULT_SETTINGS.durationsMinutes.shortBreak
        ),
        longBreak: clampNumber(
          rawDur.longBreak,
          1,
          90,
          DEFAULT_SETTINGS.durationsMinutes.longBreak
        ),
      },
      autoCycle: typeof raw.autoCycle === "boolean" ? raw.autoCycle : DEFAULT_SETTINGS.autoCycle,
      sound: typeof raw.sound === "boolean" ? raw.sound : DEFAULT_SETTINGS.sound,
      notify: typeof raw.notify === "boolean" ? raw.notify : DEFAULT_SETTINGS.notify,
      dailyGoalMinutes: clampNumber(
        raw.dailyGoalMinutes,
        15,
        720,
        DEFAULT_SETTINGS.dailyGoalMinutes
      ),
      ambientSound: validAmbient,
      ambientVolume: clampNumber(raw.ambientVolume, 0, 100, DEFAULT_SETTINGS.ambientVolume),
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

  function loadTasks() {
    try {
      const raw = safeGetItem(KEYS.TASKS);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.map(sanitizeTask).filter(Boolean);
    } catch {
      return [];
    }
  }

  function saveTasks(tasks) {
    return safeSetItem(KEYS.TASKS, JSON.stringify(tasks));
  }

  function loadCategories() {
    try {
      const raw = safeGetItem(KEYS.CATEGORIES);
      if (!raw) return [...DEFAULT_CATEGORIES];
      return sanitizeCategories(JSON.parse(raw));
    } catch {
      return [...DEFAULT_CATEGORIES];
    }
  }

  function saveCategories(categories) {
    return safeSetItem(KEYS.CATEGORIES, JSON.stringify(sanitizeCategories(categories)));
  }

  function loadSettings() {
    try {
      const raw = safeGetItem(KEYS.SETTINGS);
      if (!raw) return sanitizeSettings(null);
      return sanitizeSettings(JSON.parse(raw));
    } catch {
      return sanitizeSettings(null);
    }
  }

  function saveSettings(settings) {
    return safeSetItem(KEYS.SETTINGS, JSON.stringify(sanitizeSettings(settings)));
  }

  function loadTimerState() {
    try {
      const raw = safeGetItem(KEYS.TIMER_STATE);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return null;
      const validMode = ["focus", "shortBreak", "longBreak"].includes(parsed.currentMode)
        ? parsed.currentMode
        : "focus";
      return {
        currentMode: validMode,
        modeDurationSeconds: clampNumber(parsed.modeDurationSeconds, 60, 7200, 1500),
        remainingSeconds: clampNumber(parsed.remainingSeconds, 0, 7200, 1500),
        endTimestamp:
          typeof parsed.endTimestamp === "number" && Number.isFinite(parsed.endTimestamp)
            ? parsed.endTimestamp
            : null,
        isRunning: Boolean(parsed.isRunning),
        completedFocusCount: clampNumber(parsed.completedFocusCount, 0, 100000, 0),
        activeTaskId: typeof parsed.activeTaskId === "string" ? parsed.activeTaskId : null,
        activeTaskText: typeof parsed.activeTaskText === "string" ? parsed.activeTaskText : "",
        activeCategory: typeof parsed.activeCategory === "string" ? parsed.activeCategory : "DSA",
      };
    } catch {
      return null;
    }
  }

  function saveTimerState(state) {
    return safeSetItem(KEYS.TIMER_STATE, JSON.stringify(state));
  }

  function loadTheme() {
    const saved = safeGetItem(KEYS.THEME);
    return saved === "light" || saved === "dark" ? saved : "dark";
  }

  function saveTheme(theme) {
    return safeSetItem(KEYS.THEME, theme === "light" ? "light" : "dark");
  }

  function createBackupPayload({ sessions, tasks, categories, settings }) {
    return {
      version: 1,
      app: "pomodoro-timer",
      exportedAt: new Date().toISOString(),
      sessions,
      tasks,
      categories,
      settings,
    };
  }

  function parseBackupPayload(rawJson) {
    const parsed = JSON.parse(rawJson);
    if (Array.isArray(parsed)) {
      const sessions = parsed.map(sanitizeSession).filter(Boolean);
      if (sessions.length === 0 && parsed.length > 0) {
        throw new Error("No valid session entries found in array.");
      }
      return { sessions, tasks: null, categories: null, settings: null };
    }

    if (!parsed || typeof parsed !== "object") {
      throw new Error("Backup must be a JSON object or session array.");
    }

    const hasSessions = Array.isArray(parsed.sessions);
    const hasTasks = Array.isArray(parsed.tasks);
    const hasCategories = Array.isArray(parsed.categories);
    const hasSettings = parsed.settings && typeof parsed.settings === "object";

    if (!hasSessions && !hasTasks && !hasCategories && !hasSettings) {
      throw new Error("JSON does not contain recognized Pomodoro backup fields.");
    }

    return {
      sessions: hasSessions ? parsed.sessions.map(sanitizeSession).filter(Boolean) : null,
      tasks: hasTasks ? parsed.tasks.map(sanitizeTask).filter(Boolean) : null,
      categories: hasCategories ? sanitizeCategories(parsed.categories) : null,
      settings: hasSettings ? sanitizeSettings(parsed.settings) : null,
    };
  }

  Pomodoro.Storage = {
    KEYS,
    DEFAULT_CATEGORIES,
    DEFAULT_SETTINGS,
    clampNumber,
    sanitizeSession,
    sanitizeTask,
    sanitizeCategories,
    sanitizeSettings,
    loadSessions,
    saveSessions,
    loadTasks,
    saveTasks,
    loadCategories,
    saveCategories,
    loadSettings,
    saveSettings,
    loadTimerState,
    saveTimerState,
    loadTheme,
    saveTheme,
    createBackupPayload,
    parseBackupPayload,
  };
})(window);
