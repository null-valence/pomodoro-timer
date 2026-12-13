const durations = {
  focus: 25 * 60,
  shortBreak: 5 * 60,
  longBreak: 15 * 60,
};

let currentMode = "focus";
let remainingSeconds = durations.focus;
let endTimestamp = null;
let intervalId = null;
let isRunning = false;
let completedFocusCount = 0; // Increments after each finished focus block
let audioCtx = null;

const timeDisplay = document.getElementById("timeDisplay");
const statusBanner = document.getElementById("statusBanner");
const cycleBadge = document.getElementById("cycleBadge");
const toggleBtn = document.getElementById("toggleBtn");
const resetBtn = document.getElementById("resetBtn");
const skipBtn = document.getElementById("skipBtn");
const modeButtons = document.querySelectorAll(".mode-btn");

const taskInput = document.getElementById("taskInput");
const categorySelect = document.getElementById("categorySelect");

const focusInput = document.getElementById("focusInput");
const shortBreakInput = document.getElementById("shortBreakInput");
const longBreakInput = document.getElementById("longBreakInput");
const autoCycleInput = document.getElementById("autoCycleInput");
const soundInput = document.getElementById("soundInput");
const notifyInput = document.getElementById("notifyInput");

function formatTime(totalSeconds) {
  const safeSec = Math.max(0, totalSeconds);
  const mins = Math.floor(safeSec / 60);
  const secs = safeSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function setStatus(message) {
  statusBanner.textContent = message;
}

function getCurrentCycleNumber() {
  return (completedFocusCount % 4) + 1;
}

function render() {
  const formatted = formatTime(remainingSeconds);
  timeDisplay.textContent = formatted;
  toggleBtn.textContent = isRunning ? "Pause" : "Start";
  cycleBadge.textContent = `Focus #${getCurrentCycleNumber()} of 4`;

  const modeLabels = {
    focus: "Focus",
    shortBreak: "Short Break",
    longBreak: "Long Break",
  };
  document.title = isRunning
    ? `${formatted} · ${modeLabels[currentMode]}`
    : "Pomodoro Timer";

  modeButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.mode === currentMode);
  });
}

function playChime() {
  if (!soundInput.checked) return;
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx) {
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }

    const now = audioCtx.currentTime;
    const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5 soft triad
    notes.forEach((freq, idx) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.35);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.36);
    });
  } catch {
    // Ignore audio errors if blocked by browser policy
  }
}

async function requestNotificationPermissionIfNeeded() {
  if (!notifyInput.checked) return;
  if (!("Notification" in window)) return;
  if (Notification.permission === "default") {
    try {
      await Notification.requestPermission();
    } catch {
      // Ignore permission prompt issues
    }
  }
}

function sendDesktopNotification(title, body) {
  if (!notifyInput.checked) return;
  if (!("Notification" in window)) return;
  if (Notification.permission === "granted") {
    try {
      new Notification(title, { body });
    } catch {
      // Fallback handled via status banner
    }
  }
}

function getNextModeAfter(mode) {
  if (mode === "focus") {
    return completedFocusCount % 4 === 0 ? "longBreak" : "shortBreak";
  }
  return "focus";
}

function onTimerComplete() {
  const finishedMode = currentMode;
  const taskLabel = taskInput.value.trim() || "Untitled session";
  const category = categorySelect.value;

  if (finishedMode === "focus") {
    completedFocusCount += 1;
    // Phase 3 will persist completed focus sessions here.
  }

  playChime();

  const summaryMsg =
    finishedMode === "focus"
      ? `Completed Focus (${category}): ${taskLabel}`
      : "Break finished — ready for next focus block";
  setStatus(summaryMsg);
  sendDesktopNotification("Pomodoro Timer", summaryMsg);

  const nextMode = getNextModeAfter(finishedMode);
  pauseTimer();
  currentMode = nextMode;
  remainingSeconds = durations[currentMode];
  render();

  if (autoCycleInput.checked) {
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
  render();
}

function startTimer() {
  if (isRunning) return;
  requestNotificationPermissionIfNeeded();
  setStatus("");
  if (remainingSeconds <= 0) {
    remainingSeconds = durations[currentMode];
  }
  endTimestamp = Date.now() + remainingSeconds * 1000;
  isRunning = true;
  clearInterval(intervalId);
  intervalId = setInterval(tick, 200);
  render();
}

function pauseTimer() {
  if (isRunning && endTimestamp !== null) {
    remainingSeconds = Math.max(0, Math.ceil((endTimestamp - Date.now()) / 1000));
  }
  isRunning = false;
  endTimestamp = null;
  clearInterval(intervalId);
  intervalId = null;
  render();
}

function resetTimer() {
  pauseTimer();
  setStatus("");
  remainingSeconds = durations[currentMode];
  render();
}

function switchMode(nextMode) {
  pauseTimer();
  setStatus("");
  currentMode = nextMode;
  remainingSeconds = durations[currentMode];
  render();
}

function syncDurationsFromInputs() {
  const f = Math.max(1, Math.min(120, Number(focusInput.value) || 25));
  const s = Math.max(1, Math.min(60, Number(shortBreakInput.value) || 5));
  const l = Math.max(1, Math.min(90, Number(longBreakInput.value) || 15));

  durations.focus = f * 60;
  durations.shortBreak = s * 60;
  durations.longBreak = l * 60;

  if (!isRunning) {
    remainingSeconds = durations[currentMode];
    render();
  }
}

toggleBtn.addEventListener("click", () => {
  if (isRunning) {
    pauseTimer();
  } else {
    startTimer();
  }
});

resetBtn.addEventListener("click", resetTimer);

skipBtn.addEventListener("click", () => {
  const nextMode = getNextModeAfter(currentMode);
  switchMode(nextMode);
});

modeButtons.forEach((btn) => {
  btn.addEventListener("click", () => switchMode(btn.dataset.mode));
});

[focusInput, shortBreakInput, longBreakInput].forEach((input) => {
  input.addEventListener("change", syncDurationsFromInputs);
});

render();