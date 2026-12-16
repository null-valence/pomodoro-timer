(function initAnalyticsModule(global) {
  const Pomodoro = (global.Pomodoro = global.Pomodoro || {});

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
    toLocalDayKey,
    computeStats,
    buildSessionsCsv,
  };
})(window);
