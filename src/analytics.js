(function initAnalyticsModule(global) {
  const Pomodoro = (global.Pomodoro = global.Pomodoro || {});

  const CATEGORY_PALETTE = {
    DSA: "#38bdf8",
    Project: "#22c55e",
    Coursework: "#a78bfa",
    Other: "#94a3b8",
  };

  const EXTRA_COLORS = ["#f59e0b", "#ec4899", "#14b8a6", "#f97316", "#6366f1", "#84cc16"];

  function getCategoryColor(category) {
    if (CATEGORY_PALETTE[category]) return CATEGORY_PALETTE[category];
    let hash = 0;
    for (let i = 0; i < category.length; i += 1) {
      hash = (hash * 31 + category.charCodeAt(i)) >>> 0;
    }
    return EXTRA_COLORS[hash % EXTRA_COLORS.length];
  }

  function toLocalDayKey(dateObj) {
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, "0");
    const day = String(dateObj.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function computeStats(sessions, now = new Date()) {
    const todayKey = toLocalDayKey(now);
    const minutesByDay = new Map();
    let todayMinutes = 0;
    let todayCount = 0;

    for (const s of sessions) {
      const dt = new Date(s.completedAt);
      if (Number.isNaN(dt.getTime())) continue;
      const key = toLocalDayKey(dt);
      minutesByDay.set(key, (minutesByDay.get(key) || 0) + s.durationMinutes);
      if (key === todayKey) {
        todayMinutes += s.durationMinutes;
        todayCount += 1;
      }
    }

    const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (!minutesByDay.has(toLocalDayKey(cursor))) {
      cursor.setDate(cursor.getDate() - 1);
    }

    let streak = 0;
    while (minutesByDay.has(toLocalDayKey(cursor))) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }

    const last7Days = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
      const key = toLocalDayKey(d);
      const shortLabel = d.toLocaleDateString(undefined, { weekday: "short" });
      last7Days.push({
        key,
        label: shortLabel,
        minutes: minutesByDay.get(key) || 0,
      });
    }

    return { todayMinutes, todayCount, streak, last7Days };
  }

  function computeCategoryBreakdown(sessions, scope = "7d", now = new Date()) {
    const todayKey = toLocalDayKey(now);
    const sevenDayCutoff = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - 6
    ).getTime();

    const buckets = new Map();
    let totalMinutes = 0;

    for (const s of sessions) {
      const dt = new Date(s.completedAt);
      if (Number.isNaN(dt.getTime())) continue;

      if (scope === "today" && toLocalDayKey(dt) !== todayKey) continue;
      if (scope === "7d" && dt.getTime() < sevenDayCutoff) continue;

      const existing = buckets.get(s.category) || {
        category: s.category,
        minutes: 0,
        count: 0,
        color: getCategoryColor(s.category),
      };
      existing.minutes += s.durationMinutes;
      existing.count += 1;
      totalMinutes += s.durationMinutes;
      buckets.set(s.category, existing);
    }

    const items = Array.from(buckets.values())
      .sort((a, b) => b.minutes - a.minutes || b.count - a.count)
      .map((entry) => ({
        ...entry,
        percent: totalMinutes > 0 ? Math.round((entry.minutes / totalMinutes) * 100) : 0,
      }));

    return { totalMinutes, items };
  }

  function filterSessions(sessions, { category = "ALL", query = "" } = {}) {
    const normalizedQuery = query.trim().toLowerCase();
    return sessions.filter((s) => {
      if (category !== "ALL" && s.category !== category) return false;
      if (normalizedQuery) {
        const matchTask = s.task.toLowerCase().includes(normalizedQuery);
        const matchCategory = s.category.toLowerCase().includes(normalizedQuery);
        if (!matchTask && !matchCategory) return false;
      }
      return true;
    });
  }

  function escapeCsvCell(val) {
    const str = String(val ?? "");
    return `"${str.replace(/"/g, '""')}"`;
  }

  function buildSessionsCsv(sessions) {
    const header = ["id", "task", "category", "durationMinutes", "completedAt", "source"];
    const rows = sessions.map((s) =>
      [s.id, s.task, s.category, s.durationMinutes, s.completedAt, s.source || "timer"]
        .map(escapeCsvCell)
        .join(",")
    );
    return [header.join(","), ...rows].join("\n");
  }

  Pomodoro.Analytics = {
    getCategoryColor,
    toLocalDayKey,
    computeStats,
    computeCategoryBreakdown,
    filterSessions,
    buildSessionsCsv,
  };
})(window);
