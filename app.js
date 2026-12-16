(function initApp(global) {
  const { Storage, Audio, Analytics } = global.Pomodoro;

  const RING_RADIUS = 96;
  const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
  const HISTORY_PAGE_SIZE = 20;

  let settings = Storage.loadSettings();
  let categories = Storage.loadCategories();
  let tasks = Storage.loadTasks();
  let sessions = Storage.loadSessions();

  const durations = {
    focus: settings.durationsMinutes.focus * 60,
    shortBreak: settings.durationsMinutes.shortBreak * 60,
    longBreak: settings.durationsMinutes.longBreak * 60,
  };

  let currentMode = "focus";
  let modeDurationSeconds = durations.focus;
  let remainingSeconds = durations.focus;
  let endTimestamp = null;
  let intervalId = null;
  let isRunning = false;
  let completedFocusCount = 0;
  let activeTaskId = null;

  let breakdownScope = "7d";
  let showAllHistory = false;
  let isPreviewingAmbient = false;

  const ambientEngine = new Audio.AmbientEngine();
  ambientEngine.setVolume(settings.ambientVolume);

  // Timer DOM
  const timerCard = document.getElementById("timerCard");
  const modePill = document.getElementById("modePill");
  const ringProgress = document.getElementById("ringProgress");
  const timeDisplay = document.getElementById("timeDisplay");
  const statusBanner = document.getElementById("statusBanner");
  const cycleBadge = document.getElementById("cycleBadge");
  const toggleBtn = document.getElementById("toggleBtn");
  const resetBtn = document.getElementById("resetBtn");
  const skipBtn = document.getElementById("skipBtn");
  const themeToggleBtn = document.getElementById("themeToggleBtn");
  const modeButtons = document.querySelectorAll(".mode-btn");

  const taskInput = document.getElementById("taskInput");
  const categorySelect = document.getElementById("categorySelect");
  const openCategoryMgrBtn = document.getElementById("openCategoryMgrBtn");

  // Ambient DOM
  const ambientSelect = document.getElementById("ambientSelect");
  const ambientVolumeInput = document.getElementById("ambientVolumeInput");
  const ambientPreviewBtn = document.getElementById("ambientPreviewBtn");

  // Settings DOM
  const settingsDetails = document.getElementById("settingsDetails");
  const presetButtons = document.querySelectorAll(".preset-btn");
  const focusInput = document.getElementById("focusInput");
  const shortBreakInput = document.getElementById("shortBreakInput");
  const longBreakInput = document.getElementById("longBreakInput");
  const dailyGoalInput = document.getElementById("dailyGoalInput");
  const autoCycleInput = document.getElementById("autoCycleInput");
  const soundInput = document.getElementById("soundInput");
  const notifyInput = document.getElementById("notifyInput");
  const newCategoryInput = document.getElementById("newCategoryInput");
  const addCategoryBtn = document.getElementById("addCategoryBtn");
  const categoryChips = document.getElementById("categoryChips");

  // Task Queue DOM
  const taskAddForm = document.getElementById("taskAddForm");
  const newTaskTitleInput = document.getElementById("newTaskTitleInput");
  const newTaskCategorySelect = document.getElementById("newTaskCategorySelect");
  const newTaskEstInput = document.getElementById("newTaskEstInput");
  const clearDoneTasksBtn = document.getElementById("clearDoneTasksBtn");
  const taskQueueList = document.getElementById("taskQueueList");

  // Analytics DOM
  const dailyGoalText = document.getElementById("dailyGoalText");
  const dailyGoalProgress = document.getElementById("dailyGoalProgress");
  const dailyGoalFill = document.getElementById("dailyGoalFill");
  const todayMinutesStat = document.getElementById("todayMinutesStat");
  const todayCountStat = document.getElementById("todayCountStat");
  const streakStat = document.getElementById("streakStat");
  const chartMaxLabel = document.getElementById("chartMaxLabel");
  const sevenDayChart = document.getElementById("sevenDayChart");

  const scopeButtons = document.querySelectorAll(".scope-btn");
  const categoryStackedBar = document.getElementById("categoryStackedBar");
  const categoryBreakdownList = document.getElementById("categoryBreakdownList");

  const manualLogDetails = document.getElementById("manualLogDetails");
  const manualLogForm = document.getElementById("manualLogForm");
  const manualTaskInput = document.getElementById("manualTaskInput");
  const manualCategorySelect = document.getElementById("manualCategorySelect");
  const manualDurationInput = document.getElementById("manualDurationInput");
  const manualDateInput = document.getElementById("manualDateInput");

  const historyCountLabel = document.getElementById("historyCountLabel");
  const historySearchInput = document.getElementById("historySearchInput");
  const historyCategoryFilter = document.getElementById("historyCategoryFilter");
  const sessionList = document.getElementById("sessionList");
  const toggleShowAllBtn = document.getElementById("toggleShowAllBtn");

  const exportCsvBtn = document.getElementById("exportCsvBtn");
  const exportJsonBtn = document.getElementById("exportJsonBtn");
  const importJsonBtn = document.getElementById("importJsonBtn");
  const importJsonInput = document.getElementById("importJsonInput");
  const clearHistoryBtn = document.getElementById("clearHistoryBtn");
  const clearConfirmBar = document.getElementById("clearConfirmBar");
  const clearConfirmText = document.getElementById("clearConfirmText");
  const confirmClearBtn = document.getElementById("confirmClearBtn");
  const cancelClearBtn = document.getElementById("cancelClearBtn");

  ringProgress.style.strokeDasharray = String(RING_CIRCUMFERENCE);

  function setStatus(message) {
    statusBanner.textContent = message;
  }

  function applyTheme(theme) {
    const resolved = theme === "light" ? "light" : "dark";
    document.documentElement.dataset.theme = resolved;
    themeToggleBtn.textContent = resolved === "dark" ? "Light" : "Dark";
    Storage.saveTheme(resolved);
  }

  function formatTime(totalSeconds) {
    const safeSec = Math.max(0, totalSeconds);
    const mins = Math.floor(safeSec / 60);
    const secs = safeSec % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function formatLocalDatetimeInput(date) {
    const pad = (n) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
      date.getHours()
    )}:${pad(date.getMinutes())}`;
  }

  function getCurrentCycleNumber() {
    return (completedFocusCount % 4) + 1;
  }

  function getNextModeAfter(mode) {
    if (mode === "focus") {
      return completedFocusCount % 4 === 0 ? "longBreak" : "shortBreak";
    }
    return "focus";
  }

  function persistTimerState() {
    Storage.saveTimerState({
      currentMode,
      modeDurationSeconds,
      remainingSeconds,
      endTimestamp,
      isRunning,
      completedFocusCount,
      activeTaskId,
      activeTaskText: taskInput.value,
      activeCategory: categorySelect.value,
    });
  }

  function persistSettings() {
    Storage.saveSettings(settings);
  }

  function sortSessionsDescending() {
    sessions.sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());
  }

  function saveAndRenderSessions() {
    sortSessionsDescending();
    if (!Storage.saveSessions(sessions)) {
      setStatus("Warning: could not save session history to localStorage.");
    }
    renderAnalytics();
  }

  function syncSettingsInputsFromState() {
    focusInput.value = String(settings.durationsMinutes.focus);
    shortBreakInput.value = String(settings.durationsMinutes.shortBreak);
    longBreakInput.value = String(settings.durationsMinutes.longBreak);
    dailyGoalInput.value = String(settings.dailyGoalMinutes);
    autoCycleInput.checked = settings.autoCycle;
    soundInput.checked = settings.sound;
    notifyInput.checked = settings.notify;
    ambientSelect.value = settings.ambientSound;
    ambientVolumeInput.value = String(settings.ambientVolume);

    durations.focus = settings.durationsMinutes.focus * 60;
    durations.shortBreak = settings.durationsMinutes.shortBreak * 60;
    durations.longBreak = settings.durationsMinutes.longBreak * 60;

    updatePresetButtonsUI();
    syncAmbientAudio();
  }

  function updatePresetButtonsUI() {
    const f = settings.durationsMinutes.focus;
    const s = settings.durationsMinutes.shortBreak;
    const l = settings.durationsMinutes.longBreak;

    presetButtons.forEach((btn) => {
      const matches =
        Number(btn.dataset.focus) === f &&
        Number(btn.dataset.short) === s &&
        Number(btn.dataset.long) === l;
      btn.classList.toggle("active", matches);
      btn.setAttribute("aria-pressed", String(matches));
    });
  }

  function syncAmbientAudio() {
    const selectedSound = settings.ambientSound;
    ambientEngine.setVolume(settings.ambientVolume);

    if (selectedSound === "off") {
      isPreviewingAmbient = false;
      ambientEngine.stop();
      ambientPreviewBtn.disabled = true;
      ambientPreviewBtn.classList.remove("active");
      ambientPreviewBtn.textContent = "Preview";
      return;
    }

    ambientPreviewBtn.disabled = false;
    const shouldPlay = isPreviewingAmbient || (isRunning && currentMode === "focus");
    if (shouldPlay) {
      ambientEngine.start(selectedSound);
    } else {
      ambientEngine.stop();
    }

    ambientPreviewBtn.classList.toggle("active", isPreviewingAmbient);
    ambientPreviewBtn.textContent = isPreviewingAmbient ? "Stop" : "Preview";
  }

  function renderCategorySelects() {
    const populate = (selectEl, includeAll = false) => {
      const prev = selectEl.value;
      selectEl.innerHTML = "";
      if (includeAll) {
        const allOpt = document.createElement("option");
        allOpt.value = "ALL";
        allOpt.textContent = "All categories";
        selectEl.appendChild(allOpt);
      }
      const list = includeAll
        ? Array.from(new Set([...categories, ...sessions.map((s) => s.category)]))
        : categories;

      for (const cat of list) {
        const opt = document.createElement("option");
        opt.value = cat;
        opt.textContent = cat;
        selectEl.appendChild(opt);
      }

      if (prev && Array.from(selectEl.options).some((o) => o.value === prev)) {
        selectEl.value = prev;
      } else if (includeAll) {
        selectEl.value = "ALL";
      } else if (categories.length > 0) {
        selectEl.value = categories[0];
      }
    };

    populate(categorySelect, false);
    populate(newTaskCategorySelect, false);
    populate(manualCategorySelect, false);
    populate(historyCategoryFilter, true);

    renderCategoryChips();
  }

  function renderCategoryChips() {
    categoryChips.innerHTML = "";
    for (const cat of categories) {
      const chip = document.createElement("span");
      chip.className = "category-chip";

      const label = document.createElement("span");
      label.textContent = cat;
      chip.appendChild(label);

      if (cat.toLowerCase() !== "other") {
        const removeBtn = document.createElement("button");
        removeBtn.type = "button";
        removeBtn.className = "chip-remove-btn";
        removeBtn.textContent = "×";
        removeBtn.title = `Remove ${cat}`;
        removeBtn.setAttribute("aria-label", `Remove category ${cat}`);
        removeBtn.addEventListener("click", () => {
          categories = categories.filter((c) => c !== cat);
          Storage.saveCategories(categories);
          renderCategorySelects();
          persistTimerState();
          setStatus(`Removed category "${cat}".`);
        });
        chip.appendChild(removeBtn);
      }
      categoryChips.appendChild(chip);
    }
  }

  function addCategory(rawName) {
    const trimmed = rawName.trim().slice(0, 24);
    if (!trimmed) {
      setStatus("Enter a category name first.");
      return;
    }
    if (categories.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      setStatus(`Category "${trimmed}" already exists.`);
      return;
    }
    categories = [...categories, trimmed];
    Storage.saveCategories(categories);
    renderCategorySelects();
    categorySelect.value = trimmed;
    newTaskCategorySelect.value = trimmed;
    newCategoryInput.value = "";
    persistTimerState();
    setStatus(`Added category "${trimmed}".`);
  }

  function renderTasks() {
    taskQueueList.innerHTML = "";
    if (tasks.length === 0) {
      const empty = document.createElement("li");
      empty.className = "empty-log";
      empty.textContent = "No queued tasks yet. Add one above to track pomodoros.";
      taskQueueList.appendChild(empty);
      return;
    }

    for (const task of tasks) {
      const li = document.createElement("li");
      li.className = "task-item";
      if (task.done) li.classList.add("done");
      if (task.id === activeTaskId) li.classList.add("active-task");

      const left = document.createElement("div");
      left.className = "task-item-left";

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = task.done;
      checkbox.setAttribute("aria-label", `Mark "${task.title}" complete`);
      checkbox.addEventListener("change", () => {
        task.done = checkbox.checked;
        Storage.saveTasks(tasks);
        renderTasks();
      });

      const info = document.createElement("div");
      info.className = "task-item-info";

      const titleEl = document.createElement("span");
      titleEl.className = "task-item-title";
      titleEl.textContent = task.title;

      const metaEl = document.createElement("span");
      metaEl.className = "task-item-meta";
      metaEl.textContent = `${task.category} · ${task.completedPomodoros}/${task.estPomodoros} pomodoros`;

      info.appendChild(titleEl);
      info.appendChild(metaEl);
      left.appendChild(checkbox);
      left.appendChild(info);

      const actions = document.createElement("div");
      actions.className = "task-item-actions";

      const selectBtn = document.createElement("button");
      selectBtn.type = "button";
      selectBtn.className = "small-btn";
      const isSelected = task.id === activeTaskId;
      selectBtn.textContent = isSelected ? "Active" : "Focus";
      selectBtn.disabled = isSelected;
      selectBtn.addEventListener("click", () => {
        activeTaskId = task.id;
        taskInput.value = task.title;
        if (categories.includes(task.category)) {
          categorySelect.value = task.category;
        } else {
          categorySelect.value = "Other";
        }
        persistTimerState();
        renderTasks();
        setStatus(`Active task: ${task.title}`);
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "delete-btn";
      delBtn.textContent = "×";
      delBtn.title = "Delete task";
      delBtn.setAttribute("aria-label", `Delete task "${task.title}"`);
      delBtn.addEventListener("click", () => {
        if (activeTaskId === task.id) {
          activeTaskId = null;
        }
        tasks = tasks.filter((t) => t.id !== task.id);
        Storage.saveTasks(tasks);
        persistTimerState();
        renderTasks();
      });

      actions.appendChild(selectBtn);
      actions.appendChild(delBtn);

      li.appendChild(left);
      li.appendChild(actions);
      taskQueueList.appendChild(li);
    }
  }

  function renderTimer() {
    const formatted = formatTime(remainingSeconds);
    timeDisplay.textContent = formatted;
    toggleBtn.textContent = isRunning ? "Pause" : "Start";
    cycleBadge.textContent = `Focus #${getCurrentCycleNumber()} of 4`;

    const modeLabels = {
      focus: "Focus",
      shortBreak: "Short Break",
      longBreak: "Long Break",
    };
    timerCard.dataset.mode = currentMode;
    modePill.textContent = modeLabels[currentMode].toUpperCase();

    const total = modeDurationSeconds > 0 ? modeDurationSeconds : durations[currentMode];
    const ratio = total > 0 ? Math.max(0, Math.min(1, remainingSeconds / total)) : 0;
    ringProgress.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - ratio));

    document.title = isRunning
      ? `${formatted} · ${modeLabels[currentMode]}`
      : "Pomodoro Timer";

    modeButtons.forEach((btn) => {
      const active = btn.dataset.mode === currentMode;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    });
  }

  function renderAnalytics() {
    const { todayMinutes, todayCount, streak, last7Days } = Analytics.computeStats(sessions);
    todayMinutesStat.textContent = `${todayMinutes}m`;
    todayCountStat.textContent = String(todayCount);
    streakStat.textContent = `${streak}d`;

    // Daily goal bar
    const goalMin = settings.dailyGoalMinutes;
    const goalPct = goalMin > 0 ? Math.min(100, Math.round((todayMinutes / goalMin) * 100)) : 0;
    dailyGoalText.textContent =
      todayMinutes >= goalMin
        ? `${todayMinutes}m / ${goalMin}m (${goalPct}% · Goal met!)`
        : `${todayMinutes}m / ${goalMin}m (${goalPct}%)`;
    dailyGoalProgress.setAttribute("aria-valuemax", String(goalMin));
    dailyGoalProgress.setAttribute("aria-valuenow", String(todayMinutes));
    dailyGoalFill.style.width = `${goalPct}%`;
    dailyGoalFill.classList.toggle("goal-met", todayMinutes >= goalMin);

    // 7-day chart
    const maxMin = Math.max(0, ...last7Days.map((d) => d.minutes));
    chartMaxLabel.textContent = `Max: ${maxMin}m`;

    sevenDayChart.innerHTML = "";
    for (const day of last7Days) {
      const pct = maxMin > 0 ? Math.round((day.minutes / maxMin) * 100) : 0;
      const col = document.createElement("div");
      col.className = "bar-col";
      col.title = `${day.label}: ${day.minutes} min`;

      const track = document.createElement("div");
      track.className = "bar-track";

      const fill = document.createElement("div");
      fill.className = "bar-fill";
      fill.style.height = `${pct}%`;

      const label = document.createElement("span");
      label.className = "bar-label";
      label.textContent = day.label;

      track.appendChild(fill);
      col.appendChild(track);
      col.appendChild(label);
      sevenDayChart.appendChild(col);
    }

    if (sessions.length === 0) {
      clearConfirmBar.hidden = true;
    }

    renderCategoryBreakdown();
    renderSessionHistory();
  }

  function renderCategoryBreakdown() {
    const { totalMinutes, items } = Analytics.computeCategoryBreakdown(sessions, breakdownScope);
    categoryStackedBar.innerHTML = "";
    categoryBreakdownList.innerHTML = "";

    scopeButtons.forEach((btn) => {
      const active = btn.dataset.scope === breakdownScope;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });

    if (items.length === 0) {
      const empty = document.createElement("li");
      empty.className = "empty-log";
      empty.textContent = "No sessions in this range yet.";
      categoryBreakdownList.appendChild(empty);
      return;
    }

    for (const entry of items) {
      const seg = document.createElement("div");
      seg.className = "stacked-seg";
      seg.style.width = `${totalMinutes > 0 ? (entry.minutes / totalMinutes) * 100 : 0}%`;
      seg.style.background = entry.color;
      seg.title = `${entry.category}: ${entry.minutes}m (${entry.percent}%)`;
      categoryStackedBar.appendChild(seg);

      const li = document.createElement("li");
      li.className = "breakdown-item";

      const left = document.createElement("div");
      left.className = "breakdown-left";

      const dot = document.createElement("span");
      dot.className = "color-dot";
      dot.style.background = entry.color;

      const cat = document.createElement("span");
      cat.className = "breakdown-cat";
      cat.textContent = entry.category;

      left.appendChild(dot);
      left.appendChild(cat);

      const val = document.createElement("span");
      val.className = "breakdown-val";
      val.textContent = `${entry.minutes}m (${entry.percent}%)`;

      li.appendChild(left);
      li.appendChild(val);
      categoryBreakdownList.appendChild(li);
    }
  }

  function renderSessionHistory() {
    const filtered = Analytics.filterSessions(sessions, {
      category: historyCategoryFilter.value || "ALL",
      query: historySearchInput.value || "",
    });

    const visible = showAllHistory ? filtered : filtered.slice(0, HISTORY_PAGE_SIZE);
    historyCountLabel.textContent =
      filtered.length === sessions.length
        ? `${sessions.length} session${sessions.length === 1 ? "" : "s"}`
        : `${filtered.length} of ${sessions.length} shown`;

    sessionList.innerHTML = "";
    if (visible.length === 0) {
      const empty = document.createElement("li");
      empty.className = "empty-log";
      empty.textContent =
        sessions.length === 0
          ? "No completed focus sessions yet."
          : "No sessions match the current filter.";
      sessionList.appendChild(empty);
      toggleShowAllBtn.hidden = true;
      return;
    }

    for (const s of visible) {
      const item = document.createElement("li");
      item.className = "session-item";

      const info = document.createElement("div");
      info.className = "session-info";

      const taskEl = document.createElement("span");
      taskEl.className = "session-task";
      taskEl.textContent = s.task;

      const dt = new Date(s.completedAt);
      const timeStr = Number.isNaN(dt.getTime())
        ? ""
        : dt.toLocaleString(undefined, {
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          });
      const sourceTag = s.source === "manual" ? " · Manual" : "";

      const metaEl = document.createElement("span");
      metaEl.className = "session-meta";
      metaEl.textContent = `${s.category} · ${s.durationMinutes}m · ${timeStr}${sourceTag}`;

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "delete-btn";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", () => {
        sessions = sessions.filter((entry) => entry.id !== s.id);
        saveAndRenderSessions();
        renderCategorySelects();
      });

      info.appendChild(taskEl);
      info.appendChild(metaEl);
      item.appendChild(info);
      item.appendChild(delBtn);
      sessionList.appendChild(item);
    }

    if (filtered.length > HISTORY_PAGE_SIZE) {
      toggleShowAllBtn.hidden = false;
      toggleShowAllBtn.textContent = showAllHistory
        ? `Show recent ${HISTORY_PAGE_SIZE}`
        : `Show all (${filtered.length})`;
    } else {
      toggleShowAllBtn.hidden = true;
    }
  }

  function recordCompletedFocus(taskLabel, category, durationSeconds, completedAtIso = null) {
    const cleanLabel = taskLabel.trim() || "Untitled session";
    const session = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      task: cleanLabel,
      category: category || "Other",
      durationMinutes: Math.max(1, Math.round(durationSeconds / 60)),
      completedAt: completedAtIso || new Date().toISOString(),
      source: "timer",
    };

    if (activeTaskId) {
      const linkedTask = tasks.find((t) => t.id === activeTaskId);
      if (linkedTask) {
        session.taskId = linkedTask.id;
        linkedTask.completedPomodoros += 1;
        Storage.saveTasks(tasks);
        renderTasks();
      }
    }

    sessions = [session, ...sessions];
    saveAndRenderSessions();
    renderCategorySelects();
  }

  async function requestNotificationPermissionIfNeeded() {
    if (!settings.notify) return;
    if (!("Notification" in global)) return;
    if (Notification.permission === "default") {
      try {
        await Notification.requestPermission();
      } catch {
        // Ignore permission prompt issues
      }
    }
  }

  function sendDesktopNotification(title, body) {
    if (!settings.notify) return;
    if (!("Notification" in global)) return;
    if (Notification.permission === "granted") {
      try {
        new Notification(title, { body });
      } catch {
        // Fallback handled via status banner
      }
    }
  }

  function onTimerComplete() {
    const finishedMode = currentMode;
    const taskLabel = taskInput.value.trim() || "Untitled session";
    const category = categorySelect.value || "Other";

    if (finishedMode === "focus") {
      completedFocusCount += 1;
      recordCompletedFocus(taskLabel, category, modeDurationSeconds);
    }

    if (settings.sound) {
      Audio.playChime();
    }

    const summaryMsg =
      finishedMode === "focus"
        ? `Completed Focus (${category}): ${taskLabel}`
        : "Break finished — ready for next focus block";
    setStatus(summaryMsg);
    sendDesktopNotification("Pomodoro Timer", summaryMsg);

    const nextMode = getNextModeAfter(finishedMode);
    pauseTimer();
    currentMode = nextMode;
    modeDurationSeconds = durations[currentMode];
    remainingSeconds = modeDurationSeconds;
    renderTimer();
    persistTimerState();

    if (settings.autoCycle) {
      startTimer();
    }
  }

  function tick() {
    if (!isRunning || endTimestamp === null) return;
    const diffSec = Math.ceil((endTimestamp - Date.now()) / 1000);
    if (diffSec <= 0) {
      onTimerComplete();
      return;
    }
    remainingSeconds = diffSec;
    renderTimer();
  }

  function startTimer() {
    if (isRunning) return;
    requestNotificationPermissionIfNeeded();
    setStatus("");
    isPreviewingAmbient = false;
    if (remainingSeconds <= 0) {
      modeDurationSeconds = durations[currentMode];
      remainingSeconds = modeDurationSeconds;
    }
    endTimestamp = Date.now() + remainingSeconds * 1000;
    isRunning = true;
    clearInterval(intervalId);
    intervalId = setInterval(tick, 200);
    syncAmbientAudio();
    renderTimer();
    persistTimerState();
  }

  function pauseTimer() {
    if (isRunning && endTimestamp !== null) {
      remainingSeconds = Math.max(0, Math.ceil((endTimestamp - Date.now()) / 1000));
    }
    isRunning = false;
    endTimestamp = null;
    clearInterval(intervalId);
    intervalId = null;
    syncAmbientAudio();
    renderTimer();
    persistTimerState();
  }

  function resetTimer() {
    pauseTimer();
    setStatus("");
    modeDurationSeconds = durations[currentMode];
    remainingSeconds = modeDurationSeconds;
    renderTimer();
    persistTimerState();
  }

  function switchMode(nextMode) {
    pauseTimer();
    setStatus("");
    currentMode = nextMode;
    modeDurationSeconds = durations[currentMode];
    remainingSeconds = modeDurationSeconds;
    renderTimer();
    persistTimerState();
  }

  function applyDurationSettings(fMin, sMin, lMin) {
    settings.durationsMinutes = {
      focus: Storage.clampNumber(fMin, 1, 120, 25),
      shortBreak: Storage.clampNumber(sMin, 1, 60, 5),
      longBreak: Storage.clampNumber(lMin, 1, 90, 15),
    };
    persistSettings();
    syncSettingsInputsFromState();

    if (!isRunning) {
      modeDurationSeconds = durations[currentMode];
      remainingSeconds = modeDurationSeconds;
      renderTimer();
      persistTimerState();
    } else {
      setStatus("Updated durations (applies to next session).");
    }
  }

  function exportFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function exportSessionsCsv() {
    if (sessions.length === 0) {
      setStatus("No sessions to export.");
      return;
    }
    const csv = Analytics.buildSessionsCsv(sessions);
    exportFile(
      `pomodoro-sessions-${Analytics.toLocalDayKey(new Date())}.csv`,
      csv,
      "text/csv;charset=utf-8;"
    );
    setStatus(`Exported ${sessions.length} sessions to CSV.`);
  }

  function exportBackupJson() {
    const payload = Storage.createBackupPayload({
      sessions,
      tasks,
      categories,
      settings,
    });
    exportFile(
      `pomodoro-backup-${Analytics.toLocalDayKey(new Date())}.json`,
      JSON.stringify(payload, null, 2),
      "application/json;charset=utf-8;"
    );
    setStatus("Exported full JSON backup.");
  }

  async function handleImportJsonFile(file) {
    if (!file) return;
    try {
      const text = await file.text();
      const imported = Storage.parseBackupPayload(text);
      const summaryParts = [];

      if (imported.categories) {
        const mergedCats = [...categories];
        const seen = new Set(mergedCats.map((c) => c.toLowerCase()));
        for (const cat of imported.categories) {
          if (!seen.has(cat.toLowerCase())) {
            seen.add(cat.toLowerCase());
            mergedCats.push(cat);
          }
        }
        categories = Storage.sanitizeCategories(mergedCats);
        Storage.saveCategories(categories);
        renderCategorySelects();
      }

      if (imported.tasks) {
        const existingTaskIds = new Set(tasks.map((t) => t.id));
        const newTasks = imported.tasks.filter((t) => !existingTaskIds.has(t.id));
        if (newTasks.length > 0) {
          tasks = [...tasks, ...newTasks];
          Storage.saveTasks(tasks);
          renderTasks();
        }
        summaryParts.push(`${newTasks.length} task${newTasks.length === 1 ? "" : "s"}`);
      }

      if (imported.sessions) {
        const existingSessionIds = new Set(sessions.map((s) => s.id));
        const newSessions = imported.sessions.filter((s) => !existingSessionIds.has(s.id));
        if (newSessions.length > 0) {
          sessions = [...newSessions, ...sessions];
          saveAndRenderSessions();
          renderCategorySelects();
        }
        summaryParts.push(
          `${newSessions.length} session${newSessions.length === 1 ? "" : "s"}`
        );
      }

      if (imported.settings) {
        settings = Storage.sanitizeSettings(imported.settings);
        persistSettings();
        syncSettingsInputsFromState();
        if (!isRunning) {
          modeDurationSeconds = durations[currentMode];
          remainingSeconds = modeDurationSeconds;
          renderTimer();
        }
        renderAnalytics();
      }

      setStatus(
        summaryParts.length > 0
          ? `Imported ${summaryParts.join(" and ")}.`
          : "Backup settings & categories applied."
      );
    } catch (err) {
      setStatus(`Import failed: ${err.message || "Invalid JSON file."}`);
    } finally {
      importJsonInput.value = "";
    }
  }

  function restorePersistedTimerState() {
    const saved = Storage.loadTimerState();
    if (!saved) return;

    completedFocusCount = saved.completedFocusCount;
    currentMode = saved.currentMode;
    modeDurationSeconds = saved.modeDurationSeconds;
    taskInput.value = saved.activeTaskText || "";

    if (saved.activeCategory && categories.includes(saved.activeCategory)) {
      categorySelect.value = saved.activeCategory;
    }

    if (saved.activeTaskId && tasks.some((t) => t.id === saved.activeTaskId)) {
      activeTaskId = saved.activeTaskId;
    } else {
      activeTaskId = null;
    }

    if (saved.isRunning && saved.endTimestamp) {
      const diffSec = Math.ceil((saved.endTimestamp - Date.now()) / 1000);
      if (diffSec > 0) {
        remainingSeconds = diffSec;
        endTimestamp = saved.endTimestamp;
        isRunning = true;
        clearInterval(intervalId);
        intervalId = setInterval(tick, 200);
      } else {
        // Timer expired while tab was closed
        if (currentMode === "focus") {
          completedFocusCount += 1;
          recordCompletedFocus(
            taskInput.value.trim() || "Untitled session",
            categorySelect.value || "Other",
            modeDurationSeconds,
            new Date(saved.endTimestamp).toISOString()
          );
          setStatus("Recovered completed Focus session while tab was closed.");
        } else {
          setStatus("Break finished while tab was closed.");
        }
        currentMode = getNextModeAfter(currentMode);
        modeDurationSeconds = durations[currentMode];
        remainingSeconds = modeDurationSeconds;
        isRunning = false;
        endTimestamp = null;
        persistTimerState();
      }
    } else {
      remainingSeconds = Math.min(modeDurationSeconds, Math.max(0, saved.remainingSeconds));
      isRunning = false;
      endTimestamp = null;
    }
  }

  // Event listeners
  toggleBtn.addEventListener("click", () => {
    if (isRunning) pauseTimer();
    else startTimer();
  });

  resetBtn.addEventListener("click", resetTimer);

  skipBtn.addEventListener("click", () => {
    const nextMode = getNextModeAfter(currentMode);
    switchMode(nextMode);
  });

  themeToggleBtn.addEventListener("click", () => {
    const current = document.documentElement.dataset.theme || "dark";
    applyTheme(current === "dark" ? "light" : "dark");
  });

  modeButtons.forEach((btn) => {
    btn.addEventListener("click", () => switchMode(btn.dataset.mode));
  });

  taskInput.addEventListener("input", () => {
    if (activeTaskId) {
      const linked = tasks.find((t) => t.id === activeTaskId);
      if (!linked || taskInput.value.trim() !== linked.title) {
        activeTaskId = null;
        renderTasks();
      }
    }
    persistTimerState();
  });

  categorySelect.addEventListener("change", persistTimerState);

  openCategoryMgrBtn.addEventListener("click", () => {
    settingsDetails.open = true;
    newCategoryInput.focus();
  });

  // Ambient controls
  ambientSelect.addEventListener("change", () => {
    settings.ambientSound = ambientSelect.value;
    persistSettings();
    syncAmbientAudio();
  });

  ambientVolumeInput.addEventListener("input", () => {
    settings.ambientVolume = Storage.clampNumber(ambientVolumeInput.value, 0, 100, 35);
    persistSettings();
    ambientEngine.setVolume(settings.ambientVolume);
  });

  ambientPreviewBtn.addEventListener("click", () => {
    if (settings.ambientSound === "off") return;
    isPreviewingAmbient = !isPreviewingAmbient;
    syncAmbientAudio();
  });

  // Presets & settings
  presetButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      applyDurationSettings(btn.dataset.focus, btn.dataset.short, btn.dataset.long);
    });
  });

  [focusInput, shortBreakInput, longBreakInput].forEach((input) => {
    input.addEventListener("change", () => {
      applyDurationSettings(focusInput.value, shortBreakInput.value, longBreakInput.value);
    });
  });

  dailyGoalInput.addEventListener("change", () => {
    settings.dailyGoalMinutes = Storage.clampNumber(dailyGoalInput.value, 15, 720, 120);
    dailyGoalInput.value = String(settings.dailyGoalMinutes);
    persistSettings();
    renderAnalytics();
  });

  autoCycleInput.addEventListener("change", () => {
    settings.autoCycle = autoCycleInput.checked;
    persistSettings();
  });

  soundInput.addEventListener("change", () => {
    settings.sound = soundInput.checked;
    persistSettings();
  });

  notifyInput.addEventListener("change", () => {
    settings.notify = notifyInput.checked;
    persistSettings();
  });

  addCategoryBtn.addEventListener("click", () => addCategory(newCategoryInput.value));
  newCategoryInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addCategory(newCategoryInput.value);
    }
  });

  // Task Queue
  taskAddForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const title = newTaskTitleInput.value.trim().slice(0, 120);
    if (!title) return;
    const category = newTaskCategorySelect.value || "Other";
    const estPomodoros = Storage.clampNumber(newTaskEstInput.value, 1, 20, 1);

    tasks = [
      ...tasks,
      {
        id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        category,
        estPomodoros,
        completedPomodoros: 0,
        done: false,
        createdAt: new Date().toISOString(),
      },
    ];
    Storage.saveTasks(tasks);
    newTaskTitleInput.value = "";
    newTaskEstInput.value = "1";
    renderTasks();
  });

  clearDoneTasksBtn.addEventListener("click", () => {
    const doneCount = tasks.filter((t) => t.done).length;
    if (doneCount === 0) return;
    tasks = tasks.filter((t) => !t.done);
    if (activeTaskId && !tasks.some((t) => t.id === activeTaskId)) {
      activeTaskId = null;
      persistTimerState();
    }
    Storage.saveTasks(tasks);
    renderTasks();
    setStatus(`Cleared ${doneCount} completed task${doneCount === 1 ? "" : "s"}.`);
  });

  // Analytics & Backup
  scopeButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      breakdownScope = btn.dataset.scope;
      if (sessions.length === 0) {
      clearConfirmBar.hidden = true;
    }

    renderCategoryBreakdown();
    });
  });

  manualLogDetails.addEventListener("toggle", () => {
    if (manualLogDetails.open && !manualDateInput.value) {
      manualDateInput.value = formatLocalDatetimeInput(new Date());
    }
  });

  manualLogForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const task = manualTaskInput.value.trim().slice(0, 120) || "Untitled session";
    const category = manualCategorySelect.value || "Other";
    const durationMinutes = Storage.clampNumber(manualDurationInput.value, 1, 480, 25);
    const parsedDate = manualDateInput.value ? new Date(manualDateInput.value) : new Date();
    const completedAt = Number.isNaN(parsedDate.getTime())
      ? new Date().toISOString()
      : parsedDate.toISOString();

    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      task,
      category,
      durationMinutes,
      completedAt,
      source: "manual",
    };

    sessions = [entry, ...sessions];
    saveAndRenderSessions();
    renderCategorySelects();
    manualTaskInput.value = "";
    manualDurationInput.value = "25";
    manualDateInput.value = "";
    manualLogDetails.open = false;
    setStatus(`Logged manual session: ${task} (${durationMinutes}m).`);
  });

  historySearchInput.addEventListener("input", () => {
    showAllHistory = false;
    renderSessionHistory();
  });

  historyCategoryFilter.addEventListener("change", () => {
    showAllHistory = false;
    renderSessionHistory();
  });

  toggleShowAllBtn.addEventListener("click", () => {
    showAllHistory = !showAllHistory;
    renderSessionHistory();
  });

  exportCsvBtn.addEventListener("click", exportSessionsCsv);
  exportJsonBtn.addEventListener("click", exportBackupJson);
  importJsonBtn.addEventListener("click", () => importJsonInput.click());
  importJsonInput.addEventListener("change", () => {
    const file = importJsonInput.files?.[0];
    handleImportJsonFile(file);
  });

  clearHistoryBtn.addEventListener("click", () => {
    if (sessions.length === 0) {
      setStatus("No session history to clear.");
      return;
    }
    clearConfirmText.textContent = `Clear all ${sessions.length} saved session${
      sessions.length === 1 ? "" : "s"
    }? This cannot be undone.`;
    clearConfirmBar.hidden = false;
    cancelClearBtn.focus();
  });

  confirmClearBtn.addEventListener("click", () => {
    sessions = [];
    clearConfirmBar.hidden = true;
    saveAndRenderSessions();
    renderCategorySelects();
    setStatus("Session history cleared.");
  });

  cancelClearBtn.addEventListener("click", () => {
    clearConfirmBar.hidden = true;
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && isRunning) {
      tick();
    }
  });

  global.addEventListener("beforeunload", () => {
    persistTimerState();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !clearConfirmBar.hidden) {
      clearConfirmBar.hidden = true;
      return;
    }
    const target = e.target;
    const tag = target?.tagName;
    if (
      tag === "INPUT" ||
      tag === "TEXTAREA" ||
      tag === "SELECT" ||
      tag === "BUTTON" ||
      tag === "SUMMARY" ||
      target?.isContentEditable
    ) {
      return;
    }
    if (e.code === "Space") {
      e.preventDefault();
      if (isRunning) pauseTimer();
      else startTimer();
    } else if (e.code === "KeyR" && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      resetTimer();
    } else if (e.code === "KeyS" && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      switchMode(getNextModeAfter(currentMode));
    }
  });

  // Boot sequence
  applyTheme(Storage.loadTheme());
  renderCategorySelects();
  syncSettingsInputsFromState();
  restorePersistedTimerState();
  syncAmbientAudio();
  renderTasks();
  renderTimer();
  renderAnalytics();
})(window);
